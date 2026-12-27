import Link from "next/link";
import { formatDate } from "@/lib/utils";
import type { CaseSummary } from "@/domain/schemas";

export function ActiveInvestigations({ cases }: { cases: CaseSummary[] }) {
  return (
    <section aria-labelledby="active-investigations-heading" className="mt-10">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 id="active-investigations-heading" className="display m-0 text-[26px] leading-tight text-ink">
            Your active investigations
          </h2>
          <p className="m-0 mt-1 text-[14px] text-muted">
            {cases.length} active investigation{cases.length === 1 ? "" : "s"}
          </p>
        </div>
      </div>
      {cases.length === 0 ? (
        <div className="panel px-5 py-8 text-center text-[14px] text-soft">
          No active investigations yet.
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {cases.map((c) => (
            <div key={c.id} className="card glass-frosted rounded-[20px] p-5">
              <div className="flex items-start justify-between gap-3">
                <h3 className="m-0 text-[16px] font-semibold text-ink">{c.title}</h3>
                <span className="tag shrink-0">{c.status}</span>
              </div>
              <p className="mt-1.5 m-0 text-[13px] text-muted">
                {c.categoryLabel ?? c.category ?? c.domain ?? "General"}
              </p>
              <p className="mt-1 m-0 text-[12.5px] text-muted">Created {formatDate(c.createdAt)}</p>
              <Link href={`/cases/${encodeURIComponent(c.id)}`} className="btn btn-sm btn-teal mt-4">
                Continue
              </Link>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
