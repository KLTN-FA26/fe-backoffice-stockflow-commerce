"use client";

import { useIsFetching } from "@tanstack/react-query";

interface QueryActivityProps {
  label: string;
}
export function QueryActivity({ label }: QueryActivityProps) {
  const fetching = useIsFetching();
  return fetching ? (
    <div role="progressbar" aria-label={label} className="bg-accent h-0.5 w-full" />
  ) : null;
}
