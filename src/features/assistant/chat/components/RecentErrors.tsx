"use client";

import { useState } from "react";
import { HelpCircle } from "lucide-react";

import { ASSISTANT_CHAT_LABELS } from "@/constants/labels-assistant-chat";

import { Button } from "@/components/ui/button";

import { ErrorExplanationView } from "./ErrorExplanationView";

const L = ASSISTANT_CHAT_LABELS.recentErrors;

/**
 * "Lỗi gần đây" (kế hoạch v2 §1b, 4.9): mã lỗi nghiệp vụ người dùng vừa gặp trong phiên (interceptor chỉ quan sát của
 * `AssistantLauncher`). Mỗi mã có "Vì sao?" → quy tắc + việc nên làm (`GET /error-explanations/{code}`). Toast lỗi cũ
 * không đổi — mục này chỉ nằm trong drawer.
 */
export function RecentErrors({ codes, enabled }: { codes: readonly string[]; enabled: boolean }) {
  const [selected, setSelected] = useState<string | null>(null);
  return (
    <section aria-label={L.title} className="space-y-2">
      <h3 className="text-ink-primary text-[0.8125rem] font-semibold">{L.title}</h3>
      {codes.length === 0 ? (
        <p className="text-ink-tertiary text-[0.75rem]">{L.empty}</p>
      ) : (
        <ul className="space-y-1.5">
          {codes.map((code) => (
            <li key={code} className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-ink-primary font-[family-name:var(--font-mono)] text-[0.75rem]">
                  {code}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  aria-label={selected === code ? L.hide : L.whyFor(code)}
                  aria-expanded={selected === code}
                  onClick={() => setSelected((current) => (current === code ? null : code))}
                  className="h-7 rounded-(--r-sm) text-[0.75rem]"
                >
                  <HelpCircle className="text-dot-info size-3.5" aria-hidden="true" />
                  {L.why}
                </Button>
              </div>
              {selected === code && <ErrorExplanationView code={code} enabled={enabled} />}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
