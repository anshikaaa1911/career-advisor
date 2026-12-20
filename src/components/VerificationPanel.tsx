import StatusBadge from "./StatusBadge";

type VerificationPanelProps = {
  mutualContacts: number;
};

export default function VerificationPanel({ mutualContacts }: VerificationPanelProps) {
  const status = mutualContacts >= 3 ? "Trusted" : "Not Trusted";

  return (
    <section className="rounded-[8px] border border-[#eadff2] bg-[#fffaf6] p-6 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-lg font-semibold text-[#6b6475]">
            Mutual contact verification
          </p>
          <h2 className="mt-1 text-3xl font-bold text-[#26303f]">
            {mutualContacts} mutual contacts
          </h2>
        </div>
        <StatusBadge status={status} />
      </div>
      <p className="mt-4 text-lg leading-7 text-[#5d6473]">
        GROWNET compares known family, senior, and volunteer contacts before
        raising trust. This MVP uses mock contact counts and can later connect
        to Firestore or MongoDB.
      </p>
    </section>
  );
}
