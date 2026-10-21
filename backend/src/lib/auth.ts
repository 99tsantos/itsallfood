import { createRemoteJWKSet, jwtVerify } from "jose";

type AuthConfig = {
  jwtSecret: string | null;
  issuer: string;
  /** Only accept the algorithm the configured signing method actually uses,
   * so a project that rotates keys fails loudly instead of accepting a stray
   * token. */
  algorithms: string[];
  jwksUrl: URL;
};

// Read env lazily so import order cannot break startup (server.ts calls
// assertAuthConfig() explicitly at boot instead).
let config: AuthConfig | null = null;

const getConfig = (): AuthConfig => {
  if (config) {
    return config;
  }

  const rawSupabaseUrl = process.env.SUPABASE_URL?.trim() ?? "";
  if (!rawSupabaseUrl) {
    throw new Error(
      "SUPABASE_URL is required to verify access tokens (set it for local dev too)",
    );
  }

  let supabaseUrl: string;
  try {
    supabaseUrl = new URL(rawSupabaseUrl).origin;
  } catch {
    throw new Error(`SUPABASE_URL is not a valid URL: ${rawSupabaseUrl}`);
  }

  const jwtSecret = process.env.SUPABASE_JWT_SECRET?.trim() || null;

  config = {
    jwtSecret,
    issuer: `${supabaseUrl}/auth/v1`,
    algorithms: jwtSecret ? ["HS256"] : ["ES256", "RS256"],
    jwksUrl: new URL(`${supabaseUrl}/auth/v1/.well-known/jwks.json`),
  };
  return config;
};

// Fails at boot when SUPABASE_URL is misconfigured, without an import-order
// dependency on dotenv.
export function assertAuthConfig(): void {
  getConfig();
}

let jwks: ReturnType<typeof createRemoteJWKSet> | null = null;

const getJwks = () => {
  if (!jwks) {
    jwks = createRemoteJWKSet(getConfig().jwksUrl);
  }
  return jwks;
};

export class AuthInfrastructureError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "AuthInfrastructureError";
  }
}

// Codes that mean the token itself failed validation (bad signature, expired
// claims, unsupported algorithm). Everything else - in practice failed JWKS
// fetches and other network problems - is a temporary infrastructure failure,
// not a bad session, and must not sign users out.
const tokenErrorCodes = new Set([
  "ERR_JWS_INVALID",
  "ERR_JWS_SIGNATURE_VERIFICATION_FAILED",
  "ERR_JWT_INVALID",
  "ERR_JWT_EXPIRED",
  "ERR_JWT_CLAIM_VALIDATION_FAILED",
  "ERR_JOSE_ALG_NOT_ALLOWED",
  "ERR_JOSE_NOT_SUPPORTED",
]);

export async function verifyAccessToken(token: string): Promise<string> {
  const { issuer, jwtSecret, algorithms } = getConfig();
  let payload: Awaited<ReturnType<typeof jwtVerify>>["payload"];
  try {
    payload = jwtSecret
      ? (
          await jwtVerify(token, new TextEncoder().encode(jwtSecret), {
            issuer,
            audience: "authenticated",
            algorithms,
          })
        ).payload
      : (
          await jwtVerify(token, getJwks(), {
            issuer,
            audience: "authenticated",
            algorithms,
          })
        ).payload;
  } catch (error) {
    const code =
      error instanceof Error && "code" in error
        ? (error as { code?: unknown }).code
        : null;
    if (typeof code === "string" && tokenErrorCodes.has(code)) {
      throw error;
    }
    throw new AuthInfrastructureError("Could not verify the access token", {
      cause: error,
    });
  }

  const userId = payload.sub;
  if (!userId) {
    throw new Error("Access token is missing a subject");
  }

  return userId;
}

declare module "fastify" {
  interface FastifyRequest {
    userId: string;
  }
}
