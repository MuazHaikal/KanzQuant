import { redirect } from "next/navigation";
export default async function LegacyReport({ params }: { params: Promise<{ id: string }> }) {
  redirect("/strategies/report/" + encodeURIComponent((await params).id));
}
