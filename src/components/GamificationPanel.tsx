import { volunteerStats } from "@/utils/mockData";

type GamificationStats = {
  points: number;
  nextBadgeProgress: number;
  badges: string[];
};

type GamificationPanelProps = {
  stats?: GamificationStats;
};

export default function GamificationPanel({ stats = volunteerStats }: GamificationPanelProps) {
  return (
    <section className="rounded-[8px] border border-[#eadff2] bg-[#fffaf6] p-6 shadow-sm">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-lg font-semibold text-[#6b6475]">Volunteer points</p>
          <h2 className="mt-1 text-4xl font-black text-[#26303f]">
            {stats.points}
          </h2>
        </div>
        <p className="text-lg font-bold text-[#4f6f66]">
          {stats.nextBadgeProgress}% to next badge
        </p>
      </div>
      <div className="mt-5 h-4 overflow-hidden rounded-full bg-[#eadff2]">
        <div
          className="h-full rounded-full bg-[#ffd59e]"
          style={{ width: `${stats.nextBadgeProgress}%` }}
        />
      </div>
      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        {stats.badges.map((badge) => (
          <div
            key={badge}
            className="rounded-[8px] border border-[#eadff2] bg-[#f7f0ff] p-4 text-center text-lg font-bold text-[#26303f]"
          >
            {badge}
          </div>
        ))}
      </div>
    </section>
  );
}
