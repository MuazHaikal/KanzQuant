"""Validate private research and publish validated snapshots to Neon."""
import argparse
import hashlib
import json
import re
from datetime import date, datetime
from pathlib import Path
from urllib.parse import urlsplit
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parents[1]
COMPONENTS = frozenset(("intangible_assets", "switching_costs", "network_effects", "cost_advantage", "efficient_scale"))
PRIVATE_TEXT = re.compile(r"shariah|sharia|halal|haram|zoya|musaffa|islamicly|sharlife|aaoifi", re.I)
AGGREGATE_FIELDS = {"total", "total_score", "overall", "overall_score", "overall_rank", "rank", "composite", "composite_score", "moat_rating"}
EXCHANGES = {
    "NASDAQ": {"NASDAQ", "NASDAQGS", "NASDAQGM", "NASDAQCM", "NMS", "NGM", "NCM", "NASDAQ STOCK MARKET", "THE NASDAQ STOCK MARKET LLC"},
    "NYSE": {"NYSE", "NYQ", "NEW YORK STOCK EXCHANGE", "NEW YORK STOCK EXCHANGE LLC"},
}


def require(condition, message):
    if not condition:
        raise ValueError(message)


def checked_day(value):
    day = date.fromisoformat(value)
    require(day.isoformat() == value, "Expected ISO calendar date")
    return day


def public_text(value):
    require(isinstance(value, str) and value.strip() and not PRIVATE_TEXT.search(value),
            "Missing public evidence or prohibited private wording")
    return value.strip()


def public_source(source, review_day):
    url = urlsplit(public_text(source["url"]))
    require(url.scheme == "https" and url.hostname and not url.username and not url.password, "Invalid public source URL")
    require(checked_day(source["checked_at"]) <= review_day, "Future-dated source check")
    require(source.get("kind") in ("issuer", "independent"), "Classify each source as issuer or independent")
    if source.get("published_on"):
        require(checked_day(source["published_on"]) <= review_day, "Source was published after the review")
    return {
        "title": public_text(source["title"]), "url": url.geturl(),
        "period": public_text(source["reporting_period_or_publication"]),
        "section": public_text(source["section_or_evidence"]), "checkedOn": source["checked_at"],
        "kind": source["kind"],
    }


def verified_keys(path, day):
    audit = json.loads(path.read_text(encoding="utf-8"))
    return {
        (r["ticker"], r["exchange"]) for r in audit["records"]
        if r["observed_classification"] == "positive" and r.get("status") == "verified"
        and r.get("provider") and r.get("url") and r.get("classification_as_of")
        and r["checked_at"] == day.isoformat()
    }


def validate(path, audit_path, today, scope=None):
    raw = path.read_bytes()
    candidate = json.loads(raw)
    require(not AGGREGATE_FIELDS.intersection(candidate), "Aggregate scores and rankings are prohibited")
    require(candidate["schema_version"] == "1.0", "Unsupported candidate schema")
    require(re.fullmatch(r"\d+(\.\d+)+", candidate["methodology_version"]), "Invalid methodology version")
    review = checked_day(candidate["research_as_of"])
    require(review <= today, "Future-dated candidate")
    eligible = verified_keys(audit_path, review)
    assessed = set()
    output = []
    for row in candidate["stocks"]:
        require(not AGGREGATE_FIELDS.intersection(row), "Aggregate scores and rankings are prohibited")
        ticker, exchange = row["ticker"], row["exchange"]
        key = (ticker, exchange)
        require(re.fullmatch(r"[A-Z0-9.\-]{1,12}", ticker) and exchange in EXCHANGES and row["market"] == "US",
                "Only supported US listings can be reviewed")
        require(row.get("security_type") in ("common", "adr", "foreign_common"), f"{ticker} needs an eligible security type")
        require(ticker not in assessed, f"Duplicate ticker: {ticker}")
        row_review = checked_day(row["research_as_of"])
        if scope is None or ticker in scope:
            require(key in eligible, f"{ticker} lacks a current positive listing verification")
            require(row_review == review, f"{ticker} has an inconsistent candidate date or state")
        else:
            require(row_review <= review, f"{ticker} has a future review date")
        assessed.add(ticker)
        require(set(row["components"]) == COMPONENTS, f"{ticker} needs exactly five independent components")
        components, reasons = {}, {}
        for component, evidence in row["components"].items():
            score = evidence["score"]
            require(score is None or type(score) is int and 1 <= score <= 5, f"{ticker} has an invalid score")
            confidence = evidence["confidence"]
            references = evidence["source_ids"]
            require(confidence in ("low", "medium", "high"), f"{ticker} has invalid confidence")
            require(isinstance(references, list) and len(set(references)) == len(references),
                    f"{ticker} has invalid source references")
            require(score is None or references and confidence != "low", f"{ticker} scored component needs stronger evidence")
            sources = [public_source(candidate["sources"][source], row_review) for source in references]
            if score is not None:
                require({source["kind"] for source in sources} == {"issuer", "independent"},
                        f"{ticker} {component} needs issuer evidence and independent corroboration")
            if score == 5:
                require(confidence == "high" and len(references) >= 2, f"{ticker} exceptional score needs corroboration")
            components[component] = {
                "score": score,
                "rationale": public_text(evidence["rationale"]),
                "limitation": public_text(evidence["counterargument_or_gap"]),
                "confidence": confidence,
                "sources": sources,
            }
            reasons[component] = evidence.get("change_reason")
        registration = row.get("canonical_registration")
        if registration is not None:
            public_text(row["company"])
            require(re.fullmatch(r"[A-Z]{2}", registration["country"]) and re.fullmatch(r"\d{10}", registration["cik"]),
                    f"{ticker} has invalid canonical registration")
            public_source(candidate["sources"][registration["source_id"]], review)
            registration = (row["company"], registration["country"], registration["cik"])
        output.append((ticker, exchange, components, reasons, registration, row_review))
    require(scope is None or scope <= assessed, "The candidate is missing a ticker in the named scope")
    require(output, "Refusing to publish an empty candidate. Withdraw explicitly if needed.")
    return hashlib.sha256(raw).hexdigest(), review, candidate["methodology_version"], output


def carried_assessments(cur, snapshot, release_day, rows, scope):
    cur.execute("""SELECT i.symbol, a.instrument_id, a.exchange, a.components,
                   coalesce(a.reviewed_on, s.research_date), coalesce(a.published_on, %s::date)
                   FROM moat.assessments a JOIN moat.snapshots s ON s.id = a.snapshot_id
                   JOIN public.instruments i ON i.id = a.instrument_id
                   WHERE a.snapshot_id = %s""", (release_day, snapshot))
    current = {row[0]: row[1:] for row in cur.fetchall()}
    existing_listings = {(ticker, record[1]) for ticker, record in current.items()}
    candidate_listings = {(ticker, exchange) for ticker, exchange, *_ in rows}
    require(existing_listings <= candidate_listings,
            "A scoped release cannot remove or change an existing listing")
    require(all(ticker in scope for ticker, _ in candidate_listings - existing_listings),
            "A scoped release can only add named listings")
    for ticker, _, components, _, _, reviewed in rows:
        if ticker in scope:
            continue
        _, _, prior, prior_review, _ = current[ticker]
        comparable = {key: {k: v for k, v in evidence.items() if k not in ("lastChangedOn", "changeReason")}
                      for key, evidence in prior.items()}
        require(reviewed == prior_review and components == comparable,
                f"{ticker} differs from its carried-forward assessment")
    return current


def release(conn, digest, review, methodology, rows, dry_run, base_digest=None, scope=None):
    from psycopg.types.json import Jsonb

    with conn.cursor() as cur:
        cur.execute("LOCK TABLE moat.releases IN SHARE ROW EXCLUSIVE MODE")
        cur.execute("SELECT id FROM moat.snapshots WHERE candidate_digest = %s", (digest,))
        if existing := cur.fetchone():
            print(f"Snapshot {existing[0]} already imported. Use rollback for a deliberate restoration.")
            return
        current = {}
        if base_digest:
            cur.execute("""SELECT s.candidate_digest, s.id, (r.released_at AT TIME ZONE 'Asia/Kuala_Lumpur')::date
                        FROM moat.releases r LEFT JOIN moat.snapshots s ON s.id = r.snapshot_id
                        ORDER BY r.id DESC LIMIT 1""")
            baseline = cur.fetchone()
            require(baseline and baseline[0] == base_digest, "Current release differs from the pinned baseline")
            if scope is not None:
                current = carried_assessments(cur, baseline[1], baseline[2], rows, scope)
        cur.execute("SELECT max(research_date) FROM moat.snapshots")
        latest = cur.fetchone()[0]
        require(latest is None or review >= latest, "Historical snapshots cannot be backfilled")
        if not dry_run:
            cur.execute("""INSERT INTO moat.snapshots(research_date,methodology_version,candidate_digest,validation_reference)
                        VALUES (%s,%s,%s,%s) RETURNING id""", (review, methodology, digest, "automatic validation v1"))
            snapshot = cur.fetchone()[0]

        cur.execute("""SELECT i.symbol FROM moat.releases r JOIN moat.assessments a ON a.snapshot_id = r.snapshot_id
                    JOIN public.instruments i ON i.id = a.instrument_id
                    WHERE r.id = (SELECT max(id) FROM moat.releases)""")
        removed = {ticker for (ticker,) in cur.fetchall()} - {ticker for ticker, *_ in rows}
        for ticker in sorted(removed):
            print(f"{ticker}: removed from current coverage")

        for ticker, exchange, components, reasons, registration, _ in rows:
            if scope is not None and ticker not in scope:
                instrument_id, _, carried, reviewed_on, published_on = current[ticker]
                if not dry_run:
                    cur.execute("""INSERT INTO moat.assessments
                        (snapshot_id,instrument_id,exchange,components,reviewed_on,published_on)
                        VALUES (%s,%s,%s,%s,%s,%s)""",
                        (snapshot, instrument_id, exchange, Jsonb(carried), reviewed_on, published_on))
                continue
            cur.execute("""SELECT id, exchange FROM public.instruments
                        WHERE symbol = %s AND active AND asset_type = 'EQUITY' AND currency = 'USD'""", (ticker,))
            instrument = cur.fetchone()
            if instrument is None and registration:
                name, country, cik = registration
                cur.execute("SELECT asset_class FROM public.assets WHERE symbol = %s", (ticker,))
                existing_asset = cur.fetchone()
                require(existing_asset is None or existing_asset[0] == "Equity", f"{ticker} conflicts with an existing asset")
                cur.execute("SELECT 1 FROM public.instruments WHERE symbol = %s", (ticker,))
                require(cur.fetchone() is None, f"{ticker} conflicts with an existing instrument")
                print(f"{ticker}: register canonical equity")
                if dry_run:
                    continue
                cur.execute("""INSERT INTO public.assets(symbol,name,asset_class,provider)
                            VALUES (%s,%s,'Equity','SEC') ON CONFLICT(symbol) DO NOTHING""", (ticker,name))
                cur.execute("""INSERT INTO public.instruments(id,symbol,name,asset_type,exchange,currency,country,provider_ids,universe_date)
                            SELECT id,symbol,name,'EQUITY',%s,'USD',%s,jsonb_build_object('cik',%s::text),%s
                            FROM public.assets WHERE symbol = %s AND asset_class = 'Equity' RETURNING id,exchange""",
                            (exchange,country,cik,review,ticker))
                instrument = cur.fetchone()
            require(instrument is not None and (instrument[1] or "").upper() in EXCHANGES[exchange],
                    f"{ticker} does not match the listed canonical instrument")
            if scope is None or ticker not in current:
                cur.execute("""SELECT components FROM moat.assessments a JOIN moat.snapshots s ON s.id = a.snapshot_id
                            WHERE a.instrument_id = %s AND a.exchange = %s
                            ORDER BY s.research_date DESC, s.id DESC LIMIT 1""", (instrument[0], exchange))
                previous = cur.fetchone()
            else:
                previous = (current[ticker][2],)
            for key, evidence in components.items():
                prior = previous[0][key] if previous else None
                if prior and prior["score"] != evidence["score"]:
                    require(isinstance(reasons[key], str) and reasons[key].strip(), f"{ticker} {key} requires a change reason")
                    evidence["changeReason"] = public_text(reasons[key])
                    print(f"{ticker} {key}: {prior['score']} -> {evidence['score']} | {evidence['changeReason']}")
                elif prior and "changeReason" in prior:
                    evidence["changeReason"] = prior["changeReason"]
                if prior is None:
                    print(f"{ticker} {key}: initial {evidence['score']}")
                evidence["lastChangedOn"] = prior["lastChangedOn"] if prior and prior["score"] == evidence["score"] else review.isoformat()
            if not dry_run:
                cur.execute("""INSERT INTO moat.assessments(snapshot_id,instrument_id,exchange,components)
                            VALUES (%s,%s,%s,%s)""", (snapshot, instrument[0], exchange, Jsonb(components)))
        if not dry_run:
            cur.execute("INSERT INTO moat.releases(snapshot_id) VALUES (%s)", (snapshot,))
            print(f"Released snapshot {snapshot}")


def restore(conn, snapshot, audit, today):
    with conn.cursor() as cur:
        cur.execute("LOCK TABLE moat.releases IN SHARE ROW EXCLUSIVE MODE")
        if snapshot is not None:
            cur.execute("SELECT 1 FROM moat.releases WHERE snapshot_id = %s", (snapshot,))
            require(cur.fetchone(), "Snapshot has never been released")
            cur.execute("""SELECT i.symbol, a.exchange, i.active, i.exchange FROM moat.assessments a
                        JOIN public.instruments i ON i.id = a.instrument_id WHERE a.snapshot_id = %s""", (snapshot,))
            eligible = verified_keys(audit, today)
            require(all(active and (symbol, exchange) in eligible and (listing or "").upper() in EXCHANGES[exchange]
                        for symbol, exchange, active, listing in cur.fetchall()),
                    "Restoring historical coverage requires current eligibility verification")
        cur.execute("INSERT INTO moat.releases(snapshot_id) VALUES (%s)", (snapshot,))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=("migrate", "validate", "dry-run", "publish", "rollback", "withdraw"))
    parser.add_argument("--candidate", type=Path)
    parser.add_argument("--audit", type=Path)
    parser.add_argument("--snapshot", type=int)
    parser.add_argument("--base-digest", help="Require this current release digest for a dry run or publication")
    parser.add_argument("--scope", nargs="+", help="Only assess these tickers and carry the other records forward")
    args = parser.parse_args()
    scope = set(args.scope) if args.scope else None
    today = datetime.now(ZoneInfo("Asia/Kuala_Lumpur")).date()

    if scope is not None:
        require(len(scope) == len(args.scope) and args.action in ("validate", "dry-run", "publish") and
                (args.action == "validate" or args.base_digest), "Scoped publication needs unique tickers and a pinned baseline")
    if args.base_digest:
        require(args.action in ("dry-run", "publish") and re.fullmatch(r"[0-9a-f]{64}", args.base_digest),
                "A pinned baseline must be a SHA-256 digest for a dry run or publication")
    if args.action in ("validate", "dry-run", "publish"):
        require(args.candidate and args.audit, "A private candidate and audit are required")
        digest, review, methodology, rows = validate(args.candidate, args.audit, today, scope)
        print(f"Validated {len(rows)} US listings for {review}. Candidate SHA-256 {digest}.")
        if args.action == "validate":
            return
        if args.action == "publish":
            require(verified_keys(args.audit, today) >= {(ticker, exchange) for ticker, exchange, *_ in rows
                                                          if scope is None or ticker in scope},
                    "Public coverage requires a fresh eligibility check on release day")
    if args.action == "rollback":
        require(args.snapshot and args.audit, "Restoration requires a previous snapshot and a fresh private audit")

    import os
    import psycopg

    with psycopg.connect(os.environ["DATABASE_URL"]) as conn:
        if args.action == "migrate":
            conn.execute((ROOT / "migrations/003_economic_moat.sql").read_text(encoding="utf-8"), prepare=False)
            conn.execute((ROOT / "migrations/004_moat_assessment_dates.sql").read_text(encoding="utf-8"), prepare=False)
        elif args.action in ("rollback", "withdraw"):
            restore(conn, args.snapshot if args.action == "rollback" else None, args.audit, today)
        else:
            release(conn, digest, review, methodology, rows, args.action == "dry-run", args.base_digest, scope)
            if args.action == "dry-run":
                conn.rollback()


if __name__ == "__main__":
    try:
        main()
    except (ValueError, KeyError, TypeError) as error:
        raise SystemExit(f"Moat validation failed: {error}") from None
