"use client";

import { useState } from "react";

import { earliestStep, fieldsOfStep, issuesByStep, PRINT_METHOD_STEPS } from "./wizard-steps";

import type { FieldErrors, UseFormReturn } from "react-hook-form";
import type { PrintMethodForm, PrintMethodFormOutput } from "@/features/print-method/types";
import type { PrintMethodStepKey, PrintMethodStepStatus } from "./wizard-steps";

/**
 * Điều hướng wizard tạo cách in — cùng cơ chế wizard sản phẩm: "Tiếp tục" chỉ đi khi các ô của bước hợp lệ, không
 * nhảy cóc tới bước sau khi bước trước chưa qua. Chỉ lo chuyển bước; lưu vẫn ở `usePrintMethodSave`.
 */
export function usePrintMethodWizard(
  form: UseFormReturn<PrintMethodForm, unknown, PrintMethodFormOutput>,
) {
  const steps = PRINT_METHOD_STEPS;
  const [currentStep, setCurrentStep] = useState<PrintMethodStepKey>("general");
  const [completed, setCompleted] = useState<ReadonlySet<PrintMethodStepKey>>(new Set());
  const [attempted, setAttempted] = useState<ReadonlySet<PrintMethodStepKey>>(new Set());
  const index = steps.findIndex((s) => s.key === currentStep);

  const issues = issuesByStep(form.formState.errors);
  const hasIssues = (step: PrintMethodStepKey) => (issues.get(step) ?? []).length > 0;
  const jumpTo = (step: PrintMethodStepKey) => {
    setAttempted((prev) => new Set(prev).add(step));
    setCurrentStep(step);
  };

  const stepStatus = (step: PrintMethodStepKey): PrintMethodStepStatus => {
    if (hasIssues(step) && attempted.has(step)) return "error";
    if (step === currentStep) return "active";
    return completed.has(step) && !hasIssues(step) ? "done" : "idle";
  };
  const canGoTo = (step: PrintMethodStepKey) =>
    steps
      .slice(
        0,
        steps.findIndex((s) => s.key === step),
      )
      .every((s) => completed.has(s.key) && !hasIssues(s.key));

  const goNext = async () => {
    setAttempted((prev) => new Set(prev).add(currentStep));
    const fields = fieldsOfStep(currentStep);
    const valid = fields.length === 0 || (await form.trigger(fields));
    if (!valid) return;
    setCompleted((prev) => new Set(prev).add(currentStep));
    const next = steps[index + 1];
    if (next) setCurrentStep(next.key);
  };

  return {
    steps,
    currentStep,
    currentIndex: index,
    isLast: index === steps.length - 1,
    /** Lỗi của bước đang đứng — chỉ hiện sau khi đã bấm "Tiếp tục" ở bước đó. */
    currentIssues: attempted.has(currentStep) ? (issues.get(currentStep) ?? []) : [],
    stepStatus,
    canGoTo,
    goNext,
    goBack: () => setCurrentStep(steps[Math.max(index - 1, 0)]?.key ?? "general"),
    goToStep: (step: PrintMethodStepKey) => canGoTo(step) && setCurrentStep(step),
    /** Đưa về bước sớm nhất trong `candidates` (lỗi BE theo ô). */
    jumpToEarliest: (candidates: Iterable<PrintMethodStepKey>) => {
      const step = earliestStep(candidates);
      if (step) jumpTo(step);
    },
    /** Lỗi zod khi bấm tạo ở bước cuối → về bước sớm nhất có lỗi. */
    jumpToErrors: (errors: FieldErrors<PrintMethodForm>) => {
      const step = earliestStep(issuesByStep(errors).keys());
      if (step) jumpTo(step);
    },
  };
}

export type PrintMethodWizardState = ReturnType<typeof usePrintMethodWizard>;
