"""Validate and resume private Economic Moat research in ordered batches."""
import argparse
import hashlib
import json
import os
from datetime import datetime
from pathlib import Path
from tempfile import NamedTemporaryFile
from zoneinfo import ZoneInfo

from economic_moat import require, validate


def parse(path):
    return json.loads(path.read_bytes())


def store(path, payload):
    with NamedTemporaryFile(dir=path.parent, delete=False) as pending:
        temporary = Path(pending.name)
        pending.write(payload)
    try:
        os.replace(temporary, path)
    finally:
        if temporary.exists():
            temporary.unlink()


def ticker_list(candidate):
    return [row["ticker"] for row in candidate["stocks"]]


def verify_research(candidate):
    for row in candidate["stocks"]:
        for component, evidence in row["components"].items():
            references = [candidate["sources"][key] for key in evidence["source_ids"]]
            require({source["kind"] for source in references} == {"issuer", "independent"},
                    f"{row['ticker']} {component} needs evidence from both perspectives, including gaps")


def completed(directory, groups):
    previous = []
    missing = False
    for index, group in enumerate(groups, 1):
        path = directory / f"batch-{index:02d}.json"
        if not path.exists():
            missing = True
            continue
        require(not missing, f"Batch {index} exists after an unfinished batch")
        payload = parse(path)
        require(hashlib.sha256(path.with_name(f"batch-{index:02d}.candidate.json").read_bytes()).hexdigest() ==
                payload["digest"], f"Batch {index} candidate differs from its checkpoint")
        require(ticker_list(payload["candidate"]) == group and payload["candidate"] ==
                parse(path.with_name(f"batch-{index:02d}.candidate.json")), f"Batch {index} does not match the plan")
        previous.append(payload["candidate"])
    return previous


def main():
    command = argparse.ArgumentParser(description=__doc__)
    command.add_argument("action", choices=("status", "checkpoint", "assemble"))
    command.add_argument("directory", type=Path)
    command.add_argument("--baseline", type=Path, required=True)
    command.add_argument("--audit", type=Path)
    command.add_argument("--candidate", type=Path)
    command.add_argument("--output", type=Path)
    args = command.parse_args()
    today = datetime.now(ZoneInfo("Asia/Kuala_Lumpur")).date()
    baseline = parse(args.baseline)
    plan = parse(args.directory / "plan.json")
    require(plan["baseline_digest"] == hashlib.sha256(args.baseline.read_bytes()).hexdigest(),
            "The baseline differs from the pinned production export")
    groups = plan["batches"]
    withheld = plan.get("withheld", {})
    roster = set(ticker_list(baseline))
    require(isinstance(withheld, dict) and set(withheld) <= roster and
            all(isinstance(reason, str) and reason.strip() for reason in withheld.values()),
            "Withheld listings need a ticker from the baseline and a private reason")
    require(groups and all(1 <= len(group) <= 5 for group in groups) and
            [ticker for group in groups for ticker in group] == sorted(roster - withheld.keys()),
            "The plan must cover the eligible baseline in ticker order, with at most five companies per batch")
    previous = completed(args.directory, groups)
    if args.action == "status":
        print(f"{len(previous)}/{len(groups)} checkpoints complete")
        if len(previous) < len(groups):
            print("Next: " + ", ".join(groups[len(previous)]))
    elif args.action == "checkpoint":
        require(args.candidate and args.audit and len(previous) < len(groups),
                "A batch candidate, same-day audit and unfinished batch are required")
        candidate = parse(args.candidate)
        number = len(previous) + 1
        require(ticker_list(candidate) == groups[number - 1], f"Expected batch {number} in plan order")
        verify_research(candidate)
        digest, review, methodology, _ = validate(args.candidate, args.audit, today)
        require(methodology == baseline["methodology_version"], "Batch methodology differs from the pinned baseline")
        payload = args.candidate.read_bytes()
        require(digest == hashlib.sha256(payload).hexdigest(), "Candidate changed during validation")
        store(args.directory / f"batch-{number:02d}.candidate.json", payload)
        store(args.directory / f"batch-{number:02d}.json", json.dumps(
            {"digest": digest, "reviewed_on": review.isoformat(), "candidate": candidate},
            ensure_ascii=False, indent=2).encode("utf-8"))
        print(f"Validated and checkpointed batch {number}: {', '.join(groups[number - 1])}")
    else:
        require(args.audit and args.output and len(previous) == len(groups),
                "Complete every batch and supply a fresh release-day audit and output")
        sources = {}
        rows = []
        for batch in previous:
            for key, source in batch["sources"].items():
                require(key not in sources or sources[key] == source, f"Conflicting source ID: {key}")
                sources[key] = source
            for row in batch["stocks"]:
                rows.append({**row, "research_as_of": today.isoformat()})
        require({(r["ticker"], r["exchange"]) for r in rows} ==
                {(r["ticker"], r["exchange"]) for r in baseline["stocks"] if r["ticker"] not in withheld},
                "The combined roster differs from the eligible production baseline")
        candidate = {**baseline, "research_as_of": today.isoformat(), "stocks": rows, "sources": sources}
        with NamedTemporaryFile(dir=args.directory, suffix=".json", delete=False) as temporary:
            pending = Path(temporary.name)
        try:
            payload = (json.dumps(candidate, ensure_ascii=False, indent=2) + "\n").encode("utf-8")
            pending.write_bytes(payload)
            digest, review, _, assessed = validate(pending, args.audit, today)
            store(args.output, payload)
            print(f"Validated {len(assessed)} listings for {review}. Candidate SHA-256 {digest}.")
        finally:
            pending.unlink()


if __name__ == "__main__":
    try:
        main()
    except (ValueError, KeyError, TypeError, OSError) as error:
        raise SystemExit(f"Moat batch validation failed: {error}") from None
