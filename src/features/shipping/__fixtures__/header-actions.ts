/**
 * Thao tác ở đầu trang chi tiết lô giao trong test: MỘT nút chính + nút "▾" (backoffice-erp-ui mục 24). Menu luôn được
 * dựng nhưng ẩn khi đóng, nên thao tác phụ chỉ tìm thấy sau khi mở "▾".
 */

import { screen, within } from "@testing-library/react";

import { UI_LABELS } from "@/constants";

import type userEvent from "@testing-library/user-event";

type User = ReturnType<typeof userEvent.setup> | typeof userEvent;

const MORE = UI_LABELS.shipping.shipment.moreActions;

/** Bấm một thao tác: nút chính bấm thẳng, thao tác phụ mở "▾" rồi bấm mục. */
export async function clickAction(user: User, name: string) {
  const found = await screen.findAllByRole("button", {
    name: (accessible) => accessible === name || accessible === MORE,
  });
  const direct = found.find((button) => button.textContent?.trim() === name);
  if (direct) return user.click(direct);
  await user.click(await screen.findByRole("button", { name: MORE }));
  return user.click(await screen.findByRole("button", { name }));
}

/** Tên các thao tác của đầu trang (nút chính + mục trong "▾" sau khi mở), không kể "Về đơn …" và nút "▾". */
export async function visibleActions(user: User): Promise<string[]> {
  await screen.findByRole("heading", { name: /^SO-1-S1$/ });
  const header = screen.getByRole("banner");
  const names = (root: HTMLElement) =>
    within(root)
      .queryAllByRole("button")
      .map((button) => button.textContent?.trim() ?? "")
      .filter((text) => text !== "");
  const direct = names(header);
  const more = screen.queryByRole("button", { name: MORE });
  if (!more) return direct;
  await user.click(more);
  return [...direct, ...names(await screen.findByRole("dialog", { name: MORE }))];
}
