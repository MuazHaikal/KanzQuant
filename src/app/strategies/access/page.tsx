import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { billingConfig } from "@/lib/strategies/billing";
import { customerCookie, customerOwner } from "@/lib/strategies/customer";
import { strategyAccess } from "@/lib/strategies/catalogue";

const base = "/api/strategies/billing/";
export default async function Access({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  if (!billingConfig() || !process.env.KQ_GOOGLE_CLIENT_ID || !process.env.KQ_GOOGLE_CLIENT_SECRET) notFound();
  const owner = await customerOwner((await cookies()).get(customerCookie)?.value);
  const active = await strategyAccess(owner);
  const { status } = await searchParams;
  return <section>
    <PageHeader title="KanzQuant Pro"/>
    <p>RM9.90 per month · Stripe sandbox</p>
    {status === "signin-failed" && <p role="alert">Sign-in failed. Try again.</p>}
    {status === "billing-unavailable" && <p role="alert">Billing is unavailable. If you already subscribed, try Manage subscription.</p>}
    {owner ? <>
      {active ? <p role="status">Strategy access is active.</p> :
        status === "processing" ? <p role="status">Waiting for Stripe confirmation. Refresh this page to check.</p> : null}
      <div className="kq-tools">
        {!active && status !== "processing" && <form method="post" action={base + "checkout"}><button>Start test subscription</button></form>}
        <form method="post" action={base + "portal"}><button>Manage subscription</button></form>
        <form method="post" action={base + "sign-out"}><button>Sign out</button></form>
        {active && <Link href="/strategies/settings">Connect ChatGPT</Link>}
      </div>
    </> : <Link href="/api/strategies/account/sign-in" prefetch={false}>Sign in with Google</Link>}
  </section>;
}
