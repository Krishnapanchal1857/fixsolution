"use client";

import Link from "next/link";
import { UserAvatar } from "@/components/UserAvatar";
import { cn } from "@/lib/utils";
import type { SessionResponse } from "@/lib/api-types";

export type HomeView = "home" | "workspace" | "demo" | "safety" | "evaluation" | "review";

interface NavItem {
  label: string;
  /** Internal view (rendered in place on the home page) or an external route. */
  view?: HomeView;
  href?: string;
}

interface NavGroup {
  label: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: "Workspace",
    items: [
      { label: "Home", view: "home" },
      { label: "My Investigations", view: "workspace" },
      { label: "FoodSafe", view: "demo" },
      { label: "Women's Safety", view: "safety" },
    ],
  },
  {
    label: "Insights",
    items: [
      { label: "AI Evaluation", view: "evaluation" },
      { label: "Training & Validation", view: "workspace" },
      { label: "Review Queue", view: "review" },
    ],
  },
  {
    label: "Support",
    items: [
      { label: "Help & Guidance", view: "safety" },
      { label: "Profile & Privacy", view: "workspace" },
      { label: "Privacy Policy", href: "/privacy" },
    ],
  },
];

export function HomeSidebar({
  session,
  onSignOut,
  onSignIn,
  view,
}: {
  session: SessionResponse | null;
  onSignOut: () => void;
  onSignIn: () => void;
  view: HomeView;
}) {
  const user = session?.user;
  const displayName = user?.displayName ?? user?.email ?? "Guest";

  const itemHref = (item: NavItem) => (item.view ? `/?view=${item.view}` : (item.href ?? "/"));

  const isActive = (item: NavItem) => {
    if (item.view) return view === item.view;
    return false;
  };

  return (
    <aside
      className="glass-frosted sticky top-0 hidden h-screen w-[255px] shrink-0 flex-col overflow-y-auto lg:flex"
      aria-label="Home navigation"
    >
      <div className="border-b border-line px-5 py-5">
        <Link href="/" className="block" aria-label="FixSolution home">
          <div className="flex items-center gap-3">
            <span
              aria-hidden
              className="relative grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-line-strong bg-surface2"
            >
              <span className="h-[3px] w-4 rounded-full bg-accent" />
              <span className="absolute right-[8px] top-[8px] h-1.5 w-1.5 rounded-full bg-teal" />
              <span className="absolute bottom-[8px] left-[8px] h-1.5 w-1.5 rounded-full bg-amber" />
            </span>
            <div>
              <p className="m-0 font-serif text-[22px] leading-none tracking-tight text-ink">FixSolution</p>
              <p className="m-0 text-[12px] text-muted">AI-Powered Problem Solver</p>
            </div>
          </div>
        </Link>
      </div>

      <nav className="flex-1 px-3 py-4" aria-label="Home sections">
        {NAV_GROUPS.map((group) => (
          <div key={group.label} className="mb-5 last:mb-0">
            <p className="mb-2 px-2 font-mono text-[11px] uppercase tracking-[0.14em] text-muted">
              {group.label}
            </p>
            {group.items.map((item) => (
              <Link
                key={`${item.label}-${item.href ?? item.view}`}
                href={itemHref(item)}
                aria-current={isActive(item) ? "page" : undefined}
                className={cn(
                  "nav-item block rounded-xl px-3 py-2 text-[14px] font-medium transition-colors",
                  isActive(item)
                    ? "is-active bg-[var(--teal-soft)] text-ink"
                    : "text-soft hover:bg-[var(--glass-highlight)] hover:text-ink",
                )}
              >
                {item.label}
              </Link>
            ))}
          </div>
        ))}
      </nav>

      <div className="border-t border-line p-4">
        <div className="panel px-4 py-3 text-[12px] leading-relaxed text-muted">
          Location is off by default. Consents are recorded per account.
        </div>
        <div className="panel mt-3 p-4">
          <div className="flex items-center gap-3">
            <UserAvatar image={user?.image} name={displayName} size={36} />
            <div className="min-w-0 flex-1">
              <p className="m-0 truncate text-[14px] font-semibold text-ink">{displayName}</p>
              <p className="m-0 text-[12px] text-muted">
                {user?.isGuest
                  ? "Guest session"
                  : user?.emailVerified
                    ? "Email verified"
                    : "Email unverified"}
              </p>
            </div>
          </div>
          {session ? (
            <button type="button" className="btn btn-sm btn-ghost mt-3 w-full" onClick={onSignOut}>
              Sign out
            </button>
          ) : (
            <button type="button" className="btn btn-sm btn-ghost mt-3 w-full" onClick={onSignIn}>
              Sign in or create an account
            </button>
          )}
        </div>
      </div>
    </aside>
  );
}
