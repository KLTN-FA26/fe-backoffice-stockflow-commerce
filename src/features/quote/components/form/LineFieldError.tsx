import { cn } from "cn";

/** Why a box of the quote's table was refused, right under it; `end` in a column of figures. */
export function LineFieldError({
  id,
  message,
  end = false,
}: {
  id: string;
  message?: string;
  end?: boolean;
}) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className={cn("text-danger text-xs leading-4", end && "text-right")}>
      {message}
    </p>
  );
}
