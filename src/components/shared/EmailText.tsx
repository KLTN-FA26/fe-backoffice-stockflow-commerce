import { cn } from "cn";

/** An e-mail breaks before its "@" when it must ("muahang.bmv" over "@stockflow.local"), never inside a word. */
export function EmailText({ email, className }: { email: string; className?: string }) {
  const at = email.indexOf("@");
  return (
    <span className={cn("break-words", className)}>
      {at > 0 ? (
        <>
          {email.slice(0, at)}
          <wbr />
          {email.slice(at)}
        </>
      ) : (
        email
      )}
    </span>
  );
}
