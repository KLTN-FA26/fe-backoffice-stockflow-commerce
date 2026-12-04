"use client";

import { useSyncExternalStore } from "react";

import { Notice } from "./Notice";

const subscribe = (notify: () => void) => {
  window.addEventListener("online", notify);
  window.addEventListener("offline", notify);
  return () => {
    window.removeEventListener("online", notify);
    window.removeEventListener("offline", notify);
  };
};
interface OfflineNoticeProps {
  label: string;
}
export function OfflineNotice({ label }: OfflineNoticeProps) {
  const online = useSyncExternalStore(
    subscribe,
    () => navigator.onLine,
    () => true,
  );
  return online ? null : (
    <Notice tone="warning" live>
      {label}
    </Notice>
  );
}
