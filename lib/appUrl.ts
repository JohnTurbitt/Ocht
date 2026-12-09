// Where Ocht is served from. Set NEXT_PUBLIC_APP_URL in every environment;
// the fallbacks only keep local dev and CI builds working without it.
const PRODUCTION_URL = "https://ocht.app";

/** Base URL with no trailing slash: the env var, else the request's origin, else production. */
export function getAppUrl(request?: { nextUrl: { origin: string } }) {
  const url = process.env.NEXT_PUBLIC_APP_URL || request?.nextUrl.origin || PRODUCTION_URL;
  return url.replace(/\/+$/, "");
}
