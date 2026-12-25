/**
 * Trang "Cần thu" (kế hoạch v2 FE-2): tải, rỗng 2 loại, lỗi, 403, truncated, cờ tắt, ≥ 3 bộ quyền, menu "⋯", hộp nháp
 * nhắc nợ (giọng, lỗi 409), lọc header không gọi lại API.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  ASSISTANT_API,
  ASSISTANT_PERMISSIONS,
  ASSISTANT_STORAGE_KEYS,
} from "@/constants/assistant";
import { COLLECTIONS_LABELS } from "@/constants/labels-assistant-lists";
import { ApiError } from "@/lib/api/error";

import { collectionsFixture, draftFixture } from "../../__fixtures__/contract";
import { assistantCalls, mockAssistantApi, renderAssistant } from "../../__fixtures__/render";
import {
  COLLECTION_COLUMN_ORDER,
  DEFAULT_COLLECTION_COLUMNS,
  REQUIRED_COLLECTION_COLUMNS,
} from "./collection-columns";
import { NAME_WIDTH } from "../list-cells";
import { CollectionsList } from "./CollectionsList";

import type { PermissionCode } from "@/lib/auth/me-permissions";
import type { RouteHandler } from "../../__fixtures__/render";

const P = ASSISTANT_PERMISSIONS;
const FIRST = collectionsFixture.items[0];
const SECOND = collectionsFixture.items[1];
const REMINDER_URL = ASSISTANT_API.reminderDraft(FIRST?.installmentId ?? "");

function setup({
  perms = [P.collections],
  list = () => collectionsFixture,
  reminder = () => ({ draft: draftFixture }),
  flag = true,
  searchParams = "",
}: {
  perms?: readonly PermissionCode[];
  list?: RouteHandler;
  reminder?: RouteHandler;
  flag?: boolean;
  searchParams?: string;
} = {}) {
  const spies = mockAssistantApi(perms, {
    get: { [ASSISTANT_API.collections]: list },
    post: { [REMINDER_URL]: reminder },
  });
  renderAssistant(<CollectionsList />, { flag, searchParams });
  return spies;
}

const listCalls = (get: ReturnType<typeof setup>["get"]) =>
  get.mock.calls.filter(([url]) => url === ASSISTANT_API.collections).length;

const rowOf = (text: string) => {
  const row = screen.getByText(text).closest("tr");
  if (!row) throw new Error(`không thấy dòng ${text}`);
  return row;
};

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

describe("CollectionsList — tải và hiển thị", () => {
  it("xếp theo ưu tiên (Cao trước), mã mono có link sang đợt, tiền VND, lý do là câu BE, khách vắng → —", async () => {
    // Bật mọi cột (cột "Vì sao" tắt mặc định từ vòng sửa 1) để kiểm đủ nội dung từng ô
    localStorage.setItem(
      ASSISTANT_STORAGE_KEYS.collectionsConfig,
      JSON.stringify({ visibleColumns: COLLECTION_COLUMN_ORDER }),
    );
    setup();
    const contract = await screen.findByRole("link", { name: "HD-20261101-000045-1" });
    expect(contract).toHaveAttribute("href", SECOND?.href);
    expect(screen.getByRole("heading", { level: 1, name: "Cần thu" })).toBeInTheDocument();
    const rows = screen.getAllByRole("row").slice(1);
    expect(rows[0]).toHaveTextContent("HD-20261101-000045-1");
    expect(rows[0]).toHaveTextContent("Cao");
    expect(rows[1]).toHaveTextContent("Trung bình");
    expect(rows[1]).toHaveTextContent(/50\.000\.000/);
    expect(rows[1]).toHaveTextContent("Quá hạn 12 ngày (hạn 20/11/2026)");
    expect(within(rowOf("HD-20261101-000045-1")).getAllByText("—").length).toBeGreaterThan(0);
  });

  it("truncated=true → ghi rõ đang hiện N/total", async () => {
    setup({ list: () => ({ ...collectionsFixture, total: 120, truncated: true }) });
    expect(await screen.findByText(/Đang hiện 2\/120/)).toBeInTheDocument();
  });

  it("BE trả rỗng → 'Chưa có đợt cần thu' (khác lọc không ra)", async () => {
    setup({ list: () => ({ items: [], total: 0, truncated: false }) });
    expect(await screen.findByText("Chưa có đợt cần thu")).toBeInTheDocument();
    expect(screen.queryByText("Không tìm thấy kết quả")).not.toBeInTheDocument();
  });

  it("lọc không ra → 'Không tìm thấy kết quả' + Bỏ bộ lọc đưa dòng trở lại", async () => {
    setup({ searchParams: "?q=khongcoai" });
    expect(await screen.findByText("Không tìm thấy kết quả")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Bỏ bộ lọc" }));
    expect(await screen.findByRole("link", { name: "HD-20261101-000045-1" })).toBeInTheDocument();
  });

  it("BE trả 403 → 'Bạn không có quyền'", async () => {
    setup({
      list: () => {
        throw new ApiError(403, "FORBIDDEN", "Forbidden");
      },
    });
    expect(await screen.findByText("Bạn không có quyền")).toBeInTheDocument();
  });

  it("lỗi máy chủ → thông báo lỗi kèm Thử lại", async () => {
    setup({
      list: () => {
        throw new ApiError(500, "INTERNAL_ERROR", "boom");
      },
    });
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Thử lại" })).toBeInTheDocument();
  });
});

describe("CollectionsList — cờ và quyền", () => {
  it("cờ tắt → không render gì, không lệnh mạng tới /assistant", async () => {
    const { get } = setup({ flag: false });
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(screen.queryByRole("heading")).not.toBeInTheDocument();
    expect(assistantCalls(get)).toBe(0);
  });

  it.each([
    [
      "Kế toán có payment-installments:READ",
      [P.collections, "payment-installments:VIEW_PAGE"],
      true,
    ],
    ["Sale chỉ có quyền chat trợ lý", [P.conversationsRead, P.chatDrafts], false],
    ["Kho có quyền thùng", [P.cartonInvestigation], false],
  ] as const)("%s → thấy bảng: %s", async (_name, perms, sees) => {
    const { get } = setup({ perms });
    if (sees) {
      expect(await screen.findByRole("table")).toBeInTheDocument();
    } else {
      expect(await screen.findByText("Không có quyền truy cập")).toBeInTheDocument();
      expect(assistantCalls(get)).toBe(0);
    }
  });
});

describe("CollectionsList — lọc trên header chạy phía FE", () => {
  it("gõ vào lọc cột Khách hàng: lọc dòng, không gọi lại API", async () => {
    const { get } = setup();
    await screen.findByRole("table");
    expect(listCalls(get)).toBe(1);
    await userEvent.click(screen.getByRole("button", { name: "Lọc Khách hàng" }));
    await userEvent.type(screen.getByLabelText("Lọc theo khách hàng…"), "minh phat");
    await waitFor(() =>
      expect(screen.queryByRole("link", { name: "HD-20261101-000045-1" })).not.toBeInTheDocument(),
    );
    expect(screen.getByRole("link", { name: "HD-20261117-000123-1" })).toBeInTheDocument();
    expect(listCalls(get)).toBe(1);
  });

  it("lọc ưu tiên từ URL (chọn nhiều)", async () => {
    setup({ searchParams: "?priority=HIGH" });
    expect(await screen.findByRole("link", { name: "HD-20261101-000045-1" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "HD-20261117-000123-1" })).not.toBeInTheDocument();
  });
});

describe("CollectionsList — menu ⋯ và nháp nhắc nợ", () => {
  const openMenu = async () => {
    await screen.findByRole("table");
    await userEvent.click(
      screen.getByRole("button", { name: "Thao tác cho HD-20261117-000123-1 Đợt 2" }),
    );
  };

  it("'Xem đợt' là link tới href của BE", async () => {
    setup();
    await openMenu();
    expect(screen.getByRole("link", { name: "Xem đợt" })).toHaveAttribute("href", FIRST?.href);
  });

  it("'Soạn nhắc nợ' → chọn giọng Dứt khoát, soạn gửi đúng tone, hiện nháp", async () => {
    const reminder = vi.fn(() => ({ draft: draftFixture }));
    const { post } = setup({ reminder });
    await openMenu();
    await userEvent.click(screen.getByRole("button", { name: "Soạn nhắc nợ" }));
    const dialog = await screen.findByRole("dialog");
    await userEvent.click(within(dialog).getByRole("radio", { name: "Dứt khoát" }));
    await userEvent.click(within(dialog).getByRole("button", { name: /Soạn nháp/ }));
    expect(await within(dialog).findByLabelText("Nội dung nháp")).toHaveValue(draftFixture.text);
    expect(post).toHaveBeenCalledWith(REMINDER_URL, { tone: "FIRM" });
    expect(within(dialog).queryByRole("button", { name: /gửi/i })).not.toBeInTheDocument();
  });

  it.each([
    ["INSTALLMENT_NOT_DUE_SOON", /chưa tới hạn trong 7 ngày/],
    ["INSTALLMENT_NOT_PAYABLE", /đã thu đủ hoặc đã huỷ/],
  ])("409 %s → câu riêng trong hộp", async (code, message) => {
    setup({
      reminder: () => {
        throw new ApiError(409, code, "conflict");
      },
    });
    await openMenu();
    await userEvent.click(screen.getByRole("button", { name: "Soạn nhắc nợ" }));
    const dialog = await screen.findByRole("dialog");
    await userEvent.click(within(dialog).getByRole("button", { name: /Soạn nháp/ }));
    expect(await within(dialog).findByText(message)).toBeInTheDocument();
  });

  it("503 ASSISTANT_UNAVAILABLE → khoá nút soạn", async () => {
    setup({
      reminder: () => {
        throw new ApiError(503, "ASSISTANT_UNAVAILABLE", "off");
      },
    });
    await openMenu();
    await userEvent.click(screen.getByRole("button", { name: "Soạn nhắc nợ" }));
    const dialog = await screen.findByRole("dialog");
    await userEvent.click(within(dialog).getByRole("button", { name: /Soạn nháp/ }));
    expect(await within(dialog).findByText(/Trợ lý đang tắt/)).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: /Soạn nháp/ })).toBeDisabled();
  });
});

describe("CollectionsList — cột mặc định vừa 1366px (vòng sửa 1, mục 1)", () => {
  const col = COLLECTIONS_LABELS.column;

  it("cột bắt buộc (còn phải thu, hạn, ngày quá hạn, ưu tiên) nằm trong bộ mặc định", () => {
    for (const required of REQUIRED_COLLECTION_COLUMNS)
      expect(DEFAULT_COLLECTION_COLUMNS).toContain(required);
    expect(DEFAULT_COLLECTION_COLUMNS).not.toContain("order");
    expect(DEFAULT_COLLECTION_COLUMNS).not.toContain("salesperson");
    expect(DEFAULT_COLLECTION_COLUMNS).not.toContain("why");
  });

  it("mặc định: header đúng bộ cột mặc định; mã đơn là dòng 2 của ô hợp đồng; khách cắt '…' kèm title", async () => {
    setup();
    await screen.findByRole("link", { name: "HD-20261101-000045-1" });
    const headers = screen.getAllByRole("columnheader").map((h) => h.textContent?.trim() ?? "");
    for (const label of [col.amountDue, col.dueDate, col.daysOverdue, col.priority])
      expect(headers.some((h) => h.includes(label))).toBe(true);
    for (const hidden of [col.order, col.salesperson, col.why])
      expect(headers.some((h) => h.startsWith(hidden))).toBe(false);
    const row = rowOf("HD-20261101-000045-1");
    expect(row).toHaveTextContent(SECOND?.orderNumber ?? "");
    const name = FIRST?.customer.name ?? "";
    expect(name).not.toBe("");
    const firstRow = rowOf(FIRST?.contractNumber ?? "");
    expect(within(firstRow).getByTitle(name)).toHaveClass("truncate");
  });

  it("bật lại cột Đơn hàng → mã đơn thành cột riêng, ô hợp đồng không lặp lại", async () => {
    localStorage.setItem(
      ASSISTANT_STORAGE_KEYS.collectionsConfig,
      JSON.stringify({ visibleColumns: [...DEFAULT_COLLECTION_COLUMNS, "order"] }),
    );
    setup();
    await screen.findByRole("link", { name: "HD-20261101-000045-1" });
    const row = rowOf("HD-20261101-000045-1");
    expect(within(row).getAllByText(SECOND?.orderNumber ?? "")).toHaveLength(1);
  });
});

describe("CollectionsList — tên / mã dài cỡ dữ liệu thật (vòng sửa 2)", () => {
  const LONG = "Công ty Cổ phần Thương mại Dịch vụ Bao Bì Minh Phát Sài Gòn";
  const LONG_LABEL = "Thanh toán sau giao hàng 30 ngày";

  it("khách / đợt dài: giới hạn rộng (NAME_WIDTH) + truncate + title; hợp đồng dài vẫn là link", async () => {
    const base = collectionsFixture.items[0];
    if (!base) throw new Error("fixture trống");
    setup({
      list: () => ({
        items: [
          {
            ...base,
            contractNumber: "HD-20261117-000123-1",
            customer: { ...base.customer, name: LONG },
            label: LONG_LABEL,
          },
        ],
        total: 1,
        truncated: false,
      }),
    });
    expect(await screen.findByRole("link", { name: "HD-20261117-000123-1" })).toBeInTheDocument();
    expect(screen.getByTitle(LONG)).toHaveClass("truncate", NAME_WIDTH.customer);
    expect(screen.getByTitle("Sau giao hàng 30 ngày")).toHaveClass(
      "truncate",
      NAME_WIDTH.installment,
    );
  });
});
