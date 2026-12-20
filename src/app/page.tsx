import Button from "@/components/Button";
import FeatureCard from "@/components/FeatureCard";
import TrustScoreBar from "@/components/TrustScoreBar";
import { features } from "@/utils/mockData";

export default function Home() {
  return (
    <main className="min-h-screen pt-24">
      <section className="bg-[#fff9f4]">
        <div className="mx-auto grid max-w-7xl gap-10 px-6 py-14 lg:grid-cols-[1.05fr_0.95fr] lg:px-8 lg:py-20">
          <div className="flex flex-col justify-center">
            <p className="mb-4 text-lg font-semibold text-[#4f6f66]">
              Community care, verified by people you trust
            </p>
            <h1 className="max-w-3xl text-5xl font-bold tracking-normal text-[#26303f] sm:text-6xl">
              GROWNET keeps seniors connected, supported, and safer.
            </h1>
            <p className="mt-6 max-w-2xl text-xl leading-8 text-[#5d6473]">
              A trust-based support platform for senior citizens, family
              members, and volunteers with mutual contact verification, SOS
              alerts, and transparent trust scores.
            </p>
            <div className="mt-8 flex flex-col gap-4 sm:flex-row">
              <Button href="/dashboard" size="lg">
                View Dashboard
              </Button>
              <Button href="/signup" variant="secondary" size="lg">
                Join GROWNET
              </Button>
            </div>
          </div>

          <div className="rounded-[8px] border border-[#eadff2] bg-[#f7f0ff] p-5 shadow-sm">
            <div className="rounded-[8px] bg-[#fffaf6] p-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-base font-semibold text-[#6b6475]">
                    Senior profile
                  </p>
                  <h2 className="mt-1 text-3xl font-bold text-[#26303f]">
                    Meera Sharma
                  </h2>
                </div>
                <span className="rounded-full bg-[#d7f2e5] px-4 py-2 text-base font-bold text-[#315c4f]">
                  Trusted
                </span>
              </div>
              <div className="mt-6">
                <TrustScoreBar score={86} />
              </div>
              <div className="mt-6 grid gap-3 sm:grid-cols-3">
                {[
                  ["12", "mutual contacts"],
                  ["4", "family responders"],
                  ["2 min", "alert simulation"],
                ].map(([value, label]) => (
                  <div
                    key={label}
                    className="rounded-[8px] border border-[#eadff2] bg-[#fff5df] p-4"
                  >
                    <p className="text-3xl font-bold text-[#26303f]">{value}</p>
                    <p className="mt-1 text-base text-[#6b6475]">{label}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="features" className="bg-[#f6fbf7] py-16">
        <div className="mx-auto max-w-7xl px-6 lg:px-8">
          <div className="max-w-3xl">
            <p className="text-lg font-semibold text-[#4f6f66]">Core modules</p>
            <h2 className="mt-2 text-4xl font-bold text-[#26303f]">
              Built for clarity, speed, and trust.
            </h2>
          </div>
          <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
            {features.map((feature) => (
              <FeatureCard key={feature.title} {...feature} />
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
