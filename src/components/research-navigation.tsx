"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { isPrimaryActive, navigationGroups, primaryNavigation } from "@/lib/site-navigation";

export function ResearchNavigation() {
  const path = usePathname();
  return <nav className="primary-research-nav" aria-label="Primary research">
    {primaryNavigation.map(({ label, href }) => <Link key={href} href={href}
      aria-current={path === href ? "page" : isPrimaryActive(path, href) ? "location" : undefined}>
      {label}
    </Link>)}
  </nav>;
}

export function ResearchFooter() {
  const path = usePathname();
  const report = path.match(/^\/strategies\/report\/([a-f0-9-]{36})$/i);
  return <footer className="research-footer">
    <nav aria-label="All research and tools">
      {navigationGroups.map(group => <section key={group.label}>
        <h2>{group.label}</h2>
        <ul>{group.links.map(({ label, href }) => <li key={href}>
          <Link href={href} prefetch={false} aria-current={path === href ? "page" : undefined}>{label}</Link>
        </li>)}{group.label === "KanzQuant" && <li><Link prefetch={false} href={report ? path + "/methodology" : "/strategies/methodology"}>Strategy Methodology</Link></li>}</ul>
      </section>)}
    </nav>
  </footer>;
}
