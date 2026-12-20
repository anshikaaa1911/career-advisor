"use client";

import { useState } from "react";
import Link from "next/link";

export default function RecoveryForm({ mode, token }: { mode: "forgot" | "resend" | "reset" | "verify"; token?: string }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setMessage("");
    const endpoint = mode === "forgot" ? "/api/auth/forgot-password" : mode === "resend" ? "/api/auth/resend-verification" : mode === "reset" ? "/api/auth/reset-password" : "/api/auth/verify-email";
    const body = mode === "forgot" || mode === "resend" ? { email } : mode === "reset" ? { token, password } : { token };
    try {
      const response = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Request failed.");
      setMessage(mode === "forgot" || mode === "resend" ? result.message : mode === "reset" ? "Password updated. You can now sign in." : "Email verified. You can now sign in.");
    } catch (submitError) { setError(submitError instanceof Error ? submitError.message : "Request failed."); }
    finally { setBusy(false); }
  }

  return <form onSubmit={submit} className="mt-8 grid gap-5 rounded-[8px] border border-[#eadff2] bg-[#fffaf6] p-6 shadow-sm">
    {mode === "forgot" || mode === "resend" ? <label className="grid gap-2 text-lg font-bold">Email<input required type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} className="min-h-14 rounded-[8px] border border-[#eadff2] bg-white px-4 font-normal" /></label> : null}
    {mode === "reset" ? <label className="grid gap-2 text-lg font-bold">New password<input required minLength={12} maxLength={128} type="password" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} className="min-h-14 rounded-[8px] border border-[#eadff2] bg-white px-4 font-normal" /></label> : null}
    {message ? <p role="status" className="text-base font-semibold text-[#315e4b]">{message}</p> : null}
    {error ? <p role="alert" className="text-base font-semibold text-red-800">{error}</p> : null}
    <button disabled={busy || ((mode === "reset" || mode === "verify") && !token)} className="min-h-14 rounded-[8px] bg-[#4f6f66] px-5 text-lg font-bold text-white disabled:opacity-60">{busy ? "Please wait…" : mode === "forgot" ? "Send reset link" : mode === "resend" ? "Resend verification email" : mode === "reset" ? "Update password" : "Verify email"}</button>
    <Link href="/login" className="text-center font-semibold text-[#4f6f66]">Return to login</Link>
  </form>;
}
