import type { TranslationDictionary } from "../i18n";

export function formatTime(minutes: number | null | undefined): string {
  if (!minutes || minutes < 1) return "";
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h${m}m`;
}

export function formatTotalTime(
  prep: number | null | undefined,
  cook: number | null | undefined,
): string {
  const total = (prep ?? 0) + (cook ?? 0);
  return formatTime(total);
}

export function formatShortDate(iso: string, locale: string): string {
  return new Date(iso).toLocaleDateString(locale);
}

type RelativeTimeTokens = TranslationDictionary["time"];

// Compact relative-age token for "seen 3d"-style labels, in the app language
// (tokens come from the dictionary's `time` block).
export function formatRelativeShort(
  iso: string,
  tokens: RelativeTimeTokens,
): string {
  const time = new Date(iso).getTime();
  if (Number.isNaN(time)) return "";
  const seconds = Math.floor((Date.now() - time) / 1000);
  const fill = (template: string, n: number) =>
    template.replace("{n}", String(n));

  if (seconds < 60) return tokens.now;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return fill(tokens.minutes, minutes);
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return fill(tokens.hours, hours);
  const days = Math.floor(hours / 24);
  if (days < 7) return fill(tokens.days, days);
  const weeks = Math.floor(days / 7);
  if (weeks < 5) return fill(tokens.weeks, weeks);
  // Calendar-ish months (30d blocks); a tiny remainder still reads "6mo".
  const months = Math.floor(days / 30);
  if (months < 12) {
    return fill(months === 1 ? tokens.monthOne : tokens.monthOther, months);
  }
  const years = Math.floor(days / 365);
  return fill(years === 1 ? tokens.yearOne : tokens.yearOther, years);
}
