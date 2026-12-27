"use client";

import { Suspense } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Activity, FlaskConical, Layers, ListChecks, ShieldAlert, ShieldCheck, UserRound } from "lucide-react";
import { cn } from "@/lib/utils";
import { BrandLink } from "./Brand";
import { SessionChip } from "./SessionChip";
import { ThemeToggle } from "./ThemeToggle";
import { useSessionData } from "@/lib/session-store";

const BASE_LINKS = [
  { href: "/?view=workspace", view: "workspace", label: "Workspace", Icon: Layers },
  { href: "/?view=demo", view: "demo", label: "Demo", Icon: FlaskConical },
  { href: "/?view=safety", view: "safety", label: "Safety", Icon: ShieldAlert },
  { href: "/privacy", view: "privacy", label: "Privacy", Icon: ShieldCheck },
] as const;

const STAFF_LINKS = [
  { href: "/?view=evaluation", view: "evaluation", label: "Evaluation", Icon: Activity },
  { href: "/?view=review", view: "review", label: "Review", Icon: ListChecks },
] as const;

const MOBILE_LINKS = [
  { href: "/?view=workspace", view: "workspace", label: "Workspace", Icon: Layers },
  { href: "/?view=demo", view: "demo", label: "Demo", Icon: FlaskConical },
  { href: "/?view=safety", view: "safety", label: "Safety", Icon: ShieldAlert },
] as const;

/** Glass top bar + mobile tab bar for the secondary surfaces (demo, safety, evaluation, review). */
function SiteNavInner({ emergencyHref = "/?view=safety#emergency" }: { emergencyHref?: string }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const activeView = pathname === "/" ? (searchParams.get("view") ?? "home") : pathname.replace(/^\//, "");
  const { session } = useSessionData();
  const staff = session?.auth.role === "reviewer" || session?.auth.role === "admin";
  const links = staff ? [...BASE_LINKS, ...STAFF_LINKS] : [...BASE_LINKS];

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-line bg-bg/55 backdrop-blur-xl">
        <div className="mx-auto flex h-14 max-w-[1440px] items-center gap-2 px-3 sm:h-16 sm:gap-3 sm:px-6">
          <BrandLink />
          <nav aria-label="Primary" className="ml-2 hidden min-w-0 flex-1 items-center gap-1 md:flex">
            {links.map((item) => {
              const active = activeView === item.view;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn("nav-item min-h-9 px-3 py-1.5 text-[13px]", active && "is-active")}
                >
                  <item.Icon aria-hidden size={15} />
                  {item.label}
                </Link>
              );
            })}
          </nav>
          <span className="flex-1 md:hidden" />
          <Link
            href={emergencyHref}
            className="inline-flex min-h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-red/45 bg-[var(--red-soft)] px-2.5 text-[12.5px] font-semibold text-red transition-colors hover:border-red"
          >
            <ShieldAlert aria-hidden size={14} />
            <span className="hidden sm:inline">Emergency · 112</span>
            <span className="sm:hidden">112</span>
          </Link>
          <ThemeToggle />
          <SessionChip />
        </div>
      </header>

      {/* Mobile tab bar */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-bg/75 backdrop-blur-xl md:hidden"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        <div className="mx-auto grid max-w-[560px] grid-cols-4">
          {MOBILE_LINKS.map((item) => {
            const active = activeView === item.view;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-[58px] flex-col items-center justify-center gap-1 text-[10.5px] font-semibold transition-colors",
                  active ? "text-accent" : "text-muted hover:text-ink",
                )}
              >
                <item.Icon aria-hidden size={18} />
                {item.label}
              </Link>
            );
          })}
          <Link
            href="/?view=workspace&profile=1"
            className="flex min-h-[58px] flex-col items-center justify-center gap-1 text-[10.5px] font-semibold text-muted transition-colors hover:text-ink"
          >
            <UserRound aria-hidden size={18} />
            Profile
          </Link>
        </div>
      </nav>
    </>
  );
}

/** Glass top bar + mobile tab bar for the secondary surfaces (demo, safety, evaluation, review). */
export function SiteNav({ emergencyHref = "/?view=safety#emergency" }: { emergencyHref?: string }) {
  return (
    <Suspense
      fallback={
        <header className="sticky top-0 z-40 h-14 border-b border-line bg-bg/55 backdrop-blur-xl sm:h-16" />
      }
    >
      <SiteNavInner emergencyHref={emergencyHref} />
    </Suspense>
  );
}
