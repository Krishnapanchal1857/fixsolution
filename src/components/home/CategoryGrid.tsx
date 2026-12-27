import Link from "next/link";

interface Category {
  label: string;
  description: string;
  href: string;
}

const CATEGORIES: Category[] = [
  {
    label: "Roads & Infrastructure",
    description: "Potholes, streetlights and damaged roads.",
    href: "/?view=workspace",
  },
  {
    label: "Water & Sanitation",
    description: "Water supply, leaking pipes and blocked drains.",
    href: "/?view=workspace",
  },
  {
    label: "Waste & Environment",
    description: "Garbage, pollution and public cleanliness.",
    href: "/?view=workspace",
  },
  {
    label: "FoodSafe",
    description: "Food labels, additives and suspicious products.",
    href: "/?view=demo",
  },
  {
    label: "Police & Citizen Rights",
    description: "Harassment, police grievances and reporting guidance.",
    href: "/?view=workspace",
  },
  {
    label: "Government Services",
    description: "Certificates, pensions, public services and schemes.",
    href: "/?view=workspace",
  },
  {
    label: "Women's Safety",
    description: "Safety assistance, trusted contacts and incident reporting.",
    href: "/?view=safety",
  },
  {
    label: "Housing & Education",
    description: "Public facilities, accessibility and education grievances.",
    href: "/?view=workspace",
  },
];

export function CategoryGrid() {
  return (
    <section aria-labelledby="how-can-we-help-heading">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 id="how-can-we-help-heading" className="display m-0 text-[26px] leading-tight text-ink">
            How can we help?
          </h2>
          <p className="m-0 mt-1 text-[14px] text-muted">Choose a category or describe your problem in your own words.</p>
        </div>
        <Link href="/?view=workspace" className="link">
          All categories
        </Link>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {CATEGORIES.map((c) => (
          <Link
            key={c.label}
            href={c.href}
            className="card glass-frosted block rounded-[20px] p-5 transition-transform hover:-translate-y-0.5"
          >
            <p className="m-0 font-semibold text-ink">{c.label}</p>
            <p className="mt-1.5 m-0 text-[13px] leading-relaxed text-muted">{c.description}</p>
          </Link>
        ))}
      </div>
    </section>
  );
}
