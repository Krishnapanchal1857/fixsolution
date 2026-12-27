"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  FlaskConical,
  Info,
  LoaderCircle,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  SkipForward,
  X,
} from "lucide-react";
import { DEMO_BANNER, DEMO_SCENARIOS, type DemoScenario } from "@/agent/fixtures";
import { DOMAIN_META } from "@/domain/constants";
import type { AgentEvent, CaseState, StatusActionInput } from "@/domain/schemas";
import { CaseHeader } from "@/components/CaseHeader";
import { DecisionDock } from "@/components/DecisionDock";
import { DomainGlyph } from "@/components/DomainGlyph";
import { Inspector, ProvenanceLegend } from "@/components/Inspector";
import { SiteNav } from "@/components/SiteNav";
import { Timeline, inspectorTabForEvent, type InspectorTab } from "@/components/Timeline";
import { apiFetch, ApiError, consumeNdjson, mergeEvents, type StreamStateLine } from "@/lib/client";
import type { SessionResponse } from "@/lib/api-types";
import { cn } from "@/lib/utils";

type DemoAction =
  | { type: "respond"; answer: string }
  | { type: "approval"; decision: "approve" | "reject"; note?: string }
  | { type: "edit_draft"; body: string }
  | { type: "status"; action: StatusActionInput["action"] };

type Speed = "paced" | "brisk" | "instant";
const SPEED_DELAY: Record<Speed, number> = { paced: 650, brisk: 240, instant: 0 };
const SPEED_LABEL: Record<Speed, string> = { paced: "Paced", brisk: "Brisk", instant: "Instant" };

function messageOf(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error) return error.message;
  return "Something went wrong. Please try again.";
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function DemoApp({ embedded = false }: { embedded?: boolean } = {}) {
  const [sessionReady, setSessionReady] = useState(false);
  const [sessionError, setSessionError] = useState<string | null>(null);
  const [activeScenario, setActiveScenario] = useState<DemoScenario | null>(null);
  const [events, setEvents] = useState<AgentEvent[]>([]);
  const [caseState, setCaseState] = useState<CaseState | null>(null);
  const [outcome, setOutcome] = useState<string | null>(null);
  const [planner, setPlanner] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [replaying, setReplaying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [speed, setSpeed] = useState<Speed>("paced");
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>("findings");
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);

  const tokenRef = useRef<string | null>(null);
  const delayRef = useRef<number>(SPEED_DELAY.paced);
  const skipRef = useRef(false);
  const runSeqRef = useRef(0);

  useEffect(() => {
    delayRef.current = SPEED_DELAY[speed];
  }, [speed]);

  const bootSession = useCallback(async () => {
    try {
      await apiFetch<SessionResponse>("/api/session");
      setSessionReady(true);
    } catch (e) {
      setSessionError(messageOf(e));
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    void apiFetch<SessionResponse>("/api/session").then(
      () => {
        if (!cancelled) setSessionReady(true);
      },
      (e: unknown) => {
        if (!cancelled) setSessionError(messageOf(e));
      },
    );
    return () => {
      cancelled = true;
    };
  }, []);

  const runTurn = useCallback(
    async (scenario: DemoScenario, opts: { token: string | null; action?: DemoAction }) => {
      const runId = ++runSeqRef.current;
      setBusy(true);
      setError(null);
      setNotice(null);
      setReplaying(false);
      skipRef.current = false;

      const turnEvents: AgentEvent[] = [];
      let stateLine: StreamStateLine | null = null;
      let errLine: string | null = null;
      try {
        const res = await fetch("/api/demo/run", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            scenarioId: scenario.id,
            ...(opts.token ? { token: opts.token } : {}),
            ...(opts.action ? { action: opts.action } : {}),
          }),
        });
        await consumeNdjson(res, {
          onEvent: (event) => turnEvents.push(event),
          onState: (line) => {
            stateLine = line;
          },
          onError: (line) => {
            errLine = line.message;
          },
        });
      } catch (e) {
        errLine = messageOf(e);
      }
      if (runId !== runSeqRef.current) return;
      if (errLine || !stateLine) {
        setError(errLine ?? "The demo turn ended without a result. Restart the scenario.");
        setBusy(false);
        setReplaying(false);
        return;
      }
      const line: StreamStateLine = stateLine;

      // Reveal the real engine events at a readable pace; the final state is applied last.
      const delay = delayRef.current;
      if (delay === 0) {
        setEvents((prev) => mergeEvents(prev, turnEvents));
      } else {
        setReplaying(true);
        for (let i = 0; i < turnEvents.length; i += 1) {
          const event = turnEvents[i]!;
          if (runId !== runSeqRef.current) return;
          setEvents((prev) => mergeEvents(prev, [event]));
          if (i < turnEvents.length - 1) {
            await sleep(delayRef.current);
            if (skipRef.current) {
              setEvents((prev) => mergeEvents(prev, turnEvents.slice(i + 1)));
              break;
            }
          }
        }
      }
      if (runId !== runSeqRef.current) return;
      setReplaying(false);
      setCaseState(line.state);
      tokenRef.current = line.demoToken ?? null;
      setOutcome(line.outcome);
      setPlanner(line.planner);
      if (line.notRunReason) setNotice(line.notRunReason);
      setBusy(false);
    },
    [],
  );

  const startScenario = useCallback(
    (scenario: DemoScenario) => {
      if (!sessionReady) {
        setSessionError(null);
        void bootSession();
        return;
      }
      runSeqRef.current += 1;
      tokenRef.current = null;
      setActiveScenario(scenario);
      setEvents([]);
      setCaseState(null);
      setOutcome(null);
      setPlanner(null);
      setError(null);
      setNotice(null);
      setSelectedEventId(null);
      setInspectorTab("findings");
      void runTurn(scenario, { token: null });
    },
    [bootSession, runTurn, sessionReady],
  );

  const restartScenario = useCallback(() => {
    if (!activeScenario) return;
    startScenario(activeScenario);
  }, [activeScenario, startScenario]);

  const backToScenarios = useCallback(() => {
    runSeqRef.current += 1;
    skipRef.current = true;
    setBusy(false);
    setReplaying(false);
    setActiveScenario(null);
    setEvents([]);
    setCaseState(null);
    tokenRef.current = null;
    setError(null);
    setNotice(null);
    setOutcome(null);
  }, []);

  const sendAction = useCallback(
    (action: DemoAction) => {
      if (!activeScenario || busy) return;
      void runTurn(activeScenario, { token: tokenRef.current, action });
    },
    [activeScenario, busy, runTurn],
  );

  const handleSelectEvent = useCallback((event: AgentEvent) => {
    setSelectedEventId(event.id);
    const tab = inspectorTabForEvent(event);
    if (tab) setInspectorTab(tab);
  }, []);

  const banner = (
    <div
      role="note"
      data-testid="demo-banner"
      className="sticky top-14 z-30 border-b border-amber/40 bg-[var(--amber-soft)] backdrop-blur"
    >
      <p className="mx-auto m-0 flex max-w-[1440px] items-start gap-2 px-3 py-2 text-[12.5px] font-semibold leading-snug text-ink sm:items-center sm:px-6 sm:text-[13.5px]">
        <FlaskConical aria-hidden size={15} className="mt-0.5 shrink-0 text-amber sm:mt-0" />
        <span>{DEMO_BANNER}</span>
      </p>
    </div>
  );

  /* â”€â”€ Scenario picker â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */

  if (!activeScenario) {
    return (
      <div className="min-h-screen">
        <a href="#demo-main" className="skip-link">Skip to main content</a>
        {!embedded && <SiteNav />}
        {banner}
        <main id="demo-main" className="mx-auto w-full max-w-[1440px] px-4 py-7 sm:px-6 lg:py-10">
          <div className="max-w-[76ch]">
            <div className="eyebrow mb-2">Reference demo Â· four fictional scenarios</div>
            <h1 className="display m-0 text-[38px] leading-[1.02] text-ink sm:text-[52px]">
              Watch the investigation, not a chat reply.
            </h1>
            <p className="mt-3 mb-0 text-[15px] leading-relaxed text-soft">
              Each scenario runs the same engine as the workspace inside a sandbox: a real policy planner, the real emergency gate, classifier, registry lookups
              and claim checker, with fictional inputs. Nothing is saved to the case store, and no government site is contacted or opened.
            </p>
          </div>

          {(sessionError || error) && (
            <div role="alert" className="mt-5 flex flex-wrap items-center gap-3 rounded-xl border border-amber/50 bg-[var(--amber-soft)] px-3.5 py-3 text-[13px] leading-relaxed text-soft">
              <span className="min-w-0 flex-1">{sessionError ?? error}</span>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  setSessionError(null);
                  void bootSession();
                }}
              >
                <RefreshCw aria-hidden size={14} /> Retry session
              </button>
            </div>
          )}

          <section aria-label="Demo scenarios" className="mt-6 grid gap-4 md:grid-cols-2">
            {DEMO_SCENARIOS.map((scenario) => (
              <article key={scenario.id} className="panel flex flex-col p-4 sm:p-5" data-testid={`demo-scenario-card-${scenario.id}`}>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="tag">
                    <DomainGlyph domain={scenario.domain} size={12} />
                    {DOMAIN_META[scenario.domain].name}
                  </span>
                  {scenario.setup === "photo" && <span className="tag">fictional photo</span>}
                  {scenario.setup === "label" && <span className="tag">fictional label image</span>}
                  {scenario.id === "stalking" && <span className="tag tag-amber">non-emergency Â· emergency notice shown first</span>}
                </div>
                <h2 className="display mt-3 mb-1.5 text-[26px] leading-tight text-ink">{scenario.title}</h2>
                <p className="m-0 flex-1 text-[13.5px] leading-relaxed text-soft">{scenario.blurb}</p>
                <p className="mt-3 mb-0 font-mono text-[11px] leading-relaxed text-muted">{scenario.pathPreview}</p>
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => startScenario(scenario)}
                    disabled={!sessionReady}
                    data-testid={`run-scenario-${scenario.id}`}
                  >
                    Run this scenario <ArrowRight aria-hidden size={15} />
                  </button>
                  {!sessionReady && !sessionError && (
                    <span className="inline-flex items-center gap-1.5 text-[12px] text-muted">
                      <LoaderCircle aria-hidden size={13} className="animate-spin" /> Starting demo sessionâ€¦
                    </span>
                  )}
                </div>
              </article>
            ))}
          </section>

          <section aria-label="What is real and what is simulated" className="panel mt-6 grid gap-4 p-4 sm:p-5 md:grid-cols-2">
            <div>
              <h2 className="m-0 text-[14px] font-semibold text-ink">What is real in the demo</h2>
              <ul className="mt-2 mb-0 grid list-disc gap-1 pl-5 text-[13px] leading-relaxed text-soft">
                <li>The same emergency phrase gate that runs before every step â€” near-miss and negation wording is handled.</li>
                <li>The same classifier model (bootstrap-trained) and the same registry records, so withheld legal candidates really are withheld.</li>
                <li>The same approval-hash check and draft claim verifier. Edited drafts that overclaim are blocked.</li>
                <li>Each timeline node is an actual tool call or decision with its real arguments, observation and output.</li>
              </ul>
            </div>
            <div>
              <h2 className="m-0 text-[14px] font-semibold text-ink">What is simulated</h2>
              <ul className="mt-2 mb-0 grid list-disc gap-1 pl-5 text-[13px] leading-relaxed text-soft">
                <li>All reports, names, places and images are fictional fixtures created for this demo.</li>
                <li>Photo and label reading use a fixture perception provider, not live OCR or vision.</li>
                <li>Approval, handoff, â€œI submitted itâ€, â€œresolvedâ€ and follow-ups are labelled simulated; no real site opens and nothing leaves this sandbox.</li>
                <li>Demo state travels in a sealed, expiring token in your browser tab â€” nothing is written to the case store.</li>
              </ul>
            </div>
          </section>
        </main>
      </div>
    );
  }

  /* â”€â”€ Scenario runner â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */

  const scenario = activeScenario;

  return (
    <div className="min-h-screen">
      <a href="#demo-main" className="skip-link">Skip to main content</a>
      {!embedded && <SiteNav />}
      {banner}
      <main id="demo-main" className="mx-auto w-full max-w-[1500px] px-3 py-4 sm:px-5 lg:px-7 lg:py-6">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className="btn btn-sm" onClick={backToScenarios}>
              â† All scenarios
            </button>
            <span className="font-mono text-[11px] uppercase tracking-[0.1em] text-muted">
              Scenario Â· {scenario.id.replace("_", " ")}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div role="group" aria-label="Reveal speed" className="inline-flex overflow-hidden rounded-lg border border-line">
              {(Object.keys(SPEED_LABEL) as Speed[]).map((s) => (
                <button
                  key={s}
                  type="button"
                  aria-pressed={speed === s}
                  onClick={() => setSpeed(s)}
                  className={cn(
                    "min-h-9 px-2.5 font-mono text-[11px] uppercase tracking-[0.06em] transition-colors",
                    speed === s ? "bg-surface3 text-ink" : "text-muted hover:bg-surface2 hover:text-ink",
                  )}
                >
                  {SPEED_LABEL[s]}
                </button>
              ))}
            </div>
            {replaying && (
              <button type="button" className="btn btn-sm" onClick={() => { skipRef.current = true; }}>
                <SkipForward aria-hidden size={14} /> Skip reveal
              </button>
            )}
            <button type="button" className="btn btn-sm" onClick={restartScenario} disabled={!sessionReady}>
              <RotateCcw aria-hidden size={14} /> Restart
            </button>
          </div>
        </div>

        {(error || notice) && (
          <div className="mb-3 space-y-2">
            {error && (
              <div role="alert" className="flex items-start gap-2.5 rounded-xl border border-amber/50 bg-[var(--amber-soft)] px-3.5 py-3 text-[13px] leading-relaxed text-soft">
                <Info aria-hidden size={15} className="mt-0.5 shrink-0 text-amber" />
                <div className="min-w-0 flex-1">
                  <p className="m-0">{error}</p>
                  <button type="button" className="btn btn-sm mt-2" onClick={restartScenario}>
                    <RotateCcw aria-hidden size={13} /> Restart the scenario
                  </button>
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

        {scenario.safetyNotice && (
          <div className="mb-3 flex items-start gap-2.5 rounded-xl border border-safety/40 bg-surface px-3.5 py-3 text-[13px] leading-relaxed text-soft" role="note">
            <ShieldAlert aria-hidden size={16} className="mt-0.5 shrink-0 text-safety" />
            <p className="m-0">
              {scenario.safetyNotice}{" "}
              <a href="tel:112" className="link font-semibold">Call 112</a> Â· <a href="tel:181" className="link font-semibold">Call 181</a> Â·{" "}
              <Link href="/safety#emergency" className="link">Emergency information</Link>
            </p>
          </div>
        )}

        {caseState ? (
          <>
            <CaseHeader state={caseState} mode="demo" busy={busy} as="h2">
              <span className="tag tag-amber">Simulated Â· nothing sent</span>
              {planner && (
                <span className="tag" title="Which planner chose the steps in the last run">
                  Planner: {planner === "gemini" ? "Gemini (validated)" : "local policy"}
                </span>
              )}
              {outcome && <span className="tag">Last outcome: {outcome.replace(/_/g, " ")}</span>}
            </CaseHeader>

            <div className="mt-4 grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_400px]">
              <div className="min-w-0 space-y-4">
                <DecisionDock
                  state={caseState}
                  mode="demo"
                  busy={busy}
                  canRun={false}
                  runHint={undefined}
                  onAnswer={(answer) => sendAction({ type: "respond", answer })}
                  onApproval={(decision, note) => sendAction({ type: "approval", decision, ...(note ? { note } : {}) })}
                  onEditDraft={(body) => sendAction({ type: "edit_draft", body })}
                  onStatus={(action, extra) => sendAction({ type: "status", action, ...(extra ?? {}) })}
                  onRun={() => undefined}
                />

                <section aria-label="Mission timeline panel" className="panel px-3 py-4 sm:px-4">
                  <Timeline events={events} busy={busy && !replaying} selectedId={selectedEventId} onSelect={handleSelectEvent} showPathHints />
                </section>
              </div>
              <div className="min-w-0 space-y-3 xl:sticky xl:top-[108px]">
                <Inspector state={caseState} events={events} activeTab={inspectorTab} onTabChange={setInspectorTab} mode="demo" />
                <ProvenanceLegend />
              </div>
            </div>
          </>
        ) : (
          <div className="panel px-4 py-5 sm:px-6">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="display m-0 text-[28px] leading-tight text-ink">{scenario.caseTitle}</h2>
              <span className="tag tag-amber">Demo scenario</span>
            </div>
            <p className="mt-1.5 mb-4 max-w-[80ch] text-[13.5px] leading-relaxed text-soft">
              {busy ? "Running the sandbox engine â€” each real step below will appear on the timeline." : scenario.blurb}
            </p>
            <Timeline events={events} busy selectedId={selectedEventId} onSelect={handleSelectEvent} showPathHints emptyHint="Starting the sandbox runâ€¦" />
          </div>
        )}
      </main>
    </div>
  );
}

