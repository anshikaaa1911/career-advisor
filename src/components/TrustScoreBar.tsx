type TrustScoreBarProps = {
  score: number;
};

export default function TrustScoreBar({ score }: TrustScoreBarProps) {
  const boundedScore = Math.max(0, Math.min(100, score));
  const label =
    boundedScore >= 75 ? "High trust" : boundedScore >= 50 ? "Moderate trust" : "Needs review";

  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-4">
        <p className="text-lg font-bold text-[#26303f]">Trust score</p>
        <p className="text-lg font-black text-[#4f6f66]">{boundedScore}/100</p>
      </div>
      <div className="h-5 overflow-hidden rounded-full bg-[#eadff2]" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={boundedScore} aria-label="Trust score">
        <div
          className="h-full rounded-full bg-[#a8d8c8]"
          style={{ width: `${boundedScore}%` }}
        />
      </div>
      <p className="mt-2 text-base font-semibold text-[#6b6475]">{label}</p>
    </div>
  );
}
