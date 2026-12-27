"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  FlaskConical,
  Info,
  Layers,
  ListChecks,
  LoaderCircle,
  LogIn,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  RefreshCw,
  Search,
  Send,
  ShieldAlert,
  Trash2,
  UserRound,
  X,
} from "lucide-react";
import type { AgentEvent, CaseRecord, CaseSummary, StatusActionInput } from "@/domain/schemas";
import { CaseHeader } from "@/components/CaseHeader";
import { DecisionDock, type StatusAction } from "@/components/DecisionDock";
import { Inspector, ProvenanceLegend } from "@/components/Inspector";
import { StatusPill } from "@/components/StatusPill";
import { DomainGlyph } from "@/components/DomainGlyph";
import { BrandLink, BrandMark } from "@/components/Brand";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Timeline, inspectorTabForEvent, type InspectorTab } from "@/components/Timeline";
import { UserAvatar } from "@/components/UserAvatar";
import { AuthPanel, type AuthMode } from "@/components/auth/AuthPanel";
import { IntakeSheet, type IntakeSubmission } from "@/components/workspace/IntakeSheet";
import { InvestigationCanvas } from "@/components/workspace/InvestigationCanvas";
import { ProfilePanel } from "@/components/workspace/ProfilePanel";
import {
  apiFetch,
  ApiError,
  consumeNdjson,
  mergeEvents,
  type StreamStateLine,
} from "@/lib/client";
import type {
  CaseCreateResponse,
  CaseGetResponse,
  CaseListResponse,
  EvidenceUploadResponse,
  PublicUser,
  SessionResponse,
  StatusActionResponse,
} from "@/lib/api-types";
import { displayStatus } from "@/domain/state";
import { clientRunnable } from "@/lib/runnable";
import { onSessionChanged } from "@/lib/session-events";
import { cn, relativeTime } from "@/lib/utils";

function messageOf(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error) return error.message;
  return "Something went wrong. Please try again.";
}

interface BootData {
  session: SessionResponse;
  cases: CaseSummary[];
  deepLinked: CaseRecord | null;
  missingRequested: string | null;
  openProfile: boolean;
}

/**
 * Session + case list + optional deep link, fetched outside the component for
 * use in async callbacks. A deep link from the safety page (`/workspace?case=`)
 * is rewritten to the persistent `/cases/<id>` URL; one-shot query flags are
 * dropped once they have been consumed.
 */
async function loadBootData(initialCaseId?: string): Promise<BootData> {
  const session = await apiFetch<SessionResponse>("/api/session");
  const res = await apiFetch<CaseListResponse>("/api/cases");
  const url = new URL(window.location.href);
  const requested = initialCaseId ?? url.searchParams.get("case");
  const openProfile = url.searchParams.get("profile") === "1";
  let deepLinked: CaseRecord | null = null;
  let missingRequested: string | null = null;
  if (requested) {
    if (res.cases.some((c) => c.id === requested)) {
      try {
        const r = await apiFetch<CaseGetResponse>(`/api/cases/${encodeURIComponent(requested)}`);
        deepLinked = r.case;
      } catch (e) {
        if (e instanceof ApiError && e.status === 404) missingRequested = requested;
      }
    } else {
      missingRequested = requested;
    }
  }
  const target = deepLinked ? `/cases/${encodeURIComponent(deepLinked.state.id)}` : url.pathname;
  if (window.location.pathname + window.location.search !== target) {
    window.history.replaceState(null, "", target);
  }
  return { session, cases: res.cases, deepLinked, missingRequested, openProfile };
}

function initialTabFor(record: CaseRecord): InspectorTab {
  return record.state.evidence.length > 0 ? "evidence" : record.state.draft ? "draft" : "findings";
}

const SIDEBAR_KEY = "fs-sidebar";
const SIDEBAR_EVENT = "fs-sidebar-change";

function subscribeSidebar(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(SIDEBAR_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(SIDEBAR_EVENT, onChange);
  };
}

function readSidebarCollapsed(): boolean {
  try {
    return window.localStorage.getItem(SIDEBAR_KEY) === "collapsed";
  } catch {
    return false;
  }
}

export function WorkspaceApp({ initialCaseId, embedded = false }: { initialCaseId?: string; embedded?: boolean } = {}) {
  const [session, setSession] = useState<SessionResponse | null>(null);
  const [booting, setBooting] = useState(true);
  const [bootError, setBootError] = useState<string | null>(null);
  const [cases, setCases] = useState<CaseSummary[]>([]);
  const [view, setView] = useState<"intake" | "case">("intake");
  const [active, setActive] = useState<CaseRecord | null>(null);
  const [missingCaseId, setMissingCaseId] = useState<string | null>(null);
  const [openBusy, setOpenBusy] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [stage, setStage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>("findings");
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState<AuthMode | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const sidebarCollapsed = useSyncExternalStore(subscribeSidebar, readSidebarCollapsed, () => false);
  const [claimBusy, setClaimBusy] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmDeleteActive, setConfirmDeleteActive] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const activeIdRef = useRef<string | null>(null);
  useEffect(() => {
    activeIdRef.current = active?.state.id ?? null;
  }, [active]);

  const toggleSidebar = useCallback(() => {
    const next = !readSidebarCollapsed();
    try {
      window.localStorage.setItem(SIDEBAR_KEY, next ? "collapsed" : "expanded");
    } catch {
      /* storage unavailable: the in-memory event still updates this tab */
    }
    window.dispatchEvent(new Event(SIDEBAR_EVENT));
  }, []);

  const refreshCases = useCallback(async () => {
    try {
      const res = await apiFetch<CaseListResponse>("/api/cases");
      setCases(res.cases);
      // If the principal changed (sign-in, sign-out, deletion, claim), a case
      // that used to be open may no longer be visible â€” never keep showing it.
      const cur = activeIdRef.current;
      if (cur && !res.cases.some((c) => c.id === cur)) {
        activeIdRef.current = null;
        setActive(null);
        setView("intake");
        setMissingCaseId(null);
        window.history.replaceState(null, "", "/workspace");
      }
    } catch {
      /* the case list is secondary; keep the last known list on transient errors */
    }
  }, []);

  /** Re-read the signed-in principal (after auth, sign-out or guest-claim) and its cases. */
  const refreshIdentity = useCallback(async () => {
    try {
      const res = await apiFetch<SessionResponse>("/api/session");
      setSession(res);
      await refreshCases();
    } catch {
      /* keep the previous session snapshot on transient errors */
    }
  }, [refreshCases]);

  useEffect(
    () =>
      onSessionChanged(() => {
        void refreshIdentity();
      }),
    [refreshIdentity],
  );

  const boot = useCallback(async () => {
    try {
      const data = await loadBootData(initialCaseId);
      setSession(data.session);
      setCases(data.cases);
      setMissingCaseId(null);
      if (data.deepLinked) {
        setActive(data.deepLinked);
        setView("case");
        setSelectedEventId(null);
        setInspectorTab(initialTabFor(data.deepLinked));
      } else if (data.missingRequested) {
        if (initialCaseId) setMissingCaseId(data.missingRequested);
        else setNotice("That investigation is not available in this session.");
        setActive(null);
        setView("intake");
      }
      if (data.openProfile) setProfileOpen(true);
    } catch (e) {
      setBootError(messageOf(e));
    } finally {
      setBooting(false);
    }
  }, [initialCaseId]);

  useEffect(() => {
    let cancelled = false;
    void loadBootData(initialCaseId).then(
      (data) => {
        if (cancelled) return;
        setSession(data.session);
        setCases(data.cases);
        if (data.deepLinked) {
          setActive(data.deepLinked);
          setView("case");
          setSelectedEventId(null);
          setInspectorTab(initialTabFor(data.deepLinked));
        } else if (data.missingRequested) {
          if (initialCaseId) setMissingCaseId(data.missingRequested);
          else setNotice("That investigation is not available in this session.");
        }
        if (data.openProfile) setProfileOpen(true);
        setBooting(false);
      },
      (e: unknown) => {
        if (cancelled) return;
        setBootError(messageOf(e));
        setBooting(false);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [initialCaseId]);

  const reloadCase = useCallback(async (caseId: string, silent = false): Promise<boolean> => {
    try {
      const res = await apiFetch<CaseGetResponse>(`/api/cases/${caseId}`);
      setActive(res.case);
      return true;
    } catch (e) {
      if (!silent && e instanceof ApiError && e.status === 404) {
        setActive(null);
        setView("intake");
        window.history.replaceState(null, "", "/workspace");
      }
      return false;
    }
  }, []);

  const openCase = useCallback(
    async (id: string) => {
      setError(null);
      setNotice(null);
      setOpenBusy(id);
      setDrawerOpen(false);
      try {
        const res = await apiFetch<CaseGetResponse>(`/api/cases/${encodeURIComponent(id)}`);
        setActive(res.case);
        setView("case");
        setMissingCaseId(null);
        setSelectedEventId(null);
        setConfirmDeleteActive(false);
        setInspectorTab(initialTabFor(res.case));
        window.history.replaceState(null, "", `/cases/${encodeURIComponent(id)}`);
      } catch (e) {
        setError(messageOf(e));
      } finally {
        setOpenBusy(null);
      }
    },
    [],
  );

  const newInvestigation = useCallback(() => {
    if (busy) return;
    setActive(null);
    setView("intake");
    setMissingCaseId(null);
    setError(null);
    setNotice(null);
    setDrawerOpen(false);
    setConfirmDeleteActive(false);
    window.history.replaceState(null, "", "/workspace");
  }, [busy]);

  /** Consumes an NDJSON stream, merging events and the final state into the active case. */
  const consumeStream = useCallback(async (url: string, init: RequestInit, caseId: string): Promise<{ last: StreamStateLine | null; streamError: string | null }> => {
    const headers = new Headers(init.headers);
    if (init.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
    let last: StreamStateLine | null = null;
    let streamError: string | null = null;
    const res = await fetch(url, { credentials: "same-origin", ...init, headers });
    await consumeNdjson(res, {
      onEvent: (event: AgentEvent) => {
        setActive((prev) =>
          prev && prev.state.id === caseId ? { ...prev, events: mergeEvents(prev.events, [event]) } : prev,
        );
      },
      onState: (line) => {
        last = line;
        setActive((prev) => {
          if (prev && prev.state.id === line.state.id) return { state: line.state, events: prev.events };
          if (activeIdRef.current && activeIdRef.current !== line.state.id) return prev;
          return { state: line.state, events: [] };
        });
      },
      onError: (line) => {
        streamError = line.message;
        setError(line.message);
      },
    });
    return { last, streamError };
  }, []);

  const streamRun = useCallback(
    async (url: string, init: RequestInit, caseId: string) => {
      setBusy(true);
      setError(null);
      try {
        const { streamError } = await consumeStream(url, init, caseId);
        if (streamError) await reloadCase(caseId, true);
      } catch (e) {
        setError(messageOf(e));
        await reloadCase(caseId, true);
      } finally {
        setBusy(false);
        await refreshCases();
      }
    },
    [consumeStream, refreshCases, reloadCase],
  );

  /* â”€â”€ Intake / create â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */

  const createCase = useCallback(
    async (submission: IntakeSubmission) => {
      setBusy(true);
      setError(null);
      setNotice(null);
      setConfirmDeleteActive(false);
      setMissingCaseId(null);
      let created: CaseRecord | null = null;
      try {
        setStage("Creating the caseâ€¦");
        const res = await apiFetch<CaseCreateResponse>("/api/cases", {
          method: "POST",
          body: JSON.stringify(submission.input),
        });
        created = res.case;
        activeIdRef.current = res.case.state.id;
        setActive(res.case);
        setView("case");
        setSelectedEventId(null);
        setInspectorTab(submission.uploads.length > 0 ? "evidence" : "findings");
        window.history.replaceState(null, "", `/cases/${encodeURIComponent(res.case.state.id)}`);

        // Optional display name is saved to the profile, separate from the case.
        const wantedName = submission.displayName.trim();
        if (wantedName && wantedName !== (session?.user.displayName ?? "")) {
          try {
            const r = await apiFetch<{ user: PublicUser | null }>("/api/session", {
              method: "PATCH",
              body: JSON.stringify({ displayName: wantedName }),
            });
            if (r.user) setSession((prev) => (prev ? { ...prev, user: r.user! } : prev));
          } catch {
            /* non-fatal: the case itself was created */
          }
        }

        const uploadErrors: string[] = [];
        for (const upload of submission.uploads) {
          setStage(`Uploading ${upload.file.name}â€¦`);
          try {
            const form = new FormData();
            form.append("file", upload.file, upload.file.name);
            form.append("role", upload.role);
            form.append("consent", "true");
            const up = await apiFetch<EvidenceUploadResponse>(`/api/cases/${res.case.state.id}/evidence`, {
              method: "POST",
              body: form,
            });
            const nextState = up.case.state;
            setActive((prev) => (prev && prev.state.id === nextState.id ? { ...prev, state: nextState } : prev));
          } catch (e) {
            uploadErrors.push(`${upload.file.name}: ${messageOf(e)}`);
          }
        }

        setStage("Agent running â€” streaming each real stepâ€¦");
        await refreshCases();
        await consumeStream(`/api/cases/${res.case.state.id}/run`, { method: "POST", body: "{}" }, res.case.state.id).then(
          async ({ streamError }) => {
            if (streamError) await reloadCase(res!.case.state.id, true);
          },
        );
        if (uploadErrors.length > 0) {
          setNotice(`The case ran, but some attachments were not added: ${uploadErrors.join(" Â· ")}`);
        }
      } catch (e) {
        setError(messageOf(e));
        if (created) await reloadCase(created.state.id, true);
        else setView("intake");
      } finally {
        setBusy(false);
        setStage(null);
        await refreshCases();
      }
    },
    [consumeStream, refreshCases, reloadCase, session],
  );

  /* â”€â”€ Case actions â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */

  const handleAnswer = useCallback(
    (answer: string) => {
      const id = activeIdRef.current;
      if (!id || busy) return;
      void streamRun(`/api/cases/${id}/respond`, { method: "POST", body: JSON.stringify({ answer }) }, id);
    },
    [busy, streamRun],
  );

  const handleApproval = useCallback(
    (decision: "approve" | "reject", note?: string) => {
      const id = activeIdRef.current;
      if (!id || busy) return;
      void streamRun(
        `/api/cases/${id}/approval`,
        { method: "POST", body: JSON.stringify({ decision, ...(note ? { note } : {}) }) },
        id,
      );
    },
    [busy, streamRun],
  );

  const handleEditDraft = useCallback(
    async (body: string) => {
      const id = activeIdRef.current;
      if (!id || busy) return;
      setBusy(true);
      setError(null);
      setNotice(null);
      try {
        const { last, streamError } = await consumeStream(`/api/cases/${id}/draft`, { method: "PATCH", body: JSON.stringify({ body }) }, id);
        if (streamError) {
          await reloadCase(id, true);
        } else if (last?.notRunReason) {
          setNotice(`Draft saved, but not run: ${last.notRunReason}`);
        }
      } catch (e) {
        setError(messageOf(e));
        await reloadCase(id, true);
      } finally {
        setBusy(false);
        await refreshCases();
      }
    },
    [busy, consumeStream, refreshCases, reloadCase],
  );

  const handleStatus = useCallback(
    async (action: StatusAction, extra?: Partial<StatusActionInput>) => {
      const id = activeIdRef.current;
      if (!id || busy) return;
      setBusy(true);
      setError(null);
      setNotice(null);
      try {
        const res = await apiFetch<StatusActionResponse>(`/api/cases/${id}/status`, {
          method: "POST",
          body: JSON.stringify({ action, ...(extra ?? {}) }),
        });
        setActive((prev) => ({
          state: res.case.state,
          events: mergeEvents(prev && prev.state.id === res.case.state.id ? prev.events : [], res.case.events),
        }));
        if ((action === "reopen" || action === "complete_follow_up") && res.runnable) {
          await consumeStream(`/api/cases/${id}/run`, { method: "POST", body: "{}" }, id).then(async ({ streamError }) => {
            if (streamError) await reloadCase(id, true);
          });
        } else if (action === "reopen" && !res.runnable && res.notRunnableReason) {
          setNotice(`Case reopened. ${res.notRunnableReason}`);
        } else if (action === "reopen") {
          setNotice("Case reopened. Run the investigation to continue.");
        }
      } catch (e) {
        setError(messageOf(e));
        await reloadCase(id, true);
      } finally {
        setBusy(false);
        await refreshCases();
      }
    },
    [busy, consumeStream, refreshCases, reloadCase],
  );

  const handleRun = useCallback(() => {
    const id = activeIdRef.current;
    if (!id || busy) return;
    void streamRun(`/api/cases/${id}/run`, { method: "POST", body: "{}" }, id);
  }, [busy, streamRun]);

  const deleteCase = useCallback(
    async (id: string) => {
      setDeletingId(id);
      setError(null);
      setNotice(null);
      try {
        await apiFetch<{ ok: true }>(`/api/cases/${id}`, { method: "DELETE" });
        if (activeIdRef.current === id) {
          setActive(null);
          setView("intake");
          setMissingCaseId(null);
          window.history.replaceState(null, "", "/workspace");
        }
        setConfirmDeleteId(null);
        setConfirmDeleteActive(false);
        setNotice("Case deleted â€” its timeline, draft, attachments and approvals are removed.");
        await refreshCases();
      } catch (e) {
        setError(messageOf(e));
      } finally {
        setDeletingId(null);
      }
    },
    [refreshCases],
  );

  const handleSelectEvent = useCallback((event: AgentEvent) => {
    setSelectedEventId(event.id);
    const tab = inspectorTabForEvent(event);
    if (tab) setInspectorTab(tab);
  }, []);

  const handleUserChange = useCallback((user: PublicUser) => {
    setSession((prev) => (prev ? { ...prev, user } : prev));
  }, []);

  const handleDataDeleted = useCallback(() => {
    setProfileOpen(false);
    setActive(null);
    setCases([]);
    setMissingCaseId(null);
    setView("intake");
    setNotice("All cases and session data were deleted.");
    setBooting(true);
    setBootError(null);
    window.history.replaceState(null, "", "/workspace");
    void boot();
  }, [boot]);

  const claimGuestCases = useCallback(async () => {
    setClaimBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await apiFetch<{ casesMoved: number }>("/api/account/claim", { method: "POST", body: "{}" });
      await refreshIdentity();
      setNotice(
        res.casesMoved > 0
          ? `Moved ${res.casesMoved} guest case${res.casesMoved === 1 ? "" : "s"} into your account.`
          : "There were no guest cases in this browser session to move.",
      );
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setClaimBusy(false);
    }
  }, [refreshIdentity]);

  const activeState = active?.state ?? null;
  const runnable = activeState ? clientRunnable(activeState) : { ok: false as const, reason: "" };
  const isAccount = session?.auth.kind === "account";
  const isStaff = session?.auth.role === "reviewer" || session?.auth.role === "admin";
  const accountLabel = session?.user.displayName ?? session?.user.email ?? "Account";

  /* â”€â”€ Sidebar (expanded) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */

  const sidebar = (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center justify-between gap-2 px-4 pb-3 pt-4">
        <BrandLink />
        <div className="flex items-center gap-1">
          <button
            type="button"
            className="btn btn-sm btn-ghost hidden px-2 lg:inline-flex"
            onClick={toggleSidebar}
            aria-label="Collapse sidebar"
            title="Collapse sidebar"
          >
            <PanelLeftClose aria-hidden size={17} />
          </button>
          <button
            type="button"
            className="btn btn-sm btn-ghost px-2 lg:hidden"
            onClick={() => setDrawerOpen(false)}
            aria-label="Close menu"
          >
            <X aria-hidden size={17} />
          </button>
        </div>
      </div>

      <div className="px-4">
        <button type="button" className="btn btn-primary w-full" onClick={newInvestigation} disabled={busy} data-testid="new-investigation">
          <Plus aria-hidden size={16} /> New investigation
        </button>
      </div>

      <nav aria-label="Other surfaces" className="mt-3 grid gap-1 px-4">
        <Link
          href="/?view=safety"
          className="nav-item border-red/30 bg-[var(--red-soft)] text-red hover:border-red/50 hover:bg-[var(--red-soft)] hover:text-red"
        >
          <ShieldAlert aria-hidden size={15} /> Safety Â· emergency 112
        </Link>
        <Link href="/?view=demo" className="nav-item">
          <FlaskConical aria-hidden size={15} /> Interactive demo
        </Link>
        {isStaff && (
          <>
            <Link href="/?view=evaluation" className="nav-item">
              <Activity aria-hidden size={15} /> Evaluation dashboard
              <span className="tag tag-violet ml-auto">staff</span>
            </Link>
            <Link href="/?view=review" className="nav-item">
              <ListChecks aria-hidden size={15} /> Review queue
              <span className="tag tag-violet ml-auto">staff</span>
            </Link>
          </>
        )}
      </nav>

      <div className="mt-5 flex min-h-0 flex-1 flex-col">
        <div className="flex items-center justify-between px-4 pb-1.5">
          <h2 className="eyebrow m-0">Case memory</h2>
          <span className="font-mono text-[10.5px] text-muted">{cases.length}</span>
        </div>
        <div className="thin-scroll min-h-0 flex-1 overflow-y-auto px-2.5 pb-3">
          {cases.length === 0 ? (
            <p className="mx-1.5 rounded-xl border border-dashed border-line px-3 py-4 text-[12.5px] leading-relaxed text-muted">
              {isAccount
                ? "No cases yet. Investigations you start are saved to your account and appear here on every device you sign in to."
                : "No cases yet. Investigations you start in this browser appear here; only this guest session can see them."}
            </p>
          ) : (
            <ul className="m-0 grid list-none gap-1 p-0">
              {cases.map((c) => {
                const isActive = active?.state.id === c.id && view === "case";
                const shown = displayStatus({ status: c.status, followUp: null });
                const confirming = confirmDeleteId === c.id;
                return (
                  <li key={c.id}>
                    <div
                      className={cn(
                        "rounded-xl border transition-colors",
                        isActive ? "border-line-strong bg-surface2" : "border-transparent hover:bg-surface",
                      )}
                    >
                      <div className="flex items-start gap-1">
                        <button
                          type="button"
                          onClick={() => void openCase(c.id)}
                          disabled={openBusy !== null && openBusy !== c.id}
                          aria-current={isActive ? "page" : undefined}
                          className="min-w-0 flex-1 rounded-xl px-2.5 py-2 text-left"
                        >
                          <span className="flex items-start gap-2">
                            <span className="mt-0.5">
                              <DomainGlyph domain={c.domain} size={15} />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="line-clamp-2 block text-[13px] font-semibold leading-snug text-ink">{c.title}</span>
                              <span className="mt-1 flex flex-wrap items-center gap-1.5">
                                <StatusPill status={shown} />
                                <span className="font-mono text-[10px] text-muted">{relativeTime(c.updatedAt)}</span>
                                {c.isDemo && <span className="tag tag-amber">demo</span>}
                              </span>
                            </span>
                          </span>
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm btn-ghost mt-1 shrink-0 px-1.5"
                          aria-label={`Delete case: ${c.title}`}
                          disabled={busy || deletingId !== null}
                          onClick={() => setConfirmDeleteId(confirming ? null : c.id)}
                        >
                          {openBusy === c.id ? <LoaderCircle aria-hidden size={14} className="animate-spin" /> : <Trash2 aria-hidden size={14} />}
                        </button>
                      </div>
                      {confirming && (
                        <div className="flex flex-wrap items-center gap-2 border-t border-line px-2.5 py-2 text-[12px] text-soft">
                          <span className="min-w-0 flex-1">Delete this case and its attachments?</span>
                          <button
                            type="button"
                            className="btn btn-sm btn-danger"
                            disabled={deletingId === c.id}
                            onClick={() => void deleteCase(c.id)}
                          >
                            {deletingId === c.id ? "Deletingâ€¦" : "Delete"}
                          </button>
                          <button type="button" className="btn btn-sm btn-ghost" onClick={() => setConfirmDeleteId(null)} disabled={deletingId === c.id}>
                            Cancel
                          </button>
                        </div>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      <div className="border-t border-line px-3 py-3">
        {session && (
          <button
            type="button"
            className="card flex w-full items-center gap-2.5 px-2.5 py-2 text-left transition-colors hover:border-line-strong"
            onClick={() => {
              setProfileOpen(true);
              setDrawerOpen(false);
            }}
            aria-label={isAccount ? `Profile & privacy: ${accountLabel}` : "Profile & privacy â€” guest session"}
            data-testid="open-profile"
          >
            <UserAvatar image={session.user.image} name={isAccount ? accountLabel : session.user.displayName ?? "Guest"} size={32} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13px] font-semibold text-ink">{isAccount ? accountLabel : "Guest session"}</span>
              <span className="block truncate font-mono text-[10px] text-muted">
                {isAccount ? (session.user.email ?? "account") : "Profile & privacy"}
              </span>
            </span>
            {isStaff ? <span className="tag tag-violet">{session.auth.role}</span> : <span className="font-mono text-[10px] text-muted">Profile &amp; privacy</span>}
          </button>
        )}
        {session && !isAccount && (
          <button
            type="button"
            className="btn btn-sm mt-2 w-full"
            onClick={() => {
              setDrawerOpen(false);
              setAuthOpen("signin");
            }}
            data-testid="sidebar-signin"
          >
            <LogIn aria-hidden size={14} /> Sign in to keep cases
          </button>
        )}
        {session && (
          <p className="mt-2 mb-0 px-1 text-[11px] leading-relaxed text-muted">
            {session.user.phoneVerified ? "Phone check: mock, completed Â· " : ""}
            {session.capabilities.ephemeralStorage
              ? "Storage: in-memory (ephemeral) â€” lost on server restart."
              : "Storage: server-side case store."}
            {!session.capabilities.geminiPlanner ? " AI planner: local policy." : ""}
            {!session.capabilities.geminiPerception ? " Photo AI: not configured." : ""}
          </p>
        )}
      </div>
    </div>
  );

  /* â”€â”€ Sidebar (collapsed icon rail, desktop only) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */

  const rail = (
    <div className="flex h-full flex-col items-center gap-2 py-3">
      <Link href="/?view=workspace" aria-label="FixSolution workspace" className="mb-1 inline-flex rounded-xl p-1.5 transition-colors hover:bg-surface2">
        <BrandMark compact />
      </Link>
      <button type="button" className="btn btn-sm btn-ghost h-10 w-10 px-0" onClick={toggleSidebar} aria-label="Expand sidebar" title="Expand sidebar">
        <PanelLeftOpen aria-hidden size={18} />
      </button>
      <button
        type="button"
        className="btn btn-primary btn-sm h-10 w-10 px-0"
        onClick={newInvestigation}
        disabled={busy}
        aria-label="New investigation"
        title="New investigation"
      >
        <Plus aria-hidden size={17} />
      </button>
      <span className="my-1 h-px w-7 bg-line" aria-hidden />
      <Link href="/?view=safety" className="btn btn-sm btn-ghost h-10 w-10 px-0 text-red" aria-label="Safety and emergency 112" title="Safety Â· emergency 112">
        <ShieldAlert aria-hidden size={17} />
      </Link>
      <Link href="/?view=demo" className="btn btn-sm btn-ghost h-10 w-10 px-0" aria-label="Interactive demo" title="Interactive demo">
        <FlaskConical aria-hidden size={17} />
      </Link>
      {isStaff && (
        <>
          <Link href="/?view=evaluation" className="btn btn-sm btn-ghost h-10 w-10 px-0" aria-label="Evaluation dashboard" title="Evaluation dashboard">
            <Activity aria-hidden size={17} />
          </Link>
          <Link href="/?view=review" className="btn btn-sm btn-ghost h-10 w-10 px-0" aria-label="Review queue" title="Review queue">
            <ListChecks aria-hidden size={17} />
          </Link>
        </>
      )}
      <span className="flex-1" />
      <button
        type="button"
        className="btn btn-sm btn-ghost h-10 w-10 px-0"
        onClick={() => {
          if (isAccount) setProfileOpen(true);
          else setAuthOpen("signin");
        }}
        aria-label={isAccount ? `Profile & privacy: ${accountLabel}` : "Sign in"}
        title={isAccount ? `Profile & privacy: ${accountLabel}` : "Sign in"}
      >
        {isAccount && session ? <UserAvatar image={session.user.image} name={accountLabel} size={26} /> : <LogIn aria-hidden size={17} />}
      </button>
    </div>
  );

  /* â”€â”€ Render â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */

  return (
    <div
      className={cn(
        "min-h-screen lg:grid",
        !embedded && (sidebarCollapsed ? "lg:grid-cols-[80px_minmax(0,1fr)]" : "lg:grid-cols-[300px_minmax(0,1fr)]"),
      )}
    >
      <a href="#workspace-main" className="skip-link">
        Skip to main content
      </a>

      {/* Desktop sidebar / icon rail (hidden when embedded in the home shell) */}
      {!embedded && (
        <aside
          className="sticky top-0 hidden h-screen border-r border-line lg:flex lg:flex-col glass-frosted"
          aria-label="Workspace sidebar"
        >
          {sidebarCollapsed ? rail : sidebar}
        </aside>
      )}

      {/* Mobile drawer */}
      {!embedded && drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="presentation">
          <div className="absolute inset-0 bg-black/65 backdrop-blur-sm" onClick={() => setDrawerOpen(false)} aria-hidden />
          <div
            className="glass-strong absolute inset-y-0 left-0 w-[min(320px,88vw)] overflow-hidden rounded-r-[24px]"
            role="dialog"
            aria-modal="true"
            aria-label="Workspace menu"
          >
            {sidebar}
          </div>
        </div>
      )}

      <div className="min-w-0">
        {/* Top bar (all breakpoints; drawer trigger only below lg) */}
        <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-line glass-crystal px-3 sm:h-16 sm:px-5 lg:px-7">
          {!embedded && (
            <>
              <button
                type="button"
                className="btn btn-sm btn-ghost px-2 lg:hidden"
                onClick={() => setDrawerOpen(true)}
                aria-label="Open workspace menu"
              >
                <Menu aria-hidden size={18} />
              </button>
              <div className="lg:hidden">
                <BrandLink />
              </div>
            </>
          )}
          <div className="hidden min-w-0 flex-1 items-center gap-2 lg:flex">
            {!embedded && (
              <Link href="/?view=workspace" className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted transition-colors hover:text-ink">
                Workspace
              </Link>
            )}
            {view === "case" && activeState && (
              <>
                <span className="text-muted" aria-hidden>/</span>
                <span className="max-w-[440px] truncate text-[13.5px] font-semibold text-ink">{activeState.title}</span>
              </>
            )}
            {missingCaseId && (
              <>
                <span className="text-muted" aria-hidden>/</span>
                <span className="font-mono text-[12px] text-muted">case not available</span>
              </>
            )}
          </div>
          <span className="flex-1 lg:hidden" />
          <Link
            href="/safety#emergency"
            className="inline-flex min-h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-red/45 bg-[var(--red-soft)] px-2.5 text-[12.5px] font-semibold text-red transition-colors hover:border-red"
          >
            <ShieldAlert aria-hidden size={14} />
            <span className="hidden sm:inline">Emergency Â· 112</span>
            <span className="sm:hidden">112</span>
          </Link>
          <ThemeToggle />
          {session && isAccount ? (
            <button
              type="button"
              className="inline-flex min-h-9 shrink-0 items-center gap-2 rounded-xl border border-line bg-surface2/60 px-2 py-1.5 text-[12.5px] font-semibold text-ink transition-colors hover:border-line-strong"
              onClick={() => setProfileOpen(true)}
              aria-label={`Profile & privacy: ${accountLabel}`}
              data-testid="open-profile-top"
            >
              <UserAvatar image={session.user.image} name={accountLabel} size={24} />
              <span className="hidden max-w-[120px] truncate md:inline">{accountLabel}</span>
              {isStaff && <span className="tag tag-violet hidden sm:inline-flex">{session.auth.role}</span>}
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-primary btn-sm shrink-0"
              onClick={() => setAuthOpen("signin")}
              aria-label="Sign in or create an account"
              data-testid="open-auth"
            >
              <LogIn aria-hidden size={14} />
              <span className="hidden sm:inline">Sign in</span>
            </button>
          )}
        </header>

        <main
          id="workspace-main"
          tabIndex={-1}
          className="mx-auto w-full max-w-[1500px] px-3 pb-28 pt-4 outline-none sm:px-5 lg:px-7 lg:pb-12 lg:pt-6"
        >
          {booting && !session ? (
            <div className="panel grid min-h-[320px] place-items-center px-6 py-16 text-center" role="status" aria-live="polite">
              <div>
                <LoaderCircle aria-hidden size={22} className="mx-auto animate-spin text-accent" />
                <p className="mt-3 mb-0 text-[14px] font-semibold text-ink">Opening your workspaceâ€¦</p>
                <p className="mt-1 mb-0 text-[12.5px] text-muted">Checking the session cookie, account and case store.</p>
              </div>
            </div>
          ) : bootError ? (
            <div className="panel px-5 py-8 text-center sm:px-8">
              <div className="eyebrow mb-1.5">Workspace unavailable</div>
              <h1 className="display m-0 text-[30px] text-ink">The workspace could not be loaded</h1>
              <p role="alert" className="mx-auto mt-2 mb-4 max-w-[60ch] text-[14px] leading-relaxed text-soft">{bootError}</p>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  setBooting(true);
                  setBootError(null);
                  void boot();
                }}
              >
                <RefreshCw aria-hidden size={15} /> Try again
              </button>
              <p className="mt-4 mb-0 text-[12.5px] text-muted">
                In an emergency, call <a href="tel:112" className="link">112</a> or <a href="tel:181" className="link">181</a> â€” no app needed.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {session && isAccount && session.auth.canClaimGuest && (
                <div className="panel flex flex-wrap items-center justify-between gap-3 border-teal/35 bg-[var(--teal-soft)] px-4 py-3">
                  <div className="flex min-w-0 items-start gap-2.5">
                    <UserRound aria-hidden size={16} className="mt-0.5 shrink-0 text-teal" />
                    <p className="m-0 max-w-[76ch] text-[13px] leading-relaxed text-soft">
                      <strong className="font-semibold text-ink">Guest cases found in this browser.</strong> Move investigations created before you signed in
                      into {session.user.email ?? "your account"} â€” only this browserâ€™s signed guest session is touched.
                    </p>
                  </div>
                  <button
                    type="button"
                    className="btn btn-sm btn-teal shrink-0"
                    onClick={() => void claimGuestCases()}
                    disabled={claimBusy}
                    data-testid="claim-guest-cases"
                  >
                    {claimBusy ? <LoaderCircle aria-hidden size={14} className="animate-spin" /> : <ArrowRight aria-hidden size={14} />}
                    {claimBusy ? "Movingâ€¦" : "Move guest cases"}
                  </button>
                </div>
              )}

              {(error || notice) && (
                <div className="space-y-2">
                  {error && (
                    <div role="alert" className="flex items-start gap-2.5 rounded-xl border border-amber/50 bg-[var(--amber-soft)] px-3.5 py-3 text-[13px] leading-relaxed text-soft">
                      <Info aria-hidden size={15} className="mt-0.5 shrink-0 text-amber" />
                      <div className="min-w-0 flex-1">
                        <p className="m-0">{error}</p>
                        {view === "case" && activeState && (
                          <button type="button" className="btn btn-sm mt-2" onClick={() => void reloadCase(activeState.id)} disabled={busy}>
                            <RefreshCw aria-hidden size={13} /> Reload the case
                          </button>
                        )}
                      </div>
                      <button type="button" className="btn btn-sm btn-ghost px-1.5" onClick={() => setError(null)} aria-label="Dismiss error">
                        <X aria-hidden size={14} />
                      </button>
                    </div>
                  )}
                  {notice && (
                    <div role="status" className="flex items-start gap-2.5 rounded-xl border border-line bg-elev px-3.5 py-2.5 text-[13px] leading-relaxed text-soft">
                      <Info aria-hidden size={15} className="mt-0.5 shrink-0 text-teal" />
                      <p className="m-0 min-w-0 flex-1">{notice}</p>
                      <button type="button" className="btn btn-sm btn-ghost px-1.5" onClick={() => setNotice(null)} aria-label="Dismiss notice">
                        <X aria-hidden size={14} />
                      </button>
                    </div>
                  )}
                </div>
              )}

              {missingCaseId ? (
                <section className="panel relative overflow-hidden px-5 py-10 text-center sm:px-8" aria-labelledby="missing-case-heading">
                  <div className="pointer-events-none absolute -right-24 -top-28 h-64 w-64 rounded-full bg-[var(--violet-soft)] blur-3xl" aria-hidden />
                  <div className="relative">
                    <div className="eyebrow mb-2">Persistent case link</div>
                    <h1 id="missing-case-heading" className="display m-0 text-[32px] leading-tight text-ink sm:text-[40px]">
                      This case isnâ€™t available here
                    </h1>
                    <p className="mx-auto mt-3 mb-0 max-w-[62ch] text-[14px] leading-relaxed text-soft">
                      <span className="font-mono text-[12px] text-muted">{missingCaseId}</span> was not found for the session you are using now. Either the link is
                      mistyped, or the case belongs to a different guest session or account. FixSolution answers â€œnot foundâ€ for other peopleâ€™s cases so their
                      existence is never disclosed.
                    </p>
                    <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
                      <button type="button" className="btn btn-primary" onClick={newInvestigation}>
                        <Plus aria-hidden size={15} /> Start a new investigation
                      </button>
                      <Link href="/?view=workspace" className="btn">
                        Open workspace
                      </Link>
                      {!isAccount && (
                        <button type="button" className="btn btn-ghost" onClick={() => setAuthOpen("signin")}>
                          <LogIn aria-hidden size={15} /> Sign in to your account
                        </button>
                      )}
                    </div>
                  </div>
                </section>
              ) : view === "case" && active && activeState ? (
                <>
                  <CaseHeader state={activeState} mode="live" busy={busy}>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => void reloadCase(activeState.id)}
                      disabled={busy}
                      aria-label="Reload this case from the server"
                      title="Reload this case from the server"
                    >
                      <RefreshCw aria-hidden size={14} />
                    </button>
                    {!confirmDeleteActive ? (
                      <button type="button" className="btn btn-sm btn-danger" onClick={() => setConfirmDeleteActive(true)} disabled={busy} data-testid="delete-case">
                        <Trash2 aria-hidden size={14} /> Delete case
                      </button>
                    ) : (
                      <span className="inline-flex flex-wrap items-center gap-2 rounded-xl border border-line bg-elev px-2.5 py-1.5 text-[12.5px] text-soft">
                        Delete this case and its attachments?
                        <button
                          type="button"
                          className="btn btn-sm btn-danger"
                          onClick={() => void deleteCase(activeState.id)}
                          disabled={deletingId === activeState.id}
                          data-testid="delete-case-confirm"
                        >
                          {deletingId === activeState.id ? "Deletingâ€¦" : "Yes, delete"}
                        </button>
                        <button type="button" className="btn btn-sm btn-ghost" onClick={() => setConfirmDeleteActive(false)} disabled={deletingId === activeState.id}>
                          Cancel
                        </button>
                      </span>
                    )}
                  </CaseHeader>

                  <InvestigationCanvas state={activeState} events={active.events} busy={busy} onSelectEvent={handleSelectEvent} />

                  <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_400px]">
                    <div className="min-w-0 space-y-4">
                      <DecisionDock
                        state={activeState}
                        mode="live"
                        busy={busy}
                        canRun={runnable.ok && !busy}
                        runHint={runnable.ok ? undefined : runnable.reason}
                        onAnswer={handleAnswer}
                        onApproval={handleApproval}
                        onEditDraft={(body) => void handleEditDraft(body)}
                        onStatus={(action, extra) => void handleStatus(action, extra)}
                        onRun={handleRun}
                      />
                      <section aria-label="Mission timeline panel" className="panel px-3 py-4 sm:px-4">
                        <Timeline events={active.events} busy={busy} selectedId={selectedEventId} onSelect={handleSelectEvent} />
                      </section>
                    </div>
                    <div className="min-w-0 space-y-3 xl:sticky xl:top-[84px]">
                      <Inspector state={activeState} events={active.events} activeTab={inspectorTab} onTabChange={setInspectorTab} mode="live" />
                      <ProvenanceLegend />
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <IntakeSheet
                    busy={busy}
                    stage={stage}
                    error={null}
                    defaultDisplayName={session?.user.displayName ?? null}
                    signedIn={isAccount}
                    onClearError={() => setError(null)}
                    onCreate={(submission) => void createCase(submission)}
                  />

                  <section aria-label="What FixSolution does and does not do" className="grid gap-3 md:grid-cols-3">
                    {[
                      {
                        Icon: Search,
                        title: "It investigates, step by step",
                        body: "A bounded agent chooses tools from a fixed registry: classify, check urgency wording, read a photo or label, check location coverage, look up registries. Each step, argument and observation is on the live canvas and the timeline.",
                      },
                      {
                        Icon: Layers,
                        title: "It shows what is checked â€” and what is not",
                        body: "Labels say who provided or produced each finding. A legal record appears only after it passes the registry gate, and it is still marked not human-reviewed. Missing or unverified sources are withheld, not filled in.",
                      },
                      {
                        Icon: Send,
                        title: "It never submits for you",
                        body: "You approve the exact channel, URL and draft first. Approving only unlocks a link and a copy-ready draft; you submit it yourself. â€œSubmittedâ€ and â€œresolvedâ€ are always your own reports.",
                      },
                    ].map(({ Icon, title, body }) => (
                      <div key={title} className="card px-4 py-3.5">
                        <Icon aria-hidden size={17} className="text-accent" />
                        <h2 className="mt-2 mb-1 text-[14px] font-semibold leading-snug text-ink">{title}</h2>
                        <p className="m-0 text-[12.5px] leading-relaxed text-soft">{body}</p>
                      </div>
                    ))}
                  </section>

                  <section aria-label="Where to start" className="card flex flex-wrap items-center justify-between gap-3 px-4 py-3.5">
                    <div className="flex min-w-0 items-start gap-2.5">
                      <FlaskConical aria-hidden size={17} className="mt-0.5 shrink-0 text-soft" />
                      <p className="m-0 max-w-[78ch] text-[13px] leading-relaxed text-soft">
                        Want to see the whole path first? The reference demo runs four fictional scenarios with simulated actions, and never touches real cases.{" "}
                        <Link href="/?view=demo" className="link font-semibold">
                          Open the demo
                        </Link>
                        .
                      </p>
                    </div>
                    <Link href="/?view=demo" className="btn btn-sm shrink-0">
                      View demo scenarios <ArrowRight aria-hidden size={14} />
                    </Link>
                  </section>
                </>
              )}
            </div>
          )}
        </main>
      </div>

      {/* Mobile bottom navigation */}
      <nav
        aria-label="Mobile workspace navigation"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-bg/80 backdrop-blur-2xl lg:hidden"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        <div className="mx-auto grid max-w-[560px] grid-cols-4">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className={cn(
              "flex min-h-[58px] flex-col items-center justify-center gap-1 text-[10.5px] font-semibold transition-colors",
              view === "case" ? "text-accent" : "text-muted hover:text-ink",
            )}
          >
            <Menu aria-hidden size={18} /> Cases
          </button>
          <button
            type="button"
            onClick={newInvestigation}
            disabled={busy}
            className="flex min-h-[58px] flex-col items-center justify-center gap-1 text-[10.5px] font-semibold text-accent transition-colors disabled:opacity-50"
          >
            <Plus aria-hidden size={18} /> New
          </button>
          <Link href="/safety#emergency" className="flex min-h-[58px] flex-col items-center justify-center gap-1 text-[10.5px] font-semibold text-red">
            <ShieldAlert aria-hidden size={18} /> Safety 112
          </Link>
          <button
            type="button"
            onClick={() => {
              if (session && isAccount) setProfileOpen(true);
              else setAuthOpen("signin");
            }}
            className={cn(
              "flex min-h-[58px] flex-col items-center justify-center gap-1 text-[10.5px] font-semibold transition-colors",
              profileOpen ? "text-accent" : "text-muted hover:text-ink",
            )}
            aria-label={isAccount ? "Open account and profile" : "Sign in or open profile"}
          >
            {isAccount && session ? (
              <UserAvatar image={session.user.image} name={accountLabel} size={20} />
            ) : (
              <UserRound aria-hidden size={18} />
            )}
            {isAccount ? "Account" : "Sign in"}
          </button>
        </div>
      </nav>

      {profileOpen && session && (
        <ProfilePanel
          session={session}
          onClose={() => setProfileOpen(false)}
          onUserChange={handleUserChange}
          onDataDeleted={handleDataDeleted}
        />
      )}

      {authOpen && (
        <AuthPanel
          key={authOpen}
          initialMode={authOpen}
          devOutbox={Boolean(session?.auth.devOutbox)}
          onClose={() => setAuthOpen(null)}
          onAuthed={() => refreshIdentity()}
        />
      )}
    </div>
  );
}

