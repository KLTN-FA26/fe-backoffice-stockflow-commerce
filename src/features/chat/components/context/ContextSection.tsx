import type { ReactNode } from "react";

/** A block of the context pane (the mockup's `.sec`): hairline above, bold title, optional link on the right. */
export function ContextSection({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section aria-label={title} className="border-border-default space-y-2.5 border-t pt-4">
      <div className="flex items-center justify-between gap-2">
        <h4 className="text-ink-primary text-sm font-semibold">{title}</h4>
        {action}
      </div>
      {children}
    </section>
  );
}
