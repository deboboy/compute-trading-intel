"use client";
// PostHog browser analytics for the Last Myle research reports.
//
// Shared project with www.lastmyle.co (same token) so one reader is one person across
// both sites; the two are separated by the built-in $host property. cross_subdomain_cookie
// is deliberately left at its default (true) so the cookie lives on .lastmyle.co.
//
// Do NOT point api_host at a same-origin path (e.g. "/ingest") here: under the research
// domain's path-prefix router an absolute path escapes the prefix and the event dies.
// An absolute cross-origin URL is the only safe shape.
//
// NEXT_PUBLIC_* values are inlined at build time; the literal below is the same public
// browser key, used as fallback so no build-environment setup is required. Setting the
// env var in the host's project settings overrides it on the next build.
import { useEffect, Suspense } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import posthog from "posthog-js";

const POSTHOG_KEY =
  process.env.NEXT_PUBLIC_POSTHOG_KEY || "phc_JVk4cOGt1COzSYGpwpZBjXVZBwGiGkwEmATlSZbEbjA";
const POSTHOG_HOST = process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://us.i.posthog.com";

function PageviewTracker() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  useEffect(() => {
    if (!posthog.__loaded) return;
    posthog.capture("$pageview");
  }, [pathname, searchParams]);
  return null;
}

// autocapture is off, so the one thing we track by hand is the funnel: any link that
// carries ?ref=<report>, i.e. the single audit CTA each report carries.
function CtaTracker() {
  useEffect(() => {
    const onClick = (e) => {
      if (!posthog.__loaded) return;
      const a = e.target && e.target.closest && e.target.closest('a[href*="ref="]');
      if (!a) return;
      let ref = null;
      try {
        ref = new URL(a.href, window.location.origin).searchParams.get("ref");
      } catch (err) {
        ref = null;
      }
      posthog.capture("report_cta_clicked", {
        ref,
        path: window.location.pathname,
        href: a.href,
      });
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);
  return null;
}

export default function PostHogProvider({ children }) {
  useEffect(() => {
    if (!POSTHOG_KEY || posthog.__loaded) return;
    posthog.init(POSTHOG_KEY, {
      api_host: POSTHOG_HOST,
      capture_pageview: false, // sent manually on route change
      autocapture: false,      // matches the main site; named events only
      persistence: "localStorage+cookie",
    });
    window.posthog = posthog;     // the npm build does NOT set this
    posthog.capture("$pageview"); // first page load
  }, []);

  return (
    <>
      <Suspense fallback={null}>
        <PageviewTracker />
      </Suspense>
      <CtaTracker />
      {children}
    </>
  );
}
