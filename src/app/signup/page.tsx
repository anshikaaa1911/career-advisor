import AuthForm from "@/components/AuthForm";

export default function SignupPage() {
  return (
    <main className="min-h-screen bg-[#fff9f4] px-6 pt-28">
      <div className="mx-auto max-w-xl">
        <p className="text-lg font-semibold text-[#4f6f66]">Create your network</p>
        <h1 className="mt-2 text-4xl font-bold text-[#26303f]">
          Sign up for GROWNET
        </h1>
        <p className="mt-3 text-lg leading-7 text-[#5d6473]">
          Create an account for a senior, family member, or volunteer. Your role
          controls the actions available to your account.
        </p>
        <div className="mt-8">
          <AuthForm mode="signup" />
        </div>
      </div>
    </main>
  );
}
