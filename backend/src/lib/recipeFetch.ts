// Server-side fetch of a recipe page, with SSRF guards everywhere:
// http(s)-only, no credentials in the URL, standard ports only, private /
// link-local / loopback ranges blocked, redirects re-validated per hop (max
// 2), 8s total deadline, 2MB body cap, text/html only. Images are never
// fetched — image URLs found in markup are carried through as strings.

import type { LookupAddress } from "node:dns";
import dns from "node:dns/promises";
import type { LookupFunction } from "node:net";
import { Agent, fetch, type Response } from "undici";

export class RecipeFetchError extends Error {
  statusCode: number;

  constructor(message: string, statusCode = 502) {
    super(message);
    this.name = "RecipeFetchError";
    this.statusCode = statusCode;
  }
}

const MAX_REDIRECTS = 2;
const TIMEOUT_MS = 8_000;
const MAX_BODY_BYTES = 2 * 1024 * 1024;
const STANDARD_PORTS = new Set([80, 443, ""] as (number | "")[]);

const validateRecipeUrl = (rawUrl: string, base?: string): URL => {
  let url: URL;
  try {
    url = new URL(rawUrl, base);
  } catch {
    throw new RecipeFetchError("Invalid URL", 400);
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new RecipeFetchError("Only http(s) URLs are supported", 400);
  }
  if (url.username || url.password) {
    throw new RecipeFetchError("URLs with credentials are not allowed", 400);
  }
  const port = url.port as string;
  if (port && !STANDARD_PORTS.has(Number(port))) {
    throw new RecipeFetchError("Non-standard ports are not allowed", 400);
  }
  if (url.hostname === "localhost") {
    throw new RecipeFetchError("Blocked: local address", 400);
  }
  return url;
};

// ---- IP range checks -------------------------------------------------------

// IPv4 dotted-quad -> integer.
const ipv4ToInt = (raw: string): number | null => {
  const parts = raw.split(".");
  if (parts.length !== 4) return null;
  let value = 0;
  for (const part of parts) {
    const octet = Number(part);
    if (!/^\d{1,3}$/.test(part) || octet > 255) return null;
    value = value * 256 + octet;
  }
  return value;
};

const containsIpv4 = (
  address: string,
  range: string,
  bits: number,
): boolean => {
  const value = ipv4ToInt(address);
  const network = ipv4ToInt(range);
  if (value === null || network === null) return false;
  const mask = bits === 0 ? 0 : (0xffffffff << (32 - bits)) >>> 0;
  return (value & mask) >>> 0 === (network & mask) >>> 0;
};

const isPrivateIpv4 = (address: string): boolean =>
  containsIpv4(address, "0.0.0.0", 8) ||
  containsIpv4(address, "10.0.0.0", 8) ||
  containsIpv4(address, "100.64.0.0", 10) || // carrier-grade NAT
  containsIpv4(address, "127.0.0.0", 8) ||
  containsIpv4(address, "169.254.0.0", 16) || // link-local
  containsIpv4(address, "172.16.0.0", 12) ||
  containsIpv4(address, "192.0.0.0", 24) ||
  containsIpv4(address, "192.168.0.0", 16) ||
  containsIpv4(address, "198.18.0.0", 15) || // benchmarking
  containsIpv4(address, "224.0.0.0", 4) || // multicast
  containsIpv4(address, "240.0.0.0", 4); // reserved

// Compressed IPv6 -> 128-bit BigInt. Returns null for anything unparseable.
const ipv6ToBigInt = (raw: string): bigint | null => {
  const address = raw.replace(/^\[|\]$/g, "");
  // More than one "::" (or "::" inside a group) is not a valid address.
  if ((address.match(/::/g) ?? []).length > 1 || address.includes(":::")) {
    return null;
  }
  const doubleColonIndex = address.indexOf("::");
  const sections =
    doubleColonIndex === -1
      ? address.split(":")
      : [
          ...address.slice(0, doubleColonIndex).split(":").filter(Boolean),
          null,
          ...address
            .slice(doubleColonIndex + 2)
            .split(":")
            .filter(Boolean),
        ];

  // Trailing colon forms like "1:2::" already filtered; validate counts.
  if (sections.filter((section) => section !== null).length > 8) return null;

  let value = 0n;
  let written = 0;
  for (const section of sections) {
    if (section === null) {
      const missing = 8 - sections.filter((other) => other !== null).length;
      value <<= 16n * BigInt(missing);
      written += missing;
      continue;
    }
    if (!/^[0-9a-fA-F]{1,4}$/.test(section)) return null;
    value = (value << 16n) + BigInt(parseInt(section, 16));
    written += 1;
  }
  if (written > 8) return null;
  value <<= 16n * BigInt(8 - written);
  return value;
};

// IPv4-embedded (mapped or NAT64) — delegate to the IPv4 check.
const embeddedIpv4 = (raw: string): string | null => {
  const match = /^(?:::ffff:|64:ff9b::)(?:\d{1,3}\.){3}\d{1,3}$/.exec(raw);
  return match ? (match[0].split(":").pop() ?? null) : null;
};

const inIpv6Range = (value: bigint, range: string, bits: number): boolean => {
  const network = ipv6ToBigInt(range);
  if (network === null) return false;
  const shift = BigInt(128 - bits);
  return value >> shift === network >> shift;
};

const bigIntToIpv4 = (value: bigint): string =>
  [24n, 16n, 8n, 0n].map((shift) => String((value >> shift) & 0xffn)).join(".");

const isPrivateIpv6 = (raw: string): boolean => {
  const address = raw.replace(/^\[|\]$/g, "");
  const embedded = embeddedIpv4(address);
  if (embedded) return isPrivateIpv4(embedded);

  const value = ipv6ToBigInt(address);
  if (value === null) return true; // cannot parse -> refuse

  // IPv4 embedded in hex form. The URL parser rewrites [::ffff:127.0.0.1]
  // to [::ffff:7f00:1], so the dotted regex above never sees it: check the
  // low 32 bits (mapped, deprecated compatible, NAT64) and 6to4's bits 16-48.
  if (
    inIpv6Range(value, "::ffff:0:0", 96) ||
    inIpv6Range(value, "::", 96) ||
    inIpv6Range(value, "64:ff9b::", 96)
  ) {
    return isPrivateIpv4(bigIntToIpv4(value & 0xffffffffn));
  }
  if (inIpv6Range(value, "2002::", 16)) {
    return isPrivateIpv4(bigIntToIpv4((value >> 80n) & 0xffffffffn));
  }

  return (
    inIpv6Range(value, "64:ff9b:1::", 48) || // local-use NAT64
    inIpv6Range(value, "::", 128) || // unspecified
    inIpv6Range(value, "::1", 128) || // loopback
    inIpv6Range(value, "fc00::", 7) || // unique local
    inIpv6Range(value, "fe80::", 10) || // link-local
    inIpv6Range(value, "2001:db8::", 32) || // documentation
    inIpv6Range(value, "ff00::", 8) // multicast
  );
};

const isPrivateAddress = (address: string, family: number): boolean =>
  family === 4 ? isPrivateIpv4(address) : isPrivateIpv6(address);

// The socket's own DNS lookup. assertPublicHost runs first for readable
// errors, but fetch would otherwise resolve the name a second time — a
// short-TTL record could answer public, then private (DNS rebinding). This
// re-checks the addresses the connection actually uses.
const publicOnlyLookup: LookupFunction = (hostname, options, callback) => {
  dns
    .lookup(hostname, { all: true, verbatim: true })
    .then((addresses) => {
      const usable = addresses.filter(
        (entry) => !options.family || entry.family === options.family,
      );
      if (
        usable.length === 0 ||
        addresses.some((entry) => isPrivateAddress(entry.address, entry.family))
      ) {
        callback(new RecipeFetchError("Blocked: private address"), "", 0);
        return;
      }
      if (options.all) {
        (
          callback as unknown as (
            error: null,
            addresses: LookupAddress[],
          ) => void
        )(null, usable);
        return;
      }
      callback(null, usable[0].address, usable[0].family);
    })
    .catch(() => {
      callback(new RecipeFetchError("Could not resolve that address"), "", 0);
    });
};

const pinnedAgent = new Agent({ connect: { lookup: publicOnlyLookup } });

// Per hop: resolve DNS and refuse if ANY address is private — an attacker
// controlling a DNS name must not get one hop into the target network.
const assertPublicHost = async (url: URL): Promise<void> => {
  if (net_isIpLiteral(url.hostname)) {
    if (isPrivateAddress(url.hostname, url.hostname.includes(":") ? 6 : 4)) {
      throw new RecipeFetchError("Blocked: private address");
    }
    return;
  }
  let addresses: LookupAddress[];
  try {
    addresses = await dns.lookup(url.hostname, { all: true, verbatim: true });
  } catch {
    throw new RecipeFetchError("Could not resolve that address");
  }
  const blocked = addresses.find((entry) =>
    isPrivateAddress(entry.address, entry.family),
  );
  if (blocked) {
    throw new RecipeFetchError("Blocked: private address");
  }
};

const net_isIpLiteral = (hostname: string): boolean =>
  /^\d{1,3}(\.\d{1,3}){3}$/.test(hostname) || hostname.includes(":");

// ---- Fetch ----------------------------------------------------------------

// Decode with the charset the server declares ("text/html; charset=iso-8859-1"
// keeps Portuguese accents); UTF-8 when it names none or one we can't decode.
const decoderFor = (contentType: string | null): TextDecoder => {
  const charset = /charset\s*=\s*"?([\w-]+)/i.exec(contentType ?? "")?.[1];
  if (charset) {
    try {
      return new TextDecoder(charset, { fatal: false });
    } catch {
      // Unknown label: fall through to UTF-8.
    }
  }
  return new TextDecoder("utf-8", { fatal: false });
};

const readBodyWithCap = async (response: Response): Promise<string> => {
  const declaredLength = Number(response.headers.get("content-length") ?? 0);
  if (declaredLength > MAX_BODY_BYTES) {
    throw new RecipeFetchError("That page is too large to import (2MB cap)");
  }

  const reader = response.body?.getReader();
  if (!reader) {
    throw new RecipeFetchError("That page returned no content");
  }

  const decoder = decoderFor(response.headers.get("content-type"));
  let received = 0;
  let html = "";
  for (;;) {
    let chunk: Awaited<ReturnType<typeof reader.read>>;
    try {
      chunk = await reader.read();
    } catch {
      // The fetch deadline aborts a body that is still trickling in.
      throw new RecipeFetchError("That page took too long to import");
    }
    const { done, value } = chunk;
    if (done) break;
    received += value.byteLength;
    if (received > MAX_BODY_BYTES) {
      void reader.cancel();
      throw new RecipeFetchError("That page is too large to import (2MB cap)");
    }
    html += decoder.decode(value, { stream: true });
  }
  html += decoder.decode();
  return html;
};

export type FetchedPage = {
  html: string;
  /** Final URL after redirects — stored on the draft as provenance. */
  finalUrl: string;
};

export const fetchRecipeHtml = async (rawUrl: string): Promise<FetchedPage> => {
  let url = validateRecipeUrl(rawUrl);
  const deadline = Date.now() + TIMEOUT_MS;

  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    const remaining = deadline - Date.now();
    if (remaining <= 0) {
      throw new RecipeFetchError("That page took too long to import");
    }

    await assertPublicHost(url);

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), remaining);
    let response: Response;
    try {
      response = await fetch(url, {
        dispatcher: pinnedAgent,
        redirect: "manual",
        signal: controller.signal,
        headers: {
          // Be explicit about what we accept: HTML only, no assets.
          accept: "text/html,application/xhtml+xml",
          "user-agent": "itsallfood/1.0 (+recipe import)",
        },
      });
    } catch (error) {
      clearTimeout(timer);
      if (error instanceof Error && error.name === "AbortError") {
        throw new RecipeFetchError("That page took too long to import");
      }
      // The pinned lookup's refusal arrives wrapped as fetch's `cause`.
      if (error instanceof Error && error.cause instanceof RecipeFetchError) {
        throw error.cause;
      }
      throw new RecipeFetchError("Could not fetch that page");
    }
    // On success the timer keeps running until the body is read below: the
    // deadline covers the whole download, so a slow-drip body can't hold the
    // request open past it.

    if (
      [301, 302, 303, 307, 308].includes(response.status) &&
      response.headers.get("location")
    ) {
      if (hop === MAX_REDIRECTS) {
        throw new RecipeFetchError("Too many redirects");
      }
      const location = response.headers.get("location") as string;
      url = validateRecipeUrl(location, url.toString());
      void response.body?.cancel();
      clearTimeout(timer);
      continue;
    }

    if (!response.ok) {
      throw new RecipeFetchError(
        `That page returned status ${response.status}`,
        502,
      );
    }

    const contentType = response.headers.get("content-type") ?? "";
    if (!contentType.toLowerCase().startsWith("text/html")) {
      throw new RecipeFetchError("That page is not an HTML page", 415);
    }

    try {
      return {
        html: await readBodyWithCap(response),
        finalUrl: url.toString(),
      };
    } finally {
      clearTimeout(timer);
    }
  }

  throw new RecipeFetchError("Too many redirects");
};
