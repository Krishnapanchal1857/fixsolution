"use client";

import { useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  FileCheck2,
  Flag,
  Gavel,
  Layers,
  ListChecks,
  LoaderCircle,
  MapPin,
  OctagonAlert,
  PauseCircle,
  PenLine,
  Play,
  RefreshCw,
  ScanText,
  Search,
  Send,
  ShieldAlert,
  Sparkles,
  Square,
  Timer,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import type { AgentEvent, EventStatus } from "@/domain/schemas";
import { EVENT_STATUS_LABEL, WHAT_WOULD_CHANGE_PATH } from "@/lib/explain";
import { cn } from "@/lib/utils";
import { ProvenanceTag } from "./ProvenanceTag";

export type InspectorTab = "evidence" | "findings" | "sources" | "draft" | "log";

/** Which inspector tab a clicked timeline node should sync to. */
export function inspectorTabForEvent(event: AgentEvent): InspectorTab | null {
  switch (event.tool) {
    case "analyze_photo":
    case "extract_document_or_label":
      return "evidence";
    case "reverse_geocode":
    case "lookup_authority":
    case "retrieve_legal_sources":
    case "verify_legal_match":
    case "lookup_food_additive":
      return "sources";
    case "draft_complaint":
    case "verify_draft":
    case "request_approval":
    case "open_official_channel":
      return "draft";
    case "classify_issue":
    case "check_urgency":
    case "check_duplicates":
    case "finish":
      return "findings";
    case "ask_user":
      return "log";
    default:
      break;
  }
  if (event.type === "approval.recorded") return "draft";
  if (event.type === "handoff.opened") return "draft";
  return null;
}

const TOOL_META: Record<string, { Icon: LucideIcon; label: string }> = {
  classify_issue: { Icon: Layers, label: "Classify issue" },
  check_urgency: { Icon: ShieldAlert, label: "Check urgency" },
  analyze_photo: { Icon: Camera, label: "Analyze photo" },
  extract_document_or_label: { Icon: ScanText, label: "Read label or document" },
  reverse_geocode: { Icon: MapPin, label: "Check location coverage" },
  lookup_authority: { Icon: Send, label: "Look up official channels" },
  retrieve_legal_sources: { Icon: BookOpen, label: "Retrieve legal candidates" },
  verify_legal_match: { Icon: Gavel, label: "Verify legal sources" },
  lookup_food_additive: { Icon: Search, label: "Interpret additive codes" },
  check_duplicates: { Icon: ListChecks, label: "Check for related cases" },
  ask_user: { Icon: Search, label: "Ask you" },
  draft_complaint: { Icon: PenLine, label: "Draft" },
  verify_draft: { Icon: FileCheck2, label: "Verify draft claims" },
  request_approval: { Icon: Square, label: "Request approval" },
  open_official_channel: { Icon: Send, label: "Prepare official handoff" },
  finish: { Icon: Flag, label: "Finish" },
};

const SYSTEM_META: Record<string, { Icon: LucideIcon; label: string }> = {
  "run.started": { Icon: Play, label: "Run started" },
  "emergency.detected": { Icon: ShieldAlert, label: "Emergency gate" },
  "step.planned": { Icon: Sparkles, label: "Planned step" },
  "step.completed": { Icon: Check, label: "Step completed" },
  "step.failed": { Icon: XCircle, label: "Step failed" },
  "plan.invalid": { Icon: AlertTriangle, label: "Plan rejected" },
  "planner.fallback": { Icon: RefreshCw, label: "Planner fallback" },
  "loop.detected": { Icon: AlertTriangle, label: "Loop stopped" },
  "no_progress": { Icon: AlertTriangle, label: "No progress" },
  "budget.exhausted": { Icon: Timer, label: "Budget reached" },
  "run.paused": { Icon: PauseCircle, label: "Paused" },
  "run.completed": { Icon: Flag, label: "Run finished" },
  "run.failed": { Icon: XCircle, label: "Run failed" },
  "approval.recorded": { Icon: CheckCircle2, label: "Approval decision" },
  "evidence.added": { Icon: Camera, label: "Evidence added" },
  "branch.note": { Icon: PenLine, label: "Note" },
  "status.changed": { Icon: Flag, label: "Status changed" },
  "follow_up.updated": { Icon: Clock, label: "Follow-up updated" },
  "handoff.opened": { Icon: Send, label: "Handoff prepared" },
};

function metaFor(event: AgentEvent): { Icon: LucideIcon; label: string } {
  const sys = SYSTEM_META[event.type];
  if (event.type === "step.completed" || event.type === "step.failed") {
    const tool = event.tool ? TOOL_META[event.tool] : undefined;
    if (tool) return tool;
  }
  if (sys && (event.phase === "system" || !event.tool)) {
    if (event.type === "step.completed" || event.type === "step.failed") return sys;
    if (event.phase === "system") return sys;
  }
  if (event.tool && TOOL_META[event.tool]) return TOOL_META[event.tool]!;
  return sys ?? { Icon: Sparkles, label: "Agent step" };
}

function statusTone(status: EventStatus): { ring: string; text: string; label: string; dashed?: boolean } {
  switch (status) {
    case "active":
      return { ring: "border-accent bg-[var(--accent-soft)] text-accent", text: "text-accent", label: EVENT_STATUS_LABEL.active ?? "Running" };
    case "done":
      return { ring: "border-teal/50 bg-[var(--teal-soft)] text-teal", text: "text-teal", label: "Done" };
    case "needs_user":
      return { ring: "border-amber/60 bg-[var(--amber-soft)] text-amber", text: "text-amber", label: "Needs you" };
    case "blocked":
      return { ring: "border-amber/60 bg-surface2 text-amber", text: "text-amber", label: "Blocked", dashed: true };
    case "emergency":
      return { ring: "border-red bg-[var(--red-soft)] text-red", text: "text-red", label: "Emergency" };
    case "error":
      return { ring: "border-red/60 bg-[var(--red-soft)] text-red", text: "text-red", label: "Failed" };
    default:
      return { ring: "border-line-strong bg-surface2 text-soft", text: "text-soft", label: "Note" };
  }
}

function StatusGlyph({ status, tone }: { status: EventStatus; tone: string }) {
  if (status === "active") return <LoaderCircle aria-hidden size={13} className={cn("animate-spin", tone)} />;
  if (status === "done") return <Check aria-hidden size={13} className={tone} />;
  if (status === "needs_user") return <Search aria-hidden size={13} className={tone} />;
  if (status === "blocked") return <OctagonAlert aria-hidden size={13} className={tone} />;
  if (status === "emergency") return <ShieldAlert aria-hidden size={13} className={tone} />;
  if (status === "error") return <XCircle aria-hidden size={13} className={tone} />;
  return <Clock aria-hidden size={13} className={tone} />;
}

function formatDuration(ms: number | undefined): string | null {
  if (ms === undefined) return null;
  if (ms < 1000) return `${Math.max(1, Math.round(ms))} ms`;
  return `${(ms / 1000).toFixed(ms < 10_000 ? 1 : 0)} s`;
}

function JsonBlock({ label, value }: { label: string; value: unknown }) {
  if (value === undefined || value === null) return null;
  const isRecord = typeof value === "object" && !Array.isArray(value);
  const entries = isRecord ? Object.entries(value as Record<string, unknown>) : null;
  if (entries && entries.length === 0) return null;
  return (
    <div>
      <div className="eyebrow mb-1.5">{label}</div>
      {entries ? (
        <dl className="grid gap-1.5">
          {entries.map(([key, val]) => (
            <div key={key} className="grid grid-cols-[minmax(0,140px)_1fr] gap-2 rounded-lg border border-line bg-surface px-2.5 py-1.5">
              <dt className="truncate font-mono text-[11.5px] text-muted" title={key}>
                {key}
              </dt>
              <dd className="min-w-0 break-words font-mono text-[11.5px] text-soft">
                {typeof val === "string" ? val : JSON.stringify(val)}
              </dd>
            </div>
          ))}
        </dl>
      ) : (
        <pre className="thin-scroll overflow-x-auto whitespace-pre-wrap break-words rounded-lg border border-line bg-surface p-2.5 font-mono text-[11.5px] leading-relaxed text-soft">
          {JSON.stringify(value, null, 2)}
        </pre>
      )}
    </div>
  );
}

function TimelineNode({
  event,
  expanded,
  selected,
  onToggle,
  isLast,
  showPathHints,
}: {
  event: AgentEvent;
  expanded: boolean;
  selected: boolean;
  onToggle: () => void;
  isLast: boolean;
  showPathHints: boolean;
}) {
  const meta = metaFor(event);
  const tone = statusTone(event.status);
  const Icon = meta.Icon;
  const duration = formatDuration(event.durationMs);
  const panelId = `event-panel-${event.id}`;
  const hasDetails = Boolean(
    event.reason || event.observation || event.args || event.output || event.provenance || event.summary,
  );

  return (
    <li className={cn("relative grid grid-cols-[38px_minmax(0,1fr)] gap-3", !isLast && "pb-3")}>
      {/* rail */}
      <div className="relative flex justify-center">
        {!isLast && <span aria-hidden className="absolute left-1/2 top-10 bottom-[-14px] w-px -translate-x-1/2 bg-line" />}
        <span
          aria-hidden
          className={cn(
            "relative z-[1] mt-1 grid h-9 w-9 shrink-0 place-items-center rounded-xl border",
            tone.ring,
            tone.dashed && "border-dashed",
            event.status === "active" && "pulse-dot",
          )}
        >
          <Icon size={16} aria-hidden />
        </span>
      </div>

      {/* node */}
      <div
        className={cn(
          "reveal rounded-xl border bg-elev transition-colors",
          selected ? "border-line-strong bg-surface" : "border-line",
          event.status === "emergency" && "border-red/50",
        )}
      >
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={expanded}
          aria-controls={panelId}
          className="flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-surface/60"
        >
          <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-muted">
                {event.step !== null && event.step !== undefined ? `Step ${event.step} · ` : ""}
                {meta.label}
              </span>
              {duration && (
                <span className="inline-flex items-center gap-1 font-mono text-[10.5px] text-muted">
                  <Clock aria-hidden size={11} /> {duration}
                </span>
              )}
            </span>
            <span className="mt-0.5 block text-[14.5px] font-semibold leading-snug text-ink">{event.title}</span>
            {!expanded && event.summary && (
              <span className="mt-0.5 line-clamp-2 block text-[13px] leading-relaxed text-soft">{event.summary}</span>
            )}
          </span>
          <span className="flex shrink-0 flex-col items-end gap-1.5">
            <span className={cn("inline-flex items-center gap-1 whitespace-nowrap font-mono text-[10.5px] uppercase tracking-[0.08em]", tone.text)}>
              <StatusGlyph status={event.status} tone={tone.text} />
              {tone.label}
            </span>
            {hasDetails && (
              <span className="text-muted" aria-hidden>
                {expanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
              </span>
            )}
          </span>
        </button>

        {expanded && (
          <div id={panelId} className="thin-scroll space-y-3 border-t border-line px-3 py-3">
            {event.summary && <p className="text-[13.5px] leading-relaxed text-ink">{event.summary}</p>}
            {event.reason && (
              <div>
                <div className="eyebrow mb-1">Why this step</div>
                <p className="text-[13px] leading-relaxed text-soft">{event.reason}</p>
              </div>
            )}
            {showPathHints && event.tool && WHAT_WOULD_CHANGE_PATH[event.tool] && (
              <div>
                <div className="eyebrow mb-1">What would change the path</div>
                <p className="text-[13px] leading-relaxed text-soft">{WHAT_WOULD_CHANGE_PATH[event.tool]}</p>
              </div>
            )}
            {event.args && Object.keys(event.args).length > 0 && <JsonBlock label="Arguments (schema-validated)" value={event.args} />}
            {event.observation && (
              <div>
                <div className="eyebrow mb-1">Observation</div>
                <p className="rounded-lg border border-line bg-surface px-2.5 py-2 text-[13px] leading-relaxed text-soft">{event.observation}</p>
              </div>
            )}
            {event.output && Object.keys(event.output).length > 0 && <JsonBlock label="Recorded output" value={event.output} />}
            <div className="flex flex-wrap items-center gap-2">
              {event.provenance && <ProvenanceTag value={event.provenance} />}
              {event.tool && <span className="tag">{event.tool}</span>}
              {event.errorCode && <span className="tag tag-amber">code: {event.errorCode}</span>}
            </div>
          </div>
        )}
      </div>
    </li>
  );
}

function collapseCompletedSteps(events: AgentEvent[]): AgentEvent[] {
  // Match each step.planned with a subsequent step.completed / step.failed in the
  // same run (before the next run.started) so completed steps appear only once.
  const plannedMeta = new Map<number, AgentEvent>();
  const hiddenPlannedIndices = new Set<number>();

  for (let i = 0; i < events.length; i += 1) {
    const ev = events[i]!;
    if (ev.type !== "step.planned" || ev.step === null || ev.step === undefined || !ev.tool) continue;
    for (let j = i + 1; j < events.length; j += 1) {
      const next = events[j]!;
      if (next.type === "run.started") break;
      if (
        (next.type === "step.completed" || next.type === "step.failed") &&
        next.step === ev.step &&
        next.tool === ev.tool
      ) {
        hiddenPlannedIndices.add(i);
        plannedMeta.set(j, ev);
        break;
      }
    }
  }

  return events.flatMap((ev, idx) => {
    if (hiddenPlannedIndices.has(idx)) return [];
    const planned = plannedMeta.get(idx);
    if (!planned) return [ev];
    return [
      {
        ...ev,
        reason: ev.reason ?? planned.reason,
        args: ev.args ?? planned.args,
      },
    ];
  });
}

export function Timeline({
  events,
  busy = false,
  selectedId,
  onSelect,
  showPathHints = false,
  emptyHint = "Nothing has run yet. The mission timeline will record each real step the agent takes.",
}: {
  events: AgentEvent[];
  busy?: boolean;
  selectedId: string | null;
  onSelect: (event: AgentEvent) => void;
  showPathHints?: boolean;
  emptyHint?: string;
}) {
  const visibleEvents = collapseCompletedSteps(events);
  // undefined = follow the auto rule (newest node while busy / needs you); null = all collapsed.
  const [manualExpand, setManualExpand] = useState<string | null | undefined>(undefined);
  const latest = visibleEvents.length > 0 ? visibleEvents[visibleEvents.length - 1]! : null;
  const autoExpand = latest && (busy || latest.status === "needs_user" || latest.status === "emergency") ? latest.id : null;
  const effectiveExpanded = manualExpand === undefined ? autoExpand : manualExpand;

  function toggle(event: AgentEvent) {
    setManualExpand(effectiveExpanded === event.id ? null : event.id);
    onSelect(event);
  }

  return (
    <section aria-label="Mission timeline" className="min-w-0">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 className="text-[13px] font-semibold uppercase tracking-[0.1em] text-muted">Mission timeline</h2>
        {busy && (
          <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-accent" role="status">
            <LoaderCircle aria-hidden size={12} className="animate-spin" /> Agent running
          </span>
        )}
      </div>
      <span className="sr-only" aria-live="polite">
        {latest ? `${latest.title}. ${latest.summary}` : ""}
      </span>
      {visibleEvents.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line px-4 py-6 text-[13.5px] leading-relaxed text-muted">{emptyHint}</p>
      ) : (
        <ol className="m-0 list-none p-0">
          {visibleEvents.map((event, index) => (
            <TimelineNode
              key={event.id}
              event={event}
              expanded={effectiveExpanded === event.id}
              selected={selectedId === event.id}
              onToggle={() => toggle(event)}
              isLast={index === visibleEvents.length - 1}
              showPathHints={showPathHints}
            />
          ))}
        </ol>
      )}
    </section>
  );
}
