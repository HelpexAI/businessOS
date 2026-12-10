"use client";

import { useState, type Dispatch, type SetStateAction } from "react";

/**
 * Mirrors server-provided initial state while keeping optimistic local updates,
 * and automatically syncs when the Server Component streams updated props
 * (for example after router.refresh() or tab/focus revalidation).
 */
export function useSyncedState<T>(
  initialValue: T
): [T, Dispatch<SetStateAction<T>>] {
  const [prevInitial, setPrevInitial] = useState<T>(initialValue);
  const [state, setState] = useState<T>(initialValue);

  if (!Object.is(prevInitial, initialValue)) {
    setPrevInitial(initialValue);
    setState(initialValue);
  }

  return [state, setState];
}
