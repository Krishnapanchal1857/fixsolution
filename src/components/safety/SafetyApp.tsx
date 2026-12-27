"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Check,
  Clock,
  Copy,
  Eye,
  EyeOff,
  ExternalLink,
  HeartHandshake,
  Info,
  LoaderCircle,
  MapPin,
  MessageSquareWarning,
  Phone,
  Radio,
  StopCircle,
  Timer,
} from "lucide-react";
import { EMERGENCY_NUMBERS } from "@/domain/constants";
import { SiteNav } from "@/components/SiteNav";
import { apiFetch, ApiError } from "@/lib/client";
import type { CaseCreateResponse, SessionResponse } from "@/lib/api-types";
import { cn, formatDateTime } from "@/lib/utils";

const CYBER_CRIME_URL = "https://cybercrime.gov.in/";
const WCD_URL = "https://wcd.gov.in/";

function messageOf(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error) return error.message;
  return "Something went wrong. Please try again.";
}

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

function toLocalInput(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function formatRemaining(ms: number): string {
  const abs = Math.abs(ms);
  const totalSeconds = Math.floor(abs / 1000);
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  const clock = h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
  return ms >= 0 ? `${clock} remaining` : `overdue by ${clock}`;
}

/* â”€â”€ Trip check-in (local only) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */

interface TripState {
  label: string;
  expectedAt: string; // ISO
  startedAt: string; // ISO
  endedAt: string | null;
}

function TripCheckin() {
  const [label, setLabel] = useState("");
  const [expectedLocal, setExpectedLocal] = useState("");
  const [trip, setTrip] = useState<TripState | null>(null);
  const [nowMs, setNowMs] = useState(0);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    // Set defaults after mount so SSR and the first client render match.
    // setTimeout runs even when the tab is backgrounded (requestAnimationFrame does not).
    const init = window.setTimeout(() => {
      setNowMs(Date.now());
      setExpectedLocal(toLocalInput(new Date(Date.now() + 30 * 60_000)));
    }, 0);
    const t = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => {
      window.clearTimeout(init);
      window.clearInterval(t);
    };
  }, []);

  function startTrip(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    const due = new Date(expectedLocal);
    if (Number.isNaN(due.getTime())) {
      setFormError("Choose an expected end time for your trip.");
      return;
    }
    if (due.getTime() <= Date.now()) {
      setFormError("The expected end time needs to be in the future.");
      return;
    }
    setTrip({
      label: label.trim().slice(0, 80),
      expectedAt: due.toISOString(),
      startedAt: new Date().toISOString(),
      endedAt: null,
    });
  }

  const active = trip && trip.endedAt === null;
  const remaining = active && nowMs > 0 ? new Date(trip.expectedAt).getTime() - nowMs : 0;
  const overdue = Boolean(active && remaining < 0);

  return (
    <section className="panel p-4 sm:p-5" aria-labelledby="trip-heading" data-testid="trip-card">
      <div className="flex items-center gap-2">
        <Timer aria-hidden size={17} className="text-soft" />
        <h2 id="trip-heading" className="m-0 text-[16px] font-semibold text-ink">Trip check-in timer</h2>
      </div>
      <p className="mt-1.5 mb-0 text-[13px] leading-relaxed text-soft">
        Set a private local timer for a journey. It runs in this tab only â€” no account, no location, no upload. Closing or refreshing the tab clears it.
      </p>

      {!trip && (
        <form onSubmit={startTrip} className="mt-3.5 space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="trip-label" className="eyebrow mb-1 block">Where to (optional)</label>
              <input
                id="trip-label"
                className="field"
                value={label}
                maxLength={80}
                placeholder="e.g. Home from the station"
                onChange={(e) => setLabel(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="trip-expected" className="eyebrow mb-1 block">Expected to arrive by</label>
              <input
                id="trip-expected"
                type="datetime-local"
                className="field"
                value={expectedLocal}
                onChange={(e) => setExpectedLocal(e.target.value)}
                required
              />
            </div>
          </div>
          {formError && <p role="alert" className="m-0 text-[12.5px] text-amber">{formError}</p>}
          <button type="submit" className="btn btn-teal" data-testid="start-trip">
            <Clock aria-hidden size={15} /> Start check-in timer
          </button>
        </form>
      )}

      {trip && (
        <div className="mt-3.5 rounded-xl border border-line bg-bg px-3.5 py-3" role="status" aria-live="polite">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="eyebrow">{trip.endedAt ? "Trip timer ended" : overdue ? "Check-in overdue" : "Trip in progress"}</div>
              <div className="text-[14px] font-semibold text-ink">{trip.label || "Trip"}</div>
            </div>
            <span className={cn("tag", trip.endedAt ? "tag-teal" : overdue ? "tag-amber" : "tag-teal")}>
              {trip.endedAt ? "You reached safely" : overdue ? "Overdue" : "On time"}
            </span>
          </div>
          <div className="mt-2 grid gap-1 text-[13px] leading-relaxed text-soft sm:grid-cols-2">
            <p className="m-0">
              <span className="text-muted">Started: </span>
              {formatDateTime(trip.startedAt)}
            </p>
            <p className="m-0">
              <span className="text-muted">Expected by: </span>
              {formatDateTime(trip.expectedAt)}
            </p>
            {!trip.endedAt && (
              <p className={cn("m-0 font-mono text-[13px] sm:col-span-2", overdue ? "font-semibold text-amber" : "text-ink")} data-testid="trip-remaining">
                {nowMs > 0 ? formatRemaining(remaining) : "â€¦"}
              </p>
            )}
            {trip.endedAt && (
              <p className="m-0 sm:col-span-2">
                <span className="text-muted">Ended: </span>
                {formatDateTime(trip.endedAt)} â€” recorded in this tab only.
              </p>
            )}
          </div>
          {overdue && (
            <p className="mt-2 mb-0 text-[12.5px] leading-relaxed text-amber">
              Your expected time has passed. If you are safe, mark it below. If you are in danger, call 112 now â€” this timer does not alert anyone.
            </p>
          )}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {!trip.endedAt && (
              <button
                type="button"
                className="btn btn-teal"
                data-testid="reached-safely"
                onClick={() => setTrip((prev) => (prev ? { ...prev, endedAt: new Date().toISOString() } : prev))}
              >
                <Check aria-hidden size={15} /> I reached safely
              </button>
            )}
            <button type="button" className="btn btn-sm btn-ghost" onClick={() => { setTrip(null); setFormError(null); }}>
              {trip.endedAt ? "Start another trip" : "Clear timer"}
            </button>
          </div>
          <p className="mt-2 mb-0 text-[12px] leading-relaxed text-muted">
            Nothing is sent to anyone when the timer ends or runs over. No location is recorded.
          </p>
        </div>
      )}
    </section>
  );
}

/* â”€â”€ Trusted contact sharing (simulated on this device) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */

type GeoStatus = "idle" | "requesting" | "available" | "denied" | "unavailable";

function TrustedContactShare() {
  const [enabled, setEnabled] = useState(false); // off by default â€” explicit opt-in
  const [contactLabel, setContactLabel] = useState("");
  const [active, setActive] = useState(false);
  const [activatedAt, setActivatedAt] = useState<string | null>(null);
  const [stoppedAt, setStoppedAt] = useState<string | null>(null);
  const [geo, setGeo] = useState<GeoStatus>("idle");
  // Coordinates are deliberately kept in memory only: never uploaded, logged or persisted.
  const coordsRef = useRef<{ lat: number; lng: number; accuracy: number } | null>(null);
  const [hasCoords, setHasCoords] = useState(false);
  const [accuracy, setAccuracy] = useState<number | null>(null);

  function activate() {
    if (!enabled) return;
    setActive(true);
    setActivatedAt(new Date().toISOString());
    setStoppedAt(null);
  }

  function stop() {
    setActive(false);
    setStoppedAt(new Date().toISOString());
    coordsRef.current = null;
    setHasCoords(false);
    setAccuracy(null);
    setGeo("idle");
  }

  function requestLocation() {
    // Browser geolocation is requested only from this explicit click.
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      setGeo("unavailable");
      return;
    }
    setGeo("requesting");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        coordsRef.current = {
          lat: Number(pos.coords.latitude.toFixed(4)),
          lng: Number(pos.coords.longitude.toFixed(4)),
          accuracy: Math.round(pos.coords.accuracy),
        };
        setHasCoords(true);
        setAccuracy(Math.round(pos.coords.accuracy));
        setGeo("available");
      },
      () => setGeo("denied"),
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 60_000 },
    );
  }

  function optOut() {
    setEnabled(false);
    stop();
    setContactLabel("");
    setActivatedAt(null);
    setStoppedAt(null);
  }

  return (
    <section className="panel p-4 sm:p-5" aria-labelledby="share-heading" data-testid="share-card">
      <div className="flex items-center gap-2">
        <HeartHandshake aria-hidden size={17} className="text-soft" />
        <h2 id="share-heading" className="m-0 text-[16px] font-semibold text-ink">Trusted-contact check-in (simulated)</h2>
      </div>
      <div className="mt-2 flex items-start gap-2 rounded-xl border border-amber/45 bg-[var(--amber-soft)] px-3 py-2.5 text-[12.5px] leading-relaxed text-soft" role="note">
        <Info aria-hidden size={14} className="mt-0.5 shrink-0 text-amber" />
        <span>
          <strong className="font-semibold text-ink">No outbound messaging provider is configured in this build.</strong> This card is a local simulation only:
          no SMS, WhatsApp or email is ever sent, and no one is contacted.
        </span>
      </div>

      <label className="check mt-3.5 items-start" htmlFor="share-enable">
        <input
          id="share-enable"
          type="checkbox"
          className="mt-0.5"
          checked={enabled}
          onChange={(e) => {
            if (e.target.checked) setEnabled(true);
            else optOut();
          }}
        />
        <span className="leading-relaxed text-soft">
          <span className="font-semibold text-ink">I want to set up a simulated check-in share.</span> Off by default. Nothing is shared with anyone at any point.
        </span>
      </label>

      {enabled && (
        <div className="mt-3.5 space-y-3">
          <div>
            <label htmlFor="share-contact" className="eyebrow mb-1 block">Trusted contact â€” label only</label>
            <input
              id="share-contact"
              className="field"
              value={contactLabel}
              maxLength={60}
              disabled={active}
              placeholder="e.g. Didi (family)"
              onChange={(e) => setContactLabel(e.target.value)}
            />
            <p className="mt-1.5 mb-0 text-[12px] leading-relaxed text-muted">
              Use a nickname or relationship only. Do not enter a phone number â€” nothing is dialled, messaged or stored outside this tab, and the label is never sent anywhere.
            </p>
          </div>

          <div className="rounded-xl border border-line bg-bg px-3.5 py-3" aria-live="polite">
            <div className="flex flex-wrap items-center gap-2">
              <span className={cn("tag", active ? "tag-amber" : stoppedAt ? "" : "tag-teal")}>
                <Radio aria-hidden size={12} />
                {active ? "Active â€” simulated on this device" : stoppedAt ? "Stopped" : "Ready â€” not active"}
              </span>
              {active && <span className="font-mono text-[11px] text-muted">since {formatDateTime(activatedAt)}</span>}
              {stoppedAt && !active && <span className="font-mono text-[11px] text-muted">stopped {formatDateTime(stoppedAt)}</span>}
            </div>
            <p className="mt-2 mb-0 text-[13px] font-semibold text-ink" data-testid="share-status">
              {active
                ? `Simulated on this device â€” no message is sent${contactLabel.trim() ? ` to â€œ${contactLabel.trim()}â€` : ""}.`
                : stoppedAt
                  ? "Stopped â€” nothing is being shared, and nothing was ever sent."
                  : "Not active. Nothing is shared until you press the button below."}
            </p>
            {active && (
              <div className="mt-2.5 rounded-lg border border-line bg-surface px-3 py-2.5">
                <p className="m-0 text-[12.5px] leading-relaxed text-soft">
                  If a real provider were connected, this is where a check-in message would appear. It does not, because none exists in this build.
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <button type="button" className="btn btn-sm" onClick={requestLocation} disabled={geo === "requesting"} data-testid="request-location">
                    <MapPin aria-hidden size={14} />
                    {geo === "requesting" ? "Asking browser for locationâ€¦" : hasCoords ? "Refresh location (stays in this tab)" : "Include my current location (optional)"}
                  </button>
                  <span className="text-[12px] leading-relaxed text-muted">Browser permission is requested only when you click. Nothing is transmitted.</span>
                </div>
                {geo === "available" && accuracy !== null && (
                  <p className="mt-2 mb-0 text-[12.5px] leading-relaxed text-teal" data-testid="geo-status">
                    Location held in this browser tab only (about Â±{accuracy} m) â€” not sent, not saved, cleared when you press Stop.
                  </p>
                )}
                {geo === "denied" && (
                  <p className="mt-2 mb-0 text-[12.5px] leading-relaxed text-amber" data-testid="geo-status">
                    Location permission was not granted or the device could not fix a position. Nothing was sent and the simulation continues without coordinates.
                  </p>
                )}
                {geo === "unavailable" && (
                  <p className="mt-2 mb-0 text-[12.5px] leading-relaxed text-amber" data-testid="geo-status">
                    This browser does not offer geolocation. Nothing was sent and the simulation continues without coordinates.
                  </p>
                )}
              </div>
            )}
            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              {!active ? (
                <button type="button" className="btn btn-teal" onClick={activate} data-testid="activate-share">
                  <Radio aria-hidden size={15} /> Activate simulated check-in
                </button>
              ) : (
                <button type="button" className="btn btn-danger" onClick={stop} data-testid="stop-share">
                  <StopCircle aria-hidden size={16} /> Stop â€” one tap
                </button>
              )}
              <button type="button" className="btn btn-sm btn-ghost" onClick={optOut} disabled={!enabled}>
                Turn off and clear
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

/* â”€â”€ Incident note builder â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */

function IncidentNoteBuilder() {
  const router = useRouter();
  const [when, setWhen] = useState("");
  const [where, setWhere] = useState("");
  const [what, setWhat] = useState("");
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState<string | null>(null);
  const [openBusy, setOpenBusy] = useState(false);
  const [openError, setOpenError] = useState<string | null>(null);

  const note = useMemo(() => {
    const lines: string[] = ["Incident note â€” written by me", ""];
    lines.push(`When: ${when ? formatDateTime(new Date(when).toISOString()) : "not recorded"}`);
    lines.push(`Where: ${where.trim() || "not recorded"}`);
    lines.push("");
    lines.push("What happened (my own account):");
    lines.push(what.trim() || "[not written yet]");
    lines.push("");
    lines.push("Status: my own unverified account. I decide whether to share this.");
    return lines.join("\n");
  }, [when, where, what]);

  async function copyNote() {
    setCopyError(null);
    try {
      if (!navigator.clipboard?.writeText) throw new Error("clipboard unavailable");
      await navigator.clipboard.writeText(note);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopyError("Clipboard access is not available in this browser. Select the note above and copy it manually.");
    }
  }

  async function openInWorkspace() {
    setOpenError(null);
    if (what.trim().length < 8) {
      setOpenError("Write a few words in â€œWhat happenedâ€ first â€” the workspace case starts from your note.");
      return;
    }
    setOpenBusy(true);
    try {
      const description = note.slice(0, 4000);
      try {
        await apiFetch<CaseCreateResponse>("/api/cases", {
          method: "POST",
          body: JSON.stringify({
            description,
            language: "en",
            title: "Incident note (private draft)",
            consents: { aiProcessing: true, evidenceStorage: false, locationAccess: false, researchModelImprovement: false },
          }),
        });
      } catch (first) {
        if (first instanceof ApiError && first.status === 401) {
          // No guest session cookie yet: boot one, then retry once.
          await apiFetch<SessionResponse>("/api/session");
          await apiFetch<CaseCreateResponse>("/api/cases", {
            method: "POST",
            body: JSON.stringify({
              description,
              language: "en",
              title: "Incident note (private draft)",
              consents: { aiProcessing: true, evidenceStorage: false, locationAccess: false, researchModelImprovement: false },
            }),
          });
        } else {
          throw first;
        }
      }
      const list = await apiFetch<{ cases: Array<{ id: string; title: string }> }>("/api/cases");
      const match = list.cases.find((c) => c.title === "Incident note (private draft)");
      router.push(match ? `/workspace?case=${encodeURIComponent(match.id)}` : "/workspace");
    } catch (e) {
      setOpenError(messageOf(e));
      setOpenBusy(false);
    }
  }

  return (
    <section className="panel p-4 sm:p-5" aria-labelledby="note-heading" data-testid="incident-note-card">
      <div className="flex items-center gap-2">
        <MessageSquareWarning aria-hidden size={17} className="text-soft" />
        <h2 id="note-heading" className="m-0 text-[16px] font-semibold text-ink">Incident note builder</h2>
      </div>
      <p className="mt-1.5 mb-0 text-[13px] leading-relaxed text-soft">
        Write down what happened while it is fresh. The note stays in this tab until you copy it or choose to open it as a private workspace case. Your safety
        comes first: do not confront anyone or go out of your way to collect evidence.
      </p>

      <div className="mt-3.5 grid gap-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="note-when" className="eyebrow mb-1 block">When (optional)</label>
            <input id="note-when" type="datetime-local" className="field" value={when} onChange={(e) => setWhen(e.target.value)} />
          </div>
          <div>
            <label htmlFor="note-where" className="eyebrow mb-1 block">Where (optional)</label>
            <input
              id="note-where"
              className="field"
              value={where}
              maxLength={160}
              placeholder="e.g. Outside the station gate"
              onChange={(e) => setWhere(e.target.value)}
            />
          </div>
        </div>
        <div>
          <label htmlFor="note-what" className="eyebrow mb-1 block">What happened â€” facts you remember</label>
          <textarea
            id="note-what"
            className="field min-h-[120px] text-[14px] leading-relaxed"
            value={what}
            maxLength={3000}
            placeholder="Dates, times, what was said or done, in your own words. Only what you are comfortable writing down."
            onChange={(e) => setWhat(e.target.value)}
          />
          <p className="mt-1.5 mb-0 text-[12px] leading-relaxed text-muted">
            If you already have messages, screenshots or dates and it is safe to keep them, store them somewhere you control. Do not contact the person to get more.
          </p>
        </div>
        <div>
          <div className="eyebrow mb-1">Note preview</div>
          <pre className="thin-scroll m-0 max-h-56 overflow-auto whitespace-pre-wrap break-words rounded-xl border border-line bg-bg p-3 font-sans text-[13px] leading-relaxed text-soft" data-testid="note-preview">
            {note}
          </pre>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className="btn" onClick={() => void copyNote()} data-testid="copy-note">
            {copied ? <Check aria-hidden size={15} className="text-teal" /> : <Copy aria-hidden size={15} />}
            {copied ? "Copied" : "Copy note"}
          </button>
          <button type="button" className="btn btn-primary" onClick={() => void openInWorkspace()} disabled={openBusy} data-testid="open-note-in-workspace">
            {openBusy ? <LoaderCircle aria-hidden size={15} className="animate-spin" /> : <ArrowRight aria-hidden size={15} />}
            {openBusy ? "Creating private draftâ€¦" : "Open as a private workspace case"}
          </button>
        </div>
        <p className="m-0 text-[12px] leading-relaxed text-muted">
          Opening a case sends this note to the FixSolution workspace on this server for AI processing under the case consents: no location, no attachments and
          no research use. It starts as a draft â€” nothing runs until you choose to run it, and only you can delete it.
        </p>
        {copyError && <p role="alert" className="m-0 text-[12.5px] leading-relaxed text-amber">{copyError}</p>}
        {openError && <p role="alert" className="m-0 text-[12.5px] leading-relaxed text-amber">{openError}</p>}
      </div>
    </section>
  );
}

/* â”€â”€ Page â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */

export function SafetyApp({ embedded = false }: { embedded?: boolean } = {}) {
  const [discreet, setDiscreet] = useState(false);

  return (
    <div className="min-h-screen">
      <a href="#safety-main" className="skip-link">Skip to main content</a>
      {!embedded && <SiteNav emergencyHref="#emergency" />}
      <div className={cn(discreet && "discreet")}>
        <main id="safety-main" className="mx-auto w-full max-w-[1440px] px-4 py-5 sm:px-6 lg:py-8">
          {/* EMERGENCY PANEL â€” first content in DOM order, no sign-in, no AI. */}
          <section
            id="emergency"
            aria-labelledby="safety-h1"
            className="rounded-[22px] border-2 border-red/60 bg-[var(--red-soft)] p-5 sm:p-7"
            data-testid="emergency-panel"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="eyebrow mb-1.5 text-red">Emergency first Â· no sign-in Â· no AI Â· no form</div>
                <h1 id="safety-h1" className="display m-0 max-w-[24ch] text-[34px] leading-[1.02] text-ink sm:text-[46px]">
                  If someone is in immediate danger, call now.
                </h1>
              </div>
              <button
                type="button"
                className="btn btn-sm shrink-0"
                aria-pressed={discreet}
                onClick={() => setDiscreet((v) => !v)}
                data-testid="discreet-toggle"
              >
                {discreet ? <Eye aria-hidden size={15} /> : <EyeOff aria-hidden size={15} />}
                Discreet mode: {discreet ? "On" : "Off"}
              </button>
            </div>

            <p className="mt-3 mb-0 max-w-[70ch] text-[14.5px] leading-relaxed text-soft">
              <strong className="font-semibold text-ink">FixSolution does not dispatch police, ambulance, rescue or counsellors, and nobody is notified by this page.</strong>{" "}
              Calling is the fastest way to reach help. Calls depend on your network coverage and device.
            </p>

            <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
              <a
                href={`tel:${EMERGENCY_NUMBERS.emergency}`}
                className="btn btn-lg h-auto min-h-[68px] justify-start gap-3 whitespace-normal border-red bg-bg/70 px-4 py-3 text-left hover:bg-bg"
                data-testid="call-112"
              >
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-red/50 bg-[var(--red-soft)] text-red" aria-hidden>
                  <Phone size={20} />
                </span>
                <span className="min-w-0">
                  <span className="block text-[20px] font-bold leading-tight text-ink">Call 112</span>
                  <span className="block text-[12.5px] font-medium leading-snug text-soft">Indiaâ€™s all-in-one emergency number â€” police, fire, ambulance</span>
                </span>
              </a>
              <a
                href={`tel:${EMERGENCY_NUMBERS.womenHelpline}`}
                className="btn btn-lg h-auto min-h-[68px] justify-start gap-3 whitespace-normal border-red bg-bg/70 px-4 py-3 text-left hover:bg-bg"
                data-testid="call-181"
              >
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-red/50 bg-[var(--red-soft)] text-red" aria-hidden>
                  <HeartHandshake size={20} />
                </span>
                <span className="min-w-0">
                  <span className="block text-[20px] font-bold leading-tight text-ink">Call 181</span>
                  <span className="block text-[12.5px] font-medium leading-snug text-soft">Women Helpline â€” support for women in distress</span>
                </span>
              </a>
            </div>

            <div className="mt-4 grid gap-3 text-[13px] leading-relaxed text-soft md:grid-cols-3">
              <div className="rounded-xl border border-line bg-bg/60 px-3.5 py-3">
                <div className="eyebrow mb-1">112 â€” emergency</div>
                <p className="m-0">
                  For danger to life or safety right now: police, fire or ambulance. Tell the operator what is happening and where you are. If a call fails, try another
                  phone or ask someone nearby for help.
                </p>
              </div>
              <div className="rounded-xl border border-line bg-bg/60 px-3.5 py-3">
                <div className="eyebrow mb-1">181 â€” Women Helpline</div>
                <p className="m-0">
                  Support for women facing violence, threats or distress. Official ministry page:{" "}
                  <a href={WCD_URL} target="_blank" rel="noopener noreferrer" className="link inline-flex items-center gap-1 font-semibold">
                    Ministry of Women &amp; Child Development <ExternalLink aria-hidden size={12} />
                  </a>
                  .
                </p>
              </div>
              <div className="rounded-xl border border-line bg-bg/60 px-3.5 py-3">
                <div className="eyebrow mb-1">Online financial fraud?</div>
                <p className="m-0">
                  Call <a href={`tel:${EMERGENCY_NUMBERS.cybercrime}`} className="link font-semibold">1930</a> (national cybercrime helpline) and report at{" "}
                  <a href={CYBER_CRIME_URL} target="_blank" rel="noopener noreferrer" className="link inline-flex items-center gap-1 font-semibold">
                    cybercrime.gov.in <ExternalLink aria-hidden size={12} />
                  </a>
                  . Report quickly â€” the faster a fraud is reported, the better the chance of freezing the transfer.
                </p>
              </div>
            </div>

            <p className="mt-3 mb-0 text-[12.5px] leading-relaxed text-muted">
              Helpline numbers are listed for reachability only; availability and response are controlled by the service, not by FixSolution. If you are not in
              India, contact your local emergency number.
            </p>
          </section>

          {discreet && (
            <div className="mt-3 rounded-xl border border-line bg-surface px-3.5 py-2.5 text-[12.5px] leading-relaxed text-soft" role="status" data-testid="discreet-note">
              <strong className="font-semibold text-ink">Discreet mode is on.</strong> It tones down colours and headings on this page only. It does not hide
              FixSolution from device monitoring, browser history, shared-device screenshots or anyone watching your screen. Close the tab when you are safe to do so.
            </div>
          )}

          <section className="mt-7 max-w-[78ch]" aria-labelledby="below-heading">
            <div className="eyebrow mb-1.5">When it is not an immediate emergency</div>
            <h2 id="below-heading" className="display m-0 text-[28px] leading-tight text-ink sm:text-[34px]">
              Plan, remember and document â€” on your device.
            </h2>
            <p className="mt-2 mb-0 text-[14px] leading-relaxed text-soft">
              These tools are optional and need no account. Everything here stays in this tab unless you explicitly copy it or open it as a workspace case. Nothing
              on this page uses AI, and nothing is sent to a contact or an agency.
            </p>
          </section>

          <div className="mt-4 grid items-start gap-4 lg:grid-cols-2">
            <div className="space-y-4">
              <TripCheckin />
              <TrustedContactShare />
            </div>
            <div className="space-y-4">
              <IncidentNoteBuilder />
              <section className="card px-4 py-4" aria-label="Safety notes">
                <h2 className="m-0 text-[14px] font-semibold text-ink">Before you need it</h2>
                <ul className="mt-2 mb-0 grid list-disc gap-1.5 pl-5 text-[13px] leading-relaxed text-soft">
                  <li>Save 112 and 181 in your phoneâ€™s contacts under a name only you recognise, if it is safe to do so.</li>
                  <li>Share your plan with one trusted person in your own words; this page cannot contact anyone for you.</li>
                  <li>If you decide to report later, you can open an incident note here as a private workspace case and look up official channels without any handoff until you approve it.</li>
                  <li>Do not rely on this page as a covert safety app: discreet mode changes the look of this tab only.</li>
                </ul>
              </section>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}

