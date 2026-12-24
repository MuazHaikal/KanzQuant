"use client";

import { useState } from "react";

const key = process.env.NEXT_PUBLIC_LOGO_DEV_PUBLISHABLE_KEY;

export function ResearchStockLogo({ ticker }: { ticker: string }) {
  const [failed, setFailed] = useState(false);
  if (!key || failed) return null;
  // Tickers supplied to these US research tables identify US-listed shares.
  const url = new URL(`https://img.logo.dev/ticker/${encodeURIComponent(ticker)}`);
  url.searchParams.set("token", key);
  url.searchParams.set("size", "64");
  url.searchParams.set("fallback", "404");
  return <img className="research-stock-logo" src={url.toString()} alt="" width={17} height={17} loading="lazy" decoding="async" onError={() => setFailed(true)} />;
}

export function ResearchLogoCredit() {
  return key ? <p className="research-logo-credit"><a href="https://logo.dev" target="_blank" rel="noopener noreferrer">Logos provided by Logo.dev</a></p> : null;
}
