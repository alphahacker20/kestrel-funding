import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { get_admin_session } from "@/lib/auth";
import { AdminLoginForm } from "@/components/AdminLoginForm";

export const metadata: Metadata = {
  title: "Admin sign in",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function AdminLoginPage() {
  const session = await get_admin_session();
  if (session) redirect("/admin");
  return (
    <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: "40px 18px", background: "radial-gradient(600px 320px at 50% 0%, rgba(77,163,255,0.14), transparent 70%), var(--bg-base)" }}>
      <div className="auth-card" style={{ width: "100%", maxWidth: 430 }}>
        <span className="kicker">Kestrel Funding · Control room</span>
        <h1>Admin sign in</h1>
        <p>Email, password and a 6-digit TOTP code from your authenticator app are required.</p>
        <AdminLoginForm />
        <div className="auth-alt">
          <a href="/">← Back to the website</a>
        </div>
      </div>
    </div>
  );
}
