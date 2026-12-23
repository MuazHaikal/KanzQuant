import "server-only";
import { neon } from "@neondatabase/serverless";
import { moatComponents, type MoatComponent, type MoatEvidence, type MoatRow } from "./moat-types";

type StoredAssessment = { ticker: string; name: string; reviewedOn: string; updatedAt: string; components: Record<MoatComponent, MoatEvidence> };
type ReleasedSnapshot = { updatedAt: string | null; assessments: StoredAssessment[] };

async function getReleasedSnapshot(): Promise<ReleasedSnapshot> {
  if (!process.env.DATABASE_URL || process.env.KANZQUANT_DATA_MODE !== "database") {
    return { updatedAt: null, assessments: [] };
  }
  const sql = neon(process.env.DATABASE_URL, { fetchOptions: { signal: AbortSignal.timeout(15000) } });
  const [snapshot] = await sql`
    WITH current_release AS (SELECT snapshot_id, released_at FROM moat.releases ORDER BY id DESC LIMIT 1)
    SELECT (r.released_at AT TIME ZONE 'Asia/Kuala_Lumpur')::date::text AS "updatedAt",
           coalesce(jsonb_agg(jsonb_build_object(
             'ticker', i.symbol, 'name', i.name, 'components', a.components,
             'reviewedOn', coalesce(a.reviewed_on, s.research_date)::text,
             'updatedAt', coalesce(a.published_on, (r.released_at AT TIME ZONE 'Asia/Kuala_Lumpur')::date)::text
           ))
             FILTER (WHERE i.id IS NOT NULL), '[]'::jsonb) AS assessments
    FROM current_release r
    JOIN moat.snapshots s ON s.id = r.snapshot_id
    LEFT JOIN moat.assessments a ON a.snapshot_id = s.id
    LEFT JOIN public.instruments i ON i.id = a.instrument_id AND i.active AND i.asset_type = 'EQUITY'
    GROUP BY r.released_at, s.id`;
  return (snapshot as ReleasedSnapshot | undefined) ?? { updatedAt: null, assessments: [] };
}

export async function getMoatOverview() {
  const snapshot = await getReleasedSnapshot();
  const rows: MoatRow[] = snapshot.assessments.map(({ ticker, components }) => ({
    ticker,
    scores: Object.fromEntries(moatComponents.map(([key]) => [key, components[key].score])) as MoatRow["scores"],
  }));
  return { rows, updatedAt: snapshot.updatedAt };
}

export async function getMoatDetails(ticker: string) {
  const snapshot = await getReleasedSnapshot();
  return snapshot.assessments.find(row => row.ticker === ticker.toUpperCase());
}
