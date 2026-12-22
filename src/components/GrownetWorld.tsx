type WorldStats = { seniors: number; volunteers: number; completed: number; openRequests: number; appreciation: number };

const symbols = ["Household", "Helper", "Appreciation", "Household", "Helper", "Appreciation", "Household", "Helper", "Appreciation"];

export default function GrownetWorld({ stats }: { stats: WorldStats }) {
  return (
    <section aria-labelledby="world-title" className="mt-5 rounded-[8px] border border-[#eadff2] bg-[#fffaf6] p-6 shadow-sm">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><p className="text-lg font-semibold text-[#6b6475]">Community snapshot</p><h2 id="world-title" className="mt-1 text-3xl font-black text-[#26303f]">GROWNET World</h2></div>
        <p className="max-w-xl text-sm leading-6 text-[#5d6473]">A simple view of community activity. Symbols do not show personal locations or identify individual members.</p>
      </div>
      <div aria-label="Illustration of households, helpers, and appreciation" className="mt-5 grid grid-cols-3 gap-2 rounded-[8px] bg-[#f7f0ff] p-4 text-center text-sm font-bold text-[#4f6f66] sm:grid-cols-9">
        {symbols.map((symbol, index) => <span aria-hidden="true" className="rounded-md bg-white/70 px-2 py-4" key={`${symbol}-${index}`}>{symbol}</span>)}
      </div>
      <dl className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-5">
        {[["Senior members", stats.seniors], ["Volunteers", stats.volunteers], ["Completed support", stats.completed], ["Open requests", stats.openRequests], ["Positive feedback", stats.appreciation]].map(([label, value]) => (
          <div className="rounded-[8px] border border-[#eadff2] p-4" key={label}><dd className="text-2xl font-black text-[#26303f]">{value}</dd><dt className="mt-1 text-sm font-semibold text-[#6b6475]">{label}</dt></div>
        ))}
      </dl>
      <p className="mt-4 text-sm text-[#5d6473]">Community totals use the available demo dataset. They are not live service coverage or a measure of safety.</p>
    </section>
  );
}
