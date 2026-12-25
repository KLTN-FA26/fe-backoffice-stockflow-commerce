"use client";

import { RouteError } from "@/components/backoffice/RouteStates";

interface ErrorProps {
  reset: () => void;
}

export default function Error({ reset }: ErrorProps) {
  return <RouteError reset={reset} />;
}
