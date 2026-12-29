import Link from "next/link";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { neon } from "@neondatabase/serverless";
import { PageHeader } from "@/components/page-header";
import { googleAuthConfig, googleCustomerCookie, customerSessionOwner } from "@/lib/strategies/google-account";
import { billingConfig } from "@/lib/strategies/billing";

export default async function KanzQuantAccess({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  if (!googleAuthConfig()) notFound();
  const session = (await cookies()).get(googleCustomerCookie)?.value;
  const owner = await customerSessionOwner(session);
  const billing = billingConfig();
  let testAccess = false;
  if (owner && billing) {
    const sql = neon(process.env.DATABASE_URL!);
    const [row] = await sql`select 1 from strategy.test_access_grants where owner=${owner} and revoked_at is null and expires_at>now()`;
    testAccess = Boolean(row);
  }
  const { status } = await searchParams;
  return <section>
    <PageHeader title="KanzQuant Pro"/>
    <p>RM9.90 per month · Stripe test mode (no real charges)</p>
    {status === "signin-failed" && <p role="alert">Google sign-in could not be completed. Please try again.</p>}
    {status === "billing-unavailable" && <p role="alert">Test billing is unavailable. Please try again later.</p>}
    {owner ? <>
      <p><Link href="/strategies/auto">Try free paper automation demo</Link></p>
      <p role="status">You're signed in. Your KanzQuant customer account is ready.</p>
      {testAccess && <p role="status">Stripe test subscription verified. Your ChatGPT connection can now verify this account, but paid strategy reuse remains unavailable.</p>}
      {status === "processing" && !testAccess && <p role="status">Test payment recorded. Awaiting signed Stripe webhook confirmation; refresh to check.</p>}
      {testAccess && <p><Link href="/strategies/settings">Connect KanzQuant to ChatGPT</Link></p>}
      {billing ? <div className="kq-tools">
        {!testAccess && status !== "processing" && <form method="post" action="/api/strategies/billing/checkout"><button>Start test subscription · RM9.90</button></form>}
        <form method="post" action="/api/strategies/billing/portal"><button>Manage test subscription</button></form>
      </div> : <p>Subscription testing is not enabled yet.</p>}
      <form method="post" action="/api/strategies/account/sign-out"><button>Sign out</button></form>
    </> : <a href="/api/strategies/account/sign-in">Sign in with Google</a>}
  </section>;
}
