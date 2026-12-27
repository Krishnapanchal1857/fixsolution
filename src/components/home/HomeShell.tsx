"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/client";
import type { CaseListResponse, SessionResponse } from "@/lib/api-types";
import type { CaseSummary } from "@/domain/schemas";
import { HomeSidebar, type HomeView } from "./HomeSidebar";
import { HomeTopbar } from "./HomeTopbar";
import { HomeHero } from "./HomeHero";
import { CategoryGrid } from "./CategoryGrid";
import { ActiveInvestigations } from "./ActiveInvestigations";
import { AIPanel, SafetyFirstPanel, InfoPanel } from "./HomeRightPanels";
import { WorkspaceApp } from "@/components/workspace/WorkspaceApp";
import { DemoApp } from "@/components/demo/DemoApp";
import { SafetyApp } from "@/components/safety/SafetyApp";
import { ReviewApp } from "@/components/review/ReviewApp";
import { EvaluationView } from "@/components/evaluation/EvaluationView";
import { AuthPanel } from "@/components/auth/AuthPanel";

export function HomeShell({ initialView = "home" }: { initialView?: HomeView }) {
  const [session, setSession] = useState<SessionResponse | null>(null);
  const [cases, setCases] = useState<CaseSummary[]>([]);
  const [booting, setBooting] = useState(true);
  const [authOpen, setAuthOpen] = useState(false);
  const view: HomeView = initialView;

  const loadSession = useCallback(async () => {
    try {
      const s = await apiFetch<SessionResponse>("/api/session");
      setSession(s);
      const c = await apiFetch<CaseListResponse>("/api/cases");
      setCases(c.cases);
    } catch {
      /* the home shell works for guests too; keep loading */
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const s = await apiFetch<SessionResponse>("/api/session");
        if (!cancelled) setSession(s);
        const c = await apiFetch<CaseListResponse>("/api/cases");
        if (!cancelled) setCases(c.cases);
      } catch {
        /* the home shell works for guests too; keep loading */
      } finally {
        if (!cancelled) setBooting(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSignOut = useCallback(async () => {
    try {
      await apiFetch("/api/auth/sign-out", { method: "POST", body: "{}" });
    } catch {
      /* ignore; the session is cleared locally either way */
    }
    setSession(null);
  }, []);

  if (booting) {
    return (
      <div className="grid min-h-screen place-items-center">
        <div className="panel px-6 py-16 text-center">
          <p className="m-0 text-[14px] font-semibold text-ink">Opening the home…</p>
          <p className="m-0 mt-1 text-[12.5px] text-muted">Checking the session cookie.</p>
        </div>
      </div>
    );
  }

  const isStaff = session?.user.role === "reviewer" || session?.user.role === "admin";
  const authPanel = authOpen ? (
    <AuthPanel
      initialMode="signin"
      devOutbox={Boolean(session?.auth.devOutbox)}
      onClose={() => setAuthOpen(false)}
      onAuthed={() => {
        setAuthOpen(false);
        void loadSession();
      }}
    />
  ) : null;

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[255px_minmax(0,1fr)]">
      <HomeSidebar session={session} onSignOut={() => void handleSignOut()} onSignIn={() => setAuthOpen(true)} view={view} />
      <div className="min-w-0">
        <HomeTopbar session={session} onSignOut={() => void handleSignOut()} onSignIn={() => setAuthOpen(true)} />
        <main id="home-main" className={view === "home" ? "mx-auto w-full max-w-[1500px] px-4 py-6 sm:px-5" : "min-w-0"}>
          {view === "home" && (
            <>
              <HomeHero />
              <div className="mt-6 grid gap-4 lg:grid-cols-[2fr_1fr]">
                <CategoryGrid />
                <div className="space-y-4">
                  <AIPanel session={session} />
                  <SafetyFirstPanel />
                  <InfoPanel />
                </div>
              </div>
              <ActiveInvestigations cases={cases} />
            </>
          )}
          {view === "workspace" && <WorkspaceApp embedded />}
          {view === "demo" && <DemoApp embedded />}
          {view === "safety" && <SafetyApp embedded />}
          {view === "evaluation" && <EvaluationView embedded />}
          {view === "review" && <ReviewApp staff={isStaff} embedded />}
        </main>
      </div>

      <nav className="border-t border-line bg-bg/85 px-2 py-2 backdrop-blur-2xl lg:hidden">
        <div className="flex items-center justify-around gap-2">
          <Link href="/?view=home" className="btn btn-sm btn-ghost px-3">
            Home
          </Link>
          <Link href="/?view=workspace" className="btn btn-sm btn-ghost px-3">
            Investigations
          </Link>
          <Link href="/?view=safety" className="btn btn-sm btn-ghost px-3">
            Safety
          </Link>
        </div>
      </nav>
      {authPanel}
    </div>
  );
}

