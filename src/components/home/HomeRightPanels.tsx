"use client";

import Link from "next/link";
import Image from "next/image";
import type { SessionResponse } from "@/lib/api-types";

export function AIPanel({ session }: { session: SessionResponse | null }) {
  const aiAvailable = Boolean(session?.capabilities.geminiPlanner || session?.capabilities.aiPerceptionEnabled);
  return (
    <section className="panel glass-crystal p-5" aria-labelledby="ai-panel-heading">
      <div className="flex items-center gap-3">
        <span
          aria-hidden
          className="relative grid h-11 w-11 shrink-0 place-items-center rounded-full border border-line-strong bg-surface2"
        >
          <span className="absolute inset-0 animate-pulse rounded-full bg-teal/30" />
          <span className="relative h-2.5 w-2.5 rounded-full bg-teal" />
        </span>
        <div>
          <h2 id="ai-panel-heading" className="m-0 font-semibold text-ink">
            FixSolution AI
          </h2>
          <p className="m-0 text-[12.5px] text-muted">{aiAvailable ? "Online" : "Offline (AI features unavailable)"}</p>
        </div>
      </div>
      <p className="mt-4 text-[13.5px] leading-relaxed text-soft">
        I can classify, investigate and verify civic problems using your consent and the available local evidence.
      </p>
      <h3 className="mt-4 mb-2 text-[13px] font-semibold text-ink">Quick Tips</h3>
      <ul className="m-0 list-disc space-y-1 pl-5 text-[13px] text-soft">
        <li>Describe the problem in your own words.</li>
        <li>Attach evidence such as photos or documents.</li>
        <li>Review every draft and approval before acting.</li>
      </ul>
    </section>
  );
}

export function SafetyFirstPanel() {
  return (
    <section className="panel p-5" aria-labelledby="safety-first-heading">
      <h2 id="safety-first-heading" className="m-0 font-semibold text-ink">
        Safety First
      </h2>
      <p className="mt-2 text-[13.5px] leading-relaxed text-soft">
        Emergency guidance for urgent situations. FixSolution is not an emergency response service.
      </p>
      <p className="mt-2 text-[13.5px] leading-relaxed text-soft">
        <strong className="text-ink">112</strong> — the emergency number in India. In immediate danger, call the local
        emergency number.
      </p>
      <p className="mt-2 text-[13.5px] leading-relaxed text-soft">
        Women&apos;s safety guidance: use trusted contacts and the available safety assistance resources.
      </p>
      <Link href="/?view=safety" className="link mt-3 inline-block">
        Safety assistance
      </Link>
    </section>
  );
}

export function InfoPanel() {
  return (
    <section className="panel overflow-hidden" aria-labelledby="info-heading">
      <div className="relative h-40">
        <Image src="/images/home-civic.jpg" alt="" fill className="object-cover" sizes="100%" />
      </div>
      <div className="p-5">
        <h2 id="info-heading" className="m-0 font-semibold text-ink">
          Civic help
        </h2>
        <p className="mt-2 text-[13.5px] leading-relaxed text-soft">
          Report civic problems to your local ward office or the municipal civic help desk.
        </p>
      </div>
    </section>
  );
}
