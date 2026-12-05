/**
 * "Khách tôi phụ trách" trên danh sách hợp đồng (HOP-DONG-API-1 §E5, §C-Q Q-2, QUYET-DINH B4): mặc định TẮT cho
 * mọi hồ sơ, kể cả `sales` (WF02: mở ra thấy tất cả hợp đồng); `responsibleToMe` trên URL thắng mặc định; tham số URL trùng tên / giá trị tham số BE và đi nguyên sang BE (ô "Việc của bạn" mở màn này bằng link).
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { SALES_CONTRACT_PERMISSIONS } from "@/constants";
import { CONTRACT_ESIGN_PATHS as P } from "@/constants/contract-esign";
import { mockApi, renderScreen } from "@/test/api-screen";

import { ContractList } from "./ContractList";

import type { TestRole } from "@/test/api-screen";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

const EMPTY = {
  items: [],
  page: 0,
  size: 15,
  totalElements: 0,
  totalPages: 0,
  hasNext: false,
  hasPrevious: false,
};

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

/** Thống kê của BE: `GET /sales-contracts/summary` không nhận tham số — luôn là mọi hợp đồng của mọi khách. */
const SUMMARY = { byStatus: { DRAFT: 9 }, awaitingCompanySignature: 4, overdueToSign: 2 };

function setup(role: TestRole, search = "") {
  const params: URLSearchParams[] = [];
  const summaryQueries: unknown[] = [];
  mockApi(
    role,
    {
      get: {
        [P.list]: (query) => {
          if (query instanceof URLSearchParams) params.push(query);
          return EMPTY;
        },
        [P.summary]: (query) => {
          summaryQueries.push(query);
          return SUMMARY;
        },
        "/customers/sales-agents": () => [],
      },
    },
    { extra: [SALES_CONTRACT_PERMISSIONS.read] },
  );
  renderScreen(<ContractList />, role, search);
  return Object.assign(params, { summaryQueries });
}

/** Lọc của danh sách hợp đồng nằm trong bảng "Bộ lọc" (backoffice-erp-ui A4) — mở nếu chưa mở rồi trả về dòng lựa chọn. */
async function panelOption(name: string) {
  if (!screen.queryByRole("option", { name }))
    await userEvent.click(await screen.findByRole("button", { name: "Bộ lọc" }));
  return screen.findByRole("option", { name });
}
const tickOf = async (name: string) => within(await panelOption(name)).getByRole("checkbox");

describe("Hợp đồng — lọc 'Khách tôi phụ trách' theo hồ sơ công việc", () => {
  it("Sale (hồ sơ sales): mở lần đầu xem tất cả — không gửi responsibleToMe, ô chưa tick", async () => {
    const params = setup("SALES_STAFF");
    await waitFor(() => expect(params.length).toBeGreaterThan(0));
    expect(params.some((query) => query.has("responsibleToMe"))).toBe(false);
    expect(await tickOf("Khách tôi phụ trách")).not.toBeChecked();
  });

  it.each([
    ["Sales Manager (hồ sơ sales-lead)", "SALES_MANAGER"],
    ["Kế toán", "ACCOUNTANT"],
  ] as const)("%s: mặc định không lọc theo khách phụ trách", async (_name, role) => {
    const params = setup(role);
    await waitFor(() => expect(params.length).toBeGreaterThan(0));
    expect(params.some((query) => query.has("responsibleToMe"))).toBe(false);
  });

  it("Sale mở link ?responsibleToMe=true → URL thắng mặc định, gửi responsibleToMe=true", async () => {
    const params = setup("SALES_STAFF", "?responsibleToMe=true");
    await waitFor(() => expect(params.length).toBeGreaterThan(0));
    expect(params.every((query) => query.get("responsibleToMe") === "true")).toBe(true);
    expect(await tickOf("Khách tôi phụ trách")).toBeChecked();
  });

  it("link của ô 'Nháp bị trả lại' → gửi đúng status, termsReview, responsibleToMe cho BE; chip nói đúng giá trị", async () => {
    const params = setup(
      "SALES_MANAGER",
      "?status=DRAFT&termsReview=REJECTED&responsibleToMe=true",
    );
    await waitFor(() => expect(params.length).toBeGreaterThan(0));
    const sent = params[0];
    expect(sent?.getAll("status")).toEqual(["DRAFT"]);
    expect(sent?.get("termsReview")).toBe("REJECTED");
    expect(sent?.get("responsibleToMe")).toBe("true");
    expect((await screen.findAllByText(/Điều khoản bị từ chối/)).length).toBeGreaterThan(0);
  });

  it("Sale tick → gọi lại với responsibleToMe=true; bỏ tick → gọi lại không có cờ", async () => {
    const params = setup("SALES_STAFF");
    await waitFor(async () => expect(await tickOf("Khách tôi phụ trách")).not.toBeChecked());
    await userEvent.click(await panelOption("Khách tôi phụ trách"));
    await waitFor(() => expect(params.at(-1)?.get("responsibleToMe")).toBe("true"));
    expect(await tickOf("Khách tôi phụ trách")).toBeChecked();
    await userEvent.click(await panelOption("Khách tôi phụ trách"));
    await waitFor(() => expect(params.at(-1)?.has("responsibleToMe")).toBe(false));
    expect(await tickOf("Khách tôi phụ trách")).not.toBeChecked();
  });
});

/** Thanh "Cấu hình / Đặt lại" chỉ hiện khi danh sách lệch mặc định (R6 B1) — ẩn hẳn hoặc nút bị khoá đều là "không có". */
function expectNoReset() {
  const reset = screen.queryByRole("button", { name: "Đặt lại" });
  if (reset) expect(reset).toBeDisabled();
}

describe("Hợp đồng — mặc định 'Khách tôi phụ trách' của hồ sơ không phải bộ lọc (BO1-4)", () => {
  it("Sale mở lần đầu: rỗng là 'Chưa có hợp đồng', không có Đặt lại, không gửi cờ", async () => {
    const params = setup("SALES_STAFF");
    expect(await screen.findByText("Chưa có hợp đồng")).toBeInTheDocument();
    expect(screen.queryByText("Không tìm thấy kết quả")).not.toBeInTheDocument();
    expectNoReset();
    expect(params.at(-1)?.has("responsibleToMe")).toBe(false);
  });

  it("Sale tick: lệch mặc định nên hiện Đặt lại", async () => {
    const params = setup("SALES_STAFF");
    await waitFor(async () => expect(await tickOf("Khách tôi phụ trách")).not.toBeChecked());
    expectNoReset();
    await userEvent.click(await panelOption("Khách tôi phụ trách"));
    await waitFor(() => expect(params.at(-1)?.get("responsibleToMe")).toBe("true"));
    expect(await screen.findByRole("button", { name: "Đặt lại" })).toBeEnabled();
  });

  it("Sale đang bật (URL responsibleToMe=true): rỗng là 'Không tìm thấy kết quả'; 'Bỏ bộ lọc' → BE không nhận cờ", async () => {
    const params = setup("SALES_STAFF", "?responsibleToMe=true");
    await userEvent.click(await screen.findByRole("button", { name: "Bỏ bộ lọc" }));
    await waitFor(() => expect(params.at(-1)?.has("responsibleToMe")).toBe(false));
    expect(await screen.findByText("Chưa có hợp đồng")).toBeInTheDocument();
    expectNoReset();
  });

  it("Kế toán bật (URL): Đặt lại → tắt", async () => {
    const params = setup("ACCOUNTANT", "?responsibleToMe=true");
    await waitFor(() => expect(params.at(-1)?.get("responsibleToMe")).toBe("true"));
    await userEvent.click(await screen.findByRole("button", { name: "Đặt lại" }));
    await waitFor(() => expect(params.at(-1)?.has("responsibleToMe")).toBe(false));
    expectNoReset();
  });
});

/**
 * O3 (chạy thử BE1-BO1, HOP-DONG-API-1 §E2, QUYET-DINH B4): số cạnh danh sách phải cùng phạm vi với nó. BE không cho đếm
 * thống kê hợp đồng theo "Khách tôi phụ trách" (summary không nhận tham số), nên khi danh sách đang theo khách của tôi,
 * thống kê ghi rõ là số toàn công ty — không để Sale đọc nhầm thành số của mình.
 */
describe("Hợp đồng — thống kê nói rõ phạm vi khi danh sách theo 'Khách tôi phụ trách' (O3)", () => {
  async function openStats() {
    await userEvent.click(await screen.findByRole("button", { name: "Hiện thống kê" }));
    return screen.findByRole("region", { name: "Thống kê hợp đồng" });
  }

  it("Sale (đang lọc Khách tôi phụ trách qua URL): danh sách gửi responsibleToMe=true, thống kê ghi 'toàn công ty, mọi khách'", async () => {
    const params = setup("SALES_STAFF", "?responsibleToMe=true");
    const stats = await openStats();
    expect(await within(stats).findByText("9")).toBeInTheDocument();
    expect(within(stats).getByText("4")).toBeInTheDocument();
    expect(
      within(stats).getByText(
        "Số liệu toàn công ty, mọi khách — không theo lọc “Khách tôi phụ trách” của danh sách.",
      ),
    ).toBeInTheDocument();
    expect(params.at(-1)?.get("responsibleToMe")).toBe("true");
    // BE không có tham số phạm vi cho summary: không gửi gì (không bịa `responsibleToMe`)
    expect(params.summaryQueries.every((query) => query === undefined)).toBe(true);
  });

  it("Kế toán (mặc định mọi khách, không lọc): thống kê trùng phạm vi danh sách, không có chú thích", async () => {
    const params = setup("ACCOUNTANT");
    const stats = await openStats();
    expect(await within(stats).findByText("9")).toBeInTheDocument();
    expect(within(stats).queryByText(/Số liệu toàn công ty/)).not.toBeInTheDocument();
    expect(params.some((query) => query.has("responsibleToMe"))).toBe(false);
  });

  it("Kế toán lọc trạng thái: thống kê ghi rõ không theo bộ lọc của danh sách", async () => {
    setup("ACCOUNTANT", "?status=DRAFT");
    const stats = await openStats();
    expect(
      await within(stats).findByText("Số liệu toàn công ty — không theo bộ lọc của danh sách."),
    ).toBeInTheDocument();
  });
});
