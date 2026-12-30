/**
 * The draft editor and what it says about edits not saved yet: "Đủ điều kiện gửi" is the BE's answer about the SAVED
 * draft, so it is not shown as the verdict while the form is dirty; "Lịch giao" counts the batches as they are typed
 * (a new batch with no date and no cartons is missing two things); a batch date the field did not take stays with its reason
 * and keeps the draft from being saved without it.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ORDER_PERMISSIONS, SALES_CONTRACT_PERMISSIONS } from "@/constants";
import { api } from "@/lib/api/client";

import { CONTRACT_ORDER_ID, contractDraft, contractOrderDto } from "../../__fixtures__/contract";
import { contractAction } from "../../__fixtures__/contract-action";
import { mockOrderApiGet, renderOrderScreen } from "../../__fixtures__/render";
import { toOrder } from "../../api";
import { orderDtoSchema } from "../../schemas";

import { ContractSectionScreen } from "../../__fixtures__/contract-section";

import type { PermissionCode } from "@/lib/auth";

const SALES: PermissionCode[] = [
  ORDER_PERMISSIONS.viewPage,
  ORDER_PERMISSIONS.read,
  SALES_CONTRACT_PERMISSIONS.read,
  SALES_CONTRACT_PERMISSIONS.create,
  SALES_CONTRACT_PERMISSIONS.update,
];
const PATH = `/orders/${CONTRACT_ORDER_ID}/contract`;
const draftOrder = toOrder(orderDtoSchema.parse(contractOrderDto));

async function openEditor() {
  mockOrderApiGet(SALES, { [PATH]: () => contractDraft });
  const put = vi.spyOn(api, "put").mockResolvedValue({ data: contractDraft });
  renderOrderScreen(
    <ContractSectionScreen order={draftOrder} can={(code) => SALES.includes(code)} />,
  );
  const user = userEvent.setup();
  expect(await screen.findByText("Đủ điều kiện gửi")).toBeInTheDocument();
  await user.click(await contractAction("Sửa"));
  return { user, put };
}

const scheduleHeading = () => screen.getByRole("heading", { level: 3, name: /Lịch giao/ });

afterEach(() => vi.restoreAllMocks());

describe("Hợp đồng nháp — thay đổi chưa lưu", () => {
  it("thêm đợt trống: ô gửi thành “Chưa lưu”, Lịch giao “Còn thiếu 2”; xoá đợt đó thì về như đã lưu", async () => {
    const { user } = await openEditor();
    expect(scheduleHeading()).not.toHaveTextContent("Còn thiếu");

    await user.click(screen.getByRole("button", { name: "Thêm đợt giao" }));
    // No date and no carton in batch 3: two things missing, counted from the form, not from the saved draft
    expect(scheduleHeading()).toHaveTextContent("Còn thiếu 2");
    expect(screen.queryByText("Đủ điều kiện gửi")).toBeNull();
    expect(screen.getByText("Chưa lưu")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Xoá đợt giao 3" }));
    expect(scheduleHeading()).not.toHaveTextContent("Còn thiếu");
    expect(await screen.findByText("Đủ điều kiện gửi")).toBeInTheDocument();
  });

  it("ngày đợt ngoài khoảng / gõ dở: ở lại cùng lý do sau Tab, Lưu không gửi mà đưa con trỏ về ô đó", async () => {
    const { user, put } = await openEditor();
    await user.click(screen.getByRole("button", { name: "Thêm đợt giao" }));
    const field = screen.getByLabelText("Đợt 3 giao chậm nhất");
    // Cartons for batch 3 so that the date is the only thing in the way
    const cartons = screen.getByLabelText(/^Đợt 3 — .* \(thùng\)$/);
    await user.clear(cartons);
    await user.type(cartons, "1");

    await user.type(field, "01012027");
    await user.tab();
    expect(field).toHaveValue("01/01/2027");
    expect(screen.getByText("Chọn ngày từ 25/12/2099 trở đi")).toBeInTheDocument();

    await user.clear(field);
    await user.type(field, "1204");
    await user.tab();
    expect(field).toHaveValue("12/04");
    expect(screen.getByText(/Nhập đủ ngày\/tháng\/năm/)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Lưu hợp đồng/ }));
    await waitFor(() => expect(field).toHaveFocus());
    expect(put).not.toHaveBeenCalled();
    // One message under the field: its own reason, not also the form's
    const box = field.closest("td") as HTMLElement;
    expect(within(box).getAllByText(/./, { selector: "p.text-danger" })).toHaveLength(1);
  });
});
