import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { PAYMENT_INSTALLMENT_PERMISSIONS } from "@/constants/payment";
import { addDays, todayIso } from "@/lib/date-range";
import { apiError, bePage } from "@/test/api-screen";

import { ReceivablesList } from "..";
import { reconciliationPeriodError } from "../components/DebtReconciliationAction";
import {
  ACCOUNTANT_GRANTS,
  PAGE_ONLY_GRANTS,
  installmentJson,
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
  notYetDue: 30_000_000,
  overdue: 20_000_000,
  overdue1To30: 10_000_000,
  overdue31To60: 5_000_000,
  overdue61To90: 3_000_000,
  overdueOver90: 2_000_000,
  oldestDueDate: "2026-10-01",
  openItems: 3,
};
const report = (rows: unknown[]) => ({ asOf: "2026-11-23", rows: bePage(rows), totals: [] });

/** The age groups and the credit figures are hidden until the reader asks for them. */
async function showColumns(...names: string[]) {
  await screen.findByRole("link", { name: /An Phát/ });
  await userEvent.click(screen.getByRole("button", { name: "Chọn cột hiển thị" }));
  for (const name of names) await userEvent.click(screen.getByRole("option", { name }));
  await userEvent.keyboard("{Escape}");
}
const showCreditLimit = () => showColumns("Hạn mức");
const rowOf = async (name: RegExp) =>
  (await screen.findByRole("link", { name })).closest("tr") as HTMLElement;

describe("Công nợ phải thu theo khách (BO-UX-37, R5-11)", () => {
  it("một dòng mỗi khách: tổng còn nợ, quá hạn, trễ lâu nhất, chưa đến hạn; bấm dòng → công nợ của khách", async () => {
    const oldest = addDays(todayIso(), -76);
    mockPaymentApi(ACCOUNTANT_GRANTS, {
      get: {
        "/reports/receivables": () => report([{ ...anPhat, oldestDueDate: oldest }]),
        "/installments": () => bePage([]),
      },
    });
    renderPaymentScreen(<ReceivablesList />);
    const link = await screen.findByRole("link", { name: /Công ty Bao Bì An Phát/ });
    expect(link).toHaveAttribute("href", "/admin/payment/receivables/cust-9");
    const row = link.closest("tr") as HTMLElement;
    expect(within(row).getByText(/^50\.000\.000/)).toBeInTheDocument();
    expect(within(row).getByText(/^20\.000\.000/)).toBeInTheDocument();
    expect(within(row).getByText("76 ngày")).toBeInTheDocument();
    expect(within(row).getByText(/^30\.000\.000/)).toBeInTheDocument();
    expect(within(row).getByText(/MST 0312345678/)).toBeInTheDocument();
    expect(row).toHaveAttribute("data-flagged", "true");
    expect(screen.getAllByRole("columnheader").map((th) => th.textContent)).toEqual([
      "Khách hàng",
      "Tổng còn nợ",
      "Quá hạn",
      "Trễ lâu nhất",
      "Chưa đến hạn",
      "Thao tác",
    ]);
    await userEvent.click(within(row).getByText(/^30\.000\.000/));
    expect(nav.push).toHaveBeenCalledWith("/admin/payment/receivables/cust-9");
  });

  it("cọc khi ký quá hạn được cộng vào 'Quá hạn' và gọi tên; số ngày trễ lấy từ chính đợt đó", async () => {
    // The report dates only what was delivered, so a customer late on signing alone has no oldest day in it
    const binhMinh = {
      customerId: "cust-7",
      customerName: "Công ty Bình Minh",
      customerCode: "KH-007",
      receivable: 0,
      overdue: 0,
      signingOverdue: 12_000_000,
      signingUnpaid: 15_000_000,
      totalOwed: 15_000_000,
      openItems: 0,
    };
    const api = mockPaymentApi(ACCOUNTANT_GRANTS, {
      get: {
        "/reports/receivables": () => report([binhMinh, anPhat]),
        "/installments": () =>
          bePage([
            installmentJson({
              customerId: "cust-7",
              milestone: "ON_SIGNING",
              dueDate: addDays(todayIso(), -9),
              overdue: true,
            }),
          ]),
      },
    });
    renderPaymentScreen(<ReceivablesList />);
    const late = await rowOf(/Công ty Bình Minh/);
    expect(within(late).getByText(/^15\.000\.000/)).toBeInTheDocument();
    expect(within(late).getByText(/^12\.000\.000/)).toBeInTheDocument();
    expect(within(late).getByText(/^Gồm 12\.000\.000\s₫ cọc khi ký$/)).toBeInTheDocument();
    // 15 − 12: a payment on signing whose day has not come
    expect(within(late).getByText(/^3\.000\.000/)).toBeInTheDocument();
    expect(await within(late).findByText("9 ngày")).toBeInTheDocument();
    expect(late).toHaveAttribute("data-flagged", "true");
    expect(within(await rowOf(/An Phát/)).queryByText(/cọc khi ký/)).not.toBeInTheDocument();
    const call = api.get.mock.calls.find(([url]) => url === "/installments");
    expect(Object.fromEntries((call?.[1] as { params: URLSearchParams }).params)).toMatchObject({
      owing: "true",
      overdue: "true",
      sort: "dueDate,asc",
      size: "200",
    });
  });

  it("KT-25: khách chưa nợ gì mà còn hàng chưa giao → ô tổng nói rõ khoản đó; khách đang nợ thì không", async () => {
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
    const row = await rowOf(/Quán trà Lá/);
    expect(within(row).getByText(/^Hàng chưa giao: 4\.838\.400/)).toBeInTheDocument();
    expect(screen.getAllByText(/^Hàng chưa giao:/)).toHaveLength(1);
  });

  it("'Chỉ khách quá hạn' gửi overdueOnly=true và về trang 1; tắt thì bỏ tham số", async () => {
    const api = mockPaymentApi(ACCOUNTANT_GRANTS, {
      get: { "/reports/receivables": () => report([anPhat]) },
    });
    renderPaymentScreen(<ReceivablesList />, "?page=2");
    const last = () =>
      (
        api.get.mock.calls.filter(([url]) => url === "/reports/receivables").at(-1)?.[1] as {
          params: URLSearchParams;
        }
      ).params;
    const toggle = await screen.findByRole("switch", { name: "Chỉ khách quá hạn" });
    await userEvent.click(toggle);
    await waitFor(() => expect(last().get("overdueOnly")).toBe("true"));
    expect(last().get("page")).toBe("0");
    await userEvent.click(toggle);
    await waitFor(() => expect(last().has("overdueOnly")).toBe(false));
  });

  it("không quá hạn, không đợt ký quá hạn → dòng không bị đánh dấu", async () => {
    mockPaymentApi(ACCOUNTANT_GRANTS, {
      get: {
        "/reports/receivables": () =>
          report([{ ...anPhat, notYetDue: 50_000_000, overdue: 0, signingOverdue: 0 }]),
      },
    });
    renderPaymentScreen(<ReceivablesList />);
    const row = (await screen.findByRole("link", { name: /An Phát/ })).closest("tr") as HTMLElement;
    expect(row).not.toHaveAttribute("data-flagged", "true");
    // The report still names its oldest due day, but nothing is late yet: no number of days
    expect(within(row).queryByText(/ngày$/)).not.toBeInTheDocument();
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

describe("bo-23: tổng, hạn mức, các cột bật thêm", () => {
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
    // The same three figures as the table, the last two adding up to the first
    expect(within(totals).getByText("Tổng còn nợ · 26 khách")).toBeInTheDocument();
    expect(within(totals).getByText(/^940\.000\.000/)).toBeInTheDocument();
    expect(within(totals).getByText(/^322\.000\.000/)).toBeInTheDocument();
    expect(within(totals).getByText(/^618\.000\.000/)).toBeInTheDocument();
    // The receivable as the accounts name it stays readable under the total
    expect(
      within(totals).getByText(/^Công nợ phải thu 900\.000\.000\s₫ · cọc khi ký 40\.000\.000\s₫$/),
    ).toBeInTheDocument();
    // "Trên 90 ngày" (5 triệu) không gộp 61–90 (10 triệu) thành 15 triệu
    expect(within(totals).getByText(/^Trên 90 ngày: 5\.000\.000/)).toBeInTheDocument();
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

  it("năm nhóm tuổi nợ và 'Công nợ phải thu' bật được ở Chọn cột hiển thị, mỗi nhóm một cột riêng", async () => {
    mockPaymentApi(ACCOUNTANT_GRANTS, {
      get: {
        "/reports/receivables": () =>
          report([{ ...anPhat, signingUnpaid: 12_345_000, totalOwed: 62_345_000 }]),
      },
    });
    renderPaymentScreen(<ReceivablesList />);
    await showColumns("Công nợ phải thu", "1–30 ngày", "31–60 ngày", "61–90 ngày", "> 90 ngày");
    const row = await rowOf(/An Phát/);
    for (const amount of [
      /^62\.345\.000/,
      /^50\.000\.000/,
      /^10\.000\.000/,
      /^5\.000\.000/,
      /^3\.000\.000/,
      /^2\.000\.000/,
    ])
      expect(within(row).getByText(amount)).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Thao tác" }).className).toContain("sticky");
  });

  it("bản lưu cột của bảng tám cột cũ không áp vào bảng mới", async () => {
    localStorage.setItem(
      "stockflow:admin:payment:receivables:columns:v2",
      JSON.stringify({ visibleColumns: ["customer", "owed", "overdue", "d1to30", "actions"] }),
    );
    mockPaymentApi(ACCOUNTANT_GRANTS, { get: { "/reports/receivables": () => report([anPhat]) } });
    renderPaymentScreen(<ReceivablesList />);
    await screen.findByRole("link", { name: /An Phát/ });
    expect(screen.getByRole("columnheader", { name: "Trễ lâu nhất" })).toBeInTheDocument();
    expect(screen.queryByRole("columnheader", { name: "1–30 ngày" })).not.toBeInTheDocument();
  });
});
