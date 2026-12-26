import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { PAYMENT_INSTALLMENT_PERMISSIONS } from "@/constants/payment";
import { apiError, bePage } from "@/test/api-screen";

import { ReceivablesList } from "..";
import { reconciliationPeriodError } from "../components/DebtReconciliationAction";
import {
  ACCOUNTANT_GRANTS,
  PAGE_ONLY_GRANTS,
  mockPaymentApi,
  renderPaymentScreen,
} from "../__fixtures__/screen";

const saveFile = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api/file-download", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api/file-download")>()),
  saveFile,
}));

const nav = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => nav,
  useSearchParams: () => new URLSearchParams(),
}));

afterEach(() => {
  vi.restoreAllMocks();
  nav.push.mockReset();
  nav.replace.mockReset();
  localStorage.clear();
});

/** A row as `GET /reports/receivables` sends it (the code is the tax code; null fields left out). */
const anPhat = {
  customerId: "cust-9",
  customerName: "Công ty Bao Bì An Phát",
  customerCode: "0312345678",
  currency: "VND",
  receivable: 50_000_000,
  notYetDue: 0,
  overdue: 20_000_000,
  overdue1To30: 30_000_000,
  overdue31To60: 15_000_000,
  overdue61To90: 3_000_000,
  overdueOver90: 2_000_000,
  oldestDueDate: "2026-10-01",
  openItems: 3,
};
const report = (rows: unknown[]) => ({ asOf: "2026-11-23", rows: bePage(rows), totals: [] });

/** Cột "Hạn mức" ẩn sẵn cho bảng vừa màn 1440 — người xem tự bật. */
async function showCreditLimit() {
  await screen.findByRole("link", { name: /An Phát/ });
  await userEvent.click(screen.getByRole("button", { name: "Chọn cột hiển thị" }));
  await userEvent.click(screen.getByRole("option", { name: "Hạn mức" }));
  await userEvent.keyboard("{Escape}");
}

describe("Công nợ phải thu theo khách (BO-UX-37, R5-11)", () => {
  it("một dòng mỗi khách: còn nợ, quá hạn, hạn cũ nhất, tuổi nợ 5 nhóm; bấm khách → công nợ của khách", async () => {
    mockPaymentApi(ACCOUNTANT_GRANTS, { get: { "/reports/receivables": () => report([anPhat]) } });
    renderPaymentScreen(<ReceivablesList />);
    const link = await screen.findByRole("link", { name: /Công ty Bao Bì An Phát/ });
    expect(link).toHaveAttribute("href", "/admin/payment/receivables/cust-9");
    const row = link.closest("tr") as HTMLElement;
    expect(within(row).getByText(/50\.000\.000/)).toBeInTheDocument();
    expect(within(row).getByText(/20\.000\.000/)).toBeInTheDocument();
    expect(within(row).getByText(/30\.000\.000/)).toBeInTheDocument();
    expect(within(row).getByText(/15\.000\.000/)).toBeInTheDocument();
    // 61–90 và > 90 ngày là HAI cột riêng (không còn gộp thành 5.000.000)
    expect(within(row).getByText(/^3\.000\.000/)).toBeInTheDocument();
    expect(within(row).getByText(/^2\.000\.000/)).toBeInTheDocument();
    expect(within(row).queryByText(/^5\.000\.000/)).not.toBeInTheDocument();
    expect(within(row).getByText(/MST 0312345678/)).toBeInTheDocument();
    expect(row).toHaveAttribute("data-flagged", "true");
    await userEvent.click(within(row).getByText(/^30\.000\.000/));
    expect(nav.push).toHaveBeenCalledWith("/admin/payment/receivables/cust-9");
  });

  it("đợt thu khi ký quá hạn (signingOverdue): dòng thứ hai của ô 'Công nợ quá hạn', cột riêng ẩn sẵn, tự nó cũng đánh dấu dòng", async () => {
    // Không còn gì "quá hạn" theo nghĩa phải thu, chỉ còn đợt ký trễ: BE vẫn xếp khách này lên đầu.
    const binhMinh = {
      customerId: "cust-7",
      customerName: "Công ty Bình Minh",
      customerCode: "KH-007",
      receivable: 0,
      overdue: 0,
      signingOverdue: 12_000_000,
      openItems: 0,
    };
    mockPaymentApi(ACCOUNTANT_GRANTS, {
      get: { "/reports/receivables": () => report([binhMinh, anPhat]) },
    });
    renderPaymentScreen(<ReceivablesList />);
    const late = (await screen.findByRole("link", { name: /Công ty Bình Minh/ })).closest(
      "tr",
    ) as HTMLElement;
    // The figure itself stays 0 (a signing installment is no receivable); the line under it says what is late
    expect(within(late).getByText(/^Đợt ký: 12\.000\.000/)).toBeInTheDocument();
    const other = screen.getByRole("link", { name: /An Phát/ }).closest("tr") as HTMLElement;
    expect(within(other).queryByText(/^Đợt ký:/)).not.toBeInTheDocument();
    expect(screen.queryByRole("columnheader", { name: /Đợt ký quá hạn/ })).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Chọn cột hiển thị" }));
    await userEvent.click(await screen.findByRole("option", { name: "Đợt ký quá hạn" }));
    expect(await screen.findByRole("columnheader", { name: /Đợt ký quá hạn/ })).toBeInTheDocument();
    const row = (await screen.findByRole("link", { name: /Công ty Bình Minh/ })).closest(
      "tr",
    ) as HTMLElement;
    expect(within(row).getByText(/^12\.000\.000/)).toBeInTheDocument();
    expect(row).toHaveAttribute("data-flagged", "true");
    // Thiếu trường (BE cũ) → 0, không phải lỗi.
    const anPhatRow = screen.getByRole("link", { name: /An Phát/ }).closest("tr") as HTMLElement;
    expect(anPhatRow).toHaveAttribute("data-flagged", "true");
  });

  it("KT-25: khách chưa nợ gì mà còn hàng chưa giao → ô 'Công nợ phải thu' nói rõ khoản đó; khách đang nợ thì không", async () => {
    const quanTra = {
      customerId: "cust-8",
      customerName: "Quán trà Lá",
      receivable: 0,
      overdue: 0,
      exposure: 4_838_400,
    };
    mockPaymentApi(ACCOUNTANT_GRANTS, {
      get: {
        "/reports/receivables": () => report([quanTra, { ...anPhat, exposure: 60_000_000 }]),
      },
    });
    renderPaymentScreen(<ReceivablesList />);
    const row = (await screen.findByRole("link", { name: /Quán trà Lá/ })).closest(
      "tr",
    ) as HTMLElement;
    expect(within(row).getByText(/^Hàng chưa giao: 4\.838\.400/)).toBeInTheDocument();
    expect(screen.getAllByText(/^Hàng chưa giao:/)).toHaveLength(1);
  });

  it("không quá hạn, không đợt ký quá hạn → dòng không bị đánh dấu", async () => {
    mockPaymentApi(ACCOUNTANT_GRANTS, {
      get: {
        "/reports/receivables": () =>
          report([{ ...anPhat, overdue: 0, overdue1To30: 0, signingOverdue: 0 }]),
      },
    });
    renderPaymentScreen(<ReceivablesList />);
    const row = (await screen.findByRole("link", { name: /An Phát/ })).closest("tr") as HTMLElement;
    expect(row).not.toHaveAttribute("data-flagged", "true");
  });

  it("quyền là reporting-receivables, không phải payment-installments", async () => {
    // Xem được đợt thanh toán nhưng không có quyền báo cáo công nợ → trang bị chặn, không gọi API.
    const api = mockPaymentApi(Object.values(PAYMENT_INSTALLMENT_PERMISSIONS), {
      get: { "/reports/receivables": () => report([anPhat]) },
    });
    renderPaymentScreen(<ReceivablesList />);
    await waitFor(() => expect(api.get).toHaveBeenCalled());
    expect(screen.queryByRole("link", { name: /An Phát/ })).not.toBeInTheDocument();
    expect(api.get.mock.calls.some(([url]) => url === "/reports/receivables")).toBe(false);
  });

  it("mở được trang (VIEW_PAGE) mà thiếu READ → báo thiếu quyền, không gọi /reports/receivables", async () => {
    const api = mockPaymentApi(PAGE_ONLY_GRANTS, {
      get: { "/reports/receivables": () => report([anPhat]) },
    });
    renderPaymentScreen(<ReceivablesList />);
    expect(await screen.findByText(/chưa có quyền xem công nợ/)).toBeInTheDocument();
    expect(api.get.mock.calls.some(([url]) => url === "/reports/receivables")).toBe(false);
  });

  it("ô tìm gửi search= tới /reports/receivables", async () => {
    const api = mockPaymentApi(ACCOUNTANT_GRANTS, {
      get: { "/reports/receivables": () => report([anPhat]) },
    });
    renderPaymentScreen(<ReceivablesList />);
    await userEvent.type(
      await screen.findByRole("textbox", { name: /Tìm theo tên khách/ }),
      "an phat",
    );
    await waitFor(() => {
      const calls = api.get.mock.calls.filter(([url]) => url === "/reports/receivables");
      expect((calls.at(-1)?.[1] as { params: URLSearchParams }).params.get("search")).toBe(
        "an phat",
      );
    });
  });

  it("máy chủ cũ không có /reports/receivables (404) → chuyển sang danh sách đợt 'Đã đến mốc, còn nợ' (owing=true)", async () => {
    mockPaymentApi(ACCOUNTANT_GRANTS, {
      get: {
        "/reports/receivables": () => {
          throw apiError(404, "NOT_FOUND");
        },
      },
    });
    renderPaymentScreen(<ReceivablesList />);
    await waitFor(() =>
      expect(nav.replace).toHaveBeenCalledWith("/admin/payment/installments?owing=true"),
    );
  });
});

describe("Đối chiếu công nợ (BE feat/business-documents #6)", () => {
  it("reconciliationPeriodError: đủ ngày, đến ≥ từ, đến không sau hôm nay", () => {
    expect(reconciliationPeriodError("", "2026-11-20", "2026-11-23")).toMatch(/Chọn đủ/);
    expect(reconciliationPeriodError("2026-11-20", "2026-11-10", "2026-11-23")).toMatch(
      /Ngày đến phải/,
    );
    expect(reconciliationPeriodError("2026-11-01", "2026-11-24", "2026-11-23")).toMatch(
      /không sau hôm nay/,
    );
    expect(reconciliationPeriodError("2026-11-01", "2026-11-23", "2026-11-23")).toBeNull();
  });

  it("nút trên dòng khách mở hộp thoại chọn kỳ (không mở drill-down), tải biên bản theo customerId + kỳ", async () => {
    const pdf = new Blob(["%PDF"]);
    const api = mockPaymentApi(ACCOUNTANT_GRANTS, {
      get: { "/reports/receivables": () => report([anPhat]) },
    });
    const fallback = api.get.getMockImplementation();
    if (!fallback) throw new Error("mockPaymentApi chưa cài GET");
    api.get.mockImplementation(async (url, config) =>
      url.startsWith("/installments/debt-reconciliation?")
        ? { data: pdf, headers: {} }
        : fallback(url, config),
    );
    renderPaymentScreen(<ReceivablesList />);
    const row = (await screen.findByRole("link", { name: /Công ty Bao Bì An Phát/ })).closest(
      "tr",
    ) as HTMLElement;
    // bo-23: đối chiếu công nợ là một mục của "⋯" trên dòng khách (cột thao tác ghim phải)
    await userEvent.click(
      within(row).getByRole("button", { name: "Thao tác với Công ty Bao Bì An Phát" }),
    );
    await userEvent.click(await screen.findByRole("button", { name: /Đối chiếu công nợ/ }));
    const dialog = await screen.findByRole("dialog", { name: /đối chiếu/i });
    expect(nav.push).not.toHaveBeenCalled();
    expect(dialog).toHaveTextContent(/Công ty Bao Bì An Phát/);
    await userEvent.click(within(dialog).getByRole("button", { name: "Tải biên bản" }));
    await waitFor(() => expect(saveFile).toHaveBeenCalled());
    const url = String(
      api.get.mock.calls.find(([u]) => String(u).includes("debt-reconciliation"))?.[0],
    );
    expect(url).toMatch(
      /^\/installments\/debt-reconciliation\?customerId=cust-9&from=\d{4}-\d{2}-01&to=\d{4}-\d{2}-\d{2}$/,
    );
    expect(nav.push).not.toHaveBeenCalled();
  });

  it("vai không có payment-installments:READ không thấy nút", async () => {
    mockPaymentApi(
      ACCOUNTANT_GRANTS.filter((code) => code !== PAYMENT_INSTALLMENT_PERMISSIONS.read),
      { get: { "/reports/receivables": () => report([anPhat]) } },
    );
    renderPaymentScreen(<ReceivablesList />);
    const row = (await screen.findByRole("link", { name: /Công ty Bao Bì An Phát/ })).closest(
      "tr",
    ) as HTMLElement;
    await userEvent.click(
      within(row).getByRole("button", { name: "Thao tác với Công ty Bao Bì An Phát" }),
    );
    const menu = await screen.findByRole("dialog");
    expect(within(menu).getByRole("link", { name: "Xem các đợt còn nợ" })).toBeInTheDocument();
    expect(
      within(menu).queryByRole("button", { name: /Đối chiếu công nợ/ }),
    ).not.toBeInTheDocument();
  });
});

describe("bo-23: tổng, hạn mức, chú thích cột quá hạn, cột vừa màn hình", () => {
  it("dải tổng đọc `totals` của BE (mọi khách đang lọc), không cộng trang đang xem", async () => {
    mockPaymentApi(ACCOUNTANT_GRANTS, {
      get: {
        "/reports/receivables": () => ({
          ...report([anPhat]),
          totals: [
            {
              currency: "VND",
              customers: 26,
              receivable: 900_000_000,
              notYetDue: 0,
              overdue1To30: 100_000_000,
              overdue31To60: 200_000_000,
              overdue61To90: 10_000_000,
              overdueOver90: 5_000_000,
              overdue: 315_000_000,
              committedNotReached: 0,
              exposure: 900_000_000,
              signingOverdue: 7_000_000,
              signingUnpaid: 40_000_000,
              totalOwed: 940_000_000,
              overdueForCreditCheck: 322_000_000,
            },
          ],
        }),
      },
    });
    renderPaymentScreen(<ReceivablesList />);
    const totals = await screen.findByRole("region", { name: /Tổng các cột/ });
    expect(within(totals).getByText(/Tổng 26 khách/)).toBeInTheDocument();
    // Đúng bốn số: công nợ phải thu, quá hạn, trong hạn, trên 90 ngày; phần còn lại đọc ở cột của bảng
    expect(within(totals).queryByText("Công nợ và đợt ký")).not.toBeInTheDocument();
    expect(within(totals).getByText(/^900\.000\.000/)).toBeInTheDocument();
    expect(within(totals).getByText(/^315\.000\.000/)).toBeInTheDocument();
    // "> 90 ngày" (5 triệu) không gộp 61–90 (10 triệu) thành 15 triệu
    expect(within(totals).getByText("> 90 ngày")).toBeInTheDocument();
    expect(within(totals).getByText(/^5\.000\.000/)).toBeInTheDocument();
    expect(within(totals).queryByText(/^15\.000\.000/)).not.toBeInTheDocument();
    expect(within(totals).getByText("Trong hạn")).toBeInTheDocument();
    // The home page of the accountant counts late signing installments in: the difference is said here
    expect(within(totals).getByTitle("Công nợ quá hạn")).toHaveTextContent(
      /Chưa gồm đợt ký 7\.000\.000\s₫/,
    );
  });

  it("cột Hạn mức (ẩn sẵn, bật ở Chọn cột hiển thị): đã dùng / hạn mức bằng số gọn + % đã dùng; khách chưa có hạn mức → 'Chưa cấp'", async () => {
    mockPaymentApi(ACCOUNTANT_GRANTS, {
      get: {
        "/reports/receivables": () =>
          report([
            { ...anPhat, creditLimit: 40_000_000, exposure: 50_000_000, creditUsed: 50_000_000 },
            { ...anPhat, customerId: "cust-2", customerName: "Công ty Không Hạn Mức" },
          ]),
      },
    });
    renderPaymentScreen(<ReceivablesList />);
    await showCreditLimit();
    const row = (await screen.findByRole("link", { name: /An Phát/ })).closest("tr") as HTMLElement;
    // K3 (accounting plan 2.2): số tuyệt đối "đã dùng / hạn mức", % nhỏ giữ bên dưới
    expect(within(row).getByText("50 tr / 40 tr")).toBeInTheDocument();
    expect(within(row).getByText("Đã dùng 125%")).toHaveClass("text-danger");
    const none = screen.getByRole("link", { name: /Không Hạn Mức/ }).closest("tr") as HTMLElement;
    expect(within(none).getByText("Chưa cấp")).toBeInTheDocument();
  });

  it("K3: cột 'Công nợ và đợt ký' ngay sau 'Công nợ phải thu', mỗi cột tiền có chú thích ngắn ở header", async () => {
    mockPaymentApi(ACCOUNTANT_GRANTS, {
      get: {
        "/reports/receivables": () =>
          report([{ ...anPhat, signingUnpaid: 12_345_000, totalOwed: 62_345_000 }]),
      },
    });
    renderPaymentScreen(<ReceivablesList />);
    await showCreditLimit();
    const row = (await screen.findByRole("link", { name: /An Phát/ })).closest("tr") as HTMLElement;
    expect(within(row).getByText(/^62\.345\.000/)).toBeInTheDocument();
    const headers = screen.getAllByRole("columnheader").map((th) => th.textContent ?? "");
    const owed = headers.findIndex((text) => text.startsWith("Công nợ phải thu"));
    expect(headers[owed + 1]).toMatch(/^Công nợ và đợt ký/);
    for (const column of ["Công nợ phải thu", "Công nợ và đợt ký", "Công nợ quá hạn", "Hạn mức"])
      expect(screen.getByRole("button", { name: `Giải thích cột ${column}` })).toBeInTheDocument();
  });

  it("K3: người đã lưu cột trước khi có 'Công nợ và đợt ký' vẫn thấy cột mới; cột họ đã ẩn vẫn ẩn", async () => {
    // Bản lưu cũ (chưa có knownColumns): đã ẩn "Đợt ký quá hạn"
    localStorage.setItem(
      "stockflow:admin:payment:receivables:columns:v2",
      JSON.stringify({
        visibleColumns: [
          "customer",
          "owed",
          "overdue",
          "notYetDue",
          "d1to30",
          "d31to60",
          "d61to90",
          "over90",
          "creditLimit",
          "actions",
        ],
      }),
    );
    mockPaymentApi(ACCOUNTANT_GRANTS, {
      get: { "/reports/receivables": () => report([{ ...anPhat, totalOwed: 62_345_000 }]) },
    });
    renderPaymentScreen(<ReceivablesList />);
    await screen.findByRole("link", { name: /An Phát/ });
    const headers = screen.getAllByRole("columnheader").map((th) => th.textContent ?? "");
    expect(headers.some((text) => text.startsWith("Công nợ và đợt ký"))).toBe(true);
    expect(headers.some((text) => text.startsWith("Đợt ký quá hạn"))).toBe(false);
    localStorage.clear();
  });

  it("'Công nợ quá hạn' có chú thích ở header; 'Đợt ký quá hạn' / 'Hạn cũ nhất' / 'Số đợt' ẩn mặc định, thao tác ghim phải", async () => {
    mockPaymentApi(ACCOUNTANT_GRANTS, { get: { "/reports/receivables": () => report([anPhat]) } });
    renderPaymentScreen(<ReceivablesList />);
    await screen.findByRole("link", { name: /An Phát/ });
    expect(
      screen.getByRole("button", { name: "Giải thích cột Công nợ quá hạn" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("columnheader", { name: /Đợt ký quá hạn/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("columnheader", { name: /Hạn cũ nhất/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("columnheader", { name: /Số đợt/ })).not.toBeInTheDocument();
    for (const name of [/Trong hạn/, /1–30 ngày/, /31–60 ngày/, /61–90 ngày/, /> 90 ngày/])
      expect(screen.getByRole("columnheader", { name })).toBeInTheDocument();
    expect(screen.queryByRole("columnheader", { name: /> 60 ngày/ })).not.toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Thao tác" }).className).toContain("sticky");
  });
});
