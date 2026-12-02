"use client";

import { ASSISTANT_CHAT_LABELS } from "@/constants/labels-assistant-chat";

import { Notice } from "@/components/shared/Notice";
import { Skeleton } from "@/components/shared/Skeleton";

import { AssistantLink } from "../../components/AssistantLink";
import { useErrorExplanation } from "../../queries";
import { assistantErrorMessage } from "../../selectors";

const L = ASSISTANT_CHAT_LABELS.recentErrors;

/**
 * Giải thích một mã lỗi (contract §4.1): câu báo của mã, quy tắc liên quan, việc nên làm. `rules` + `nextSteps` rỗng →
 * "Chưa có giải thích cho lỗi này" (không nói "không có quy tắc nào"). `href` của quy tắc luôn null → chữ thường.
 */
export function ErrorExplanationView({ code, enabled }: { code: string; enabled: boolean }) {
  const query = useErrorExplanation(code, enabled);
  if (query.isPending)
    return (
      <div role="status" aria-label={L.why}>
        <Skeleton className="h-16 w-full" />
      </div>
    );
  if (query.isError) return <Notice tone="danger">{assistantErrorMessage(query.error)}</Notice>;
  const { message, rules, nextSteps } = query.data;
  const empty = rules.length === 0 && nextSteps.length === 0;
  return (
    <div className="border-border-default bg-bg-subtle space-y-2 rounded-(--r-md) border px-3 py-2 text-[0.75rem]">
      <p className="text-ink-primary">{message}</p>
      {empty && <p className="text-ink-secondary">{L.none}</p>}
      {rules.length > 0 && (
        <div className="space-y-1">
          <p className="text-ink-secondary font-medium">{L.rules}</p>
          <ul className="space-y-1.5">
            {rules.map((rule) => (
              <li key={rule.ruleId} className="space-y-0.5">
                <AssistantLink href={rule.href} className="text-ink-primary font-medium">
                  {rule.title}
                </AssistantLink>
                <p className="text-ink-secondary whitespace-pre-wrap">{rule.text}</p>
              </li>
            ))}
          </ul>
        </div>
      )}
      {nextSteps.length > 0 && (
        <div className="space-y-1">
          <p className="text-ink-secondary font-medium">{L.nextSteps}</p>
          <ul className="text-ink-primary list-disc space-y-0.5 pl-4">
            {nextSteps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
