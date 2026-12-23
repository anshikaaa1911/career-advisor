"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Button from "./Button";

export default function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const signup = mode === "signup";
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("senior");
  const [age, setAge] = useState("65");
  const [city, setCity] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch(signup ? "/api/auth/register" : "/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(signup
          ? { email, password, role, age: Number(age), city }
          : { email, password }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Unable to sign in.");
      if (signup) {
        setError(result.message ?? "Check your inbox to verify your email before logging in.");
        return;
      }
      router.push("/dashboard");
      router.refresh();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Unable to sign in.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="rounded-[8px] border border-[#eadff2] bg-[#fffaf6] p-6 shadow-sm">
      <div className="grid gap-5">
        <label className="grid gap-2 text-lg font-bold text-[#26303f]">Email
          <input required autoComplete="email" type="email" maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} className="min-h-14 rounded-[8px] border border-[#eadff2] bg-white px-4 text-lg font-normal" />
        </label>
        <label className="grid gap-2 text-lg font-bold text-[#26303f]">Password
          <input required autoComplete={signup ? "new-password" : "current-password"} type="password" minLength={signup ? 12 : 1} maxLength={128} value={password} onChange={(event) => setPassword(event.target.value)} className="min-h-14 rounded-[8px] border border-[#eadff2] bg-white px-4 text-lg font-normal" />
          {signup ? <span className="text-sm font-normal">Use at least 12 characters.</span> : null}
        </label>
        {signup ? <>
          <label className="grid gap-2 text-lg font-bold text-[#26303f]">Role
            <select value={role} onChange={(event) => setRole(event.target.value)} className="min-h-14 rounded-[8px] border border-[#eadff2] bg-white px-4 text-lg font-normal">
              <option value="senior">Senior</option><option value="family">Family</option><option value="volunteer">Volunteer</option><option value="service_provider">Service provider</option>
            </select>
          </label>
          <label className="grid gap-2 text-lg font-bold text-[#26303f]">Age
            <input required min="18" max="120" type="number" value={age} onChange={(event) => setAge(event.target.value)} className="min-h-14 rounded-[8px] border border-[#eadff2] bg-white px-4 text-lg font-normal" />
          </label>
          <label className="grid gap-2 text-lg font-bold text-[#26303f]">City
            <input required minLength={1} maxLength={100} value={city} onChange={(event) => setCity(event.target.value)} className="min-h-14 rounded-[8px] border border-[#eadff2] bg-white px-4 text-lg font-normal" />
          </label>
        </> : null}
        {error ? <p role="alert" className="text-base font-semibold text-red-800">{error}</p> : null}
        <Button type="submit" size="lg" className="w-full" disabled={busy}>{busy ? "Please wait…" : signup ? "Create Account" : "Login"}</Button>
      </div>
    </form>
  );
}
