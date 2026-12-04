import { SectionProgress, SectionStep } from "@/components/shared/SectionProgress";

import { draftSectionId } from "../../contract-draft";

import { SuggestedMark } from "./SuggestedMark";

import type { ReactNode } from "react";
import type { ContractDraftSection } from "../../contract-draft";

/**
 * Một phần của form soạn hợp đồng, theo thứ tự làm (kế hoạch 2 bước 2): Lịch giao → Thanh toán → Điều khoản → Người ký.
 * Mỗi phần là một thẻ riêng, đánh số, tiêu đề màu nhấn, kèm "✓ Xong" / "Còn thiếu n" theo câu trả lời của BE
 * (`send-readiness`). `id` là đích cuộn khi một lý do "Còn thiếu để gửi" chỉ vào phần này mà không vào một ô cụ thể.
 */
export function DraftSection({
  section,
  step,
  title,
  suggested = false,
  missing = null,
  children,
  actions,
}: {
  section: ContractDraftSection;
  step: number;
  title: string;
  /** Còn là giá trị điền sẵn khi lập, chưa ai sửa → thẻ "Gợi ý". */
  suggested?: boolean;
  /** Số lý do "Còn thiếu để gửi" chỉ vào phần này; `null` = chưa biết (BE chưa trả lời). */
  missing?: number | null;
  children: ReactNode;
  actions?: ReactNode;
}) {
  const id = draftSectionId(section);
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className="border-border-default bg-bg-surface min-w-0 scroll-mt-20 space-y-3 rounded-(--section-radius) border p-4 shadow-(--card-shadow)"
    >
      <div className="border-border-default -mx-4 -mt-4 flex min-h-12 items-center justify-between gap-3 border-b px-4 py-2.5">
        <h3
          id={`${id}-title`}
          className="text-accent-text flex flex-wrap items-center gap-2 text-base font-semibold"
        >
          <SectionStep step={step} />
          {title}
          {suggested && <SuggestedMark />}
          <SectionProgress missing={missing} />
        </h3>
        {actions}
      </div>
      {children}
    </section>
  );
}
