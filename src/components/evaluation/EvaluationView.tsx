"use client";

import { useEffect, useState } from "react";
import { EvalDashboard, type EvalHistoryEntry, type EvalMetrics, type EvalReport } from "./EvalDashboard";

type State =
  | { status: "loading" }
  | { status: "forbidden" }
  | { status: "error"; message: string }
  | { status: "ready"; metrics: EvalMetrics | null; report: EvalReport | null; history: EvalHistoryEntry[] | null };

export function EvaluationView({ embedded = false }: { embedded?: boolean }) {
  const [state, setState] = useState<State>({ status: "loading" });

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch("/api/evaluation", { credentials: "include" });
        if (res.status === 401 || res.status === 403) {
          if (!cancelled) setState({ status: "forbidden" });
          return;
        }
        const data = (await res.json()) as {
          ok?: boolean;
          metrics?: EvalMetrics | null;
          report?: EvalReport | null;
          history?: EvalHistoryEntry[] | null;
          error?: string;
        };
        if (!res.ok || !data.ok) {
          if (!cancelled) setState({ status: "error", message: data.error ?? "Could not load evaluation artifacts." });
          return;
        }
        if (!cancelled) setState({ status: "ready", metrics: data.metrics ?? null, report: data.report ?? null, history: data.history ?? null });
      } catch (e) {
        if (!cancelled) setState({ status: "error", message: e instanceof Error ? e.message : "Could not load evaluation artifacts." });
      }
    })();
    return () => { cancelled = true; };
  }, []);

  if (state.status === "loading") {
    return <div className="panel px-6 py-16 text-center text-[14px] text-muted">Loading evaluation artifacts…</div>;
  }
  if (state.status === "forbidden") {
    return (
      <div className="panel p-6 sm:p-8">
        <span className="tag tag-violet">Staff area · role-gated</span>
        <h1 className="display mt-4 mb-0 text-[34px] leading-[1.05] text-ink">AI evaluation dashboard is for authorized staff</h1>
        <p className="mt-3 mb-0 max-w-[62ch] text-[14px] leading-relaxed text-soft">
          This surface is limited to accounts with the <strong className="font-semibold text-ink">reviewer or admin</strong> role. Sign in with an authorized staff account to open it. Guests keep full access to the workspace, safety tools and demo.
        </p>
      </div>
    );
  }
  if (state.status === "error") {
    return <div className="panel px-6 py-10 text-[14px] text-danger">{state.message}</div>;
  }
  return <EvalDashboard metrics={state.metrics} report={state.report} history={state.history} embedded={embedded} />;
}
