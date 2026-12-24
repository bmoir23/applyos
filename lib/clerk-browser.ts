export function isClerkBrowserEnabled(): boolean {
  const key = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY ?? "";
  if (!key) return false;
  // Live Clerk keys only accept the production applyos.me origin.
  // Skip the browser SDK in local development so public pages stay usable.
  if (process.env.NODE_ENV === "development" && key.startsWith("pk_live")) {
    return false;
  }
  return true;
}
