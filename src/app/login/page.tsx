import AuthForm from "@/components/AuthForm";
import Link from "next/link";

export default function LoginPage() {
  return (
    <main className="min-h-screen bg-[#fff9f4] px-6 pt-28">
      <div className="mx-auto max-w-xl">
        <p className="text-lg font-semibold text-[#4f6f66]">Welcome back</p>
        <h1 className="mt-2 text-4xl font-bold text-[#26303f]">
          Login to GROWNET
        </h1>
        <p className="mt-3 text-lg leading-7 text-[#5d6473]">
          Sign in with your email and password to access your GROWNET dashboard.
        </p>
        <div className="mt-8">
          <AuthForm mode="login" />
          <div className="mt-4 flex flex-wrap justify-between gap-3 text-base font-semibold text-[#4f6f66]">
            <Link href="/forgot-password">Forgot password?</Link>
            <Link href="/resend-verification">Resend verification email</Link>
          </div>
        </div>
      </div>
    </main>
  );
}
