"use client";

import { useEffect } from "react";
import { hasPremium } from "@/lib/premium";

export function PremiumTierGate() {
  useEffect(() => {
    let cancelled = false;

    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;

        document.documentElement.dataset.tier =
          hasPremium(data.user) ? "premium" : "free";
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, []);

  return null;
}
