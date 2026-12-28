import { resource } from "@/lib/strategies/mcp-auth";
import { Workspace } from "../research/workspace";

export default function ChatLayout({ children }: { children: React.ReactNode }) {
  return <><Workspace serverUrl={resource} />{children}</>;
}
