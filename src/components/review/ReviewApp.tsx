"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  Info,
  KeyRound,
  LoaderCircle,
  Lock,
  RefreshCw,
  ThumbsDown,
  ThumbsUp,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { CATEGORIES } from "@/domain/taxonomy";
import type { ReviewItem } from "@/domain/schemas";
import { SiteNav } from "@/components/SiteNav";
import { apiFetch, ApiError } from "@/lib/client";
import type {
  ReviewDecisionResponse,
  ReviewListResponse,
} from "@/lib/api-types";
import { cn, formatDateTime, formatPercent } from "@/lib/utils";

function messageOf(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error) return error.message;
  return "Something went wrong. Please try again.";
}

const SOURCE_LABEL: Record<ReviewItem["source"], string> = {
  classification: "Classification",
  evidence: "Evidence reading",
  planner: "Planner",
};

const STATUS_TONE: Record<ReviewItem["status"], string> = {
  pending: "tag-amber",
  corrected: "tag-teal",
  confirmed: "tag-teal",
  rejected: "",
};

function ReviewCard({
  item,
  token,
  onUpdated,
}: {
  item: ReviewItem;
  token: string;
  onUpdated: (item: ReviewItem, notice: string) => void;
}) {
  const [busy, setBusy] = useState<"confirm" | "correct" | "reject" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showCorrect, setShowCorrect] = useState(false);
  const [correctedLabel, setCorrectedLabel] = useState(
    item.correctedLabel && item.correctedLabel !== item.predictedLabel ? item.correctedLabel : "",
  );
  const [note, setNote] = useState("");
  const pending = item.status === "pending";

  const decide = useCallback(
    async (decision: "confirm" | "correct" | "reject") => {
      setError(null);
      if (decision === "correct" && !correctedLabel) {
        setError("Choose the label you believe is right before saving a correction.");
        return;
      }
      setBusy(decision);
      try {
        const res = await apiFetch<ReviewDecisionResponse>(`/api/review/items/${item.id}`, {
          method: "PATCH",
          headers: token ? { "x-reviewer-token": token } : {},
          body: JSON.stringify({
            decision,
            correctedLabel: decision === "correct" ? correctedLabel : item.predictedLabel,
            ...(note.trim() ? { note: note.trim() } : {}),
          }),
        });
        setShowCorrect(false);
        setNote("");
        onUpdated(res.item, res.notice);
      } catch (e) {
        setError(messageOf(e));
      } finally {
        setBusy(null);
      }
    },
    [correctedLabel, item.id, item.predictedLabel, note, onUpdated, token],
  );

  return (
    <article className="panel p-4 sm:p-5" data-testid={`review-item-${item.id}`}>
      <div className="flex flex-wrap items-center gap-1.5">
        <span className={cn("tag", STATUS_TONE[item.status])}>{item.status}</span>
        <span className="tag">{SOURCE_LABEL[item.source]}</span>
        <span className="font-mono text-[10.5px] text-muted">{item.modelVersion}</span>
      </div>

      <blockquote className="m-0 mt-3 rounded-xl border border-line bg-bg px-3.5 py-3 text-[13.5px] leading-relaxed text-ink">
        â€œ{item.inputText}â€
      </blockquote>

      <dl className="mt-3 grid gap-2 text-[13px] leading-relaxed sm:grid-cols-3">
        <div className="rounded-xl border border-line bg-bg-elev px-3 py-2.5">
          <dt className="eyebrow mb-0.5">Model prediction</dt>
          <dd className="m-0 break-words font-medium text-ink">{item.predictedLabel}</dd>
        </div>
        <div className="rounded-xl border border-line bg-bg-elev px-3 py-2.5">
          <dt className="eyebrow mb-0.5">Confidence</dt>
          <dd className="m-0 font-mono text-[13px] text-ink">{formatPercent(item.confidence)}</dd>
        </div>
        <div className="rounded-xl border border-line bg-bg-elev px-3 py-2.5">
          <dt className="eyebrow mb-0.5">Recorded</dt>
          <dd className="m-0 font-mono text-[12px] text-soft">{formatDateTime(item.createdAt)}</dd>
        </div>
      </dl>

      {!pending && (
        <div className="mt-3 rounded-xl border border-line bg-surface px-3 py-2.5 text-[12.5px] leading-relaxed text-soft">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-ink">Reviewer decision recorded</span>
            {item.correctedLabel && (
              <span className="tag tag-teal">label: {item.correctedLabel}</span>
            )}
            {item.reviewedAt && <span className="font-mono text-[11px] text-muted">{formatDateTime(item.reviewedAt)}</span>}
          </div>
          {item.reviewerNote && <p className="m-0 mt-1">Note: {item.reviewerNote}</p>}
        </div>
      )}

      {pending && (
        <div className="mt-3.5 space-y-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              className="btn btn-teal btn-sm"
              disabled={busy !== null}
              onClick={() => void decide("confirm")}
              data-testid="review-confirm"
            >
              {busy === "confirm" ? <LoaderCircle aria-hidden size={14} className="animate-spin" /> : <ThumbsUp aria-hidden size={14} />}
              Confirm model label
            </button>
            <button
              type="button"
              className="btn btn-sm"
              disabled={busy !== null}
              aria-expanded={showCorrect}
              onClick={() => {
                setShowCorrect((v) => !v);
                setError(null);
              }}
              data-testid="review-correct-toggle"
            >
              <CheckCircle2 aria-hidden size={14} /> Correct labelâ€¦
            </button>
            <button
              type="button"
              className="btn btn-danger btn-sm"
              disabled={busy !== null}
              onClick={() => void decide("reject")}
              data-testid="review-reject"
            >
              {busy === "reject" ? <LoaderCircle aria-hidden size={14} className="animate-spin" /> : <ThumbsDown aria-hidden size={14} />}
              Reject item
            </button>
          </div>
          <div>
            <label htmlFor={`review-note-${item.id}`} className="eyebrow mb-1 block">
              Reviewer note (optional)
            </label>
            <input
              id={`review-note-${item.id}`}
              className="field"
              value={note}
              maxLength={1000}
              disabled={busy !== null}
              placeholder="Why this decision? Stored with the item for reviewers only."
              onChange={(e) => setNote(e.target.value)}
            />
          </div>
          {showCorrect && (
            <div className="rounded-xl border border-line bg-bg-elev px-3 py-3">
              <label htmlFor={`review-correct-${item.id}`} className="mb-1 block text-[13px] font-semibold text-ink">
                Your corrected category label
              </label>
              <select
                id={`review-correct-${item.id}`}
                className="field"
                value={correctedLabel}
                disabled={busy !== null}
                onChange={(e) => setCorrectedLabel(e.target.value)}
              >
                <option value="">Choose the category you believe appliesâ€¦</option>
                {CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label} ({c.id})
                  </option>
                ))}
              </select>
              <p className="m-0 mt-1.5 text-[12px] leading-relaxed text-muted">
                A correction records your reviewer opinion. It does not retrain the model or change any userâ€™s case.
              </p>
              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={busy !== null || !correctedLabel}
                  onClick={() => void decide("correct")}
                  data-testid="review-correct-save"
                >
                  {busy === "correct" ? <LoaderCircle aria-hidden size={14} className="animate-spin" /> : <CheckCircle2 aria-hidden size={14} />}
                  Save corrected label
                </button>
                <button type="button" className="btn btn-sm btn-ghost" onClick={() => setShowCorrect(false)} disabled={busy !== null}>
                  Cancel
                </button>
              </div>
            </div>
          )}
          {error && (
            <p role="alert" className="m-0 rounded-lg border border-amber/40 bg-[var(--amber-soft)] px-3 py-2 text-[12.5px] leading-relaxed text-soft">
              {error}
            </p>
          )}
        </div>
      )}
    </article>
  );
}

/**
 * Review queue. Staff accounts (reviewer/admin, authorised server-side) load
 * the queue directly through their session cookie. The legacy
 * `x-reviewer-token` unlock form stays available for token-only deployments.
 */
export function ReviewApp({ staff = false, embedded = false }: { staff?: boolean; embedded?: boolean }) {
  const [token, setToken] = useState("");
  const [authedToken, setAuthedToken] = useState<string | null>(staff ? "" : null);
  const [items, setItems] = useState<ReviewItem[] | null>(null);
  const [guidance, setGuidance] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | "pending" | "reviewed">("pending");

  const load = useCallback(async (suppliedToken: string) => {
    setBusy(true);
    setError(null);
    try {
      // A supplied legacy token stays in component memory only â€” never localStorage.
      // With no token the staff account's HttpOnly session cookie authenticates the call.
      const res = await apiFetch<ReviewListResponse>("/api/review/items", {
        headers: suppliedToken ? { "x-reviewer-token": suppliedToken } : {},
      });
      setAuthedToken(suppliedToken);
      setItems(res.items);
      setGuidance(res.guidance);
    } catch (e) {
      setItems(null);
      setAuthedToken(staff ? "" : null);
      setError(messageOf(e));
    } finally {
      setBusy(false);
    }
  }, [staff]);

  useEffect(() => {
    if (!staff) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await apiFetch<ReviewListResponse>("/api/review/items");
        if (cancelled) return;
        setAuthedToken("");
        setItems(res.items);
        setGuidance(res.guidance);
      } catch (e) {
        if (cancelled) return;
        setItems(null);
        setAuthedToken(null);
        setError(messageOf(e));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [staff]);

  function unlock(e: React.FormEvent) {
    e.preventDefault();
    setNotice(null);
    if (token.trim().length < 8) {
      setError("Enter the reviewer token configured on the server (at least 8 characters).");
      return;
    }
    void load(token.trim());
  }

  function lock() {
    setAuthedToken(null);
    setItems(null);
    setGuidance(null);
    setToken("");
    setError(null);
    setNotice(null);
  }

  const handleUpdated = useCallback((updated: ReviewItem, message: string) => {
    setItems((prev) => (prev ? prev.map((x) => (x.id === updated.id ? updated : x)) : prev));
    setNotice(message);
  }, []);

  const pendingCount = items?.filter((i) => i.status === "pending").length ?? 0;
  const shown = (items ?? []).filter((i) => {
    if (filter === "pending") return i.status === "pending";
    if (filter === "reviewed") return i.status !== "pending";
    return true;
  });

  return (
    <div className="min-h-screen">
      <a href="#review-main" className="skip-link">Skip to main content</a>
      {!embedded && <SiteNav />}
      <main id="review-main" className="mx-auto w-full max-w-[1180px] px-4 pb-28 pt-7 sm:px-6 md:pb-16 lg:py-10">
        <div className="max-w-[76ch]">
          <div className="eyebrow mb-2">{staff ? "Human review queue Â· staff account" : "Human review queue Â· separate token"}</div>
          <h1 className="display m-0 text-[36px] leading-[1.02] text-ink sm:text-[48px]">
            Review uncertain model outputs.
          </h1>
          <p className="mt-3 mb-0 text-[14.5px] leading-relaxed text-soft">
            Low-confidence classifications and ambiguous label readings are queued here. Reviewer decisions are opinions recorded against the item â€” they do not
            retrain the model, are never merged into training data automatically, and never change a userâ€™s case. Only synthetic bootstrap inputs or sealed demo
            inputs reach this queue; private user cases are not stored in it.
          </p>
        </div>

        {authedToken === null ? (
          <section className="panel mt-6 max-w-[620px] p-5 sm:p-6" aria-labelledby="unlock-heading">
            <h2 id="unlock-heading" className="m-0 flex items-center gap-2 text-[16px] font-semibold text-ink">
              <Lock aria-hidden size={17} className="text-soft" /> Unlock the queue
            </h2>
            <p className="mt-1.5 mb-4 text-[13px] leading-relaxed text-soft">
              The review queue is disabled unless <code>REVIEWER_TOKEN</code> (8+ characters) is set on the server. The token is sent only in the
              <code className="ml-1">x-reviewer-token</code> header and is kept in this pageâ€™s memory only, so refreshing or closing the tab locks it again.
            </p>
            <form onSubmit={unlock} className="space-y-3">
              <div>
                <label htmlFor="reviewer-token" className="eyebrow mb-1 block">Reviewer token</label>
                <input
                  id="reviewer-token"
                  type="password"
                  className="field font-mono"
                  autoComplete="off"
                  spellCheck={false}
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  placeholder="Configured REVIEWER_TOKEN"
                />
              </div>
              {error && (
                <div role="alert" className="rounded-xl border border-amber/45 bg-[var(--amber-soft)] px-3.5 py-3 text-[13px] leading-relaxed text-soft">
                  {error}
                </div>
              )}
              <button type="submit" className="btn btn-primary" disabled={busy} data-testid="review-unlock">
                {busy ? <LoaderCircle aria-hidden size={15} className="animate-spin" /> : <KeyRound aria-hidden size={15} />}
                {busy ? "Checkingâ€¦" : "Unlock review queue"}
              </button>
            </form>
          </section>
        ) : (
          <>
            <div className="mt-6 flex flex-wrap items-center gap-2">
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => authedToken && void load(authedToken)}
                disabled={busy}
              >
                <RefreshCw aria-hidden size={14} className={cn(busy && "animate-spin")} /> Refresh
              </button>
              {!staff && (
                <button type="button" className="btn btn-sm btn-ghost" onClick={lock}>
                  <Lock aria-hidden size={14} /> Lock queue
                </button>
              )}
              <span className="font-mono text-[11px] text-muted">
                {items?.length ?? 0} item(s) Â· {pendingCount} pending
                {staff ? " Â· signed in with a staff role" : ""}
              </span>
            </div>

            {notice && (
              <div role="status" className="mt-3 flex items-start gap-2.5 rounded-xl border border-teal/40 bg-[var(--teal-soft)] px-3.5 py-3 text-[13px] leading-relaxed text-soft">
                <Info aria-hidden size={15} className="mt-0.5 shrink-0 text-teal" />
                <p className="m-0 flex-1">{notice}</p>
                <button type="button" className="btn btn-sm btn-ghost px-1.5" onClick={() => setNotice(null)} aria-label="Dismiss notice">
                  <XCircle aria-hidden size={14} />
                </button>
              </div>
            )}

            {guidance && (
              <div className="mt-3 flex items-start gap-2.5 rounded-xl border border-line bg-elev px-3.5 py-3 text-[13px] leading-relaxed text-soft">
                <Info aria-hidden size={15} className="mt-0.5 shrink-0 text-soft" />
                <p className="m-0">{guidance}</p>
              </div>
            )}

            <div className="mt-4 flex flex-wrap items-center gap-2" role="group" aria-label="Filter review items">
              {(["pending", "reviewed", "all"] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  aria-pressed={filter === f}
                  onClick={() => setFilter(f)}
                  className={cn("btn btn-sm", filter === f && "border-line-strong bg-surface2 text-ink")}
                >
                  {f === "pending" ? `Pending (${pendingCount})` : f === "reviewed" ? "Reviewed" : "All"}
                </button>
              ))}
            </div>

            {error && (
              <div role="alert" className="mt-4 rounded-xl border border-amber/45 bg-[var(--amber-soft)] px-3.5 py-3 text-[13px] leading-relaxed text-soft">
                {error}
              </div>
            )}

            {shown.length === 0 ? (
              <div className="panel mt-4 px-5 py-10 text-center">
                <p className="m-0 text-[14px] font-semibold text-ink">
                  {items && items.length === 0 ? "No items in the queue yet." : filter === "pending" ? "Nothing pending right now." : "No items in this view."}
                </p>
                <p className="mx-auto mt-1.5 mb-0 max-w-[62ch] text-[13px] leading-relaxed text-muted">
                  {items && items.length === 0
                    ? "Uncertain classifications from demo or live runs (below the confidence threshold) are added automatically when they occur. Try a demo scenario where the classifier is unsure, then refresh."
                    : "Switch the filter to see reviewed or all items."}
                </p>
                <Link href="/demo" className="btn btn-sm mt-4">Open the demo</Link>
              </div>
            ) : (
              <div className="mt-4 grid gap-3.5">
                {shown.map((item) => (
                  <ReviewCard key={item.id} item={item} token={authedToken} onUpdated={handleUpdated} />
                ))}
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}

