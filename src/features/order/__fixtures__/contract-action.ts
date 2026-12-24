import { fireEvent, screen } from "@testing-library/react";

import { CONTRACT_ACTION_LABELS } from "@/constants/labels-contract-actions";

/** Một việc trong nút mũi tên của hợp đồng nháp ("Sửa", "Xem bản hợp đồng", "Huỷ hợp đồng"): mở nút rồi trả về mục đó. */
export async function contractAction(name: string): Promise<HTMLElement> {
  const more = await screen.findByRole("button", { name: CONTRACT_ACTION_LABELS.more });
  if (more.getAttribute("aria-expanded") !== "true") fireEvent.click(more);
  return screen.findByRole("button", { name });
}
