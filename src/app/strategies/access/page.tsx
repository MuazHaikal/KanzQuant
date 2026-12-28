import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { googleAuthConfig, googleCustomerCookie, customerSessionOwner } from "@/lib/strategies/google-account";

export default async function KanzQuantAccess({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  if (!googleAuthConfig()) notFound();
  const session = (await cookies()).get(googleCustomerCookie)?.value;
  const signedIn = Boolean(await customerSessionOwner(session));
  const { status } = await searchParams;
  return <section>
    <PageHeader title="KanzQuant Pro" />
    <p>Customer sign-in · subscriptions not yet available</p>
    {status === "signin-failed" && <p role="alert">Google sign-in could not be completed. Please try again.</p>}
    {signedIn ? <>
      <p role="status">You're signed in. Your KanzQuant customer account is ready.</p>
      <p>Strategy subscriptions will become available after billing verification.</p>
      <form method="post" action="/api/strategies/account/sign-out"><button type="submit">Sign out</button></form>
    </> : <a href="/api/strategies/account/sign-in">Sign in with Google</a>}
  </section>;
}
