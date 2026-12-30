import { formatPhone } from "@/lib/format";

/** A person and how to call them, on one line where it fits; a number is never broken in the middle. */
export function PersonWithPhone({ name, phone }: { name?: string | null; phone?: string | null }) {
  return (
    <>
      {name}
      {name && phone && " · "}
      {phone && <span className="whitespace-nowrap">{formatPhone(phone)}</span>}
    </>
  );
}
