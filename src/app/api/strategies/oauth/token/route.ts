import { exchangeCode, digest, noStore, scope, publicationAccessToken } from "@/lib/strategies/mcp-auth";
import { db, token } from "@/lib/strategies/store";
const reply = (data: object, status = 200) => Response.json(data, { status, headers: { ...noStore, Pragma: "no-cache" } });
export async function POST(req: Request) {
  if (!req.headers.get("content-type")?.startsWith("application/x-www-form-urlencoded") || Number(req.headers.get("content-length")) > 8000)
    return reply({ error: "invalid_request" }, 400);
  const body = await req.text();
  if (body.length > 8000) return reply({ error: "invalid_request" }, 400);
  const code = exchangeCode(new URLSearchParams(body));
  if (!code) return reply({ error: "invalid_grant" }, 400);
  try {
    const access = publicationAccessToken(code, token());
    // A single conditional update consumes the one-use code and binds an opaque token to this workspace.
    const [saved] = await db()`update strategy.owners set agent_hash=${digest(access)},agent_until=now()+interval '24 hours' where agent_hash=${digest(code)} and agent_until>now() returning id`;
    if (!saved) return reply({ error: "invalid_grant" }, 400);
    return reply({ access_token: access, token_type: "Bearer", scope, expires_in: 86400 });
  } catch { return reply({ error: "temporarily_unavailable" }, 503); }
}
