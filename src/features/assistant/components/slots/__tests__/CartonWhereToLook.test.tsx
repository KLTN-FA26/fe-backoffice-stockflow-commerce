import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ASSISTANT_API, ASSISTANT_PERMISSIONS } from "@/constants/assistant";

import { ApiError } from "@/lib/api/error";

import { cartonFixture } from "../../../__fixtures__/contract";
import { assistantCalls, mockAssistantApi, renderAssistant } from "../../../__fixtures__/render";
import { CartonWhereToLook } from "../CartonWhereToLook";

import type { PermissionCode } from "@/lib/auth/me-permissions";

afterEach(() => vi.restoreAllMocks());

const LPN = cartonFixture.lpn;
const URL = ASSISTANT_API.cartonInvestigation(LPN);
const TITLE = "Nên tìm ở đâu (trợ lý)";
const WAREHOUSE: PermissionCode[] = [ASSISTANT_PERMISSIONS.cartonInvestigation];

function setup(
  handler: () => unknown = () => cartonFixture,
  permissions: readonly PermissionCode[] = WAREHOUSE,
  flag = true,
) {
  const spy = mockAssistantApi(permissions, { get: { [URL]: handler } });
  renderAssistant(<CartonWhereToLook lpn={LPN} />, { flag });
  return spy;
}

describe("CartonWhereToLook (contract §3.2)", () => {
  it("chỗ nên tìm theo thứ tự: mã vị trí, nhãn lý do, chi tiết; không lặp lịch sử / việc mở", async () => {
    setup();
    const panel = await screen.findByRole("region", { name: TITLE });
    const items = await within(panel).findAllByRole("listitem");
    expect(items).toHaveLength(2);
    expect(items[0]).toHaveTextContent("HCM-A-01-02-03");
    expect(items[0]).toHaveTextContent("Vị trí ghi trên sổ");
    expect(items[1]).toHaveTextContent("Ô bên cạnh");
    expect(within(panel).queryByText("CC-20261201-0001")).not.toBeInTheDocument();
  });

  it("timelineWithheld BLIND_COUNT → dòng ghi chú", async () => {
    setup();
    expect(await screen.findByText("Một số dòng bị ẩn vì đang kiểm đếm mù")).toBeInTheDocument();
  });

  it("timelineWithheld vắng → không có dòng ghi chú; whereToLook rỗng → câu rỗng", async () => {
    setup(() => ({ ...cartonFixture, timelineWithheld: null, whereToLook: [] }));
    expect(
      await screen.findByText("Trợ lý chưa có gợi ý vị trí cho thùng này"),
    ).toBeInTheDocument();
    expect(screen.queryByText(/kiểm đếm mù/)).not.toBeInTheDocument();
  });

  it.each([
    [403, "OUT_OF_DATA_SCOPE", "Thùng này thuộc kho bạn không phụ trách."],
    [404, "STOCK_PACKAGE_NOT_FOUND", "Không tìm thấy thùng có mã này."],
  ])("%i %s → câu riêng, không ẩn", async (status, code, message) => {
    setup(() => {
      throw new ApiError(status, code, "x");
    });
    const panel = await screen.findByRole("region", { name: TITLE });
    expect(await within(panel).findByText(message)).toBeInTheDocument();
  });

  it("403 khác → khối tự ẩn", async () => {
    const { get } = setup(() => {
      throw new ApiError(403, "FORBIDDEN", "Access denied");
    });
    await waitFor(() => {
      expect(assistantCalls(get)).toBe(1);
      expect(screen.queryByLabelText("Đang tìm chỗ nên tìm")).not.toBeInTheDocument();
    });
    expect(screen.queryByRole("region", { name: TITLE })).not.toBeInTheDocument();
  });

  it("lỗi 5xx → câu báo + Thử lại", async () => {
    setup(() => {
      throw new ApiError(500, "INTERNAL_ERROR", "");
    });
    expect(await screen.findByRole("alert")).toHaveTextContent("Không tải được dữ liệu của trợ lý");
  });

  it.each<[string, PermissionCode[], number]>([
    ["Sale", ["sales-orders:READ"], 0],
    ["Kế toán", ["payment-bank-transactions:READ"], 0],
    ["Quản lý kho", WAREHOUSE, 1],
  ])("phân quyền: %s → %i lệnh gọi", async (_name, permissions, calls) => {
    const { get } = setup(() => cartonFixture, permissions);
    if (calls > 0) await screen.findByRole("region", { name: TITLE });
    else await waitFor(() => expect(get).toHaveBeenCalled());
    expect(assistantCalls(get)).toBe(calls);
  });

  it("cờ tắt: không render, không lệnh mạng", async () => {
    const { get } = setup(() => cartonFixture, WAREHOUSE, false);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(screen.queryByRole("region", { name: TITLE })).not.toBeInTheDocument();
    expect(assistantCalls(get)).toBe(0);
  });
});
