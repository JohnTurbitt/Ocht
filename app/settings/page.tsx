"use client";

import { FormEvent, MouseEvent, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Level, buildAnalysis, formatTime, levelLabels } from "@/lib/analysis";
import { PREMIUM_SELF_SERVE_ENABLED } from "@/lib/featureFlags";
import {
  AuthUser,
  ProfileFormInput,
  deleteAccount,
  getCurrentUser,
  logOut,
  openBillingPortal,
  resendEmailVerification,
  startCheckout,
  updateProfile,
} from "@/lib/apiClient";
import { AVATAR_ICONS, AvatarMark } from "@/components/AvatarMark";
import {
  ThemePreference,
  applyTheme,
  avatarColors,
  persistAvatarColor,
  persistAvatarIcon,
  persistDistanceUnit,
  persistShowHints,
  persistTheme,
  readAvatarColor,
  readAvatarIcon,
  readPreferredDistanceUnit,
  readThemePreference,
  resolveShowHints,
  resolveTheme,
} from "@/lib/preferences";
import { flushSync } from "react-dom";
import { sampleReportPreset } from "@/lib/reportPresets";
import { POSTER_SIZES, RacePoster } from "@/components/ShareCards";
import type { DistanceUnit } from "@/lib/units";
import { OctagonSpinner } from "@/components/OctagonSpinner";
import { PremiumBadge } from "@/components/PremiumBadge";

type Section = "profile" | "appearance" | "billing" | "privacy";

const METRES_PER_MILE_RATIO = 1.609344;

/** A run pace in the athlete's unit, e.g. "5:14 /km" or "8:25 /mi". */
function examplePace(secondsPerKm: number, unit: DistanceUnit) {
  return unit === "mi"
    ? `${formatTime(secondsPerKm * METRES_PER_MILE_RATIO)} /mi`
    : `${formatTime(secondsPerKm)} /km`;
}

const THEME_OPTIONS: { id: ThemePreference; label: string; hint: string }[] = [
  { id: "dark", label: "Dark", hint: "Ocht's home look" },
  { id: "light", label: "Light", hint: "For bright rooms" },
  { id: "system", label: "System", hint: "Follows your device" },
];

// Sample pace (5:14/km) so each unit tile shows a real example.
const SAMPLE_PACE_SECONDS_PER_KM = 314;

const UNIT_OPTIONS: { id: DistanceUnit; label: string; example: string }[] = [
  { id: "km", label: "Kilometres", example: examplePace(SAMPLE_PACE_SECONDS_PER_KM, "km") },
  { id: "mi", label: "Miles", example: examplePace(SAMPLE_PACE_SECONDS_PER_KM, "mi") },
];

const subscriptionLabels: Record<AuthUser["subscription"], string> = {
  ACTIVE: "Premium",
  CANCELED: "Subscription canceled",
  FREE: "Free account",
  PAST_DUE: "Payment past due",
};

export default function SettingsPage() {
  const router = useRouter();

  const [user, setUser] = useState<AuthUser | null>(null);
  const [userLoading, setUserLoading] = useState(true);

  const [activeSection, setActiveSection] = useState<Section>("profile");

  useEffect(() => {
    const param = new URLSearchParams(window.location.search).get("section");
    if (param === "profile" || param === "appearance" || param === "billing" || param === "privacy") {
      setActiveSection(param);
    }
  }, []);

  // Preferences
  const [theme, setTheme] = useState<ThemePreference>("dark");
  const [distanceUnit, setDistanceUnit] = useState<DistanceUnit>("km");
  const [avatarColor, setAvatarColor] = useState<string>(avatarColors[0]);
  const [avatarIcon, setAvatarIcon] = useState<string>("initial");
  const [showHints, setShowHints] = useState(true);
  // The appearance preview renders the real share card on the sample race,
  // so avatar changes show exactly as they will on an exported image.
  const previewAnalysis = useMemo(
    () =>
      buildAnalysis(
        sampleReportPreset.goal,
        sampleReportPreset.targetTime,
        sampleReportPreset.level,
        sampleReportPreset.runs,
        sampleReportPreset.stationSplits,
        undefined,
        sampleReportPreset.raceFormat,
      ),
    [],
  );

  // Profile form
  const [profileName, setProfileName] = useState("");
  const [profileLevel, setProfileLevel] = useState<Level>("competitive");
  const [profileTargetTime, setProfileTargetTime] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Billing
  const [billingLoading, setBillingLoading] = useState(false);

  // Privacy
  const [stravaConnected, setStravaConnected] = useState<boolean | null>(null);
  const [stravaSyncedAt, setStravaSyncedAt] = useState<string | null>(null);
  const [stravaDisconnecting, setStravaDisconnecting] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  // Boot: fetch user, redirect if unauthenticated, load prefs + reports
  useEffect(() => {
    let cancelled = false;

    async function boot() {
      try {
        const currentUser = await getCurrentUser();
        if (cancelled) return;

        if (!currentUser) {
          router.replace("/");
          return;
        }

        setUser(currentUser);
        setProfileName(currentUser.name ?? "");
        setProfileLevel(currentUser.defaultLevel);
        setProfileTargetTime(currentUser.defaultTargetTime);
      } catch {
        if (!cancelled) router.replace("/");
      } finally {
        if (!cancelled) setUserLoading(false);
      }
    }

    void boot();
    return () => { cancelled = true; };
  }, [router]);

  // Load preferences from localStorage on mount
  useEffect(() => {
    const t = readThemePreference();
    setTheme(t);
    applyTheme(resolveTheme(t));
    setDistanceUnit(readPreferredDistanceUnit());
    setAvatarColor(readAvatarColor());
    setAvatarIcon(readAvatarIcon());
    setShowHints(resolveShowHints());
  }, []);

  // "System" follows the device live, so a light/dark switch on the OS shows
  // up without reloading.
  useEffect(() => {
    if (theme !== "system") return;
    const query = window.matchMedia("(prefers-color-scheme: light)");
    const sync = () => applyTheme(resolveTheme("system"));
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, [theme]);

  // Load Strava status when privacy section is first visited
  useEffect(() => {
    if (activeSection !== "privacy") return;
    if (stravaConnected !== null) return;

    fetch("/api/strava/status")
      .then((r) => r.json())
      .then((data: { connected: boolean; syncedAt: string | null }) => {
        setStravaConnected(data.connected);
        setStravaSyncedAt(data.syncedAt);
      })
      .catch(() => {});
  }, [activeSection, stravaConnected]);

  const isPremium = user?.subscription === "ACTIVE";
  const canManageBilling =
    user?.subscription === "ACTIVE" || user?.subscription === "PAST_DUE";
  const canUpgrade =
    user?.subscription === "FREE" || user?.subscription === "CANCELED";
  const displayName = user?.name || user?.email || "";
  const userInitial = displayName.trim().charAt(0).toUpperCase() || "O";

  // Handlers
  async function handleSaveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user) return;
    setSubmitting(true);
    try {
      const input: ProfileFormInput = {
        name: profileName,
        defaultLevel: profileLevel,
        defaultTargetTime: profileTargetTime,
      };
      const updatedUser = await updateProfile(input);
      setUser(updatedUser);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResendVerification() {
    await resendEmailVerification();
  }

  function handleThemeChange(nextTheme: ThemePreference, origin?: { x: number; y: number }) {
    persistTheme(nextTheme);

    const root = document.documentElement;
    const doc = document as Document & {
      startViewTransition?: (callback: () => void) => { finished: Promise<void> };
    };
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const commit = () => {
      flushSync(() => setTheme(nextTheme));
      applyTheme(resolveTheme(nextTheme));
    };

    if (!doc.startViewTransition || reduceMotion || !origin) {
      commit();
      return;
    }

    // Circular reveal from the tile that was clicked: the new theme grows out
    // of the pointer position over the old one.
    const radius = Math.hypot(
      Math.max(origin.x, window.innerWidth - origin.x),
      Math.max(origin.y, window.innerHeight - origin.y),
    );
    root.style.setProperty("--reveal-x", `${origin.x}px`);
    root.style.setProperty("--reveal-y", `${origin.y}px`);
    root.style.setProperty("--reveal-r", `${radius}px`);
    root.classList.add("is-theme-reveal");
    doc.startViewTransition(commit).finished.finally(() => {
      root.classList.remove("is-theme-reveal");
    });
  }

  function handleDistanceUnitChange(unit: DistanceUnit) {
    persistDistanceUnit(unit);
    setDistanceUnit(unit);
  }

  function handleShowHintsChange(show: boolean) {
    persistShowHints(show);
    setShowHints(show);
  }

  function handleAvatarColorChange(color: string) {
    persistAvatarColor(color);
    setAvatarColor(color);
  }

  function handleAvatarIconChange(icon: string) {
    persistAvatarIcon(icon);
    setAvatarIcon(icon);
  }

  async function handleStartCheckout() {
    setBillingLoading(true);
    try {
      window.location.href = await startCheckout("/settings?section=billing");
    } finally {
      setBillingLoading(false);
    }
  }

  async function handleManageBilling() {
    setBillingLoading(true);
    try {
      window.location.href = await openBillingPortal("/settings?section=billing");
    } finally {
      setBillingLoading(false);
    }
  }

  async function handleStravaDisconnect() {
    setStravaDisconnecting(true);
    try {
      const res = await fetch("/api/strava/connection", { method: "DELETE" });
      if (res.ok) {
        setStravaConnected(false);
        setStravaSyncedAt(null);
      }
    } finally {
      setStravaDisconnecting(false);
    }
  }

  async function handleDeleteAccount() {
    setDeleting(true);
    try {
      await deleteAccount();
      router.replace("/");
    } finally {
      setDeleting(false);
    }
  }

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await logOut();
      router.replace("/");
    } finally {
      setLoggingOut(false);
    }
  }

  function switchSection(section: Section) {
    setActiveSection(section);
    setDeleteConfirmOpen(false);
  }

  const topbar = (
    <div className="settings-topbar">
      <div className="settings-topbar__inner">
        <Link href="/" className="settings-topbar__brand">Back to Ocht</Link>
        <span className="settings-topbar__title">Settings</span>
      </div>
    </div>
  );

  if (userLoading) {
    return <div className="settings-page">{topbar}</div>;
  }

  if (!user) return null;

  const sections: { id: Section; label: string }[] = [
    { id: "profile", label: "Profile" },
    { id: "appearance", label: "Appearance" },
    { id: "billing", label: "Billing" },
    { id: "privacy", label: "Privacy" },
  ];

  const busyLabel = (label: string) => (
    <span className="button-loading">
      <OctagonSpinner size={16} />
      {label}
    </span>
  );

  return (
    <div className="settings-page">
      {topbar}

      <div className="settings-layout">
        {/* Sidebar: who you are, then the sections. The top bar no longer
            repeats the avatar. */}
        <aside className="settings-sidebar">
          <div className="settings-sidebar__user">
            <span
              className={isPremium ? "auth-panel__avatar auth-panel__avatar--premium" : "auth-panel__avatar"}
              style={{ background: avatarColor }}
              aria-hidden="true"
            >
              <AvatarMark icon={avatarIcon} initial={userInitial} />
            </span>
            <div className="settings-sidebar__user-info">
              <strong>{displayName}</strong>
              <span>{subscriptionLabels[user.subscription]}</span>
            </div>
          </div>
          <nav className="settings-sidebar__nav" aria-label="Settings sections">
            {sections.map(({ id, label }) => (
              <button
                key={id}
                type="button"
                className={activeSection === id ? "settings-sidebar__item is-active" : "settings-sidebar__item"}
                aria-current={activeSection === id ? "page" : undefined}
                onClick={() => switchSection(id)}
              >
                {label}
              </button>
            ))}
          </nav>
          <button
            type="button"
            className="settings-sidebar__logout"
            onClick={() => void handleLogout()}
            disabled={loggingOut}
          >
            {loggingOut ? busyLabel("Signing out...") : "Log out"}
          </button>
        </aside>

        <main className="settings-main">
          {/* ── Profile ── */}
          {activeSection === "profile" && (
            <form onSubmit={handleSaveProfile} className="settings-pane">
              <header className="settings-pane__head">
                <h1>Profile</h1>
                <p>How Ocht addresses you, and the defaults every new race report starts from.</p>
              </header>

              <section className="settings-group" aria-labelledby="settings-group-you">
                <h2 className="settings-group__title" id="settings-group-you">You</h2>
                <div className="settings-row">
                  <label className="settings-row__label" htmlFor="settings-name">
                    <b>Name</b>
                    <small>Shown on your share posters.</small>
                  </label>
                  <div className="settings-row__control field">
                    <input
                      id="settings-name"
                      value={profileName}
                      onChange={(e) => setProfileName(e.target.value)}
                      placeholder="Runner name"
                    />
                  </div>
                </div>
                <div className="settings-row">
                  <label className="settings-row__label" htmlFor="settings-email">
                    <b>Email</b>
                    <small>Used to sign in.</small>
                  </label>
                  <div className="settings-row__control field">
                    <div className="settings-email-row">
                      <input id="settings-email" value={user.email} readOnly aria-readonly="true" />
                      <span className={user.emailVerified ? "settings-badge settings-badge--verified" : "settings-badge settings-badge--unverified"}>
                        {user.emailVerified ? "Verified" : "Unverified"}
                      </span>
                    </div>
                    {!user.emailVerified && (
                      <div className="settings-verify-strip">
                        <p>Verify your email to keep account recovery reliable.</p>
                        <button
                          className="button-secondary"
                          type="button"
                          onClick={() => void handleResendVerification()}
                          disabled={submitting}
                        >
                          Resend email
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </section>

              <section className="settings-group" aria-labelledby="settings-group-defaults">
                <h2 className="settings-group__title" id="settings-group-defaults">Report defaults</h2>
                <div className="settings-row">
                  <label className="settings-row__label" htmlFor="settings-level">
                    <b>Athlete level</b>
                    <small>Sets the benchmarks you&apos;re compared with.</small>
                  </label>
                  <div className="settings-row__control field">
                    <select
                      id="settings-level"
                      value={profileLevel}
                      onChange={(e) => setProfileLevel(e.target.value as Level)}
                    >
                      {Object.entries(levelLabels).map(([value, label]) => (
                        <option key={value} value={value}>{label}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="settings-row">
                  <label className="settings-row__label" htmlFor="settings-target">
                    <b>Target time</b>
                    <small>Pre-filled on new reports.</small>
                  </label>
                  <div className="settings-row__control field">
                    <input
                      id="settings-target"
                      value={profileTargetTime}
                      onChange={(e) => setProfileTargetTime(e.target.value)}
                      inputMode="numeric"
                      placeholder="1:25:00"
                    />
                  </div>
                </div>
              </section>

              <div className="settings-actions">
                <small>Changes apply to new reports.</small>
                <button className="settings-actions__save" type="submit" disabled={submitting}>
                  {submitting ? busyLabel("Saving...") : "Save profile"}
                </button>
              </div>
            </form>
          )}

          {/* ── Appearance ── */}
          {activeSection === "appearance" && (
            <div className="settings-pane appearance-studio">
              <header className="settings-pane__head">
                <h1>Appearance</h1>
                <p>How Ocht looks and measures things. Changes save as you make them.</p>
              </header>

              <aside className="appearance-preview" aria-label="Live preview">
                <span className="appearance-preview__label">Live preview</span>
                <div className="appearance-preview__identity">
                  <span
                    className={
                      isPremium
                        ? "auth-panel__avatar auth-panel__avatar--premium appearance-preview__avatar"
                        : "auth-panel__avatar appearance-preview__avatar"
                    }
                    style={{ background: avatarColor }}
                    aria-hidden="true"
                  >
                    <AvatarMark icon={avatarIcon} initial={userInitial} />
                  </span>
                  <div>
                    <strong>{displayName}</strong>
                    <span>{subscriptionLabels[user.subscription]}</span>
                  </div>
                </div>
                <div className="appearance-preview__cockpit">
                  <span>Race cockpit</span>
                  <strong>{formatTime(previewAnalysis.finishSeconds)}</strong>
                  <div className="appearance-preview__stats">
                    <span>
                      <em>Time to find</em>
                      {formatTime(previewAnalysis.targetGapSeconds)}
                    </span>
                    <span>
                      <em>Avg run</em>
                      {examplePace(previewAnalysis.averageRunSeconds, distanceUnit)}
                    </span>
                  </div>
                </div>
                <div className="appearance-preview__share">
                  <span className="appearance-preview__label">Your share card</span>
                  <div
                    className="poster-studio__frame appearance-preview__frame"
                    style={{ aspectRatio: `1080 / ${POSTER_SIZES.post.height}` }}
                  >
                    <div
                      className="poster-studio__scale"
                      style={{ height: POSTER_SIZES.post.height }}
                    >
                      <RacePoster
                        analysis={previewAnalysis}
                        headline="finish"
                        size="post"
                        generatedDate="Sample race"
                        athleteName={user.name ?? ""}
                        avatarColor={avatarColor}
                        avatarIcon={avatarIcon}
                      />
                    </div>
                  </div>
                </div>
              </aside>

              <section className="settings-group" aria-labelledby="settings-group-display">
                <h2 className="settings-group__title" id="settings-group-display">Display</h2>
                <div className="settings-row settings-row--top">
                  <div className="settings-row__label" id="settings-theme-label">
                    <b>Theme</b>
                    <small>Dark, light, or follow your device.</small>
                  </div>
                  <div className="settings-row__control">
                    <div className="theme-tiles" role="radiogroup" aria-labelledby="settings-theme-label">
                      {THEME_OPTIONS.map((option) => (
                        <button
                          key={option.id}
                          type="button"
                          role="radio"
                          aria-checked={theme === option.id}
                          className={theme === option.id ? "theme-tile is-active" : "theme-tile"}
                          onClick={(event: MouseEvent<HTMLButtonElement>) =>
                            handleThemeChange(option.id, {
                              x: event.clientX || event.currentTarget.getBoundingClientRect().left,
                              y: event.clientY || event.currentTarget.getBoundingClientRect().top,
                            })
                          }
                        >
                          <span className={`theme-tile__art theme-tile__art--${option.id}`} aria-hidden="true">
                            <span className="theme-tile__bar" />
                            <span className="theme-tile__card">
                              <span className="theme-tile__accent" />
                              <span className="theme-tile__line" />
                              <span className="theme-tile__line theme-tile__line--short" />
                            </span>
                          </span>
                          <span className="theme-tile__name">{option.label}</span>
                          <span className="theme-tile__hint">{option.hint}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
                <div className="settings-row">
                  <div className="settings-row__label" id="settings-unit-label">
                    <b>Distance</b>
                    <small>Used for paces.</small>
                  </div>
                  <div className="settings-row__control">
                    <div className="unit-tiles" role="radiogroup" aria-labelledby="settings-unit-label">
                      {UNIT_OPTIONS.map((option) => (
                        <button
                          key={option.id}
                          type="button"
                          role="radio"
                          aria-checked={distanceUnit === option.id}
                          className={distanceUnit === option.id ? "unit-tile is-active" : "unit-tile"}
                          onClick={() => handleDistanceUnitChange(option.id)}
                        >
                          <span className="unit-tile__name">{option.label}</span>
                          <span className="unit-tile__example">{option.example}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
                <div className="settings-row">
                  <div className="settings-row__label" id="settings-hints-label">
                    <b>Beginner hints</b>
                    <small>Explains race terms inside the form and reports.</small>
                  </div>
                  <div className="settings-row__control">
                    <div className="settings-seg" role="radiogroup" aria-labelledby="settings-hints-label">
                      {[true, false].map((value) => (
                        <button
                          key={String(value)}
                          type="button"
                          role="radio"
                          aria-checked={showHints === value}
                          className={showHints === value ? "is-active" : undefined}
                          onClick={() => handleShowHintsChange(value)}
                        >
                          {value ? "On" : "Off"}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </section>

              <section className="settings-group" aria-labelledby="settings-group-avatar">
                <h2 className="settings-group__title" id="settings-group-avatar">Avatar</h2>
                <div className="settings-row">
                  <div className="settings-row__label">
                    <b>Mark</b>
                    <small>Shown in the header and on share posters.</small>
                  </div>
                  <div className="settings-row__control">
                    <div className="avatar-icons">
                      {AVATAR_ICONS.map((option) => (
                        <button
                          key={option.id}
                          type="button"
                          className={option.id === avatarIcon ? "avatar-icon is-active" : "avatar-icon"}
                          style={{ background: avatarColor }}
                          onClick={() => handleAvatarIconChange(option.id)}
                          aria-label={`${option.label} avatar`}
                          aria-pressed={option.id === avatarIcon}
                        >
                          <AvatarMark icon={option.id} initial={userInitial} />
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
                <div className="settings-row">
                  <div className="settings-row__label">
                    <b>Colour</b>
                  </div>
                  <div className="settings-row__control">
                    <div className="avatar-swatches">
                      {avatarColors.map((color) => (
                        <button
                          key={color}
                          type="button"
                          className={color === avatarColor ? "avatar-swatch is-active" : "avatar-swatch"}
                          style={{ background: color }}
                          onClick={() => handleAvatarColorChange(color)}
                          aria-label={`Use ${color} avatar colour`}
                          aria-pressed={color === avatarColor}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              </section>
            </div>
          )}

          {/* ── Billing ── */}
          {activeSection === "billing" && (
            <div className="settings-pane">
              <header className="settings-pane__head">
                <h1>Billing</h1>
                <p>Your plan and payment details. Payments are handled securely by Stripe.</p>
              </header>

              <div className={isPremium ? "settings-plan-card settings-plan-card--premium" : "settings-plan-card"}>
                <div className="settings-plan-card__info">
                  <div className="settings-plan-card__tier">
                    {subscriptionLabels[user.subscription]}
                    {isPremium && <PremiumBadge />}
                  </div>
                  <div className="settings-plan-card__desc">
                    {user.subscription === "PAST_DUE"
                      ? "Payment past due. Please update your billing details."
                      : isPremium
                        ? "Full access to all features and insights."
                        : "Upgrade to unlock Fitness Insights, Race Blueprint and more."}
                  </div>
                </div>
                {canUpgrade && PREMIUM_SELF_SERVE_ENABLED && (
                  <button
                    className="button-secondary auth-panel__upgrade"
                    type="button"
                    onClick={() => void handleStartCheckout()}
                    disabled={billingLoading}
                  >
                    {billingLoading ? busyLabel("Opening...") : "Upgrade to premium"}
                  </button>
                )}
                {canUpgrade && !PREMIUM_SELF_SERVE_ENABLED && (
                  <p className="settings-beta-note">
                    Beta testers only — email{" "}
                    <a href="mailto:support@ocht.app">support@ocht.app</a> for
                    early access.
                  </p>
                )}
              </div>

              {canManageBilling && (
                <section className="settings-group" aria-labelledby="settings-group-billing">
                  <h2 className="settings-group__title" id="settings-group-billing">Details</h2>
                  <div className="settings-row">
                    <div className="settings-row__label">
                      <b>Invoices and card</b>
                      <small>Opens the Stripe billing portal.</small>
                    </div>
                    <div className="settings-row__control settings-row__control--end">
                      <button
                        className="button-secondary"
                        type="button"
                        onClick={() => void handleManageBilling()}
                        disabled={billingLoading}
                      >
                        {billingLoading ? busyLabel("Opening...") : "Manage billing"}
                      </button>
                    </div>
                  </div>
                </section>
              )}
            </div>
          )}

          {/* ── Privacy ── */}
          {activeSection === "privacy" && (
            <div className="settings-pane">
              <header className="settings-pane__head">
                <h1>Privacy</h1>
                <p>Connected apps, your data, and deleting your account.</p>
              </header>

              <section className="settings-group" aria-labelledby="settings-group-apps">
                <h2 className="settings-group__title" id="settings-group-apps">Connected apps</h2>
                <div className="settings-row">
                  <div className="settings-row__label">
                    <b>Strava</b>
                    <small>
                      {stravaConnected
                        ? `Connected${stravaSyncedAt ? ` · synced ${new Date(stravaSyncedAt).toLocaleDateString()}` : ""}`
                        : "Auto-fills your training context and personalises predictions."}
                    </small>
                  </div>
                  <div className="settings-row__control settings-row__control--end">
                    {stravaConnected === null && <span className="settings-row__muted">Loading…</span>}
                    {stravaConnected === false && (
                      <a href="/api/strava/connect" className="strava-connect-btn">
                        <img src="/brand/strava/btn_strava_connect_with_orange.svg" alt="Connect with Strava" />
                      </a>
                    )}
                    {stravaConnected === true && (
                      <button
                        className="button-secondary"
                        type="button"
                        onClick={() => void handleStravaDisconnect()}
                        disabled={stravaDisconnecting}
                      >
                        {stravaDisconnecting ? "Disconnecting…" : "Disconnect"}
                      </button>
                    )}
                  </div>
                </div>
              </section>

              <section className="settings-group" aria-labelledby="settings-group-data">
                <h2 className="settings-group__title" id="settings-group-data">Your data</h2>
                <div className="settings-row">
                  <div className="settings-row__label">
                    <b>Download</b>
                    <small>Your account and every saved report, as JSON.</small>
                  </div>
                  <div className="settings-row__control settings-row__control--end">
                    <a className="button-secondary" href="/api/auth/me/export">Download data</a>
                  </div>
                </div>
              </section>

              <section className="settings-group settings-group--danger" aria-labelledby="settings-group-danger">
                <h2 className="settings-group__title" id="settings-group-danger">Danger zone</h2>
                <div className="settings-row">
                  <div className="settings-row__label">
                    <b>Delete account</b>
                    <small>
                      Deletes your account and reports and cancels your subscription. This can&apos;t be undone.
                    </small>
                  </div>
                  <div className="settings-row__control settings-row__control--end">
                    {deleteConfirmOpen ? (
                      <div className="settings-danger-confirm">
                        <p>Are you sure? We recommend downloading your data first.</p>
                        <div className="settings-danger-actions">
                          <button
                            className="button-secondary"
                            type="button"
                            onClick={() => setDeleteConfirmOpen(false)}
                            disabled={deleting}
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            className="settings-delete-btn"
                            aria-label="Permanently delete my account"
                            onClick={() => void handleDeleteAccount()}
                            disabled={deleting}
                          >
                            {deleting ? busyLabel("Deleting...") : "Yes, delete my account"}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        className="settings-delete-btn"
                        onClick={() => setDeleteConfirmOpen(true)}
                      >
                        Delete account
                      </button>
                    )}
                  </div>
                </div>
              </section>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
