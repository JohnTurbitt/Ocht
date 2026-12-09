// Where Ocht is served from. Set NEXT_PUBLIC_APP_URL in every environment;
// the fallbacks only keep local dev and CI builds working without it.
const PRODUCTION_URL = "https://ocht.app";

/** Base URL with no trailing slash: the env var, else the request's origin, else production. */
export function getAppUrl(request?: { nextUrl: { origin: string } }) {
  // In production never trust the request's Host for this: it ends up in
  // password-reset and verification emails, and a spoofed Host would send
  // those tokens to someone else's domain.
  const requestOrigin =
    process.env.NODE_ENV === "production" ? undefined : request?.nextUrl.origin;
  const url = process.env.NEXT_PUBLIC_APP_URL || requestOrigin || PRODUCTION_URL;
  return url.replace(/\/+$/, "");
}
