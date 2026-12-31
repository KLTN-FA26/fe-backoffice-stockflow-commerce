import { cn } from "cn";

import { formatPhone } from "@/lib/format";

/** A person and, on the line under the name, how to call them. */
export function PersonWithPhone({ name, phone }: { name?: string | null; phone?: string | null }) {
  return (
    <>
      {name}
      {phone && (
        <span
          className={cn(
            "whitespace-nowrap tabular-nums",
            name && "text-ink-secondary block text-[0.8125rem] font-normal",
          )}
        >
          {formatPhone(phone)}
        </span>
      )}
    </>
  );
}
