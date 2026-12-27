"use client";

import { useEffect, useState } from "react";
import {
  ArrowLeft,
  ExternalLink,
  KeyRound,
  LoaderCircle,
  Lock,
  Mail,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  UserPlus,
  X,
} from "lucide-react";
import { apiFetch, ApiError } from "@/lib/client";
import type { DevOutboxMessage, DevOutboxResponse } from "@/lib/api-types";
import { notifySessionChanged } from "@/lib/session-events";

export type AuthMode = "signin" | "signup" | "magic" | "reset";
type SentKind = "verify" | "magic" | "reset";

function messageOf(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 401) return "That email and password did not match an account.";
    return error.message;
  }
  if (error instanceof Error) return error.message;
  return "Something went wrong. Please try again.";
}

const TITLES: Record<AuthMode, { eyebrow: string; title: string; lead: string }> = {
  signin: {
    eyebrow: "Account · optional",
    title: "Sign in to FixSolution",
    lead: "Accounts keep your investigations across this device and let you manage sessions, export data or delete everything. Guest use without an account always stays available.",
  },
  signup: {
    eyebrow: "Create account",
    title: "Keep your cases in one place",
    lead: "Email and password only. No Aadhaar, no identity documents, no mandatory phone number. You can export or delete the account at any time.",
  },
  magic: {
    eyebrow: "Passwordless",
    title: "Email me a sign-in link",
    lead: "For existing accounts only. We email a single-use link that expires in 10 minutes — no password needed.",
  },
  reset: {
    eyebrow: "Account recovery",
    title: "Reset your password",
    lead: "We email a single-use reset link to the address on your account. It expires shortly. Your existing password stays active until you choose a new one.",
  },
};

const SENT_COPY: Record<SentKind, { title: string; body: string }> = {
  verify: {
    title: "Check your inbox to verify your email",
    body: "We sent a verification link to the address you entered. It is valid for one hour. Once verified, sign in to finish.",
  },
  magic: {
    title: "Sign-in link sent",
    body: "Open the link from the email on this device. It signs you in and expires in 10 minutes. If it did not arrive, check the address or use your password.",
  },
  reset: {
    title: "Password reset link sent",
    body: "Open the link from the email to choose a new password. If you did not ask for a reset, ignore the email — nothing changes.",
  },
};

export function AuthPanel({
  initialMode = "signin",
  devOutbox = false,
  reason,
  onClose,
  onAuthed,
}: {
  initialMode?: AuthMode;
  devOutbox?: boolean;
  reason?: string;
  onClose: () => void;
  onAuthed?: (result: { mode: AuthMode; email: string }) => void | Promise<void>;
}) {
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<{ kind: SentKind; email: string } | null>(null);
  const [outbox, setOutbox] = useState<DevOutboxMessage[] | null>(null);
  const [outboxBusy, setOutboxBusy] = useState(false);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  function switchMode(next: AuthMode) {
    setMode(next);
    setError(null);
    setSent(null);
    setOutbox(null);
  }

  async function loadOutbox(address: string) {
    setOutboxBusy(true);
    setError(null);
    try {
      const res = await apiFetch<DevOutboxResponse>(`/api/dev/outbox?email=${encodeURIComponent(address)}`);
      setOutbox(res.messages);
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setOutboxBusy(false);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes("@")) {
      setError("Enter the email address for your account.");
      return;
    }
    if ((mode === "signin" || mode === "signup") && password.length < 10) {
      setError("Passwords need at least 10 characters. A short passphrase works well.");
      return;
    }
    if (mode === "signup" && name.trim().length < 1) {
      setError("Add a display name (it does not need to be your legal name).");
      return;
    }
    setBusy(true);
    try {
      if (mode === "signin") {
        await apiFetch("/api/auth/sign-in/email", {
          method: "POST",
          body: JSON.stringify({ email: cleanEmail, password }),
        });
        notifySessionChanged();
        await onAuthed?.({ mode, email: cleanEmail });
        onClose();
        return;
      }
      if (mode === "signup") {
        const res = await apiFetch<{ token?: string | null; user?: { emailVerified?: boolean } }>("/api/auth/sign-up/email", {
          method: "POST",
          body: JSON.stringify({ name: name.trim(), email: cleanEmail, password }),
        });
        if (res?.token) {
          notifySessionChanged();
          await onAuthed?.({ mode, email: cleanEmail });
          onClose();
          return;
        }
        // Email verification is required before sign-in on this deployment.
        setSent({ kind: "verify", email: cleanEmail });
        setOutbox(null);
        return;
      }
      if (mode === "magic") {
        await apiFetch("/api/auth/sign-in/magic-link", {
          method: "POST",
          body: JSON.stringify({ email: cleanEmail, callbackURL: "/workspace" }),
        });
        setSent({ kind: "magic", email: cleanEmail });
        setOutbox(null);
        return;
      }
      await apiFetch("/api/auth/request-password-reset", {
        method: "POST",
        body: JSON.stringify({ email: cleanEmail, redirectTo: "/reset-password" }),
      });
      setSent({ kind: "reset", email: cleanEmail });
      setOutbox(null);
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setBusy(false);
    }
  }

  const copy = TITLES[mode];
  const messages = sent
    ? (outbox ?? []).filter((m) => (sent.kind === "verify" ? m.kind === "email_verification" : sent.kind === "magic" ? m.kind === "magic_link" : m.kind === "password_reset"))
    : [];
  const latest = messages[0];

  return (
    <div
      className="fixed inset-0 z-[70] flex items-start justify-center overflow-y-auto bg-black/65 p-3 pt-[5vh] backdrop-blur-md sm:p-6"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-heading"
        className="glass-crystal reveal relative w-full max-w-[480px] overflow-hidden rounded-[26px]"
      >
        <div className="pointer-events-none absolute -right-20 -top-24 h-56 w-56 rounded-full bg-[var(--accent-glow)] blur-3xl" aria-hidden />
        <div className="relative flex items-start justify-between gap-3 border-b border-line px-5 pb-4 pt-5 sm:px-6">
          <div>
            <div className="eyebrow mb-1">{sent ? "Next step" : copy.eyebrow}</div>
            <h2 id="auth-heading" className="display m-0 text-[28px] leading-tight text-ink">
              {sent ? SENT_COPY[sent.kind].title : copy.title}
            </h2>
          </div>
          <button type="button" className="btn btn-sm btn-ghost px-2" onClick={onClose} aria-label="Close account dialog" autoFocus>
            <X aria-hidden size={17} />
          </button>
        </div>

        <div className="relative space-y-4 px-5 py-5 sm:px-6">
          {reason && !sent && (
            <p className="m-0 rounded-xl border border-line bg-surface2/60 px-3.5 py-2.5 text-[13px] leading-relaxed text-soft">{reason}</p>
          )}

          {sent ? (
            <>
              <p className="m-0 text-[14px] leading-relaxed text-soft">{SENT_COPY[sent.kind].body}</p>
              <p className="m-0 rounded-xl border border-line bg-bg/45 px-3.5 py-2.5 text-[13px] leading-relaxed text-soft">
                Sent to <strong className="font-semibold text-ink">{sent.email}</strong>. FixSolution never emails passwords or asks for one by email.
              </p>

              {devOutbox ? (
                <div className="rounded-2xl border border-amber/40 bg-[var(--amber-soft)] px-3.5 py-3">
                  <p className="m-0 text-[12.5px] leading-relaxed text-soft">
                    This development server uses the <strong className="font-semibold text-ink">console email outbox</strong> — no real email is sent. Open the captured
                    link below, or configure <code>EMAIL_PROVIDER=smtp</code> for real delivery.
                  </p>
                  {outbox === null ? (
                    <button type="button" className="btn btn-sm mt-2.5" onClick={() => void loadOutbox(sent.email)} disabled={outboxBusy}>
                      {outboxBusy ? <LoaderCircle aria-hidden size={14} className="animate-spin" /> : <Mail aria-hidden size={14} />}
                      Show development outbox
                    </button>
                  ) : latest?.url ? (
                    <div className="mt-2.5 space-y-1.5">
                      <p className="m-0 font-mono text-[11px] text-muted">{latest.subject}</p>
                      <a href={latest.url} className="btn btn-sm btn-primary" data-testid="dev-outbox-link">
                        Open captured link <ExternalLink aria-hidden size={13} />
                      </a>
                    </div>
                  ) : (
                    <p className="m-0 mt-2 text-[12.5px] text-muted">
                      No captured message yet. Wait a moment and try again (the outbox is per server process).
                      <button type="button" className="link ml-1.5 bg-transparent p-0 font-semibold" onClick={() => void loadOutbox(sent.email)}>
                        Refresh
                      </button>
                    </p>
                  )}
                </div>
              ) : (
                <p className="m-0 text-[12.5px] leading-relaxed text-muted">
                  Didn’t get it? Check spam, wait a minute, then try again. Links are single-use and expire.
                </p>
              )}

              <div className="flex flex-wrap items-center gap-2">
                <button type="button" className="btn" onClick={() => switchMode(sent.kind === "reset" ? "reset" : sent.kind === "magic" ? "magic" : "signin")}>
                  <ArrowLeft aria-hidden size={14} /> Back
                </button>
                <button type="button" className="btn btn-ghost" onClick={() => { notifySessionChanged(); onClose(); }}>
                  <RefreshCw aria-hidden size={14} /> I’ve finished — refresh session
                </button>
              </div>
            </>
          ) : (
            <>
              <p className="m-0 text-[13.5px] leading-relaxed text-soft">{copy.lead}</p>
              <form onSubmit={submit} className="space-y-3.5" noValidate>
                {mode === "signup" && (
                  <div>
                    <label htmlFor="auth-name" className="eyebrow mb-1 block">
                      Display name
                    </label>
                    <input
                      id="auth-name"
                      className="field"
                      value={name}
                      autoComplete="nickname"
                      disabled={busy}
                      placeholder="e.g. Asha"
                      maxLength={60}
                      onChange={(e) => setName(e.target.value)}
                    />
                  </div>
                )}
                <div>
                  <label htmlFor="auth-email" className="eyebrow mb-1 block">
                    Email
                  </label>
                  <input
                    id="auth-email"
                    type="email"
                    className="field"
                    value={email}
                    autoComplete="email"
                    inputMode="email"
                    autoCapitalize="none"
                    spellCheck={false}
                    disabled={busy}
                    placeholder="you@example.com"
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
                {(mode === "signin" || mode === "signup") && (
                  <div>
                    <div className="mb-1 flex items-center justify-between gap-2">
                      <label htmlFor="auth-password" className="eyebrow block">
                        Password
                      </label>
                      {mode === "signin" && (
                        <button type="button" className="link border-0 bg-transparent p-0 text-[12px] font-semibold" onClick={() => switchMode("reset")}>
                          Forgot password?
                        </button>
                      )}
                    </div>
                    <input
                      id="auth-password"
                      type="password"
                      className="field"
                      value={password}
                      autoComplete={mode === "signin" ? "current-password" : "new-password"}
                      disabled={busy}
                      placeholder={mode === "signup" ? "At least 10 characters" : "Your password"}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                    {mode === "signup" && (
                      <p className="mt-1.5 mb-0 text-[12px] leading-relaxed text-muted">
                        At least 10 characters. A passphrase of a few unrelated words works well. Stored only as a salted hash by Better Auth.
                      </p>
                    )}
                  </div>
                )}

                {error && (
                  <div role="alert" className="rounded-xl border border-amber/50 bg-[var(--amber-soft)] px-3.5 py-2.5 text-[13px] leading-relaxed text-soft">
                    {error}
                  </div>
                )}

                <button type="submit" className="btn btn-primary btn-lg w-full" disabled={busy} data-testid={`auth-submit-${mode}`}>
                  {busy ? (
                    <LoaderCircle aria-hidden size={17} className="animate-spin" />
                  ) : mode === "signin" ? (
                    <Lock aria-hidden size={16} />
                  ) : mode === "signup" ? (
                    <UserPlus aria-hidden size={16} />
                  ) : mode === "magic" ? (
                    <Sparkles aria-hidden size={16} />
                  ) : (
                    <KeyRound aria-hidden size={16} />
                  )}
                  {busy
                    ? "Working…"
                    : mode === "signin"
                      ? "Sign in"
                      : mode === "signup"
                        ? "Create account"
                        : mode === "magic"
                          ? "Send sign-in link"
                          : "Send reset link"}
                </button>
              </form>

              <div className="space-y-2 border-t border-line pt-4 text-[13px] text-soft">
                {mode === "signin" && (
                  <>
                    <p className="m-0">
                      New here?{" "}
                      <button type="button" className="link border-0 bg-transparent p-0 font-semibold" onClick={() => switchMode("signup")}>
                        Create an account
                      </button>{" "}
                      · or{" "}
                      <button type="button" className="link border-0 bg-transparent p-0 font-semibold" onClick={() => switchMode("magic")}>
                        email me a sign-in link
                      </button>
                    </p>
                    <p className="m-0 text-[12px] leading-relaxed text-muted">
                      Guest works too — closing this dialog keeps your cases in this browser session without an account.
                    </p>
                  </>
                )}
                {mode === "signup" && (
                  <p className="m-0">
                    Already registered?{" "}
                    <button type="button" className="link border-0 bg-transparent p-0 font-semibold" onClick={() => switchMode("signin")}>
                      Sign in instead
                    </button>
                  </p>
                )}
                {(mode === "magic" || mode === "reset") && (
                  <p className="m-0">
                    <button type="button" className="link border-0 bg-transparent p-0 font-semibold" onClick={() => switchMode("signin")}>
                      Use email and password instead
                    </button>
                  </p>
                )}
                <p className="m-0 flex items-start gap-1.5 text-[11.5px] leading-relaxed text-muted">
                  <ShieldCheck aria-hidden size={13} className="mt-0.5 shrink-0 text-teal" />
                  Passwords are hashed by Better Auth; sessions use HttpOnly cookies. We never ask for Aadhaar or identity documents.
                </p>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
