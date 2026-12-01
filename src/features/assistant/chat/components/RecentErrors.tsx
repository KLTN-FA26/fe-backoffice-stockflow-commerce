"use client";

import { useId, useState } from "react";
import { HelpCircle } from "lucide-react";

import { ASSISTANT_CHAT_LABELS } from "@/constants/labels-assistant-chat";

import { Button } from "@/components/ui/button";

import { ErrorExplanationView } from "./ErrorExplanationView";

import type { RecentError } from "../recent-errors";

const L = ASSISTANT_CHAT_LABELS.recentErrors;

/**
 * "Lỗi gần đây" (kế hoạch v2 §1b, 4.9): lỗi nghiệp vụ người dùng vừa gặp trong phiên (interceptor chỉ quan sát của
 * `AssistantLauncher`). Dòng chính là câu báo đã thấy, mã BE mono là dòng phụ. "Vì sao?" → quy tắc + việc nên làm
 * (`GET /error-explanations/{code}`); tên nút khớp chữ nhìn thấy, trạng thái mở qua `aria-expanded`, lỗi nào qua
 * `aria-describedby`. Toast lỗi cũ không đổi — mục này chỉ nằm trong drawer.
 */
export function RecentErrors({
  errors,
  enabled,
}: {
  errors: readonly RecentError[];
  enabled: boolean;
}) {
  const id = useId();
  const [selected, setSelected] = useState<string | null>(null);
  return (
    <section aria-labelledby={`${id}-title`} className="space-y-2">
      <h3 id={`${id}-title`} className="text-ink-primary text-[0.8125rem] font-semibold">
        {L.title}
      </h3>
      {errors.length === 0 ? (
        <p className="text-ink-secondary text-[0.75rem]">{L.empty}</p>
      ) : (
        <ul className="space-y-1.5">
          {errors.map(({ code, message }, index) => {
            const rowId = `${id}-row-${index}`;
            const open = selected === code;
            return (
              <li key={code} className="space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <div id={rowId} className="min-w-0 text-[0.75rem]">
                    <p className="text-ink-primary">{message || code}</p>
                    <p className="text-ink-secondary font-[family-name:var(--font-mono)] text-[0.6875rem]">
                      {code}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    aria-describedby={rowId}
                    aria-expanded={open}
                    onClick={() => setSelected(open ? null : code)}
                    className="h-7 shrink-0 rounded-(--r-md) text-[0.75rem]"
                  >
                    <HelpCircle className="text-dot-info size-3.5" aria-hidden="true" />
                    {L.why}
                  </Button>
                </div>
                {open && <ErrorExplanationView code={code} enabled={enabled} />}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
