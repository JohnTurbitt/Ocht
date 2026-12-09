"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  COOKIE_CONSENT_CHANGE_EVENT,
  getCookieConsent,
  setCookieConsent,
} from "@/lib/cookieConsent";

export function CookieBanner() {
  const [visible, setVisible] = useState(false);
  const bannerRef = useRef<HTMLDivElement>(null);
  // Set when "Cookie preferences" reopens the banner: focus moves into it,
  // then back to that control once a choice is made. Never on first load.
  const returnFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    function checkConsent() {
      setVisible(getCookieConsent() === null);
    }

    function handleChange() {
      if (getCookieConsent() === null && document.activeElement instanceof HTMLElement) {
        returnFocusRef.current = document.activeElement;
      }
      checkConsent();
    }

    checkConsent();
    window.addEventListener(COOKIE_CONSENT_CHANGE_EVENT, handleChange);

    return () => window.removeEventListener(COOKIE_CONSENT_CHANGE_EVENT, handleChange);
  }, []);

  useEffect(() => {
    if (visible && returnFocusRef.current) bannerRef.current?.focus();
  }, [visible]);

  function resolve(choice: "accepted" | "declined") {
    const returnTo = returnFocusRef.current;
    returnFocusRef.current = null;
    setCookieConsent(choice);
    if (returnTo?.isConnected) returnTo.focus();
  }

  if (!visible) {
    return null;
  }

  return (
    <div
      ref={bannerRef}
      className="cookie-banner"
      role="dialog"
      aria-labelledby="cookie-banner-title"
      tabIndex={-1}
    >
      <div className="cookie-banner__body">
        <strong id="cookie-banner-title">Cookies and analytics</strong>
        <p>
          A sign-in cookie keeps you logged in and local storage remembers your
          settings. With your OK, Ocht also counts product events using
          cookieless analytics. See the{" "}
          <Link href="/privacy">privacy policy</Link>.
        </p>
      </div>
      <div className="cookie-banner__actions">
        <button
          className="btn btn--secondary btn--sm"
          type="button"
          onClick={() => resolve("declined")}
        >
          Decline
        </button>
        <button
          className="btn btn--primary btn--sm"
          type="button"
          onClick={() => resolve("accepted")}
        >
          Allow analytics
        </button>
      </div>
    </div>
  );
}
