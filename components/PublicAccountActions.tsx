"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

/**
 * Log in and sign up for visitors; a way back into the app for athletes who
 * are already signed in and are reading a guide.
 */
export function PublicAccountActions() {
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((response) => response.json() as Promise<{ user: unknown }>)
      .then((data) => setSignedIn(Boolean(data.user)))
      .catch(() => setSignedIn(false));
  }, []);

  if (signedIn) {
    return (
      <Link className="btn btn--primary btn--sm site-header__cta" href="/app">
        Open app
      </Link>
    );
  }

  return (
    <>
      <Link className="site-header__login" href="/app?auth=login">
        Log in
      </Link>
      <Link className="btn btn--primary btn--sm site-header__cta" href="/app?auth=signup">
        Sign up free
      </Link>
    </>
  );
}
