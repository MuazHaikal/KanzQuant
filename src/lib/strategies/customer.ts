import { db, hash, ownerOf } from "./store.ts";
import { sandboxAccessEnabled } from "./access-policy.ts";

export const customerCookie = process.env.VERCEL ? "__Host-kq-customer" : "kq-customer";
export function pilotOrigin() {
  if (!sandboxAccessEnabled() || !process.env.KQ_PILOT_ORIGIN) return null;
  let url: URL;
  try { url = new URL(process.env.KQ_PILOT_ORIGIN); } catch { return null; }
  if (url.origin !== process.env.KQ_PILOT_ORIGIN) return null;
  if (url.protocol === "https:" || (url.protocol === "http:" && url.hostname === "localhost")) return url;
  return null;
}

export async function customerOwner(session?: string) {
  if (!sandboxAccessEnabled() || !session || !/^[a-f0-9]{64}$/.test(session)) return null;
  const [row] = await db()`select owner from strategy.customer_sessions where digest=${hash(session)} and expires_at>now()`;
  return typeof row?.owner === "string" ? row.owner : null;
}

export async function browserOwner(session?: string, legacy?: string) {
  return (await customerOwner(session)) ?? ownerOf(legacy);
}
