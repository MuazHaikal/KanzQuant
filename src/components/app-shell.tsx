"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Appearance } from "./appearance";
import { ResearchHelp } from "./research-journey";
import { ResearchNavigation, ResearchFooter } from "./research-navigation";
import { GlobalSearch, type SearchItem } from "./global-search";

export function AppShell({ children, dataMode, searchItems }: {
  children: React.ReactNode; dataMode: "demo" | "database"; searchItems: SearchItem[];
}) {
  const path = usePathname(), composition = path === "/" || path === "/chart" || path.startsWith("/research/forecast");
  return <div className={`shell canonical-shell canonical-migration-shell research-site ${composition ? "composition-shell" : ""}`}>
    <a className="workspace-skip-link" href="#workspace-main">Skip to research</a>
    <header className="topbar" id="workspace-top">
      <Link className="brand" href="/">KanzQuant</Link>
      <GlobalSearch items={searchItems} placeholder="Search research…"/>
      <ResearchHelp/>
      <Appearance/>
    </header>
    <ResearchNavigation/>
    <main className="main" id="workspace-main" tabIndex={-1}>
      {dataMode === "demo" && <p className="research-demo-status"><span className="status-dot"/>DEMO FEED · EXPLICIT MODE</p>}
      {children}
    </main>
    <ResearchFooter/>
  </div>;
}
