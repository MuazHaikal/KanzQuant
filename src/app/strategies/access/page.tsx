import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { billingConfig } from "@/lib/strategies/billing";
import { googleConfig } from "@/lib/strategies/google-auth";
import { customerCookie, customerOwner } from "@/lib/strategies/customer";
import { strategyAccess } from "@/lib/strategies/catalogue";

const base = "/api/strategies/billing/";
export default async function Access({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  // Allow sign-in testing before Stripe webhooks are configured, but never allow
  // checkout or portal actions without the verified sandbox billing configuration.
  if (!googleConfig()) notFound();
  const billing = billingConfig();
  const owner = await customerOwner((await cookies()).get(customerCookie)?.value);
  const active = await strategyAccess(owner);
  const { status } = await searchParams;
  return <section>
    <PageHeader title="KanzQuant Pro"/>
    <p>RM9.90 per month · Stripe sandbox</p>
    {status === "signin-failed" && <p role="alert">Sign-in failed. Try again.</p>}
    {status === "billing-unavailable" && <p role="alert">Billing is unavailable. Please try again later.</p>}
    {owner ? <>
      {active ? <p role="status">Strategy access is active.</p> :
        status === "processing" ? <p role="status">Waiting for Stripe confirmation. Refresh this page to check.</p> : null}
      {!billing && <p role="status">Payment testing is not enabled yet. Sign-in is available.</p>}
      <div className="kq-tools">
        {billing && !active && status !== "processing" && <form method="post" action={base + "checkout"}><button>Start test subscription</button></form>}
        {billing && <form method="post" action={base + "portal"}><button>Manage subscription</button></form>}
        <form method="post" action="/api/strategies/account/sign-out"><button>Sign out</button></form>
        {active && <Link href="/strategies/settings">Connect ChatGPT</Link>}
      </div>
    </> : <Link href="/api/strategies/account/sign-in" prefetch={false}>Sign in with Google</Link>}
  </section>;
}
