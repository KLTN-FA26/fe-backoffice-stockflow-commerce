/**
 * Q-8 (HOP-DONG-API-1 §C-Q, §E11): hàng đợi trả hàng lọc "Khách của tôi" (`responsibleToMe`) — mặc định bật ở hồ sơ
 * Kinh doanh, gửi BE đúng cờ; link "Trả hàng đang mở" của "Việc của bạn" mở đúng tập nó đếm.
 */
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { bePage } from "@/test/api-screen";

import { ReturnList } from "..";
import {
  ACCOUNTANT_GRANTS,
  SALES_GRANTS,
  WAREHOUSE_GRANTS,
  mockReturnApi,
  renderReturnScreen,
  returnRowJson,
} from "../__fixtures__/screen";

import type { PermissionCode } from "@/lib/auth";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

afterEach(() => vi.restoreAllMocks());

/** "Khách của tôi" nằm trong bảng "Bộ lọc" (cột Phạm vi — backoffice-erp-ui A4), không còn công tắc rời. */
async function toggleMine() {
  await userEvent.click(screen.getByRole("button", { name: /^Bộ lọc/ }));
  await userEvent.click(await screen.findByRole("option", { name: "Khách của tôi" }));
  await userEvent.keyboard("{Escape}");
}

/** Quyền đặc trưng của hồ sơ Kinh doanh (lập báo giá). */
const SALES_PROFILE: PermissionCode[] = [...SALES_GRANTS, "sales-quotes:CREATE"];
/** Quyền đặc trưng của hồ sơ Kế toán (lập phiếu thu). */
const FINANCE_PROFILE: PermissionCode[] = [...ACCOUNTANT_GRANTS, "payment-receipts:CREATE"];

function setup(grants: PermissionCode[], search = "", rows: unknown[] = [returnRowJson()]) {
  const list = vi.fn((_params: unknown) => bePage(rows));
  mockReturnApi(grants, { get: { "/returns": (params) => list(params) } });
  renderReturnScreen(<ReturnList />, search);
  const sent = () => list.mock.calls.map((call) => call[0] as URLSearchParams);
  return { sent };
}

describe("ReturnList — Khách của tôi", () => {
  it("hồ sơ Kinh doanh: mặc định gửi responsibleToMe=true; bỏ tick ở Bộ lọc thì bỏ", async () => {
    const { sent } = setup(SALES_PROFILE);
    await screen.findByRole("link", { name: "RMA-20261110-0001" });
    expect(sent().every((params) => params.get("responsibleToMe") === "true")).toBe(true);
    await toggleMine();
    await waitFor(() => expect(sent().at(-1)?.get("responsibleToMe")).toBeNull());
  });

  it.each([
    ["Kế toán", FINANCE_PROFILE],
    ["Kho", WAREHOUSE_GRANTS],
  ])("%s: không gửi cờ (xem mọi khách)", async (_who, grants) => {
    const { sent } = setup(grants);
    await screen.findByRole("link", { name: "RMA-20261110-0001" });
    expect(sent().every((params) => params.get("responsibleToMe") === null)).toBe(true);
  });

  it("link 'Trả hàng đang mở' của Việc của bạn → đúng bốn trạng thái mở và responsibleToMe", async () => {
    const { sent } = setup(
      SALES_PROFILE,
      "?status=REQUESTED,AWAITING_RETURN,RECEIVED,SETTLEMENT_PENDING&responsibleToMe=true",
    );
    await screen.findByRole("link", { name: "RMA-20261110-0001" });
    const params = sent().at(-1);
    expect(params?.getAll("status")).toEqual([
      "REQUESTED",
      "AWAITING_RETURN",
      "RECEIVED",
      "SETTLEMENT_PENDING",
    ]);
    expect(params?.get("responsibleToMe")).toBe("true");
  });

  it("link 'Trả hàng cần điều chỉnh VAT' của Kế toán → vatAdjustment=true, không cờ của tôi", async () => {
    const { sent } = setup(FINANCE_PROFILE, "?vatAdjustment=true");
    await screen.findByRole("link", { name: "RMA-20261110-0001" });
    expect(sent().at(-1)?.get("vatAdjustment")).toBe("true");
    expect(sent().at(-1)?.get("responsibleToMe")).toBeNull();
  });
});

/** Thanh "Cấu hình / Đặt lại" chỉ hiện khi danh sách lệch mặc định (R6 B1) — ẩn hẳn hoặc nút bị khoá đều là "không có". */
function expectNoReset() {
  const reset = screen.queryByRole("button", { name: "Đặt lại" });
  if (reset) expect(reset).toBeDisabled();
}

describe("ReturnList — mặc định 'Khách của tôi' của hồ sơ không phải bộ lọc (BO1-4)", () => {
  it("Sale ở mặc định: rỗng là 'Chưa có yêu cầu trả hàng', không có Đặt lại, BE nhận responsibleToMe=true", async () => {
    const { sent } = setup(SALES_PROFILE, "", []);
    expect(await screen.findByText("Chưa có yêu cầu trả hàng")).toBeInTheDocument();
    expect(screen.queryByText("Không tìm thấy kết quả")).not.toBeInTheDocument();
    expectNoReset();
    expect(sent().at(-1)?.get("responsibleToMe")).toBe("true");
  });

  it("Sale tắt 'Khách của tôi': lệch mặc định nên hiện Đặt lại", async () => {
    const { sent } = setup(SALES_PROFILE);
    await screen.findByRole("link", { name: "RMA-20261110-0001" });
    expectNoReset();
    await toggleMine();
    await waitFor(() => expect(sent().at(-1)?.get("responsibleToMe")).toBeNull());
    expect(await screen.findByRole("button", { name: "Đặt lại" })).toBeEnabled();
  });

  it("Sale đang tắt (URL responsibleToMe=false), rỗng: 'Bỏ bộ lọc' → BE nhận lại responsibleToMe=true", async () => {
    const { sent } = setup(SALES_PROFILE, "?responsibleToMe=false", []);
    await userEvent.click(await screen.findByRole("button", { name: "Bỏ bộ lọc" }));
    await waitFor(() => expect(sent().at(-1)?.get("responsibleToMe")).toBe("true"));
    expect(await screen.findByText("Chưa có yêu cầu trả hàng")).toBeInTheDocument();
    expectNoReset();
  });

  it("Kế toán bật (URL): Đặt lại → tắt", async () => {
    const { sent } = setup(FINANCE_PROFILE, "?responsibleToMe=true");
    await screen.findByRole("link", { name: "RMA-20261110-0001" });
    await userEvent.click(await screen.findByRole("button", { name: "Đặt lại" }));
    await waitFor(() => expect(sent().at(-1)?.get("responsibleToMe")).toBeNull());
    expectNoReset();
  });
});
