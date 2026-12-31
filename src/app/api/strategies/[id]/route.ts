import { NextRequest } from "next/server";
import { agentOwner, cookieName, db, browserOwner, uuid } from "@/lib/strategies/store";
import { googleCustomerCookie } from "@/lib/strategies/google-account";
import { csv } from "@/lib/strategies/engine";
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const auth = req.headers.get("authorization");
  const owner = auth ? await agentOwner(auth) : await browserOwner(req.cookies.get(googleCustomerCookie)?.value,req.cookies.get(cookieName)?.value);
  const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
  if (!owner || !uuid(id)) return new Response(null, { status: 404, headers });
  const preview = req.nextUrl.searchParams.has("preview");
  const download = !preview && req.nextUrl.searchParams.has("csv");
  const summary = !preview && !download;
  const [row] = await db()`select
    case when ${preview}::boolean then j.report->'curve' end as curve,
    case when ${download}::boolean then j.report->'trades' end as trades,
    case when ${summary}::boolean then j.report->'spec' end as spec,
    case when ${summary}::boolean then j.report->'engine' end as engine,
    case when ${summary}::boolean then j.report->'model' end as model,
    case when ${summary}::boolean then j.report->'costs' end as costs,
    case when ${summary}::boolean then j.metrics end as metrics,
    case when ${summary}::boolean then j.robustness end as robustness,
    case when ${summary}::boolean then d.digest end as digest
    from strategy.jobs j join strategy.datasets d on d.id=j.dataset
    where j.id=${id} and j.owner=${owner} and j.status='completed'`;
  if (!row) return new Response(null, { status: 404, headers });
  const { spec, engine, model, metrics, robustness, digest, costs } = row;
  if (preview) return Response.json(row.curve, { headers });
  if (download)
    return new Response(csv(row.trades), {
      headers: {
        ...headers,
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="trades-' + id + '.csv"',
      },
    });
  return Response.json(
    {
      spec,
      engine,
      model,
      digest,
      metrics,
      robustness,
      costs,
    },
    { headers },
  );
}
