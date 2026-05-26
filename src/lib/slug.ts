/** URL-safe slug from a title, with a short suffix to keep it unique. */
export function makeSlug(title: string, suffix?: string): string {
  const base = title
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  const tail = (suffix ?? Math.random().toString(36).slice(2, 8)).toLowerCase();
  return base ? `${base}-${tail}` : tail;
}
