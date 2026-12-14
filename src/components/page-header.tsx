import type { ReactNode } from "react";
import { formatDataUpdate, latestDataUpdate } from "@/lib/data-update";

export function PageHeader({ title, updatedAt }: { title: ReactNode; updatedAt?: string | null }) {
  const timestamp = latestDataUpdate([updatedAt]);
  const date = formatDataUpdate(timestamp);
  return (
    <div className="workspace-page-header">
      <h1 className="page-title">{title}</h1>
      <p className="workspace-page-update">
        Updated as at: {date && timestamp ? <time dateTime={timestamp}>{date}</time> : "—"}
      </p>
    </div>
  );
}
