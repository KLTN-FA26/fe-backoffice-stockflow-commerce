"use client";

/** Chat socket helpers (FE fix list A.3): coalesced refetches and the reconnect catch-up. */

import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef } from "react";

import { CHAT_REALTIME_COALESCE_MS } from "@/constants";

import type { QueryKey } from "@tanstack/react-query";

/** Many events in a burst → one refetch per key. */
export function useCoalescedInvalidate() {
  const queryClient = useQueryClient();
  const pending = useRef(new Map<string, { queryKey: QueryKey; exact: boolean }>());
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  return useCallback(
    (queryKey: QueryKey, exact = false) => {
      pending.current.set(JSON.stringify([queryKey, exact]), { queryKey, exact });
      if (timer.current) return;
      timer.current = setTimeout(() => {
        timer.current = null;
        const batch = [...pending.current.values()];
        pending.current.clear();
        for (const filter of batch) void queryClient.invalidateQueries(filter);
      }, CHAT_REALTIME_COALESCE_MS);
    },
    [queryClient],
  );
}

/**
 * Runs `onReconnect` each time the socket comes up after being down — not when it was already up at mount: the
 * screen's own GET has just run.
 */
export function useOnReconnect(live: boolean, onReconnect: () => void) {
  const previous = useRef(live);
  const latest = useRef(onReconnect);
  useEffect(() => {
    latest.current = onReconnect;
  });
  useEffect(() => {
    if (live && !previous.current) latest.current();
    previous.current = live;
  }, [live]);
}
