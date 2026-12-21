"use client";

import { ArrowRight, Check, Save } from "lucide-react";
import { cn } from "cn";

import { PRINT_METHOD_LABELS as L } from "@/constants";

import { Card } from "@/components/shared/Card";
import { Button } from "@/components/ui/button";

import type { PrintMethodWizardState } from "./usePrintMethodWizard";

/** Stepper trái — cùng kiểu wizard sản phẩm: không nhảy cóc tới bước khi bước trước chưa qua. */
export function WizardStepper({ wizard }: { wizard: PrintMethodWizardState }) {
  return (
    <Card className="h-fit p-0">
      <div className="border-b border-(--table-line) px-4 py-3">
        <div className="text-ink-tertiary text-xs font-semibold tracking-[0.08em] uppercase">
          {L.wizardProcess}
        </div>
        <div className="text-ink-tertiary mt-1 text-xs">{L.wizardSummary}</div>
      </div>
      <nav aria-label={L.wizardStepsAria} className="p-2">
        {wizard.steps.map((step, index) => {
          const Icon = step.icon;
          const status = wizard.stepStatus(step.key);
          return (
            <Button
              key={step.key}
              type="button"
              variant="ghost"
              onClick={() => wizard.goToStep(step.key)}
              disabled={!wizard.canGoTo(step.key)}
              // Bước đang đứng kể cả khi đang báo lỗi (trạng thái "error" thay cho "active")
              aria-current={step.key === wizard.currentStep ? "step" : undefined}
              className={cn(
                "mb-1 flex w-full justify-start gap-2 rounded-[var(--r-md)] px-2.5 py-2 text-left text-[0.8125rem] transition-colors",
                status === "active" &&
                  "bg-brand text-ink-inverse hover:bg-brand hover:text-ink-inverse font-medium",
                status !== "active" &&
                  "text-ink-secondary hover:bg-bg-muted hover:text-ink-primary",
                status === "error" && "border-danger/30 bg-danger/5 text-danger border",
              )}
            >
              <span className="flex size-5 items-center justify-center rounded-full border border-current/20 text-[0.625rem]">
                {status === "done" ? <Check className="size-3" /> : index + 1}
              </span>
              <Icon className="size-3.5" />
              <span className="flex-1">{step.label}</span>
            </Button>
          );
        })}
      </nav>
    </Card>
  );
}

const ACTION = "h-(--action-h) rounded-(--action-radius) px-(--action-px)";
const PRIMARY = `bg-brand text-ink-inverse hover:bg-brand-hover hover:text-ink-inverse inline-flex items-center gap-1.5 ${ACTION}`;

/** Thanh dưới cố định — "Huỷ" / "Quay lại" / "Tiếp tục"; bước cuối là "Tạo cách in". */
export function WizardBottomBar({
  wizard,
  pending,
  canSubmit,
  onCancel,
  onSubmit,
}: {
  wizard: PrintMethodWizardState;
  pending: boolean;
  /** Thiếu quyền tạo → nút tạo bị khoá. */
  canSubmit: boolean;
  onCancel: () => void;
  onSubmit: () => void;
}) {
  const outline = `border-border-default bg-bg-surface text-ink-secondary hover:bg-bg-muted disabled:opacity-40 ${ACTION}`;
  return (
    <div
      data-form-bottom-bar
      className="border-border-default bg-bg-surface/95 fixed right-0 bottom-0 left-0 z-40 border-t px-4 py-3 backdrop-blur lg:left-[240px]"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="text-ink-tertiary text-xs">
          {L.wizardStep(
            wizard.currentIndex + 1,
            wizard.steps.length,
            wizard.steps[wizard.currentIndex]?.label ?? "",
          )}
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onCancel}
            className={cn("text-ink-secondary", ACTION)}
          >
            {L.cancel}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={wizard.goBack}
            disabled={wizard.currentIndex === 0}
            className={outline}
          >
            {L.wizardBack}
          </Button>
          {wizard.isLast ? (
            <Button
              type="button"
              size="sm"
              onClick={onSubmit}
              disabled={pending || !canSubmit}
              className={PRIMARY}
            >
              <Save className="size-3.5" />
              {pending ? L.creating : L.create}
            </Button>
          ) : (
            <Button
              type="button"
              size="sm"
              onClick={() => void wizard.goNext()}
              className={PRIMARY}
            >
              {L.wizardNext}
              <ArrowRight className="size-3.5" />
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
