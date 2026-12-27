"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Bell,
  Camera,
  CheckCircle2,
  Download,
  KeyRound,
  Languages,
  LoaderCircle,
  LogOut,
  Mail,
  MapPin,
  MonitorSmartphone,
  Phone,
  Save,
  ShieldCheck,
  Trash2,
  User,
  X,
} from "lucide-react";
import { LANGUAGE_LABEL, LANGUAGES, type LanguageCode } from "@/domain/constants";
import { apiFetch, ApiError } from "@/lib/client";
import type {
  AccountSessionsResponse,
  DevOutboxResponse,
  PhoneStartResponse,
  PhoneVerifyResponse,
  ProfileBundleResponse,
  ProfileUpdateResponse,
  PublicUser,
  SessionResponse,
} from "@/lib/api-types";
import type { ProfilePreferences } from "@/server/store";
import { notifySessionChanged } from "@/lib/session-events";
import { UserAvatar } from "@/components/UserAvatar";
import { cn, formatDateTime, relativeTime } from "@/lib/utils";

function messageOf(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error) return error.message;
  return "Something went wrong. Please try again.";
}

type ProfileTab = "profile" | "privacy" | "security" | "danger";

const CONSENT_LABEL: Record<string, string> = {
  location_sharing: "Location sharing preference",
  data_sharing: "Data sharing preference",
  research_model_improvement: "Research / model improvement",
  email_updates: "Email updates",
  ai_processing: "AI processing (case)",
  evidence_storage: "Evidence storage (case)",
  location_access: "Location lookup (case)",
};

/** Center-crops an image to a square avatar data URL under 200 KB (JPEG). */
async function resizeAvatarFile(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("Choose an image file (JPEG, PNG or WebP).");
  if (file.size > 10 * 1024 * 1024) throw new Error("That image is larger than 10 MB. Choose a smaller photo.");
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("That image could not be read. Try a JPEG or PNG."));
      el.src = objectUrl;
    });
    const size = 256;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("This browser cannot resize images.");
    ctx.fillStyle = "#0b1020";
    ctx.fillRect(0, 0, size, size);
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    if (!side) throw new Error("That image has no readable pixels.");
    const sx = (img.naturalWidth - side) / 2;
    const sy = (img.naturalHeight - side) / 2;
    ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
    for (const quality of [0.86, 0.72, 0.6, 0.48, 0.36]) {
      const url = canvas.toDataURL("image/jpeg", quality);
      const b64 = url.slice(url.indexOf(",") + 1);
      if (Math.floor((b64.length * 3) / 4) <= 190 * 1024) return url;
    }
    throw new Error("That photo could not be compressed under 200 KB. Try a simpler or smaller image.");
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function ProfilePanel({
  session,
  onClose,
  onUserChange,
  onDataDeleted,
}: {
  session: SessionResponse;
  onClose: () => void;
  onUserChange: (user: PublicUser) => void;
  onDataDeleted: () => void;
}) {
  const { user, capabilities, auth } = session;
  const isAccount = auth.kind === "account";
  const [tab, setTab] = useState<ProfileTab>("profile");

  /* ── Profile bundle (preferences, consents, login history) ─────────────── */
  const [bundle, setBundle] = useState<ProfileBundleResponse | null>(null);
  const [bundleLoading, setBundleLoading] = useState(true);
  const [bundleErr, setBundleErr] = useState<string | null>(null);

  const loadBundle = useCallback(async () => {
    try {
      const res = await apiFetch<ProfileBundleResponse>("/api/profile");
      setBundleErr(null);
      setBundle(res);
    } catch (error) {
      setBundleErr(messageOf(error));
    } finally {
      setBundleLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await apiFetch<ProfileBundleResponse>("/api/profile");
        if (cancelled) return;
        setBundleErr(null);
        setBundle(res);
      } catch (error) {
        if (!cancelled) setBundleErr(messageOf(error));
      } finally {
        if (!cancelled) setBundleLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  /* ── Display name ──────────────────────────────────────────────────────── */
  const [name, setName] = useState(user.displayName ?? "");
  const [nameBusy, setNameBusy] = useState(false);
  const [nameMsg, setNameMsg] = useState<string | null>(null);
  const [nameErr, setNameErr] = useState<string | null>(null);

  /* ── Avatar ────────────────────────────────────────────────────────────── */
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [avatarMsg, setAvatarMsg] = useState<string | null>(null);
  const [avatarErr, setAvatarErr] = useState<string | null>(null);
  const avatarInput = useRef<HTMLInputElement>(null);

  /* ── Email verification resend ─────────────────────────────────────────── */
  const [verifyBusy, setVerifyBusy] = useState(false);
  const [verifyMsg, setVerifyMsg] = useState<string | null>(null);
  const [verifyErr, setVerifyErr] = useState<string | null>(null);
  const [verifyLink, setVerifyLink] = useState<string | null>(null);

  /* ── Phone check ───────────────────────────────────────────────────────── */
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [startResult, setStartResult] = useState<PhoneStartResponse | null>(null);
  const [phoneBusy, setPhoneBusy] = useState<"start" | "verify" | null>(null);
  const [phoneErr, setPhoneErr] = useState<string | null>(null);
  const [phoneMsg, setPhoneMsg] = useState<string | null>(null);

  /* ── Preferences / consents ────────────────────────────────────────────── */
  const [prefBusy, setPrefBusy] = useState<string | null>(null);
  const [prefMsg, setPrefMsg] = useState<string | null>(null);
  const [prefErr, setPrefErr] = useState<string | null>(null);

  /* ── Sessions (accounts) ───────────────────────────────────────────────── */
  const [sessions, setSessions] = useState<AccountSessionsResponse["sessions"] | null>(null);
  const [sessionsBusy, setSessionsBusy] = useState(false);
  const [sessionsMsg, setSessionsMsg] = useState<string | null>(null);
  const [sessionsErr, setSessionsErr] = useState<string | null>(null);

  const loadSessions = useCallback(async () => {
    if (!isAccount) return;
    try {
      const res = await apiFetch<AccountSessionsResponse>("/api/account/sessions");
      setSessionsErr(null);
      setSessions(res.sessions);
    } catch (error) {
      setSessionsErr(messageOf(error));
    }
  }, [isAccount]);

  useEffect(() => {
    if (!isAccount) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await apiFetch<AccountSessionsResponse>("/api/account/sessions");
        if (cancelled) return;
        setSessionsErr(null);
        setSessions(res.sessions);
      } catch (error) {
        if (!cancelled) setSessionsErr(messageOf(error));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isAccount]);

  /* ── Export ────────────────────────────────────────────────────────────── */
  const [exportBusy, setExportBusy] = useState(false);
  const [exportMsg, setExportMsg] = useState<string | null>(null);
  const [exportErr, setExportErr] = useState<string | null>(null);

  /* ── Sign out / delete ─────────────────────────────────────────────────── */
  const [signOutBusy, setSignOutBusy] = useState(false);
  const [signOutErr, setSignOutErr] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteErr, setDeleteErr] = useState<string | null>(null);
  const [deletePassword, setDeletePassword] = useState("");

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const tabs: Array<{ id: ProfileTab; label: string }> = [
    { id: "profile", label: "Profile" },
    { id: "privacy", label: "Privacy & consents" },
    ...(isAccount ? [{ id: "security" as const, label: "Sessions & security" }] : []),
    { id: "danger", label: isAccount ? "Delete account" : "Delete data" },
  ];

  function cleanedPhone(): string {
    return phone.replace(/[\s\-()]/g, "");
  }

  async function saveName(e: React.FormEvent) {
    e.preventDefault();
    setNameErr(null);
    setNameMsg(null);
    if (name.trim().length > 60) {
      setNameErr("Keep the display name to 60 characters or fewer.");
      return;
    }
    setNameBusy(true);
    try {
      const res = await apiFetch<{ user: PublicUser | null }>("/api/session", {
        method: "PATCH",
        body: JSON.stringify({ displayName: name.trim() ? name.trim() : null }),
      });
      if (res.user) onUserChange(res.user);
      setNameMsg(res.user?.displayName ? "Display name saved." : "Display name removed.");
    } catch (error) {
      setNameErr(messageOf(error));
    } finally {
      setNameBusy(false);
    }
  }

  async function onAvatarPicked(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setAvatarErr(null);
    setAvatarMsg(null);
    setAvatarBusy(true);
    try {
      const dataUrl = await resizeAvatarFile(file);
      const res = await apiFetch<{ user: PublicUser }>("/api/profile/avatar", {
        method: "PUT",
        body: JSON.stringify({ image: dataUrl }),
      });
      onUserChange(res.user);
      setAvatarMsg("Profile photo updated. It is only shown to you and stored with your account.");
    } catch (error) {
      setAvatarErr(messageOf(error));
    } finally {
      setAvatarBusy(false);
    }
  }

  async function removeAvatar() {
    setAvatarErr(null);
    setAvatarMsg(null);
    setAvatarBusy(true);
    try {
      const res = await apiFetch<{ user: PublicUser }>("/api/profile/avatar", {
        method: "PUT",
        body: JSON.stringify({ image: null }),
      });
      onUserChange(res.user);
      setAvatarMsg("Profile photo removed.");
    } catch (error) {
      setAvatarErr(messageOf(error));
    } finally {
      setAvatarBusy(false);
    }
  }

  async function resendVerification() {
    if (!user.email) return;
    setVerifyErr(null);
    setVerifyMsg(null);
    setVerifyLink(null);
    setVerifyBusy(true);
    try {
      await apiFetch("/api/auth/send-verification-email", {
        method: "POST",
        body: JSON.stringify({ email: user.email, callbackURL: "/workspace" }),
      });
      setVerifyMsg("A fresh verification link is on its way. It is single-use and valid for one hour.");
      if (auth.devOutbox) {
        try {
          const outbox = await apiFetch<DevOutboxResponse>(`/api/dev/outbox?email=${encodeURIComponent(user.email)}`);
          const latest = outbox.messages.find((m) => m.kind === "email_verification" && m.url);
          if (latest?.url) setVerifyLink(latest.url);
        } catch {
          /* the dev outbox is a convenience only */
        }
      }
    } catch (error) {
      setVerifyErr(messageOf(error));
    } finally {
      setVerifyBusy(false);
    }
  }

  async function startPhone() {
    setPhoneErr(null);
    setPhoneMsg(null);
    const value = cleanedPhone();
    if (!/^\+?[1-9]\d{9,14}$/.test(value)) {
      setPhoneErr("Enter a mobile number with country code, for example +919876543210.");
      return;
    }
    setPhoneBusy("start");
    try {
      const res = await apiFetch<PhoneStartResponse>("/api/session/phone/start", {
        method: "POST",
        body: JSON.stringify({ phone: value }),
      });
      setStartResult(res);
      setCode("");
    } catch (error) {
      setPhoneErr(messageOf(error));
    } finally {
      setPhoneBusy(null);
    }
  }

  async function verifyPhone(e: React.FormEvent) {
    e.preventDefault();
    setPhoneErr(null);
    setPhoneMsg(null);
    if (!/^\d{4,8}$/.test(code.trim())) {
      setPhoneErr("Enter the numeric code from the mock provider.");
      return;
    }
    setPhoneBusy("verify");
    try {
      const res = await apiFetch<PhoneVerifyResponse>("/api/session/phone/verify", {
        method: "POST",
        body: JSON.stringify({ phone: cleanedPhone(), code: code.trim() }),
      });
      onUserChange(res.user);
      setPhoneMsg(res.notice);
      setStartResult(null);
      setCode("");
      setPhone("");
    } catch (error) {
      setPhoneErr(messageOf(error));
    } finally {
      setPhoneBusy(null);
    }
  }

  async function patchPreferences(patch: Record<string, unknown>, label: string) {
    setPrefErr(null);
    setPrefMsg(null);
    setPrefBusy(label);
    try {
      const res = await apiFetch<ProfileUpdateResponse>("/api/profile", {
        method: "PATCH",
        body: JSON.stringify(patch),
      });
      setBundle(res);
      onUserChange(res.user);
      const recorded = res.recordedConsents ?? [];
      setPrefMsg(
        recorded.length > 0
          ? `Saved. Recorded ${recorded.length} consent change${recorded.length === 1 ? "" : "s"} in your consent history.`
          : "Preference saved.",
      );
    } catch (error) {
      setPrefErr(messageOf(error));
    } finally {
      setPrefBusy(null);
    }
  }

  async function revokeSession(id: string, current: boolean) {
    setSessionsErr(null);
    setSessionsMsg(null);
    setSessionsBusy(true);
    try {
      await apiFetch<{ revoked: number; current: boolean }>(`/api/account/sessions/${encodeURIComponent(id)}`, { method: "DELETE" });
      if (current) {
        notifySessionChanged();
        onClose();
        return;
      }
      setSessionsMsg("Session signed out.");
      await loadSessions();
    } catch (error) {
      setSessionsErr(messageOf(error));
    } finally {
      setSessionsBusy(false);
    }
  }

  async function revokeOtherSessions() {
    setSessionsErr(null);
    setSessionsMsg(null);
    setSessionsBusy(true);
    try {
      const res = await apiFetch<{ revoked: number }>("/api/account/sessions", { method: "DELETE" });
      setSessionsMsg(
        res.revoked > 0
          ? `Signed out ${res.revoked} other session${res.revoked === 1 ? "" : "s"}. This device stays signed in.`
          : "There were no other active sessions to sign out.",
      );
      await loadSessions();
      await loadBundle();
    } catch (error) {
      setSessionsErr(messageOf(error));
    } finally {
      setSessionsBusy(false);
    }
  }

  async function signOut() {
    setSignOutErr(null);
    setSignOutBusy(true);
    try {
      await apiFetch("/api/auth/sign-out", { method: "POST", body: "{}" });
      notifySessionChanged();
      onClose();
    } catch (error) {
      setSignOutErr(messageOf(error));
      setSignOutBusy(false);
    }
  }

  async function exportData() {
    setExportErr(null);
    setExportMsg(null);
    setExportBusy(true);
    try {
      const res = await fetch("/api/account/export", { credentials: "same-origin" });
      if (!res.ok) {
        let message = `The export failed (HTTP ${res.status}).`;
        try {
          const body = (await res.json()) as { error?: string };
          if (body?.error) message = body.error;
        } catch {
          /* keep the status message */
        }
        throw new Error(message);
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `fixsolution-export-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setExportMsg("Downloaded a JSON copy of your profile, preferences, consents, login history and cases. Evidence files are not embedded.");
    } catch (error) {
      setExportErr(messageOf(error));
    } finally {
      setExportBusy(false);
    }
  }

  async function deleteEverything() {
    setDeleteErr(null);
    if (isAccount && deletePassword.length === 0) {
      setDeleteErr("Enter your account password to confirm. Nothing was deleted.");
      return;
    }
    setDeleteBusy(true);
    try {
      if (isAccount) {
        await apiFetch<{ ok: true }>("/api/account", {
          method: "DELETE",
          body: JSON.stringify({ confirm: "DELETE", password: deletePassword }),
        });
        notifySessionChanged();
      } else {
        await apiFetch<{ ok: true; deletedCases: number }>("/api/session", { method: "DELETE" });
      }
      onDataDeleted();
    } catch (error) {
      setDeleteErr(messageOf(error));
      setDeleteBusy(false);
    }
  }

  function patchToggle<K extends keyof ProfilePreferences>(key: K, value: ProfilePreferences[K], label: string) {
    void patchPreferences({ [key]: value }, label);
  }

  function patchNotification(key: keyof ProfilePreferences["notifications"], value: boolean) {
    void patchPreferences({ notifications: { [key]: value } }, `notifications.${key}`);
  }

  const prefs = bundle?.preferences ?? null;
  const consentHistory = bundle?.consentHistory ?? [];
  const loginHistory = bundle?.loginHistory ?? [];

  return (
    <div
      className="fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto bg-black/65 p-3 pt-[4vh] backdrop-blur-md sm:p-6"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="profile-heading"
        className="glass-crystal reveal relative w-full max-w-[680px] overflow-hidden rounded-[26px]"
      >
        <div className="pointer-events-none absolute -right-24 -top-28 h-64 w-64 rounded-full bg-[var(--accent-glow)] blur-3xl" aria-hidden />

        <div className="relative flex items-start justify-between gap-3 border-b border-line px-5 py-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <UserAvatar image={user.image} name={user.displayName ?? user.email} size={46} />
            <div className="min-w-0">
              <div className="eyebrow mb-0.5">{isAccount ? "Account" : "Guest session"}</div>
              <h2 id="profile-heading" className="display m-0 truncate text-[25px] leading-tight text-ink">
                Profile, account &amp; privacy
              </h2>
              <p className="m-0 mt-0.5 truncate text-[12px] text-muted">
                {isAccount ? (
                  <>
                    {user.email ?? "account"} · {user.emailVerified ? "email verified" : "email not verified"}
                    {user.role !== "user" ? ` · ${user.role}` : ""}
                  </>
                ) : (
                  "Not signed in — cases and settings stay in this browser session."
                )}
              </p>
            </div>
          </div>
          <button type="button" className="btn btn-sm btn-ghost shrink-0 px-2" onClick={onClose} aria-label="Close profile and privacy" autoFocus>
            <X aria-hidden size={17} />
          </button>
        </div>

        <div role="tablist" aria-label="Profile sections" className="thin-scroll relative flex gap-1 overflow-x-auto border-b border-line px-4 py-2 sm:px-6">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              id={`profile-tab-${t.id}`}
              aria-selected={tab === t.id}
              aria-controls={`profile-panel-${t.id}`}
              onClick={() => setTab(t.id)}
              className={cn(
                "shrink-0 rounded-xl px-3 py-1.5 text-[12.5px] font-semibold transition-colors",
                tab === t.id ? "bg-surface3 text-ink shadow-[inset_0_1px_0_var(--glass-highlight)]" : "text-muted hover:bg-surface2 hover:text-ink",
                t.id === "danger" && tab === t.id && "text-red",
              )}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="thin-scroll relative max-h-[68vh] space-y-5 overflow-y-auto px-5 py-5 sm:px-6">
          {/* ── Profile ───────────────────────────────────────────────────── */}
          {tab === "profile" && (
            <div role="tabpanel" id="profile-panel-profile" aria-labelledby="profile-tab-profile" className="space-y-5">
              <section aria-labelledby="profile-name-heading">
                <h3 id="profile-name-heading" className="m-0 flex items-center gap-2 text-[14px] font-semibold text-ink">
                  <User aria-hidden size={15} className="text-soft" /> Display name
                </h3>
                <p className="mt-1 mb-2.5 text-[12.5px] leading-relaxed text-muted">
                  Optional and unverified. It is only a label for your own cases — never identity verification.
                </p>
                <form onSubmit={saveName} className="flex flex-wrap items-end gap-2">
                  <div className="min-w-[200px] flex-1">
                    <label htmlFor="profile-name" className="sr-only">Display name</label>
                    <input
                      id="profile-name"
                      className="field"
                      value={name}
                      maxLength={60}
                      disabled={nameBusy}
                      placeholder="e.g. Asha"
                      onChange={(e) => setName(e.target.value)}
                    />
                  </div>
                  <button type="submit" className="btn" disabled={nameBusy}>
                    {nameBusy ? <LoaderCircle aria-hidden size={15} className="animate-spin" /> : <Save aria-hidden size={15} />} Save
                  </button>
                </form>
                {nameErr && <p role="alert" className="mt-2 mb-0 text-[12.5px] text-amber">{nameErr}</p>}
                {nameMsg && <p role="status" className="mt-2 mb-0 text-[12.5px] text-teal">{nameMsg}</p>}
              </section>

              {isAccount && (
                <>
                  <section aria-labelledby="profile-photo-heading" className="border-t border-line pt-4">
                    <h3 id="profile-photo-heading" className="m-0 flex items-center gap-2 text-[14px] font-semibold text-ink">
                      <Camera aria-hidden size={15} className="text-soft" /> Profile photo <span className="tag">optional</span>
                    </h3>
                    <p className="mt-1 mb-2.5 text-[12.5px] leading-relaxed text-muted">
                      Shown only to you. Images are cropped and re-encoded in your browser to a 256 px JPEG under 200 KB before upload; EXIF metadata is not sent.
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        ref={avatarInput}
                        id="profile-avatar-file"
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="sr-only"
                        disabled={avatarBusy}
                        onChange={(e) => void onAvatarPicked(e)}
                      />
                      <button type="button" className="btn" onClick={() => avatarInput.current?.click()} disabled={avatarBusy} data-testid="avatar-upload">
                        {avatarBusy ? <LoaderCircle aria-hidden size={15} className="animate-spin" /> : <Camera aria-hidden size={15} />}
                        {user.image ? "Change photo" : "Upload photo"}
                      </button>
                      {user.image && (
                        <button type="button" className="btn btn-ghost" onClick={() => void removeAvatar()} disabled={avatarBusy}>
                          Remove photo
                        </button>
                      )}
                    </div>
                    {avatarErr && <p role="alert" className="mt-2 mb-0 text-[12.5px] text-amber">{avatarErr}</p>}
                    {avatarMsg && <p role="status" className="mt-2 mb-0 text-[12.5px] text-teal">{avatarMsg}</p>}
                  </section>

                  <section aria-labelledby="profile-email-heading" className="border-t border-line pt-4">
                    <h3 id="profile-email-heading" className="m-0 flex items-center gap-2 text-[14px] font-semibold text-ink">
                      <Mail aria-hidden size={15} className="text-soft" /> Email &amp; verification
                    </h3>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[12.5px] text-ink">{user.email ?? "No email"}</span>
                      {user.emailVerified ? (
                        <span className="tag tag-teal"><CheckCircle2 aria-hidden size={12} /> Verified</span>
                      ) : (
                        <span className="tag tag-amber">Not verified</span>
                      )}
                    </div>
                    {!user.emailVerified && auth.requireEmailVerification && (
                      <p className="mt-1.5 mb-2 text-[12.5px] leading-relaxed text-muted">
                        This server requires a verified email before password sign-in. Verify or resend the link below.
                      </p>
                    )}
                    {!user.emailVerified && (
                      <>
                        <button type="button" className="btn btn-sm mt-2" onClick={() => void resendVerification()} disabled={verifyBusy} data-testid="resend-verification">
                          {verifyBusy ? <LoaderCircle aria-hidden size={14} className="animate-spin" /> : <Mail aria-hidden size={14} />}
                          Resend verification email
                        </button>
                        {verifyErr && <p role="alert" className="mt-2 mb-0 text-[12.5px] text-amber">{verifyErr}</p>}
                        {verifyMsg && <p role="status" className="mt-2 mb-0 text-[12.5px] leading-relaxed text-teal">{verifyMsg}</p>}
                        {verifyLink && (
                          <div className="mt-2 rounded-xl border border-amber/40 bg-[var(--amber-soft)] px-3 py-2.5 text-[12.5px] leading-relaxed text-soft">
                            Development console outbox (no real email was sent):{" "}
                            <a href={verifyLink} className="link font-semibold break-all">Open the captured verification link</a>
                          </div>
                        )}
                      </>
                    )}
                  </section>

                  <section aria-labelledby="profile-language-heading" className="border-t border-line pt-4">
                    <h3 id="profile-language-heading" className="m-0 flex items-center gap-2 text-[14px] font-semibold text-ink">
                      <Languages aria-hidden size={15} className="text-soft" /> Preferred language
                    </h3>
                    <p className="mt-1 mb-2 text-[12.5px] leading-relaxed text-muted">
                      Saved to your account preferences. Hindi and Marathi guidance templates are best-effort and not professionally validated.
                    </p>
                    <label htmlFor="profile-language" className="sr-only">Preferred language</label>
                    <select
                      id="profile-language"
                      className="field max-w-[260px]"
                      value={prefs?.language ?? user.preferredLanguage}
                      disabled={!prefs || prefBusy !== null}
                      onChange={(e) => void patchPreferences({ language: e.target.value as LanguageCode }, "language")}
                    >
                      {LANGUAGES.map((l) => (
                        <option key={l} value={l}>{LANGUAGE_LABEL[l]}</option>
                      ))}
                    </select>
                    {prefBusy === "language" && <span className="ml-2 inline-flex items-center gap-1 text-[12px] text-muted"><LoaderCircle aria-hidden size={12} className="animate-spin" /> Saving…</span>}
                  </section>
                </>
              )}

              {/* Phone check */}
              <section aria-labelledby="profile-phone-heading" className={cn("border-t border-line pt-4")}>
                <h3 id="profile-phone-heading" className="m-0 flex items-center gap-2 text-[14px] font-semibold text-ink">
                  <Phone aria-hidden size={15} className="text-soft" /> Phone verification <span className="tag">optional</span>
                </h3>
                {user.phoneVerified ? (
                  <div className="mt-2 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="tag tag-teal">Phone check completed · development mock</span>
                      <span className="font-mono text-[12.5px] text-ink">{user.phoneMasked ?? "number hidden"}</span>
                    </div>
                    <p className="m-0 text-[12.5px] leading-relaxed text-muted">
                      This confirms control of the number through the non-production mock only. It says nothing about your identity, and the raw number is not stored — only a keyed hash and this masked label.
                    </p>
                  </div>
                ) : (
                  <>
                    <p className="mt-1 mb-2.5 text-[12.5px] leading-relaxed text-muted">
                      Optional. A phone check confirms control of the number only — not who you are.{" "}
                      {capabilities.phoneVerification.available
                        ? "This build has no SMS provider: the development mock shows the code here and sends nothing."
                        : capabilities.phoneVerification.reason}
                    </p>
                    {capabilities.phoneVerification.available && (
                      <div className="space-y-2.5">
                        <div className="flex flex-wrap items-end gap-2">
                          <div className="min-w-[200px] flex-1">
                            <label htmlFor="profile-phone" className="eyebrow mb-1 block">Mobile number with country code</label>
                            <input
                              id="profile-phone"
                              className="field"
                              inputMode="tel"
                              autoComplete="off"
                              value={phone}
                              disabled={phoneBusy !== null}
                              placeholder="+919876543210"
                              onChange={(e) => setPhone(e.target.value)}
                            />
                          </div>
                          <button type="button" className="btn" onClick={startPhone} disabled={phoneBusy !== null}>
                            {phoneBusy === "start" ? <LoaderCircle aria-hidden size={15} className="animate-spin" /> : <KeyRound aria-hidden size={15} />}
                            Send mock code
                          </button>
                        </div>
                        {startResult && (
                          <div className="rounded-xl border border-amber/40 bg-[var(--amber-soft)] px-3 py-2.5 text-[12.5px] leading-relaxed text-soft">
                            <p className="m-0">{startResult.notice}</p>
                            <p className="m-0 mt-1">
                              Target: <span className="font-mono text-ink">{startResult.masked}</span> · expires in {Math.round(startResult.expiresInSeconds / 60)} min
                            </p>
                            {startResult.devCode && (
                              <p className="m-0 mt-1">
                                Development mock code: <strong className="font-mono text-[14px] tracking-[0.18em] text-ink" data-testid="mock-otp">{startResult.devCode}</strong>
                              </p>
                            )}
                            <form onSubmit={verifyPhone} className="mt-2.5 flex flex-wrap items-end gap-2">
                              <div>
                                <label htmlFor="profile-code" className="eyebrow mb-1 block">Code</label>
                                <input
                                  id="profile-code"
                                  className="field w-[150px] font-mono tracking-[0.14em]"
                                  inputMode="numeric"
                                  autoComplete="one-time-code"
                                  value={code}
                                  disabled={phoneBusy !== null}
                                  onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 8))}
                                  placeholder="000000"
                                />
                              </div>
                              <button type="submit" className="btn btn-primary" disabled={phoneBusy !== null || code.trim().length < 4}>
                                {phoneBusy === "verify" ? <LoaderCircle aria-hidden size={15} className="animate-spin" /> : null}
                                Verify phone
                              </button>
                            </form>
                          </div>
                        )}
                      </div>
                    )}
                  </>
                )}
                {phoneErr && <p role="alert" className="mt-2 mb-0 text-[12.5px] text-amber">{phoneErr}</p>}
                {phoneMsg && <p role="status" className="mt-2 mb-0 text-[12.5px] leading-relaxed text-teal">{phoneMsg}</p>}
              </section>

              {!isAccount && (
                <div className="rounded-2xl border border-line bg-bg/40 px-4 py-3.5 text-[13px] leading-relaxed text-soft">
                  <p className="m-0 font-semibold text-ink">Keep your cases across devices</p>
                  <p className="m-0 mt-1 text-[12.5px] leading-relaxed text-muted">
                    You are using a guest session. Sign in from the top bar to create an optional account with email and password — then you can move guest cases into it. No Aadhaar or ID documents are ever requested.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* ── Privacy & consents ────────────────────────────────────────── */}
          {tab === "privacy" && (
            <div role="tabpanel" id="profile-panel-privacy" aria-labelledby="profile-tab-privacy" className="space-y-5">
              <section aria-labelledby="profile-prefs-heading">
                <h3 id="profile-prefs-heading" className="m-0 flex items-center gap-2 text-[14px] font-semibold text-ink">
                  <ShieldCheck aria-hidden size={15} className="text-soft" /> Privacy preferences
                </h3>
                <p className="mt-1 mb-3 text-[12.5px] leading-relaxed text-muted">
                  Each consent is separate and off unless you turn it on. Every change is appended to your consent history below with the notice version.
                </p>

                {bundleLoading && !prefs ? (
                  <div className="flex items-center gap-2 text-[13px] text-muted" role="status">
                    <LoaderCircle aria-hidden size={14} className="animate-spin" /> Loading your preferences…
                  </div>
                ) : bundleErr && !prefs ? (
                  <div role="alert" className="rounded-xl border border-amber/50 bg-[var(--amber-soft)] px-3.5 py-3 text-[13px] leading-relaxed text-soft">
                    {bundleErr}{" "}
                    <button type="button" className="link border-0 bg-transparent p-0 font-semibold" onClick={() => void loadBundle()}>
                      Try again
                    </button>
                  </div>
                ) : prefs ? (
                  <div className="space-y-2.5">
                    <label className="card flex cursor-pointer items-start gap-3 px-3.5 py-3">
                      <input
                        type="checkbox"
                        className="mt-0.5 h-[17px] w-[17px] shrink-0 accent-[var(--accent)]"
                        checked={prefs.shareLocation}
                        disabled={prefBusy !== null}
                        onChange={(e) => patchToggle("shareLocation", e.target.checked, "shareLocation")}
                        data-testid="pref-shareLocation"
                      />
                      <span className="min-w-0 text-[13px] leading-relaxed text-soft">
                        <span className="flex items-center gap-1.5 font-semibold text-ink"><MapPin aria-hidden size={13} /> Share location preference</span>
                        Off by default. Allows the area you type to be used for registry lookups on cases you create. Nothing is read from GPS or your device.
                      </span>
                    </label>

                    <label className="card flex cursor-pointer items-start gap-3 px-3.5 py-3">
                      <input
                        type="checkbox"
                        className="mt-0.5 h-[17px] w-[17px] shrink-0 accent-[var(--accent)]"
                        checked={prefs.dataSharing}
                        disabled={prefBusy !== null}
                        onChange={(e) => patchToggle("dataSharing", e.target.checked, "dataSharing")}
                        data-testid="pref-dataSharing"
                      />
                      <span className="min-w-0 text-[13px] leading-relaxed text-soft">
                        <span className="block font-semibold text-ink">Data sharing preference</span>
                        Off by default. Reserved for sharing de-identified information with partners — nothing is shared in this build. Private cases and women’s-safety data are never included.
                      </span>
                    </label>

                    <label className="card flex cursor-pointer items-start gap-3 px-3.5 py-3">
                      <input
                        type="checkbox"
                        className="mt-0.5 h-[17px] w-[17px] shrink-0 accent-[var(--accent)]"
                        checked={prefs.researchModelImprovement}
                        disabled={prefBusy !== null}
                        onChange={(e) => patchToggle("researchModelImprovement", e.target.checked, "researchModelImprovement")}
                        data-testid="pref-researchModelImprovement"
                      />
                      <span className="min-w-0 text-[13px] leading-relaxed text-soft">
                        <span className="block font-semibold text-ink">Research &amp; model improvement</span>
                        Off by default. No case is ever used for training automatically; women’s-safety cases are never used, and any dataset needs separate review.
                      </span>
                    </label>

                    <div className="card space-y-2.5 px-3.5 py-3">
                      <div className="flex items-center gap-1.5 text-[13px] font-semibold text-ink">
                        <Bell aria-hidden size={14} /> Email notifications <span className="tag">separate</span>
                      </div>
                      {(
                        [
                          ["emailUpdates", "Account and case updates"],
                          ["followUpReminders", "Follow-up reminders"],
                          ["productUpdates", "Product updates"],
                        ] as const
                      ).map(([key, label]) => (
                        <label key={key} className="check w-full items-start">
                          <input
                            type="checkbox"
                            className="mt-0.5"
                            checked={prefs.notifications[key]}
                            disabled={prefBusy !== null}
                            onChange={(e) => patchNotification(key, e.target.checked)}
                            data-testid={`pref-notify-${key}`}
                          />
                          <span className="leading-relaxed">{label}</span>
                        </label>
                      ))}
                    </div>

                    <div className="card flex flex-wrap items-center justify-between gap-2 px-3.5 py-3">
                      <div className="min-w-0">
                        <label htmlFor="profile-retention" className="block text-[13px] font-semibold text-ink">Evidence retention window</label>
                        <p className="m-0 mt-0.5 text-[12px] leading-relaxed text-muted">How long uploaded evidence is kept for new cases on this profile (1–3650 days).</p>
                      </div>
                      <select
                        id="profile-retention"
                        className="field w-auto min-w-[130px]"
                        value={prefs.evidenceRetentionDays}
                        disabled={prefBusy !== null}
                        onChange={(e) => void patchPreferences({ evidenceRetentionDays: Number(e.target.value) }, "evidenceRetentionDays")}
                      >
                        {[7, 30, 90, 180, 365].map((d) => (
                          <option key={d} value={d}>{d} days</option>
                        ))}
                        {![7, 30, 90, 180, 365].includes(prefs.evidenceRetentionDays) && (
                          <option value={prefs.evidenceRetentionDays}>{prefs.evidenceRetentionDays} days</option>
                        )}
                      </select>
                    </div>
                  </div>
                ) : null}

                {prefErr && <p role="alert" className="mt-2 mb-0 text-[12.5px] text-amber">{prefErr}</p>}
                {prefMsg && <p role="status" className="mt-2 mb-0 text-[12.5px] leading-relaxed text-teal">{prefMsg}</p>}
              </section>

              <section aria-labelledby="profile-policy-heading" className="border-t border-line pt-4">
                <h3 id="profile-policy-heading" className="m-0 text-[14px] font-semibold text-ink">Policies &amp; notices</h3>
                <p className="mt-1 mb-2 text-[12.5px] leading-relaxed text-muted">
                  Notice version <span className="font-mono text-ink">{bundle?.noticeVersion ?? "—"}</span>. Key points of the privacy notice and terms you are using (
                  <a href="/privacy" className="font-medium text-accent underline underline-offset-2 hover:opacity-80">
                    read full Privacy Policy
                  </a>
                  ):
                </p>
                <details className="card px-3.5 py-2.5 text-[12.5px] leading-relaxed text-soft">
                  <summary className="font-semibold text-ink">Privacy notice summary</summary>
                  <ul className="m-0 mt-2 list-disc space-y-1 pl-5">
                    <li>No Aadhaar, ID documents or mandatory phone number. Guest use without an account always works.</li>
                    <li>Location is off by default; typed area text is used only for lookup and never read from your device.</li>
                    <li>Private cases and women’s-safety data are never used for model training.</li>
                    <li>You can export your data or delete your account and everything in it at any time.</li>
                  </ul>
                </details>
                <details className="card mt-2 px-3.5 py-2.5 text-[12.5px] leading-relaxed text-soft">
                  <summary className="font-semibold text-ink">Terms &amp; limitations summary</summary>
                  <ul className="m-0 mt-2 list-disc space-y-1 pl-5">
                    <li>FixSolution is an investigation and drafting aid, not a lawyer, doctor, government office or emergency service.</li>
                    <li>It never submits complaints. Approving a handoff only prepares a link and a draft you submit yourself.</li>
                    <li>AI findings, OCR readings and translations can be wrong and are labelled by provenance — never as a blanket “verified”.</li>
                    <li>In an emergency call 112 or 181 first.</li>
                  </ul>
                </details>
              </section>

              <section aria-labelledby="profile-consent-history-heading" className="border-t border-line pt-4">
                <h3 id="profile-consent-history-heading" className="m-0 flex items-center justify-between gap-2 text-[14px] font-semibold text-ink">
                  Consent history
                  <span className="font-mono text-[11px] font-normal text-muted">{consentHistory.length} recorded</span>
                </h3>
                {consentHistory.length === 0 ? (
                  <p className="mt-2 mb-0 text-[12.5px] leading-relaxed text-muted">
                    No consent changes recorded yet. Case-level consents from investigations you start will appear here too.
                  </p>
                ) : (
                  <ul className="m-0 mt-2 grid list-none gap-1.5 p-0">
                    {consentHistory.slice(0, 20).map((entry) => (
                      <li key={entry.id} className="card flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-[12.5px]">
                        <span className="min-w-0 flex-1">
                          <span className="block font-semibold text-ink">{CONSENT_LABEL[entry.purpose] ?? entry.purpose}</span>
                          <span className="font-mono text-[10.5px] text-muted">
                            {entry.scope} · notice {entry.noticeVersion} · {formatDateTime(entry.recordedAt)}
                          </span>
                        </span>
                        <span className={cn("tag", entry.granted ? "tag-teal" : "tag-amber")}>{entry.granted ? "granted" : "withdrawn"}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          )}

          {/* ── Sessions & security ───────────────────────────────────────── */}
          {tab === "security" && isAccount && (
            <div role="tabpanel" id="profile-panel-security" aria-labelledby="profile-tab-security" className="space-y-5">
              <section aria-labelledby="profile-sessions-heading">
                <h3 id="profile-sessions-heading" className="m-0 flex items-center gap-2 text-[14px] font-semibold text-ink">
                  <MonitorSmartphone aria-hidden size={15} className="text-soft" /> Active sessions
                </h3>
                <p className="mt-1 mb-2.5 text-[12.5px] leading-relaxed text-muted">
                  Every device signed in to this account. Revoking a session signs that device out immediately; revoking this one signs you out here.
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <button type="button" className="btn btn-sm" onClick={() => void revokeOtherSessions()} disabled={sessionsBusy} data-testid="revoke-others">
                    {sessionsBusy ? <LoaderCircle aria-hidden size={14} className="animate-spin" /> : <LogOut aria-hidden size={14} />}
                    Sign out all other devices
                  </button>
                  <button type="button" className="btn btn-sm btn-ghost" onClick={() => void loadSessions()} disabled={sessionsBusy}>
                    <LoaderCircle aria-hidden size={14} className={cn(sessionsBusy && "animate-spin")} /> Refresh list
                  </button>
                  <span className="font-mono text-[11px] text-muted">{sessions ? `${sessions.length} active` : "…"}</span>
                </div>
                {sessionsErr && <p role="alert" className="mt-2 mb-0 text-[12.5px] text-amber">{sessionsErr}</p>}
                {sessionsMsg && <p role="status" className="mt-2 mb-0 text-[12.5px] leading-relaxed text-teal">{sessionsMsg}</p>}
                {sessions === null ? (
                  <p className="mt-3 mb-0 text-[12.5px] text-muted">Loading sessions…</p>
                ) : (
                  <ul className="m-0 mt-3 grid list-none gap-2 p-0">
                    {sessions.map((s) => (
                      <li key={s.id} className="card flex flex-wrap items-center gap-x-3 gap-y-1.5 px-3.5 py-2.5">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="tag">{s.current ? "This device" : "Other session"}</span>
                            <span className="font-mono text-[10.5px] text-muted">Signed in {relativeTime(s.createdAt)}</span>
                            {s.current && <span className="tag tag-teal">current</span>}
                          </div>
                          <p className="m-0 mt-1 truncate text-[12px] text-soft" title={s.userAgent ?? undefined}>
                            {s.userAgent ?? "Unknown browser"}
                          </p>
                          <p className="m-0 font-mono text-[10.5px] text-muted">Expires {formatDateTime(s.expiresAt)}</p>
                        </div>
                        <button
                          type="button"
                          className="btn btn-sm btn-danger"
                          onClick={() => void revokeSession(s.id, s.current)}
                          disabled={sessionsBusy}
                        >
                          {s.current ? "Sign out here" : "Revoke"}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section aria-labelledby="profile-logins-heading" className="border-t border-line pt-4">
                <h3 id="profile-logins-heading" className="m-0 text-[14px] font-semibold text-ink">Recent security &amp; login history</h3>
                <p className="mt-1 mb-2 text-[12.5px] leading-relaxed text-muted">
                  Passwords and tokens are never logged. IP addresses are stored only as a one-way hash.
                </p>
                {loginHistory.length === 0 ? (
                  <p className="m-0 text-[12.5px] text-muted">No sign-in events recorded yet.</p>
                ) : (
                  <ul className="m-0 grid list-none gap-1.5 p-0">
                    {loginHistory.slice(0, 12).map((entry, idx) => (
                      <li key={`${entry.at}-${idx}`} className="card flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-[12.5px]">
                        <span className="min-w-0 flex-1">
                          <span className="block font-mono text-[11.5px] text-ink">{entry.action}</span>
                          <span className="block truncate text-[11px] text-muted" title={entry.userAgent ?? undefined}>{entry.userAgent ?? "Unknown browser"}</span>
                        </span>
                        <span className="text-right font-mono text-[10.5px] text-muted">
                          {formatDateTime(entry.at)}
                          {entry.ipHash && <span className="block">ip-hash {entry.ipHash.slice(0, 8)}…</span>}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section aria-labelledby="profile-export-heading" className="border-t border-line pt-4">
                <h3 id="profile-export-heading" className="m-0 flex items-center gap-2 text-[14px] font-semibold text-ink">
                  <Download aria-hidden size={15} className="text-soft" /> Download my data
                </h3>
                <p className="mt-1 mb-2.5 text-[12.5px] leading-relaxed text-muted">
                  A JSON export of your profile, preferences, consent history, login history and every case you own (state, agent events and evidence metadata). Stored evidence files are not embedded; download each file from its case with a signed link.
                </p>
                <button type="button" className="btn" onClick={() => void exportData()} disabled={exportBusy} data-testid="export-data">
                  {exportBusy ? <LoaderCircle aria-hidden size={15} className="animate-spin" /> : <Download aria-hidden size={15} />}
                  {exportBusy ? "Preparing export…" : "Export my data (JSON)"}
                </button>
                {exportErr && <p role="alert" className="mt-2 mb-0 text-[12.5px] text-amber">{exportErr}</p>}
                {exportMsg && <p role="status" className="mt-2 mb-0 text-[12.5px] leading-relaxed text-teal">{exportMsg}</p>}
              </section>

              <section aria-labelledby="profile-signout-heading" className="border-t border-line pt-4">
                <h3 id="profile-signout-heading" className="m-0 text-[14px] font-semibold text-ink">Sign out</h3>
                <p className="mt-1 mb-2.5 text-[12.5px] leading-relaxed text-muted">
                  Signs this device out and returns you to a fresh guest session. Your cases stay with the account and are waiting when you sign back in.
                </p>
                <button type="button" className="btn" onClick={() => void signOut()} disabled={signOutBusy} data-testid="sign-out">
                  {signOutBusy ? <LoaderCircle aria-hidden size={15} className="animate-spin" /> : <LogOut aria-hidden size={15} />}
                  {signOutBusy ? "Signing out…" : "Sign out on this device"}
                </button>
                {signOutErr && <p role="alert" className="mt-2 mb-0 text-[12.5px] text-amber">{signOutErr}</p>}
              </section>
            </div>
          )}

          {/* ── Danger zone ───────────────────────────────────────────────── */}
          {tab === "danger" && (
            <div role="tabpanel" id="profile-panel-danger" aria-labelledby="profile-tab-danger" className="space-y-4">
              <section aria-labelledby="profile-delete-heading" className="rounded-2xl border border-red/35 bg-[var(--red-soft)] px-4 py-4">
                <h3 id="profile-delete-heading" className="m-0 flex items-center gap-2 text-[14px] font-semibold text-ink">
                  <Trash2 aria-hidden size={15} className="text-red" /> {isAccount ? "Delete account & all data" : "Delete all my data"}
                </h3>
                <p className="mt-1.5 mb-3 text-[12.5px] leading-relaxed text-soft">
                  {isAccount
                    ? "Permanently deletes this account, its sign-in credentials, active sessions, consents, preferences, every owned case and every stored evidence file. This cannot be undone."
                    : "Deletes every case in this guest session — states, timelines, drafts, attachments, approvals and review links — and clears the session cookie. This cannot be undone."}
                </p>

                {!confirmDelete ? (
                  <button type="button" className="btn btn-sm btn-danger" onClick={() => setConfirmDelete(true)} data-testid="delete-all-start">
                    <Trash2 aria-hidden size={14} /> {isAccount ? "Delete my account…" : "Delete everything in this session"}
                  </button>
                ) : (
                  <div className="space-y-2.5">
                    {isAccount && (
                      <div>
                        <label htmlFor="profile-delete-password" className="eyebrow mb-1 block">Confirm your account password</label>
                        <input
                          id="profile-delete-password"
                          type="password"
                          className="field max-w-[320px]"
                          autoComplete="current-password"
                          value={deletePassword}
                          disabled={deleteBusy}
                          placeholder="Your password"
                          onChange={(e) => setDeletePassword(e.target.value)}
                        />
                      </div>
                    )}
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        className="btn btn-sm btn-danger"
                        onClick={() => void deleteEverything()}
                        disabled={deleteBusy || (isAccount && deletePassword.length === 0)}
                        data-testid="delete-all-confirm"
                      >
                        {deleteBusy ? <LoaderCircle aria-hidden size={14} className="animate-spin" /> : <Trash2 aria-hidden size={14} />}
                        {deleteBusy ? "Deleting…" : isAccount ? "Permanently delete account" : "Yes, delete all my data"}
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm btn-ghost"
                        onClick={() => {
                          setConfirmDelete(false);
                          setDeletePassword("");
                          setDeleteErr(null);
                        }}
                        disabled={deleteBusy}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
                {deleteErr && <p role="alert" className="mt-2.5 mb-0 rounded-xl border border-amber/45 bg-[var(--amber-soft)] px-3 py-2 text-[12.5px] leading-relaxed text-soft">{deleteErr}</p>}
              </section>
              {!isAccount && (
                <p className="m-0 text-[12.5px] leading-relaxed text-muted">
                  Want to keep cases instead? Sign in with an optional account and move this browser’s guest cases into it before deleting the guest session.
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
