"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";

/**
 * Refreshes the active Next.js App Router route whenever:
 * - the user navigates between workspace/admin tabs (pathname changes),
 * - the browser tab becomes visible or regains focus,
 * - the page is restored from bfcache or browser history (pageshow / popstate).
 */
export function useAutoRefreshOnFocus(minIntervalMs = 800) {
  const router = useRouter();
  const pathname = usePathname();
  const lastRefreshAt = useRef<number>(0);
  const prevPathname = useRef<string>(pathname);

  useEffect(() => {
    if (prevPathname.current !== pathname) {
      prevPathname.current = pathname;
      lastRefreshAt.current = Date.now();
      router.refresh();
    }
  }, [pathname, router]);

  useEffect(() => {
    const triggerRefresh = () => {
      const now = Date.now();
      if (now - lastRefreshAt.current < minIntervalMs) return;
      lastRefreshAt.current = now;
      router.refresh();
    };

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        triggerRefresh();
      }
    };

    const handlePageShow = (event: PageTransitionEvent) => {
      if (event.persisted) {
        triggerRefresh();
      }
    };

    window.addEventListener("focus", triggerRefresh);
    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("pageshow", handlePageShow);
    window.addEventListener("popstate", triggerRefresh);

    return () => {
      window.removeEventListener("focus", triggerRefresh);
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("pageshow", handlePageShow);
      window.removeEventListener("popstate", triggerRefresh);
    };
  }, [router, minIntervalMs]);
}
