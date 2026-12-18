"use client";

import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { ADMIN_ROUTES, PRINT_MATRIX_LABELS, PRINT_METHOD_LABELS as L } from "@/constants";

import { printMethodCreateFormSchema } from "@/features/print-method/schemas";
import { formValuesOf } from "@/features/print-method/selectors";

import { Notice } from "@/components/shared/Notice";
import { TextField } from "@/components/shared/TextField";

import { MatrixTable } from "../matrix/MatrixTable";
import { PrintMethodSectionFields } from "../PrintMethodFields";
import { usePrintMethodSave } from "../usePrintMethodSave";
import { usePrintMethodWizard } from "./usePrintMethodWizard";
import { WizardBottomBar, WizardStepper } from "./WizardChrome";
import { stepOfField } from "./wizard-steps";

import type { PrintMethodForm, PrintMethodFormOutput } from "@/features/print-method/types";
import type { PrintMethodSection } from "../PrintMethodFields";

const SECTIONS: readonly PrintMethodSection[] = ["general", "ink", "detail", "order"];

/** Lỗi của bước đang đứng — cùng kiểu khung "Cần xử lý" của wizard sản phẩm. */
function StepIssues({ issues }: { issues: readonly string[] }) {
  if (issues.length === 0) return null;
  return (
    <div
      role="alert"
      className="border-danger/30 bg-danger/5 text-danger rounded-[var(--r-sm)] border px-4 py-3 text-[0.8125rem]"
    >
      <p className="font-semibold">{L.stepIssuesTitle}</p>
      <ul className="mt-1 list-disc space-y-0.5 pl-4">
        {issues.map((message, index) => (
          <li key={`${index}-${message}`}>{message}</li>
        ))}
      </ul>
    </div>
  );
}

/**
 * Tạo cách in theo wizard (cùng bố cục wizard sản phẩm): Thông tin chung → Mực và màu → Nét và chữ → Đặt hàng →
 * Ma trận & tạo. Chỉ bước cuối gửi BE (`POST /print-methods`, kèm `cells` khi đã điền ma trận); lỗi BE theo ô đưa về
 * bước chứa ô đó. Không có tiêu đề hiện ra — breadcrumb đã ghi "Tạo cách in".
 */
export function PrintMethodWizard({ canSave }: { canSave: boolean }) {
  const router = useRouter();
  const form = useForm<PrintMethodForm, unknown, PrintMethodFormOutput>({
    resolver: zodResolver(printMethodCreateFormSchema),
    defaultValues: formValuesOf(null),
  });
  const wizard = usePrintMethodWizard(form);
  const save = usePrintMethodSave(null, form, (fields) =>
    wizard.jumpToEarliest(fields.map(stepOfField)),
  );
  const disabled = save.pending || !canSave;
  const step = wizard.currentStep;
  const fieldProps = {
    control: form.control,
    register: form.register,
    errors: form.formState.errors,
    creating: true,
    disabled,
  };

  const submit = async () => {
    if (!(await form.trigger())) return wizard.jumpToErrors(form.formState.errors);
    void save.submit();
  };

  return (
    <>
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[260px_minmax(0,1fr)]">
        <WizardStepper wizard={wizard} />
        <div className="min-w-0 space-y-4 pb-24">
          {save.error && <Notice tone="danger">{save.error}</Notice>}
          <StepIssues issues={wizard.currentIssues} />
          {/* Enter trong ô nhập = "Tiếp tục" (mode-a: Enter submit); chỉ bước cuối mới gửi lên BE */}
          <form
            noValidate
            onSubmit={(event) => {
              event.preventDefault();
              if (wizard.isLast) void submit();
              else void wizard.goNext();
            }}
          >
            {/* Mọi bước luôn mount (chỉ ẩn bước không đứng) để giữ giá trị và lỗi của form */}
            {SECTIONS.map((section) => (
              <div key={section} hidden={step !== section}>
                <PrintMethodSectionFields section={section} {...fieldProps} />
              </div>
            ))}
            <div hidden={step !== "matrix"} className="space-y-4">
              <MatrixTable
                rows={save.rows}
                draft={save.draft}
                onChange={save.setDraft}
                methodMax={save.methodMax}
                errors={save.cellErrors}
                disabled={disabled}
                notice={save.typesFailed ? PRINT_MATRIX_LABELS.typesUnavailable : undefined}
              />
              <TextField
                label={L.note}
                error={form.formState.errors.note?.message}
                disabled={disabled}
                {...form.register("note")}
              />
            </div>
            {/* Nút điều hướng ở thanh dưới; form nhiều ô cần một nút submit để Enter gửi form */}
            <button type="submit" tabIndex={-1} aria-hidden="true" className="sr-only" />
          </form>
        </div>
      </div>
      <WizardBottomBar
        wizard={wizard}
        pending={save.pending}
        canSubmit={canSave}
        onCancel={() => router.push(ADMIN_ROUTES.printMethods.list)}
        onSubmit={() => void submit()}
      />
    </>
  );
}
