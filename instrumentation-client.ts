import posthog from "posthog-js";

const projectToken = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN;
const apiHost = process.env.NEXT_PUBLIC_POSTHOG_HOST;

if (
  projectToken &&
  apiHost &&
  projectToken !== "phc_local_dev" &&
  projectToken !== "phc_ci"
) {
  posthog.init(projectToken, {
    api_host: apiHost,
    tracing_headers: [window.location.hostname],
    defaults: "2026-01-30",
    capture_exceptions: true,
    debug: false,
  });
}
