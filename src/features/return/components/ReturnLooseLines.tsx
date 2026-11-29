"use client";

import { RETURN_RECEIPT_LABELS } from "@/constants/labels-return";
import { Card } from "@/components/shared/Card";
import { Button } from "@/components/ui/button";

import { useRemoveLooseLine } from "../mutations";

import { EMPTY, MONO } from "./primitives";
import { ReturnLooseLineForm } from "./ReturnLooseLineForm";

import type { ReturnReceipt } from "../types";

const D = RETURN_RECEIPT_LABELS.detail.loose;
const TH = "py-1 pr-3 font-medium";

/**
 * Hàng lẻ không nhãn thùng của phiếu (WF-05 TH-4; BE `/goods-receipts/returns/{id}/loose-lines`): ghi trên phiếu, không
 * nhập tồn, tính là đã về cho yêu cầu trả hàng. WF-05 Q-18: ảnh bắt buộc, tối đa số đã duyệt còn lại (BE kiểm); phiếu có
 * hàng lẻ do Quản lý kho (khác người đếm) xác nhận. `editable` = phiếu nháp của một yêu cầu trả hàng
 * và có quyền sửa (`allowedReturnReceiptActions` → `loose`).
 */
export function ReturnLooseLines({
  receipt,
  editable,
}: {
  receipt: ReturnReceipt;
  editable: boolean;
}) {
  const remove = useRemoveLooseLine();
  const lines = receipt.looseLines ?? [];
  if (!editable && lines.length === 0) return null;

  return (
    <Card className="space-y-3">
      <h2 className="text-ink-primary text-sm font-semibold">{D.title}</h2>
      {editable && <p className="text-ink-tertiary text-xs">{D.hint}</p>}
      {editable && (
        <ReturnLooseLineForm
          receiptId={receipt.id}
          approved={receipt.returnProgress ?? null}
          lines={lines}
        />
      )}
      {lines.length === 0 ? (
        <p className="text-ink-tertiary text-[0.8125rem]">{D.none}</p>
      ) : (
        <table className="w-full text-[0.8125rem]">
          <caption className="sr-only">{D.title}</caption>
          <thead className="text-ink-tertiary text-left">
            <tr>
              <th scope="col" className={TH}>
                {D.sku}
              </th>
              <th scope="col" className={TH}>
                {D.lot}
              </th>
              <th scope="col" className={`${TH} text-right`}>
                {D.quantity}
              </th>
              <th scope="col" className={TH}>
                {D.photoColumn}
              </th>
              {editable && <th scope="col" className={TH} aria-label={D.remove} />}
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--table-line)]">
            {lines.map((line) => (
              <tr key={line.id}>
                <td className={`py-1.5 pr-3 ${MONO}`}>{line.sku}</td>
                <td className={`py-1.5 pr-3 ${MONO}`}>{line.lotNumber ?? EMPTY}</td>
                <td className={`py-1.5 pr-3 text-right ${MONO}`}>{line.quantity}</td>
                <td className="py-1.5 pr-3">
                  {line.photoId ? (
                    <span className="text-positive">{D.hasPhoto}</span>
                  ) : (
                    <span className="text-ink-tertiary">{D.noPhoto}</span>
                  )}
                </td>
                {editable && (
                  <td className="py-1.5 text-right">
                    <Button
                      type="button"
                      size="xs"
                      variant="outline"
                      disabled={remove.isPending}
                      aria-label={`${D.remove} ${line.sku}`}
                      onClick={() => remove.mutate({ id: receipt.id, lineId: line.id })}
                    >
                      {D.remove}
                    </Button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Card>
  );
}
