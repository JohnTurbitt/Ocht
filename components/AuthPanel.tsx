import { useCallback, useEffect, useRef, useState, type MouseEvent } from "react";
import { flushSync } from "react-dom";
import Link from "next/link";
import { AuthFormInput, AuthUser, logOut } from "@/lib/apiClient";
import { PatchAvatar } from "./PatchAvatar";
import type { ResolvedPatch } from "@/lib/avatarPatch";
import {
  Theme,
  applyTheme,
  persistDistanceUnit,
  persistTheme,
  readPreferredDistanceUnit,
  readPreferredTheme,
} from "@/lib/preferences";
import type { DistanceUnit } from "@/lib/units";
import { AuthDialog } from "./AuthDialog";
import { revealOriginFrom, runThemeReveal, type RevealOrigin } from "@/lib/themeReveal";
import type { AuthMode } from "@/lib/authForm";
import { hasPremium } from "@/lib/premium";

type AuthPanelProps = {
  user: AuthUser | null;
  loading: boolean;
  distanceUnit: DistanceUnit;
  onDistanceUnitChange: (unit: DistanceUnit) => void;
  avatar: ResolvedPatch;
  onLogin: (input: AuthFormInput) => Promise<void>;
  onSignup: (input: AuthFormInput) => Promise<void>;
  /** Opens the dialog from outside (URL param or a paywall); a new id reopens it. */
  authRequest?: AuthRequest | null;
  onStartTrial: () => Promise<void>;
};

export type AuthRequest = { mode: AuthMode; intent: "checkout" | null; id: number };


export function AuthPanel({
  user,
  loading,
  distanceUnit,
  onDistanceUnitChange,
  avatar,
  onLogin,
  onSignup,
  authRequest = null,
  onStartTrial,
}: AuthPanelProps) {
  const [mode, setMode] = useState<AuthMode | null>(authRequest?.mode ?? null);
  const [intent, setIntent] = useState<"checkout" | null>(authRequest?.intent ?? null);
  const [theme, setTheme] = useState<Theme>("light");
  const [accountOpen, setAccountOpen] = useState(false);
  const accountRef = useRef<HTMLElement>(null);
  const accountTriggerRef = useRef<HTMLButtonElement>(null);
  const [loggingOut, setLoggingOut] = useState(false);
  const displayName = user?.name || user?.email || "";
  const isPremium = hasPremium(user);

  useEffect(() => {
    const preferredTheme = readPreferredTheme();

    setTheme(preferredTheme);
    applyTheme(preferredTheme);
    onDistanceUnitChange(readPreferredDistanceUnit());
  }, [onDistanceUnitChange]);

  useEffect(() => {
    if (authRequest) {
      setMode(authRequest.mode);
      setIntent(authRequest.intent);
    }
  }, [authRequest]);

  useEffect(() => {
    if (!accountOpen) {
      return;
    }

    function closeAccountMenu() {
      setAccountOpen(false);
    }

    function handlePointerDown(event: PointerEvent) {
      if (
        accountRef.current &&
        !accountRef.current.contains(event.target as Node)
      ) {
        closeAccountMenu();
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        closeAccountMenu();
        accountTriggerRef.current?.focus();
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [accountOpen]);

  const closeDialog = useCallback(() => {
    setMode(null);
    setIntent(null);
  }, []);

  // Rendered beside every branch so the success orbit keeps playing after
  // the panel switches to the signed-in avatar.
  const authDialog = mode ? (
    <AuthDialog
      mode={mode}
      onModeChange={setMode}
      onClose={closeDialog}
      onLogin={onLogin}
      onSignup={onSignup}
      intent={intent}
      onStartTrial={onStartTrial}
    />
  ) : null;

  // Same circular sweep as the theme tiles in Settings.
  function updateTheme(nextTheme: Theme, origin?: RevealOrigin) {
    if (nextTheme === theme) return;
    persistTheme(nextTheme);
    runThemeReveal(() => {
      flushSync(() => setTheme(nextTheme));
      applyTheme(nextTheme);
    }, origin);
  }

  async function handleLogOut() {
    setLoggingOut(true);
    try {
      await logOut();
      window.location.assign("/");
    } finally {
      setLoggingOut(false);
    }
  }

  function updateUnit(nextUnit: DistanceUnit) {
    persistDistanceUnit(nextUnit);
    onDistanceUnitChange(nextUnit);
  }

  const settingsControls = (
    <div className="account-settings">
      <div className="account-settings__group">
        <span className="account-settings__label">Theme</span>
        <div className="account-settings__switch">
          <button
            type="button"
            className={theme === "light" ? "is-active" : undefined}
            onClick={(event: MouseEvent<HTMLButtonElement>) => updateTheme("light", revealOriginFrom(event))}
          >
            Light
          </button>
          <button
            type="button"
            className={theme === "dark" ? "is-active" : undefined}
            onClick={(event: MouseEvent<HTMLButtonElement>) => updateTheme("dark", revealOriginFrom(event))}
          >
            Dark
          </button>
        </div>
      </div>
      <div className="account-settings__group">
        <span className="account-settings__label">Distance</span>
        <div className="account-settings__switch">
          <button
            type="button"
            className={distanceUnit === "km" ? "is-active" : undefined}
            onClick={() => updateUnit("km")}
          >
            KM
          </button>
          <button
            type="button"
            className={distanceUnit === "mi" ? "is-active" : undefined}
            onClick={() => updateUnit("mi")}
          >
            Miles
          </button>
        </div>
      </div>
    </div>
  );

  if (!user && loading) {
    return (
      <aside
        className="auth-panel auth-panel--signed-in auth-panel--loading auth-panel--compact"
        aria-busy="true"
      >
        <div className="auth-panel__account-trigger auth-panel__account-trigger--loading">
          <span className="auth-panel__avatar auth-panel__avatar--loading" aria-hidden="true" />
          <span className="auth-panel__chevron" aria-hidden="true" />
        </div>
        {authDialog}
      </aside>
    );
  }

  if (user) {
    return (
      <aside className="auth-panel auth-panel--signed-in auth-panel--compact" ref={accountRef}>
        <button
          ref={accountTriggerRef}
          type="button"
          className="auth-panel__account-trigger"
          aria-label={`Account menu for ${displayName}${isPremium ? ", Premium" : ""}`}
          aria-expanded={accountOpen}
          aria-controls={accountOpen ? "account-menu" : undefined}
          onClick={() => setAccountOpen((isOpen) => !isOpen)}
        >
          <span className="auth-panel__avatar auth-panel__avatar--patch" aria-hidden="true">
            <PatchAvatar patch={avatar} size={38} />
          </span>
          <span className="auth-panel__chevron" aria-hidden="true" />
        </button>

        {accountOpen ? (
          <div className="auth-panel__account-menu account-menu" id="account-menu" role="dialog" aria-label="Account">
            <div className="account-menu__who">
              <PatchAvatar patch={avatar} size={56} />
              <div>
                <strong>{user.name || "Your account"}</strong>
                <span>{user.email}</span>
                {isPremium ? <span className="account-menu__tier">Premium</span> : null}
              </div>
            </div>
            <nav className="account-menu__links" aria-label="Race guides">
              <span className="account-settings__label">Guides</span>
              <Link href="/what-is-hyrox">What is HYROX?</Link>
              <Link href="/what-is-tryka">What is TRYKA?</Link>
              <Link href="/hyrox-pacing-calculator">Pacing calculator</Link>
            </nav>
            {settingsControls}
            <div className="account-menu__foot">
              <Link className="account-menu__settings" href="/settings">
                Settings
              </Link>
              <button
                type="button"
                className="account-menu__logout"
                onClick={() => void handleLogOut()}
                disabled={loggingOut}
              >
                {loggingOut ? "Logging out..." : "Log out"}
              </button>
            </div>
          </div>
        ) : null}
        {authDialog}
      </aside>
    );
  }

  return (
    <aside
      className="auth-panel auth-panel--compact"
      ref={accountRef}
    >
      <button
        className="auth-panel__account-trigger"
        type="button"
        onClick={() => setAccountOpen((isOpen) => !isOpen)}
        aria-expanded={accountOpen}
        aria-label="Account and settings"
      >
        <span className="auth-panel__avatar auth-panel__avatar--guest" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="8" r="4" />
            <path d="M4 20c0-3.3 3.6-6 8-6s8 2.7 8 6" />
          </svg>
        </span>
        <span className="auth-panel__chevron" aria-hidden="true" />
      </button>

      {accountOpen ? (
        <div className="auth-panel__account-menu">
          <div className="auth-panel__account-summary auth-panel__account-summary--guest">
            <div>
              <span className="auth-panel__meta">Account</span>
              <strong>Not signed in</strong>
              <span className="auth-panel__email">
                Save reports and unlock premium
              </span>
            </div>
          </div>
          {settingsControls}
          <div className="auth-panel__actions">
            <button
              className="btn btn--secondary auth-panel__menu-item"
              type="button"
              onClick={() => {
                setMode("login");
                setAccountOpen(false);
              }}
            >
              Log in
            </button>
            <button
              className="btn btn--secondary auth-panel__menu-item"
              type="button"
              onClick={() => {
                setMode("signup");
                setAccountOpen(false);
              }}
            >
              Join Ocht
            </button>
          </div>
        </div>
      ) : null}

      {authDialog}
    </aside>
  );
}
