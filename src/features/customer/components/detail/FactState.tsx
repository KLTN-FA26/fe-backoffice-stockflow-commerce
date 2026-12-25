import { UI_LABELS } from "@/constants";
import { Skeleton } from "@/components/shared/Skeleton";
import { Button } from "@/components/ui/button";

/** A fact whose call is still running, as wide as the value will be. */
export function FactLoading({ label }: { label: string }) {
  return (
    <span role="status" aria-label={label} className="block py-0.5">
      <Skeleton className="h-4 w-32" />
    </span>
  );
}

/** A fact that could not be read: what failed, and the way to ask again. */
export function FactFailed({ text, onRetry }: { text: string; onRetry: () => void }) {
  return (
    <span role="alert" className="text-danger font-normal">
      {text}{" "}
      <Button variant="link" size="sm" className="h-auto p-0" onClick={onRetry}>
        {UI_LABELS.common.retry}
      </Button>
    </span>
  );
}
