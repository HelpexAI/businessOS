"use client";

import { useEffect, useState, type Dispatch, type SetStateAction } from "react";

/**
 * Stores a transient toast / alert message (such as a notice or inline alert)
 * and automatically dismisses it after `timeoutMs` milliseconds.
 */
export function useAutoDismissState(
  initialValue: string | null = null,
  timeoutMs = 3500
): [string | null, Dispatch<SetStateAction<string | null>>] {
  const [message, setMessage] = useState<string | null>(initialValue);

  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(() => {
      setMessage(null);
    }, timeoutMs);
    return () => window.clearTimeout(timer);
  }, [message, timeoutMs]);

  return [message, setMessage];
}
