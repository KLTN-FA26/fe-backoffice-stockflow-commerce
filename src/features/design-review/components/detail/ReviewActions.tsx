"use client";

import { useState } from "react";
import { CheckCircle2, Undo2 } from "lucide-react";

import { DESIGN_REVIEW_LABELS } from "@/constants";

import { ApiError } from "@/lib/api/error";
import { usePermissionChecker } from "@/lib/auth/components/Can";

import {
  DESIGN_RETURN_SUGGEST_CODES,
  DESIGN_STALE_CODES,
  designReviewErrorMessage,
  isDesignErrorCode,
} from "@/features/design-review/errors";
import { allowedReviewActions } from "@/features/design-review/lifecycle";
import { useDesignArtifacts } from "@/features/design-review/queries";
import { designDecisionInputSchema } from "@/features/design-review/schemas";
import { currentSubmission } from "@/features/design-review/selectors";

import { Notice } from "@/components/shared/Notice";
import { Button } from "@/components/ui/button";

import { ApproveDialog } from "./ApproveDialog";
import { ReturnDialog } from "./ReturnDialog";

import type { DecideDesignMutation } from "@/features/design-review/mutations";
import type { ApproveConfirm } from "@/features/design-review/schemas-approve";
import type { DesignPlateChoice } from "@/features/design-review/schemas-plate";
import type { DesignReturnExtras } from "@/features/design-review/schemas-return";
import type { Design } from "@/features/design-review/types";

type Dialog = "approve" | "return" | null;

/**
 * Thanh hành động: Duyệt / Trả lại theo `allowedReviewActions` (thiếu `approve` hoặc không còn chờ duyệt → chỉ xem).
 * Đang chạy: khoá mọi nút. `DESIGN_FILES_OUTDATED` khi duyệt → mở sẵn hộp trả lại kèm câu gợi ý.
 *
 * 12 BR-11: quyết định gắn với đúng bản người duyệt đã xem — `version` được chốt lúc mở hộp thoại, không lấy bản mới
 * nhất lúc gửi (tải lại khi focus cửa sổ có thể đổi sang bản khách vừa gửi lại). Dữ liệu cũ (CONFLICT…) → đóng hộp thoại,
 * tải lại mọi dữ liệu của thiết kế và nhắc xem lại.
 */
export function ReviewActions({
  design,
  decide,
}: {
  design: Design;
  decide: DecideDesignMutation;
}) {
  const can = usePermissionChecker();
  const [dialog, setDialog] = useState<Dialog>(null);
  const [reviewedVersion, setReviewedVersion] = useState(design.version);
  const [returnHint, setReturnHint] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [staleNotice, setStaleNotice] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Readonly<Record<string, string>> | undefined>();
  // Cùng khoá với khối "File đã gửi": không gọi thêm.
  const artifacts = useDesignArtifacts(design.id);
  const printFileId = currentSubmission(artifacts.data ?? []).current.find(
    (artifact) => artifact.role === "PRINT_READY",
  )?.artifactId;
  const actions = allowedReviewActions(design, can);
  if (actions.length === 0) return null;

  /** `keepVersion`: chuyển từ Duyệt sang Trả lại sau lỗi — vẫn là bản người duyệt đã xem. */
  const open = (next: Dialog, hint: string | null = null, keepVersion = false) => {
    if (!keepVersion) setReviewedVersion(design.version);
    setError(null);
    setStaleNotice(null);
    setReturnHint(hint);
    setDialog(next);
  };
  const send = (
    input: unknown,
    extras: Partial<DesignReturnExtras> & ApproveConfirm & { plateChoice?: DesignPlateChoice } = {},
  ) => {
    const parsed = designDecisionInputSchema.safeParse(input);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? null);
      return;
    }
    setError(null);
    setFieldErrors(undefined);
    decide.decide(
      { id: design.id, version: reviewedVersion, ...parsed.data, ...extras },
      {
        onError: (failure) => {
          const message = designReviewErrorMessage(failure);
          if (isDesignErrorCode(failure, DESIGN_STALE_CODES)) {
            setDialog(null);
            setStaleNotice(`${message} ${DESIGN_REVIEW_LABELS.staleReload}`);
            return;
          }
          if (parsed.data.approved && isDesignErrorCode(failure, ["DESIGN_FILES_OUTDATED"])) {
            open("return", message, true);
            return;
          }
          setError(message);
          // PLATE_SET_INVALID names `cost` / `plateCount` of the plate choice, not the print fields of the same names.
          if (failure instanceof ApiError && failure.code !== "PLATE_SET_INVALID")
            setFieldErrors(failure.fieldErrors);
        },
      },
    );
  };
  const suggestReturn =
    dialog === "approve" && isDesignErrorCode(decide.error, DESIGN_RETURN_SUGGEST_CODES);

  return (
    // Đầu trang (object header): nút quyết định nằm ngang bên phải, "Duyệt" nền đậm; dòng phụ căn phải dưới nút.
    <div className="flex max-w-md flex-col items-stretch gap-2 lg:items-end">
      <div className="flex flex-wrap items-center gap-2 lg:justify-end">
        {/* "Trả lại" là quyết định thường của người duyệt (không phải việc nguy hiểm) → hiện thẳng, không vào "⋯". */}
        {[...actions]
          .sort((a, b) => (a.code === "approve" ? 1 : 0) - (b.code === "approve" ? 1 : 0))
          .map((action) => (
            <Button
              key={action.code}
              type="button"
              size="sm"
              variant={action.code === "approve" ? "default" : "outline"}
              disabled={decide.isPending}
              onClick={() => open(action.code)}
              className="gap-1.5"
            >
              {action.code === "approve" ? (
                <CheckCircle2 className="size-3.5" aria-hidden />
              ) : (
                <Undo2 className="size-3.5" aria-hidden />
              )}
              {action.label}
            </Button>
          ))}
      </div>
      {/* Vùng đọc cho trình đọc màn hình nằm trong hộp thoại đang mở; dòng này chỉ để nhìn. */}
      {decide.isPending && (
        <p className="text-ink-secondary text-xs lg:text-right">{DESIGN_REVIEW_LABELS.deciding}</p>
      )}
      {staleNotice && (
        <Notice tone="warning" live>
          {staleNotice}
        </Notice>
      )}
      <ApproveDialog
        designId={design.id}
        sourceSku={design.sku ?? null}
        printFileId={printFileId}
        print={design.print}
        fieldErrors={fieldErrors}
        open={dialog === "approve"}
        onOpenChange={(next) => !next && setDialog(null)}
        pending={decide.isPending}
        error={
          error && suggestReturn ? `${error} Có thể bấm "${DESIGN_REVIEW_LABELS.return}".` : error
        }
        onConfirm={(notes, customerSku, confirm) =>
          send({ approved: true, notes, customerSku }, confirm)
        }
      />
      <ReturnDialog
        open={dialog === "return"}
        onOpenChange={(next) => !next && setDialog(null)}
        hint={returnHint}
        pending={decide.isPending}
        error={error}
        fieldErrors={fieldErrors}
        sku={design.sku}
        templateCode={design.templateCode}
        onSubmit={({ notes, ...extras }) => send({ approved: false, notes }, extras)}
        onCancel={() => setDialog(null)}
      />
    </div>
  );
}
