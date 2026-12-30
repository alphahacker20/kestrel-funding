import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { get_current_user } from "@/lib/auth";
import { MagicLinkForm } from "@/components/MagicLinkForm";

export const metadata: Metadata = {
  title: "Trader Login",
  description: "Sign in to your Kestrel Funding trader or affiliate dashboard with a single-use email link.",
  alternates: { canonical: "/login" },
  robots: { index: false, follow: true },
};

export const dynamic = "force-dynamic";

const ERRORS: Record<string, string> = {
  missing: "That sign-in link was missing its token. Request a new one below.",
  expired: "That sign-in link has expired or was already used. Request a fresh one below.",
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const user = await get_current_user();
  if (user) redirect("/dashboard");

  return (
    <section className="section">
      <div className="container narrow">
        <div className="auth-card">
          <span className="kicker">Trader portal</span>
          <h1>Sign in to your dashboard</h1>
          <p>
            Enter the email you used at checkout. We send a magic link — no password needed. Affiliates sign in here too.
          </p>
          {error && <div className="form-error" style={{ marginBottom: 14 }}>{ERRORS[error] ?? "Sign-in failed. Request a new link."}</div>}
          <MagicLinkForm />
          <div className="auth-alt">
            New here?{" "}
            <a href="/#buy_challenge">Buy a challenge</a> to get instant dashboard access.
          </div>
        </div>
        <p className="tiny muted center mt-24">
          Account management for staff uses a separate, 2FA-protected console at <a href="/admin/login" className="btn-link">/admin/login</a>.
        </p>
      </div>
    </section>
  );
}
