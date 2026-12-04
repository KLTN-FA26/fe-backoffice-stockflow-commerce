/**
 * Đường dẫn ô của form soạn hợp đồng ứng với `field` của BE (`fieldErrors[].field`, lý do "Còn thiếu để gửi" — kế hoạch 2
 * §A dùng đúng đường dẫn đó), và đặt con trỏ + cuộn tới ô (lưu / gửi bị từ chối, bấm một lý do).
 */

import { draftSectionId, sectionOfPath } from "../../contract-draft";

import type { FieldValues, Path, UseFormReturn } from "react-hook-form";
import type { ContractFormValues } from "../../sales-contract-form";

/**
 * Người ký trong body BE (`sellerSigner.name`, …) → ô form phẳng. ASSUMPTION (kế hoạch 2 §A): readiness `SIGNER_MISSING`
 * có thể gọi ô người ký phía công ty là `companySigner.*` — cùng ô người ký bên bán.
 */
const SIGNER_FIELDS: Readonly<Record<string, string>> = {
  sellerSigner: "sellerSignerName",
  "sellerSigner.name": "sellerSignerName",
  "sellerSigner.title": "sellerSignerTitle",
  "sellerSigner.authorizationRef": "authorizationRef",
  companySigner: "sellerSignerName",
  "companySigner.name": "sellerSignerName",
  "companySigner.title": "sellerSignerTitle",
  buyerSigner: "buyerSignerName",
  "buyerSigner.name": "buyerSignerName",
  "buyerSigner.title": "buyerSignerTitle",
};

/**
 * `fieldErrors[].field` của BE → đường dẫn form. `deliverySchedule[i].lines[j]` đếm theo dòng ĐÃ GỬI (bỏ dòng 0 thùng)
 * → đổi về chỉ số dòng đơn của form; `paymentPlan[i].amount|percent` → ô giá trị.
 */
export function contractFieldPath(field: string, values: ContractFormValues): string {
  const line = /^deliverySchedule\[(\d+)\]\.lines\[(\d+)\]\.(\w+)$/.exec(field);
  if (line) {
    const batch = values.deliverySchedule[Number(line[1])];
    const sent = (batch?.lines ?? [])
      .map((entry, index) => ({ entry, index }))
      .filter(({ entry }) => Number(entry.cartons) > 0);
    const index = sent[Number(line[2])]?.index ?? Number(line[2]);
    return `deliverySchedule.${line[1]}.lines.${index}.cartons`;
  }
  const plan = /^paymentPlan\[(\d+)\]\.(amount|percent)$/.exec(field);
  if (plan) return `paymentPlan.${plan[1]}.value`;
  // Kế hoạch 2 §B: một ô "Giao chậm nhất" cho cả hai đầu cửa sổ — ô đó giữ `windowEnd`.
  const window = /^deliverySchedule\[(\d+)\]\.window(Start|End)$/.exec(field);
  if (window) return `deliverySchedule.${window[1]}.windowEnd`;
  const signer = SIGNER_FIELDS[field];
  if (signer) return signer;
  if (field === "deliverySchedule" || field === "paymentPlan") return `${field}.root`;
  return field.replace(/\[(\d+)\]/g, ".$1");
}

/**
 * Đặt con trỏ vào ô `path` và cuộn tới nó; ô không nhận focus (lỗi của cả danh sách, ô chưa hiện) thì cuộn tới phần soạn
 * chứa nó. `scrollIntoView` không có trong jsdom → gọi có điều kiện.
 */
export function focusContractPath<T extends FieldValues>(
  form: Pick<UseFormReturn<T>, "setFocus">,
  path: string,
): void {
  const before = typeof document === "undefined" ? null : document.activeElement;
  form.setFocus(path as Path<T>);
  if (typeof document === "undefined") return;
  const active = document.activeElement;
  const target =
    active && active !== before && active !== document.body
      ? active
      : document.getElementById(draftSectionId(sectionOfPath(path)));
  target?.scrollIntoView?.({ block: "center" });
}
