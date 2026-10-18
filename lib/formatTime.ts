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

export function formatShortDate(iso: string): string {
  return new Date(iso).toLocaleDateString();
}