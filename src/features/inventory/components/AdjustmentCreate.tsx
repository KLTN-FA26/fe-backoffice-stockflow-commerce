"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { parseAsString, parseAsStringLiteral, useQueryStates } from "nuqs";
import { useRef } from "react";
import { useForm } from "react-hook-form";

import {
  INVENTORY_LABELS,
  INVENTORY_LIMITS,
  INVENTORY_ROUTES,
  STOCK_ADJUSTMENT_DIRECTIONS,
  STOCK_ADJUSTMENT_REQUEST_REASONS,
} from "@/constants/inventory";
import { INVENTORY_PERMISSIONS } from "@/constants/permissions";

import { ApiError } from "@/lib/api/error";

import { FORM_BAR_ACTION_CLASS, FormBottomBar } from "@/components/backoffice/FormBottomBar";
import { Button } from "@/components/ui/button";

import { inventoryErrorView } from "../errors";
import { useCreateAdjustment } from "../mutations";
import { adjustmentCreateInput } from "../schemas";
import { AdjustmentFields } from "./AdjustmentFields";
import { InventoryOffline } from "./InventoryFeedback";
import { InventoryPermissionGate } from "./InventoryPermissionGate";

import type { CreateAdjustmentInput, StockAdjustment } from "../types";

export function AdjustmentCreate() {
  return (
    <InventoryPermissionGate permission={INVENTORY_PERMISSIONS.stockUpdate} variant="form">
      <AdjustmentCreateContent />
    </InventoryPermissionGate>
  );
}

// Link từ màn Cách ly thùng ("Ghi giảm thùng lỗi", docs 20 §4.8 bước 3): điền sẵn LPN, chiều và lý do.
const PREFILL_PARSERS = {
  lpn: parseAsString,
  direction: parseAsStringLiteral(STOCK_ADJUSTMENT_DIRECTIONS),
  reason: parseAsStringLiteral(STOCK_ADJUSTMENT_REQUEST_REASONS),
};

type Prefill = Partial<Pick<CreateAdjustmentInput, "lpn" | "direction" | "reason">>;

/**
 * Form tạo phiếu điều chỉnh — dùng chung cho trang tạo (link điền sẵn từ màn Cách ly thùng) và modal "Tạo mới" của
 * danh sách. `onCreated` quyết định đi đâu sau khi tạo (trang → chi tiết, modal → đóng).
 */
export function useAdjustmentCreateForm(
  prefill: Prefill,
  onCreated: (adjustment: StockAdjustment) => void,
) {
  const mutation = useCreateAdjustment();
  const form = useForm<CreateAdjustmentInput>({
    resolver: zodResolver(adjustmentCreateInput),
    mode: "onChange",
    defaultValues: {
      lpn: (prefill.lpn ?? "").slice(0, INVENTORY_LIMITS.lpnLength),
      direction: prefill.direction ?? undefined,
      reason: prefill.reason ?? undefined,
      note: "",
    },
  });
  // `mutation.isPending` is a render snapshot: two submits in one frame both see false.
  // This ref flips synchronously after schema validation, before the first await.
  const submitting = useRef(false);
  const submitValid = async (input: CreateAdjustmentInput) => {
    if (submitting.current || mutation.isPending) return;
    submitting.current = true;
    form.clearErrors("root");
    try {
      onCreated(await mutation.mutateAsync(input));
    } catch (error: unknown) {
      if (error instanceof ApiError) {
        for (const field of ["lpn", "direction", "reason", "note"] as const) {
          const message = error.fieldErrors?.[field];
          if (message) form.setError(field, { type: "server", message });
        }
      }
      form.setError("root", { message: inventoryErrorView(error).detail });
    } finally {
      submitting.current = false;
    }
  };
  return { form, mutation, submit: () => void form.handleSubmit(submitValid)() };
}

function AdjustmentCreateContent() {
  const router = useRouter();
  const [prefill] = useQueryStates(PREFILL_PARSERS);
  const { form, mutation, submit } = useAdjustmentCreateForm(
    {
      lpn: prefill.lpn ?? undefined,
      direction: prefill.direction ?? undefined,
      reason: prefill.reason ?? undefined,
    },
    (adjustment) => router.push(INVENTORY_ROUTES.adjustment(adjustment.adjustmentId)),
  );
  return (
    // Giao diện kiểu Vercel như wizard sản phẩm (globals.css `.surface-soft`). Không hiện tiêu đề —
    // breadcrumb topbar đã có tên trang; h1 giữ cho screen reader.
    <div className="surface-soft surface-compact space-y-[var(--card-pad)]">
      <h1 className="sr-only">{INVENTORY_LABELS.createAdjustment}</h1>
      <InventoryOffline />
      <form
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
        className="pb-24"
      >
        <div className="border-border-default bg-bg-surface space-y-[var(--card-pad)] rounded-(--section-radius) border p-[var(--card-pad)] shadow-(--card-shadow)">
          <fieldset disabled={mutation.isPending}>
            <AdjustmentFields form={form} />
          </fieldset>
          {form.formState.errors.root && (
            <p role="alert" className="text-danger">
              {form.formState.errors.root.message}
            </p>
          )}
          {mutation.error instanceof ApiError && mutation.error.traceId && (
            <p>
              {INVENTORY_LABELS.trace}: {mutation.error.traceId}
            </p>
          )}
        </div>
        <FormBottomBar>
          <Button asChild size="sm" variant="outline" className={FORM_BAR_ACTION_CLASS.outline}>
            <Link href={INVENTORY_ROUTES.adjustments}>{INVENTORY_LABELS.cancelCreate}</Link>
          </Button>
          <Button
            type="submit"
            size="sm"
            className={FORM_BAR_ACTION_CLASS.primary}
            disabled={!form.formState.isValid || mutation.isPending}
            aria-busy={mutation.isPending}
          >
            {mutation.isPending ? INVENTORY_LABELS.submitting : INVENTORY_LABELS.submitAdjustment}
          </Button>
        </FormBottomBar>
      </form>
    </div>
  );
}
