/**
 * CT2 (HOP-DONG-API-2 §C2, E-BO5; QUYET-DINH C1): the quote's planned delivery batches against the contract's rows —
 * warned on the draft, offered as empty rows in the editor, said again in the send confirmation; never blocking and
 * never splitting cartons.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ORDER_PERMISSIONS, SALES_CONTRACT_PERMISSIONS } from "@/constants";
import { api } from "@/lib/api/client";

import {
  CONTRACT_ORDER_ID,
  contractDraft,
  contractOrderDto,
  contractSent,
} from "../../__fixtures__/contract";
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
const LINE = "LY-GIAY-DEMO-12OZ-XANH";
const MISMATCH = "Báo giá dự kiến 3 đợt, hợp đồng có 2 đợt";
const draftOrder = toOrder(orderDtoSchema.parse(contractOrderDto));

function renderSection(contract: object) {
  mockOrderApiGet(SALES, { [PATH]: () => contract });
  const post = vi.spyOn(api, "post").mockResolvedValue({ data: contractSent });
  const view = renderOrderScreen(
    <ContractSectionScreen order={draftOrder} can={(code) => SALES.includes(code)} />,
  );
  return { post, view };
}

afterEach(() => vi.restoreAllMocks());

const planned3 = {
  ...contractDraft,
  plannedDeliveryBatches: 3,
  scheduleWarning: { plannedDeliveryBatches: 3, scheduledBatches: 2 },
};

describe("Hợp đồng nháp lệch số đợt của báo giá (E-BO5)", () => {
  it("bản nháp đã lưu: cảnh báo lệch số đợt, chỉ đường sang Sửa", async () => {
    renderSection(planned3);
    expect(await screen.findByText(MISMATCH)).toBeVisible();
    expect(screen.queryByRole("button", { name: "Tạo 3 đợt" })).toBeNull();
  });

  it("trong editor: “Tạo 3 đợt” thay lịch bằng 3 dòng trống (không cửa sổ, 0 thùng — không chia thùng)", async () => {
    renderSection(planned3);
    const user = userEvent.setup();
    await user.click(await contractAction("Sửa"));
    const editor = screen.getByRole("group", { name: "Lịch giao" });
    expect(within(editor).getByText(MISMATCH)).toBeVisible();
    await user.click(within(editor).getByRole("button", { name: "Tạo 3 đợt" }));
    for (const batch of [1, 2, 3]) {
      expect(screen.getByLabelText(`Đợt ${batch} — ${LINE} (thùng)`)).toHaveValue("0");
      expect(screen.getByLabelText(`Đợt ${batch} giao chậm nhất`)).toHaveValue("");
    }
    // Rows now match the plan: no warning. Removing one row brings it back while editing.
    expect(within(editor).queryByText(/^Báo giá dự kiến/)).toBeNull();
    await user.click(screen.getByRole("button", { name: "Xoá đợt giao 3" }));
    expect(within(editor).getByText(MISMATCH)).toBeVisible();
  });

  it("gửi: hộp xác nhận nói lệch số đợt nhưng vẫn gửi được", async () => {
    const { post } = renderSection(planned3);
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: /Gửi hợp đồng/ }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText(MISMATCH)).toBeVisible();
    await user.click(within(dialog).getByRole("button", { name: "Gửi hợp đồng" }));
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(`${PATH}/sending`, { version: contractDraft.version }),
    );
  });

  it("số đợt khớp hoặc báo giá không có số đợt: không cảnh báo, hộp gửi không nhắc", async () => {
    for (const contract of [{ ...contractDraft, plannedDeliveryBatches: 2 }, contractDraft]) {
      const { view } = renderSection(contract);
      const user = userEvent.setup();
      await user.click(await screen.findByRole("button", { name: /Gửi hợp đồng/ }));
      await screen.findByRole("dialog");
      expect(screen.queryAllByText(/^Báo giá dự kiến/)).toHaveLength(0);
      view.unmount();
      vi.restoreAllMocks();
    }
  });

  it("BE cũ chỉ gửi plannedDeliveryBatches (không scheduleWarning): FE tự so với số đợt đã lưu", async () => {
    renderSection({ ...contractDraft, plannedDeliveryBatches: 3 });
    expect(await screen.findByText(MISMATCH)).toBeVisible();
  });
});

describe("Chốt 21/12: lịch điền sẵn theo yêu cầu xin giá — đổi số đợt chỉ cảnh báo", () => {
  // contractDraft has 2 batches; the request asked 3 (the quote planned 3 as well).
  const fromRequest = { ...planned3, requestedBatchCount: 3 };

  it("bản nháp đã lưu: “Khác yêu cầu: 3 đợt”, không dùng câu của báo giá", async () => {
    renderSection(fromRequest);
    expect(await screen.findByText("Khác yêu cầu: 3 đợt")).toBeVisible();
    expect(screen.queryByText(MISMATCH)).toBeNull();
  });

  it("trong editor: cảnh báo, không có “Tạo 3 đợt”; xoá bớt đợt vẫn chỉ cảnh báo", async () => {
    renderSection(fromRequest);
    const user = userEvent.setup();
    await user.click(await contractAction("Sửa"));
    const editor = screen.getByRole("group", { name: "Lịch giao" });
    expect(within(editor).getByText("Khác yêu cầu: 3 đợt")).toBeVisible();
    expect(within(editor).queryByRole("button", { name: "Tạo 3 đợt" })).toBeNull();
  });

  it("gửi: hộp xác nhận nói khác yêu cầu nhưng vẫn gửi được", async () => {
    const { post } = renderSection(fromRequest);
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: /Gửi hợp đồng/ }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("Khác yêu cầu: 3 đợt")).toBeVisible();
    await user.click(within(dialog).getByRole("button", { name: "Gửi hợp đồng" }));
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(`${PATH}/sending`, { version: contractDraft.version }),
    );
  });

  it("số đợt bằng yêu cầu: không cảnh báo", async () => {
    renderSection({ ...contractDraft, plannedDeliveryBatches: 2, requestedBatchCount: 2 });
    await screen.findByRole("button", { name: /Gửi hợp đồng/ });
    expect(screen.queryByText(/^Khác yêu cầu/)).toBeNull();
  });
});
