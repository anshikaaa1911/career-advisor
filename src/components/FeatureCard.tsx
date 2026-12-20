type FeatureCardProps = {
  title: string;
  description: string;
  accent: string;
};

export default function FeatureCard({ title, description, accent }: FeatureCardProps) {
  return (
    <article className="rounded-[8px] border border-[#eadff2] bg-[#fffaf6] p-6 shadow-sm">
      <div className={`mb-5 h-2 w-16 rounded-full ${accent}`} />
      <h3 className="text-2xl font-bold text-[#26303f]">{title}</h3>
      <p className="mt-3 text-lg leading-7 text-[#5d6473]">{description}</p>
    </article>
  );
}
