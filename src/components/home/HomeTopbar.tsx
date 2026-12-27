"use client";

import { useState } from "react";
import Link from "next/link";
import { Bell, MapPin } from "lucide-react";
import { UserAvatar } from "@/components/UserAvatar";
import type { SessionResponse } from "@/lib/api-types";

const LOCATIONS = ["Mumbai", "Dadar", "Colaba", "Bandra", "Chembur", "Other"];

const LANGUAGES = ["English", "Hindi", "Marathi"];

export function HomeTopbar({
  session,
  onSignOut,
  onSignIn,
}: {
  session: SessionResponse | null;
  onSignOut: () => void;
  onSignIn: () => void;
}) {
  const [location, setLocation] = useState("Mumbai");
  const [customCity, setCustomCity] = useState("");
  const [language, setLanguage] = useState("English");
  const [noticesOpen, setNoticesOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const user = session?.user;
  const displayName = user?.displayName ?? user?.email ?? "Guest";

  return (
    <header className="sticky top-0 z-30 relative flex h-14 items-center gap-2 border-b border-line bg-bg/65 px-3 backdrop-blur-2xl sm:px-5 lg:px-7">
      <div className="flex min-w-0 items-center gap-2">
        <MapPin size={16} className="shrink-0 text-muted" aria-hidden />
        <label htmlFor="home-location" className="sr-only">
          Location
        </label>
        <select
          id="home-location"
          className="field w-auto max-w-[130px] py-1.5 text-[13px]"
          value={location}
          onChange={(e) => setLocation(e.target.value)}
        >
          {LOCATIONS.map((opt) => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))}
        </select>
        {location === "Other" && (
          <label className="min-w-0">
            <span className="sr-only">Enter your city</span>
            <input
              type="text"
              className="field w-[140px] max-w-[40vw] py-1.5 text-[13px]"
              placeholder="Enter city"
              value={customCity}
              onChange={(e) => setCustomCity(e.target.value)}
            />
          </label>
        )}
      </div>

      <div className="ml-auto flex items-center gap-2">
        <label htmlFor="home-language" className="sr-only">
          Language
        </label>
        <select
          id="home-language"
          className="field w-auto max-w-[110px] py-1.5 text-[13px]"
          value={language}
          onChange={(e) => setLanguage(e.target.value)}
        >
          {LANGUAGES.map((opt) => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))}
        </select>

        <button
          type="button"
          className="btn btn-sm btn-ghost px-2"
          aria-label="Notifications"
          aria-expanded={noticesOpen}
          onClick={() => setNoticesOpen((v) => !v)}
        >
          <Bell size={15} />
        </button>
        {noticesOpen && (
          <div className="panel absolute right-0 top-12 z-40 w-64 px-4 py-3 text-[13px] text-soft">
            <p className="m-0 mb-1 font-semibold text-ink">Notifications</p>
            <p className="m-0">No new notifications.</p>
          </div>
        )}

        {session ? (
          <div className="relative">
            <button
              type="button"
              className="rounded-xl border border-line bg-surface2/60 px-1.5 py-1"
              aria-label={`Profile menu for ${displayName}`}
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((v) => !v)}
            >
              <UserAvatar image={user?.image} name={displayName} size={26} />
            </button>
            {menuOpen && (
              <div
                role="menu"
                className="glass-crystal absolute right-0 top-12 z-40 w-56 p-2"
              >
                <Link
                  href="/?view=workspace"
                  role="menuitem"
                  className="block rounded-lg px-3 py-2 text-[13.5px] text-soft hover:bg-[var(--glass-highlight)] hover:text-ink"
                  onClick={() => setMenuOpen(false)}
                >
                  Profile &amp; privacy
                </Link>
                <button
                  type="button"
                  role="menuitem"
                  className="block w-full rounded-lg px-3 py-2 text-left text-[13.5px] text-soft hover:bg-[var(--glass-highlight)] hover:text-ink"
                  onClick={() => {
                    setMenuOpen(false);
                    onSignOut();
                  }}
                >
                  Sign out
                </button>
              </div>
            )}
          </div>
        ) : (
          <button
            type="button"
            className="btn btn-primary btn-sm"
            data-testid="home-sign-in"
            onClick={onSignIn}
          >
            Sign in
          </button>
        )}
      </div>
    </header>
  );
}
