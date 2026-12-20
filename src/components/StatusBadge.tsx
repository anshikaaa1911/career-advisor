type StatusBadgeProps = {
  status: "Trusted" | "Not Trusted" | "Pending";
};

const statusClasses = {
  Trusted: "bg-[#d7f2e5] text-[#315c4f]",
  "Not Trusted": "bg-[#ffdada] text-[#6d2b31]",
  Pending: "bg-[#ffe7bd] text-[#6a4a1e]",
};

export default function StatusBadge({ status }: StatusBadgeProps) {
  return (
    <span className={`rounded-full px-4 py-2 text-base font-bold ${statusClasses[status]}`}>
      {status}
    </span>
  );
}
