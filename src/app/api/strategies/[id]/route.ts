import { NextRequest } from "next/server";
import { agentOwner, cookieName, loadReport, browserOwner } from "@/lib/strategies/store";
import { googleCustomerCookie } from "@/lib/strategies/google-account";
import { csv } from "@/lib/strategies/engine";
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const auth = req.headers.get("authorization");
  const owner = auth ? await agentOwner(auth) : await browserOwner(req.cookies.get(googleCustomerCookie)?.value,req.cookies.get(cookieName)?.value);
  const row = await loadReport(id, owner ?? null);
  const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
  if (!row) return new Response(null, { status: 404, headers });
  const { report, metrics, robustness, digest } = row;
  if (req.nextUrl.searchParams.has("preview")) {
    const curve = report.curve;
    return Response.json(curve, { headers });
  }
  if (req.nextUrl.searchParams.has("csv"))
    return new Response(csv(report.trades), {
      headers: {
        ...headers,
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="trades-' + id + '.csv"',
      },
    });
  return Response.json(
    {
      spec: report.spec,
      engine: report.engine,
      model: report.model,
      digest,
      metrics,
      robustness,
      costs: report.costs,
    },
    { headers },
  );
}
