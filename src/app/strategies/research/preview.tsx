import { useEffect, useState } from "react";
import { Chart } from "../[id]/chart";
import type { Point } from "@/lib/strategies/engine";
export function Preview({ id }: { id: string }) {
  const [points, setPoints] = useState<Point[]>([]);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/strategies/" + id + "?preview=1", { signal: controller.signal, cache: "no-store" })
      .then(r => r.ok ? r.json() : [])
      .then(setPoints)
      .catch(() => { /* The full report remains available. */ });
    return () => controller.abort();
  }, [id]);
  if (points.length < 2) return null;
  return <figure className="kq-preview"><Chart curve={points} compact/></figure>;
}
