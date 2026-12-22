import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { getMoatDetails } from "@/lib/moat-data";
import { moatComponents } from "@/lib/moat-types";
import "../../industry-overview/industry-overview.css";
import "../moat.css";

export default async function EconomicMoatDetail({ params }: { params: Promise<{ ticker: string }> }) {
  const { ticker } = await params;
  const detail = await getMoatDetails(ticker);
  if (!detail) notFound();

  return (
    <section className="moat-detail">
      <PageHeader title={`${detail.ticker} · ${detail.name}`} updatedAt={detail.updatedAt} />
      <Link href="/economic-moat">Economic Moat</Link>
      {detail.reviewedOn && <p>Reviewed on <time dateTime={detail.reviewedOn}>{detail.reviewedOn}</time></p>}
      {moatComponents.map(([key, label]) => {
        const evidence = detail.components[key];
        return (
          <section key={key}>
            <h2>{label} <span className="moat-score" data-score={evidence.score}>{evidence.score ?? "–"}</span></h2>
            <p>{evidence.rationale}</p>
            <p>{evidence.limitation}</p>
            <small>{evidence.confidence} confidence · Score history since <time dateTime={evidence.lastChangedOn}>{evidence.lastChangedOn}</time></small>
            <ul>{evidence.sources.map((source, index) => <li key={index}><a href={source.url} target="_blank" rel="noopener noreferrer">{source.title}</a> · {source.period}</li>)}</ul>
          </section>
        );
      })}
    </section>
  );
}
