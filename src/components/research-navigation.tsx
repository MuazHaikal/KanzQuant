"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { PanelLeftClose, PanelLeftOpen, ChevronRight, Menu, X } from "lucide-react";
import { NavigationIcon } from "./navigation-icon";
import "./research-navigation.css";

const sections = [
  { name: "Overview", href: "/", links: [] },
  { name: "Equities", href: "/equities", links: [["Discover", "/equities"], ["Screener", "/equities/screener"], ["Economic Moat", "/economic-moat"], ["Market Opportunity", "/market-opportunity"]] },
  { name: "Industry Overview", href: "/industry-overview", links: [] },
  { name: "Chart Explorer", href: "/chart", links: [] },
  { name: "Evidence Library", href: "/evidence", links: [] },
  { name: "Forecastability", href: "/research/forecast", links: [] },
  { name: "Factor Focus", href: "/focus/factor/growth", links: ["growth", "inflation", "rates", "credit", "liquidity", "volatility"].map(factor => [factor[0].toUpperCase() + factor.slice(1), "/focus/factor/" + factor]) },
  { name: "Historical Analogues", href: "/similarity", links: [["Similar periods", "/similarity"], ["Macro states", "/regimes"]] },
  { name: "Data Catalogue", href: "/data", links: [["Catalogue", "/data"], ["Indicators", "/macro"]] },
  { name: "Help", href: "/guide", links: [] },
];

function isActive(section: (typeof sections)[number], path: string) {
  if (section.links.some(([, href]) => href === path)) return true;
  switch (section.name) {
    case "Overview": return path === "/" || /^\/focus\/(market|returns|regime)(\/|$)/.test(path);
    case "Equities": return path.startsWith("/equities/") || path.startsWith("/economic-moat/");
    case "Evidence Library": return /^\/(evidence|hypothesis)(\/|$)/.test(path);
    case "Forecastability": return path.startsWith("/research/forecast/");
    case "Historical Analogues": return path.startsWith("/focus/analogue/");
    default: return section.href === path;
  }
}

const preferenceKey = "kanzquant.nav.canonical.v1";

export function ResearchNavigation() {
  const path = usePathname();
  const [expanded, setExpanded] = useState(true);
  const [drawer, setDrawer] = useState(false);
  const [selection, setSelection] = useState<{ path: string; name: string }>();
  const sidebar = useRef<HTMLElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const closer = useRef<HTMLButtonElement>(null);

  const activeGroup = sections.find(section => section.links.length && isActive(section, path))?.name ?? "";
  const openGroup = selection?.path === path ? selection.name : activeGroup;

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      try { setExpanded(localStorage.getItem(preferenceKey) !== "collapsed"); } catch {}
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (!drawer) return;
    const media = matchMedia("(max-width: 700px)");
    const closeOnDesktop = () => { if (!media.matches) setDrawer(false); };
    media.addEventListener("change", closeOnDesktop);

    const shell = sidebar.current?.parentElement;
    const background = shell?.querySelectorAll<HTMLElement>(":scope > .topbar, :scope > main, :scope > .workspace-skip-link");
    background?.forEach(element => { element.inert = true; });
    closer.current?.focus();
    return () => {
      media.removeEventListener("change", closeOnDesktop);
      background?.forEach(element => { element.inert = false; });
    };
  }, [drawer]);

  function changeDesktopWidth(next: boolean) {
    setExpanded(next);
    try { localStorage.setItem(preferenceKey, next ? "expanded" : "collapsed"); } catch {}
  }

  function closeDrawer() {
    if (!drawer) return;
    setDrawer(false);
    opener.current?.focus();
  }

  function handleDrawerKeys(event: KeyboardEvent<HTMLElement>) {
    if (!drawer) return;
    if (event.key === "Escape") {
      closeDrawer();
      return;
    }
    if (event.key !== "Tab") return;
    const controls = [...event.currentTarget.querySelectorAll<HTMLElement>("a[href], button")]
      .filter(element => element.getClientRects().length);
    const first = controls[0], last = controls.at(-1);
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last?.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first?.focus();
    }
  }

  return (
    <>
      <button ref={opener} className="mobile-nav-toggle" aria-label="Open navigation" aria-expanded={drawer} aria-controls="research-navigation" tabIndex={drawer ? -1 : undefined} onClick={() => { setSelection(undefined); setDrawer(true); }}>
        <Menu aria-hidden="true" />
      </button>
      {drawer && <button className="nav-scrim kanz-nav-backdrop" aria-label="Dismiss navigation" tabIndex={-1} onClick={closeDrawer} />}
      <aside
        id="research-navigation"
        ref={sidebar}
        className={`sidebar research-nav kanz-navigation ${expanded ? "nav-expanded" : ""} ${drawer ? "nav-drawer" : ""}`}
        role={drawer ? "dialog" : undefined}
        aria-modal={drawer || undefined}
        aria-label="Main navigation"
        onKeyDown={handleDrawerKeys}
      >
        <div className="kanz-nav-header">
          <span className="kanz-nav-brand">KanzQuant</span>
          <button className="kanz-nav-pin" type="button" aria-label={expanded ? "Collapse navigation" : "Expand navigation"} aria-expanded={expanded} onClick={() => changeDesktopWidth(!expanded)}>
            {expanded ? <PanelLeftClose size={18} aria-hidden="true" /> : <PanelLeftOpen size={18} aria-hidden="true" />}
          </button>
          <button ref={closer} className="kanz-nav-close" type="button" aria-label="Close navigation" onClick={closeDrawer}>
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <nav aria-label="Research">
          {sections.map((section, index) => {
            const open = (expanded || drawer) && openGroup === section.name;
            const childActive = section.links.some(([, href]) => href === path);
            const selected = isActive(section, path) && !(open && childActive);
            const submenuId = "research-nav-group-" + index;
            return (
              <div key={section.name}>
                <div className="kanz-nav-row" data-active={selected || undefined}>
                  <Link className="kanz-nav-link" title={section.name} aria-label={section.name} aria-current={selected ? "page" : undefined} href={section.href} onClick={closeDrawer}>
                    <NavigationIcon name={section.name} />
                    <span className="kanz-nav-label">{section.name}</span>
                  </Link>
                  {section.links.length > 0 && (
                    <button type="button" className="kanz-nav-expand" aria-label={section.name + " submenu"} aria-expanded={open} aria-controls={submenuId} onClick={() => {
                      if (!expanded && !drawer) changeDesktopWidth(true);
                      setSelection({ path, name: open ? "" : section.name });
                    }}>
                      <ChevronRight size={16} aria-hidden="true" />
                    </button>
                  )}
                </div>
                {section.links.length > 0 && (
                  <div className="kanz-nav-children" id={submenuId} hidden={!open}>
                    {section.links.map(([name, href]) => (
                      <Link key={href} href={href} aria-current={href === path ? "page" : undefined} onClick={closeDrawer}>{name}</Link>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </nav>
      </aside>
    </>
  );
}
