import { recentActivity } from "@/utils/mockData";

type ActivityItem = {
  title: string;
  time: string;
};

type ActivityListProps = {
  items?: ActivityItem[];
};

export default function ActivityList({ items = recentActivity }: ActivityListProps) {
  return (
    <section className="rounded-[8px] border border-[#eadff2] bg-[#fffaf6] p-6 shadow-sm">
      <h2 className="text-2xl font-bold text-[#26303f]">Recent activity</h2>
      <div className="mt-5 grid gap-3">
        {items.map((item) => (
          <div
            key={item.title}
            className="rounded-[8px] border border-[#eadff2] bg-[#f6fbf7] p-4"
          >
            <p className="text-lg font-bold text-[#26303f]">{item.title}</p>
            <p className="mt-1 text-base text-[#6b6475]">{item.time}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
