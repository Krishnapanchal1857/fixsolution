"use client";

/**
 * Reusable glass components (design upgrade).
 *
 * Every component is presentational: parents own state, data and event
 * handlers. Components expose the glass material level classes
 * (`glass-frosted`, `glass-crystal`, `glass-spatial`) defined in globals.css.
 */
import { type ReactNode } from "react";
import { useEffect, type ButtonHTMLAttributes, type HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export type GlassLevel = "frosted" | "crystal" | "spatial";

const levelClass: Record<GlassLevel, string> = {
  frosted: "glass-frosted",
  crystal: "glass-crystal",
  spatial: "glass-spatial",
};

const buttonVariantClass = (variant?: string) => {
  if (!variant) return "";
  return `btn-${variant}`;
};

export interface GlassPanelProps extends HTMLAttributes<HTMLDivElement> {
  level?: GlassLevel;
  children?: ReactNode;
}

/** Layered glass surface (frosted / crystal / spatial). */
export function GlassPanel({ level = "crystal", className, children, ...rest }: GlassPanelProps) {
  return (
    <div className={cn(levelClass[level], className)} {...rest}>
      {children}
    </div>
  );
}

export interface GlassButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "default" | "primary" | "ghost" | "danger" | "teal";
  level?: GlassLevel;
}

/** Glass-styled button; falls back to the design system's `.btn` styles. */
export function GlassButton({ variant = "default", level, className, type, ...rest }: GlassButtonProps) {
  const variantClass = variant === "default" ? "" : buttonVariantClass(variant);
  return (
    <button
      type={type ?? "button"}
      className={cn("btn", variantClass, level ? levelClass[level] : "", className)}
      {...rest}
    />
  );
}

export interface GlassInputProps extends HTMLAttributes<HTMLInputElement> {
  /** Adds the `glass-crystal` material class in addition to `.field`. */
  level?: GlassLevel;
}

/** Glass-styled input/select/textarea wrapper. */
export function GlassInput({ level, className, ...rest }: GlassInputProps) {
  return <input className={cn("field", level ? levelClass[level] : "", className)} {...rest} />;
}

export interface GlassDialogProps {
  open: boolean;
  onClose?: () => void;
  children: ReactNode;
  ariaLabel?: string;
  /** Side of the screen the sheet appears on; "bottom" renders a bottom sheet. */
  side?: "center" | "bottom";
}

/** Modal dialog with frosted overlay; renders nothing while closed. */
export function GlassDialog({ open, onClose, children, ariaLabel, side = "center" }: GlassDialogProps) {
  const panelClass = side === "bottom" ? "glass-crystal rounded-t-[26px]" : "glass-crystal rounded-[26px]";
  useEffect(() => {
    if (!open || !onClose) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-[70] flex items-start justify-center overflow-y-auto bg-black/65 p-3 pt-[5vh] backdrop-blur-md sm:p-6"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && onClose) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={ariaLabel}
        className={cn(panelClass, "relative w-full")}
      >
        {children}
      </div>
    </div>
  );
}

export interface CrystalCardProps extends HTMLAttributes<HTMLDivElement> {
  children?: ReactNode;
}

/** Premium crystal glass card (single elevated layer). */
export function CrystalCard({ className, children, ...rest }: CrystalCardProps) {
  return (
    <div className={cn("glass-crystal", className)} {...rest}>
      {children}
    </div>
  );
}

export interface GlassCategoryCardProps {
  icon?: ReactNode;
  title: string;
  description?: string;
  onClick?: () => void;
  className?: string;
}

/** Category tile in the glass material system. */
export function GlassCategoryCard({ icon, title, description, onClick, className }: GlassCategoryCardProps) {
  return (
    <button
      type="button"
      className={cn("card glass-frosted text-left", className)}
      onClick={onClick}
    >
      {icon ? <span className="mb-2 inline-flex" aria-hidden>{icon}</span> : null}
      <span className="block font-semibold text-ink">{title}</span>
      {description ? <span className="mt-1 block text-[13px] leading-relaxed text-muted">{description}</span> : null}
    </button>
  );
}

export interface GlassBottomSheetProps {
  open: boolean;
  onClose?: () => void;
  children: ReactNode;
}

/** Bottom sheet (mobile-friendly dialog surface). */
export function GlassBottomSheet({ open, onClose, children }: GlassBottomSheetProps) {
  useEffect(() => {
    if (!open || !onClose) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-black/65 p-0 backdrop-blur-md sm:p-6"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && onClose) onClose();
      }}
    >
      <div className={cn("glass-crystal w-full rounded-t-[26px] pb-[max(12px,env(safe-area-inset-bottom))] sm:mx-auto sm:max-w-[680px]")}>
        {children}
      </div>
    </div>
  );
}

export type InvestigationNodeTone = "done" | "active" | "waiting" | "emergency" | "blocked" | "idle";

export interface GlassInvestigationNodeProps {
  id: string;
  title: string;
  tone?: InvestigationNodeTone;
  selected?: boolean;
  detail?: string;
  onClick?: () => void;
}

/** Investigation canvas node: a click target in the glass material system. */
export function GlassInvestigationNode({ id, title, tone = "idle", selected, detail, onClick }: GlassInvestigationNodeProps) {
  return (
    <button
      type="button"
      data-testid={`canvas-node-${id}`}
      data-tone={tone}
      aria-pressed={selected}
      className={cn(
        "glass-frosted text-left",
        tone === "active" && "text-ink",
        tone === "waiting" && "text-amber",
        tone === "emergency" && "text-red",
        selected && "border-accent/60",
      )}
      onClick={onClick}
    >
      <span className="block font-semibold">{title}</span>
      {detail ? <span className="mt-1 block text-[12.5px] leading-relaxed text-muted">{detail}</span> : null}
    </button>
  );
}

export interface GlassSidebarProps {
  children: ReactNode;
  className?: string;
}

/** Floating glass sidebar wrapper. */
export function GlassSidebar({ children, className }: GlassSidebarProps) {
  return (
    <aside className={cn("glass-frosted", className)}>{children}</aside>
  );
}

export interface GlassTopbarProps extends HTMLAttributes<HTMLElement> {
  children?: ReactNode;
}

/** Floating glass top bar wrapper. */
export function GlassTopbar({ children, className, ...rest }: GlassTopbarProps) {
  return (
    <header className={cn("glass-crystal", className)} {...rest}>
      {children}
    </header>
  );
}
