// Public pseudonyms only: never derive from an email, account ID or prompt.
export function normalizeContributorName(raw: unknown): string | null {
  if (typeof raw !== "string" || raw.length > 64) return null;
  const name = raw.trim().toLowerCase();
  if (!/^[a-z0-9_]{3,24}$/.test(name) || /^(anonymous|admin|administrator|kanzquant|support|system|moderator)$/.test(name)) return null;
  return name;
}
