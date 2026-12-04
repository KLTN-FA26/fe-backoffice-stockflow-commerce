"use client";

import { LoaderCircle, WandSparkles } from "lucide-react";

import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { Button } from "@/components/ui/button";

import type { useContractEditor } from "./useContractEditor";

type Editor = Pick<
  ReturnType<typeof useContractEditor>,
  "suggest" | "suggesting" | "confirmingSuggest" | "cancelSuggest"
>;

/** "Gợi ý số tiền theo đợt giao" của phần Thanh toán, và câu hỏi lại khi lịch đang sửa dở. */
export function ContractPaymentSuggest({ editor }: { editor: Editor }) {
  return (
    <>
      <div className="flex justify-end">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={editor.suggesting}
          onClick={() => void editor.suggest()}
        >
          {editor.suggesting ? (
            <LoaderCircle className="size-3.5 animate-spin" />
          ) : (
            <WandSparkles className="size-3.5" />
          )}{" "}
          Gợi ý số tiền theo đợt giao
        </Button>
      </div>
      <ConfirmDialog
        open={editor.confirmingSuggest}
        onOpenChange={(open) => {
          if (!open) editor.cancelSuggest();
        }}
        title="Thay lịch thanh toán đang sửa?"
        description="Các đợt đang sửa sẽ bị thay."
        confirmLabel="Thay bằng gợi ý"
        variant="default"
        onConfirm={() => void editor.suggest(true)}
      />
    </>
  );
}
