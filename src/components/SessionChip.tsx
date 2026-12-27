"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LogIn } from "lucide-react";
import { AuthPanel, type AuthMode } from "@/components/auth/AuthPanel";
import { UserAvatar } from "@/components/UserAvatar";
import { useSessionData } from "@/lib/session-store";

/** Account state for secondary surfaces: sign-in trigger for guests, profile chip for accounts. */
export function SessionChip() {
  const { session, loading } = useSessionData();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<AuthMode>("signin");

  if (loading && !session) {
    return <span className="inline-block h-8 w-20 animate-pulse rounded-xl border border-line bg-surface2/50" aria-hidden="true" />;
  }

  const account = session?.auth.kind === "account";
  if (account && session) {
    const label = session.user.displayName ?? session.user.email ?? "Account";
    return (
      <Link
        href="/?view=workspace"
        className="inline-flex min-h-9 items-center gap-2 rounded-xl border border-line bg-surface2/60 px-2 py-1.5 text-[12.5px] font-semibold text-ink transition-colors hover:border-line-strong"
        aria-label={`Account: ${label}. Open profile and privacy.`}
        title="Profile, privacy & account"
      >
        <UserAvatar image={session.user.image} name={label} size={24} />
        <span className="hidden max-w-[120px] truncate sm:inline">{label}</span>
        {session.auth.role !== "user" && (
          <span className="tag tag-violet hidden sm:inline-flex">{session.auth.role}</span>
        )}
      </Link>
    );
  }

  return (
    <>
      <button
        type="button"
        className="btn btn-primary btn-sm"
        onClick={() => {
          setMode("signin");
          setOpen(true);
        }}
        data-testid="open-auth"
      >
        <LogIn aria-hidden size={14} />
        <span>Sign in</span>
      </button>
      {open && (
        <AuthPanel
          initialMode={mode}
          devOutbox={Boolean(session?.auth.devOutbox)}
          onClose={() => setOpen(false)}
          onAuthed={() => {
            // Re-render server components (e.g. RBAC-gated evaluation / review pages).
            router.refresh();
          }}
        />
      )}
    </>
  );
}

