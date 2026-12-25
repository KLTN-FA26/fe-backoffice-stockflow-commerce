import { cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { BANK_TRANSACTION_ROUTES } from "@/constants/bank-transaction";
import { BANK_LEDGER_PERMISSIONS } from "@/constants/permissions";
import { ApiError } from "@/lib/api/error";
import { formatMoney } from "@/lib/format/money";

import { BankLedgerView } from "../components/BankLedgerView";

import {
  ACCOUNTANT_LEDGER,
  LEDGER,
  LEDGER_NO_OPENING,
  LEDGER_PATH,
  MANUAL_PATH,
  MANUAL_RECEIPT,
  OPENINGS_PATH,
  OPENING_DAY_PATH,
  OPENING_ENTRY,
  VIEW_AND_READ,
  mockLedgerApi,
  pageOf,
  renderScreen,
} from "./ledger-fixtures";

const nav = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => nav,
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/admin/payment/bank-ledger",
}));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  nav.push.mockReset();
});

/** Số tiền đúng như aria-label (có khoảng trắng không ngắt trước ₫). */
const money = (amount: number) => formatMoney(amount, "VND");
/** Số tiền như `getByText` so khớp (testing-library gộp mọi khoảng trắng thành một dấu cách). */
const plain = (amount: number) => money(amount).replace(/\s/g, " ");
const table = () => screen.getByRole("region", { name: /Từng giao dịch/ });
const bodyRows = () => within(table()).getAllByRole("row").slice(1);
const ledgerRoutes = (ledger: unknown = LEDGER) => ({ [LEDGER_PATH]: () => ledger });

async function open(grants = ACCOUNTANT_LEDGER, ledger: unknown = LEDGER, extra = {}) {
  const api = mockLedgerApi(grants, { get: { ...ledgerRoutes(ledger), ...extra } });
  renderScreen(<BankLedgerView />);
  await screen.findByRole("heading", { name: "Vietcombank" });
  return api;
}

describe("Sổ dòng tiền — số liệu", () => {
  it("gửi kỳ đang chọn lên BE; đầu sổ có ngân hàng + số tài khoản; bốn ô số rút gọn + số đầy đủ", async () => {
    const api = await open();
    expect(api.calls(LEDGER_PATH)).toEqual([{ from: "2026-12-01", to: "2026-12-05" }]);
    expect(screen.getByText("0071001234567")).toBeInTheDocument();
    const tiles = screen.getByRole("region", { name: "Số dư và tiền vào ra trong kỳ" });
    expect(within(tiles).getByText("1,2 tỷ")).toBeInTheDocument();
    expect(within(tiles).getByText(plain(1_204_500_000))).toBeInTheDocument();
    expect(within(tiles).getByText("73,1 triệu")).toBeInTheDocument();
    expect(within(tiles).getByText(plain(73_100_000))).toBeInTheDocument();
    expect(within(tiles).getByText("4,2 triệu")).toBeInTheDocument();
    expect(within(tiles).getByText(plain(1_273_400_000))).toBeInTheDocument();
    // không "tr" viết tắt
    expect(tiles.textContent).not.toMatch(/\btr\b/);
  });

  it("bảng: mỗi dòng đủ cột, Vào / Ra / Số dư là số đầy đủ, trạng thái bằng chữ của Giao dịch ngân hàng, mới nhất trước", async () => {
    await open();
    const rows = bodyRows();
    expect(rows).toHaveLength(5);
    const newest = within(rows[0]!);
    expect(newest.getByText("92704581")).toBeInTheDocument();
    expect(newest.getByText("CK KHONG NOI DUNG")).toBeInTheDocument();
    expect(newest.getByText("BIDV")).toBeInTheDocument();
    expect(newest.getByText("FT2633860001")).toBeInTheDocument();
    expect(newest.getByText(plain(1_000_000))).toBeInTheDocument();
    expect(newest.getByText(plain(1_273_400_000))).toBeInTheDocument();
    // Money out waits for a refund record, money in for a receipt
    expect(newest.getByText("Chưa khớp hoàn tiền")).toBeInTheDocument();
    expect(within(rows[4]!).getByText("Chờ xử lý")).toBeInTheDocument();
    const matched = within(rows[3]!);
    expect(matched.getByText("Đã lập phiếu thu")).toBeInTheDocument();
    expect(rows[3]).toHaveTextContent("Phiếu thu PT-1120");
    expect(matched.getByText("Thực phẩm Hương Việt")).toBeInTheDocument();
    expect(within(rows[1]!).getByText("Khớp hoàn tiền")).toBeInTheDocument();
    expect(rows[1]).toHaveTextContent("Hoàn tiền RF-20261203-002");
    expect(within(rows[2]!).getByText("Đã bỏ qua")).toBeInTheDocument();
  });

  it("bấm dòng (và ngày giờ) mở chi tiết giao dịch ngân hàng có sẵn", async () => {
    await open();
    await userEvent.click(within(bodyRows()[3]!).getByText("92704470"));
    expect(nav.push).toHaveBeenCalledWith(BANK_TRANSACTION_ROUTES.detail("bt-2"));
    const link = within(bodyRows()[0]!).getAllByRole("link")[0];
    expect(link).toHaveAttribute("href", BANK_TRANSACTION_ROUTES.detail("bt-5"));
  });

  it("kỳ không có giao dịch: 'Không có giao dịch trong kỳ này.' — không số 0 giả", async () => {
    await open(ACCOUNTANT_LEDGER, { ...LEDGER, rows: [], in: { amount: 0, count: 0 } });
    expect(await screen.findByText("Không có giao dịch trong kỳ này")).toBeInTheDocument();
  });

  it("lỗi tải: báo lỗi chuẩn + Thử lại (gọi lại BE), không hiện số", async () => {
    let calls = 0;
    mockLedgerApi(ACCOUNTANT_LEDGER, {
      get: {
        [LEDGER_PATH]: () => {
          calls += 1;
          if (calls === 1) throw new ApiError(500, "INTERNAL", "boom");
          return LEDGER;
        },
      },
    });
    renderScreen(<BankLedgerView />);
    expect(await screen.findByText("Không tải được số liệu.")).toBeInTheDocument();
    expect(screen.queryByText("0 ₫")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Thử lại" }));
    expect(await screen.findByRole("heading", { name: "Vietcombank" })).toBeInTheDocument();
    expect(calls).toBe(2);
  });
});

describe("ô số bấm được", () => {
  it("Tiền vào → bảng chỉ còn dòng tiền vào (số dòng = số giao dịch của ô); 'Tất cả' trả lại mọi dòng", async () => {
    await open();
    await userEvent.click(screen.getByRole("button", { name: `Tiền vào: ${money(73_100_000)}` }));
    await waitFor(() => expect(bodyRows()).toHaveLength(LEDGER.in.count));
    expect(bodyRows().every((row) => !within(row).queryByText(plain(1_000_000)))).toBe(true);
    expect(screen.queryByRole("button", { name: /^Xoá/ })).toBeNull();
    await userEvent.click(screen.getByRole("radio", { name: "Tất cả" }));
    await waitFor(() => expect(bodyRows()).toHaveLength(5));
  });

  it("Tiền ra → chỉ dòng tiền ra", async () => {
    await open();
    await userEvent.click(screen.getByRole("button", { name: `Tiền ra: ${money(4_200_000)}` }));
    await waitFor(() => expect(bodyRows()).toHaveLength(LEDGER.out.count));
    expect(screen.getByRole("radio", { name: "Tiền ra" })).toBeChecked();
  });

  it("Số dư đầu kỳ → ngăn nguồn: Kế toán nhập khi nào / ai / ghi chú, và khớp SePay", async () => {
    await open();
    await userEvent.click(
      screen.getByRole("button", { name: `Số dư đầu kỳ: ${money(1_204_500_000)}` }),
    );
    const panel = await screen.findByRole("dialog");
    expect(within(panel).getByText("Kế toán nhập cho ngày 01/12/2026")).toBeInTheDocument();
    expect(within(panel).getByText("Tạ Thị Hồng")).toBeInTheDocument();
    expect(within(panel).getByText("Sao kê 01/12")).toBeInTheDocument();
    expect(
      within(panel).getByText(`Khớp số dư SePay (${plain(1_204_500_000)})`),
    ).toBeInTheDocument();
  });

  it("Số dư đầu kỳ suy ra (DERIVED) và lệch SePay: nói nguồn suy ra và chênh bao nhiêu", async () => {
    const derived = {
      ...LEDGER,
      opening: {
        ...LEDGER.opening,
        source: "DERIVED",
        enteredOn: "2026-11-28",
        sepayBalance: 1_204_000_000,
      },
    };
    await open(ACCOUNTANT_LEDGER, derived);
    await userEvent.click(
      screen.getByRole("button", { name: `Số dư đầu kỳ: ${money(1_204_500_000)}` }),
    );
    const panel = await screen.findByRole("dialog");
    expect(
      within(panel).getByText(/cộng các giao dịch ngân hàng từ ngày đó đến đầu kỳ/),
    ).toBeInTheDocument();
    expect(
      within(panel).getByText(`Lệch: SePay báo ${plain(1_204_000_000)}, chênh ${plain(500_000)}`),
    ).toBeInTheDocument();
  });

  it("Số dư cuối kỳ → đầu kỳ + vào − ra với số thật và so SePay", async () => {
    await open();
    await userEvent.click(
      screen.getByRole("button", { name: `Số dư cuối kỳ: ${money(1_273_400_000)}` }),
    );
    const panel = await screen.findByRole("dialog");
    expect(within(panel).getByText(plain(73_100_000))).toBeInTheDocument();
    expect(within(panel).getByText(plain(4_200_000))).toBeInTheDocument();
    expect(
      within(panel).getByText(`Khớp số dư SePay (${plain(1_273_400_000)})`),
    ).toBeInTheDocument();
  });
});

describe("bốn ô đối chiếu", () => {
  it("đứng trên bảng giao dịch: sổ có khớp không đọc được mà không phải cuộn", async () => {
    await open();
    const checks = screen.getByRole("region", { name: "Đối chiếu" });
    expect(checks.compareDocumentPosition(table())).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it("ok = true hiện 'Khớp'; ô 4 hiện số phiếu và tổng tiền", async () => {
    await open();
    const checks = screen.getByRole("region", { name: "Đối chiếu" });
    expect(within(checks).getAllByText("Khớp")).toHaveLength(3);
    expect(within(checks).getByText(`2 phiếu · ${plain(15_000_000)}`)).toBeInTheDocument();
  });

  it("chưa nhập số dư đầu kỳ: ô 1 và 2 là 'Chưa đối chiếu được' (không ✓ / ✗); bấm ô 1 vẫn có vế vào − ra và lý do", async () => {
    await open(ACCOUNTANT_LEDGER, LEDGER_NO_OPENING);
    const checks = screen.getByRole("region", { name: "Đối chiếu" });
    expect(within(checks).getAllByText("Chưa đối chiếu được")).toHaveLength(2);
    expect(within(checks).getAllByText("Khớp")).toHaveLength(1);
    await userEvent.click(within(checks).getByRole("button", { name: /Cuối − đầu = vào − ra/ }));
    const panel = await screen.findByRole("dialog");
    expect(within(panel).getByText(plain(68_900_000))).toBeInTheDocument();
    expect(
      within(panel).getByText(/Chưa nhập số dư đầu kỳ nên chưa tính được/),
    ).toBeInTheDocument();
  });

  it("ô 3: ba phần + tổng bằng tiền vào; bấm một phần → bảng lọc tiền vào đúng trạng thái", async () => {
    await open();
    await userEvent.click(
      screen.getByRole("button", { name: /Vào = lập phiếu \+ chờ xử lý \+ bỏ qua/ }),
    );
    const panel = await screen.findByRole("dialog");
    expect(within(panel).getByText(plain(67_600_000))).toBeInTheDocument();
    await userEvent.click(within(panel).getByRole("button", { name: "Xem các dòng Chờ xử lý" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await waitFor(() => expect(bodyRows()).toHaveLength(1));
    expect(within(bodyRows()[0]!).getByText("92704433")).toBeInTheDocument();
  });

  it("ô 2 lệch SePay: hiện chênh lệch thật và liệt kê dòng hai bên báo số dư khác nhau", async () => {
    const rows = LEDGER.rows.map((row) =>
      row.id === "bt-2" || row.id === "bt-1"
        ? row
        : { ...row, sepayBalance: (row.balance ?? 0) + 700_000 },
    );
    const differ = {
      ...LEDGER,
      rows,
      checks: {
        ...LEDGER.checks,
        sepayBalance: { ok: false, closing: 1_273_400_000, sepay: 1_274_100_000 },
      },
    };
    await open(ACCOUNTANT_LEDGER, differ);
    const checks = screen.getByRole("region", { name: "Đối chiếu" });
    expect(within(checks).getByText(`Lệch ${plain(700_000)}`)).toBeInTheDocument();
    await userEvent.click(within(checks).getByRole("button", { name: /Số dư cuối = SePay/ }));
    const panel = await screen.findByRole("dialog");
    expect(within(panel).getAllByText(plain(1_274_100_000)).length).toBeGreaterThan(0);
    expect(within(panel).getAllByRole("row").length - 1).toBe(3);
  });

  it("ô 4 mở danh sách phiếu thu tay trong kỳ (GET manual-receipts đúng kỳ), mỗi phiếu là link", async () => {
    const api = await open(ACCOUNTANT_LEDGER, LEDGER, {
      [MANUAL_PATH]: () => pageOf([MANUAL_RECEIPT]),
    });
    await userEvent.click(screen.getByRole("button", { name: /Phiếu thu tay chưa có CK/ }));
    const panel = await screen.findByRole("dialog");
    expect(await within(panel).findByText("PT-1098")).toBeInTheDocument();
    expect(within(panel).getByText(plain(10_000_000))).toBeInTheDocument();
    expect(within(panel).getByRole("link", { name: "PT-1098" })).toHaveAttribute(
      "href",
      "/admin/payment/receipts/rc-9",
    );
    expect(api.calls(MANUAL_PATH)[0]).toMatchObject({
      from: "2026-12-01",
      to: "2026-12-05",
      page: "0",
    });
  });
});

describe("nhập số dư đầu kỳ", () => {
  const openingRoutes = (entries: unknown[] = []) => ({ [OPENINGS_PATH]: () => entries });

  it("chưa nhập số dư: ô ghi 'Chưa nhập', bấm mở hộp thoại; lưu gửi PUT ngày đầu kỳ, số đồng nguyên, ghi chú, version null", async () => {
    const api = mockLedgerApi(ACCOUNTANT_LEDGER, {
      get: { ...ledgerRoutes(LEDGER_NO_OPENING), ...openingRoutes() },
      put: { [OPENING_DAY_PATH("2026-12-01")]: () => OPENING_ENTRY },
    });
    renderScreen(<BankLedgerView />);
    await userEvent.click(await screen.findByRole("button", { name: "Số dư đầu kỳ: Chưa nhập" }));
    const dialog = await screen.findByRole("dialog");
    await userEvent.type(within(dialog).getByLabelText(/Số dư đầu ngày/), "1204500000");
    await userEvent.type(within(dialog).getByLabelText("Ghi chú"), "Sao kê 01/12");
    const save = within(dialog).getByRole("button", { name: "Lưu số dư" });
    await waitFor(() => expect(save).toBeEnabled());
    await userEvent.click(save);
    await waitFor(() =>
      expect(api.put).toHaveBeenCalledWith(OPENING_DAY_PATH("2026-12-01"), {
        balance: 1_204_500_000,
        note: "Sao kê 01/12",
        version: null,
      }),
    );
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    // lưu xong → tải lại sổ
    await waitFor(() => expect(api.calls(LEDGER_PATH).length).toBeGreaterThan(1));
  });

  it("ngày đã có số dư: điền sẵn số cũ và gửi đúng version đã thấy", async () => {
    const api = mockLedgerApi(ACCOUNTANT_LEDGER, {
      get: { ...ledgerRoutes(), ...openingRoutes([OPENING_ENTRY]) },
      put: { [OPENING_DAY_PATH("2026-12-01")]: () => OPENING_ENTRY },
    });
    renderScreen(<BankLedgerView />);
    await userEvent.click(await screen.findByRole("button", { name: "Nhập số dư đầu kỳ" }));
    const dialog = await screen.findByRole("dialog");
    expect(await within(dialog).findByDisplayValue("1.204.500.000")).toBeInTheDocument();
    expect(within(dialog).getByText(/Ngày này đã có số dư/)).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole("button", { name: "Lưu số dư" }));
    await waitFor(() =>
      expect(api.put).toHaveBeenCalledWith(OPENING_DAY_PATH("2026-12-01"), {
        balance: 1_204_500_000,
        note: "Sao kê 01/12",
        version: 3,
      }),
    );
  });

  it("409 người khác vừa nhập: tải lại im lặng (sổ + số dư), hộp thoại ở lại, báo rõ bằng chữ, lần lưu sau gửi version mới", async () => {
    let version = 3;
    const api = mockLedgerApi(ACCOUNTANT_LEDGER, {
      get: {
        ...ledgerRoutes(),
        [OPENINGS_PATH]: () => [{ ...OPENING_ENTRY, version, balance: 1_200_000_000 }],
      },
      put: {
        [OPENING_DAY_PATH("2026-12-01")]: (_params, body) => {
          if ((body as { version: number }).version === 3) {
            version = 4;
            throw new ApiError(409, "OPTIMISTIC_LOCK", "OPTIMISTIC_LOCK");
          }
          return OPENING_ENTRY;
        },
      },
    });
    renderScreen(<BankLedgerView />);
    await userEvent.click(await screen.findByRole("button", { name: "Nhập số dư đầu kỳ" }));
    const dialog = await screen.findByRole("dialog");
    await within(dialog).findByDisplayValue("1.200.000.000");
    const ledgerCallsBefore = api.calls(LEDGER_PATH).length;
    await userEvent.click(within(dialog).getByRole("button", { name: "Lưu số dư" }));
    expect(
      await within(dialog).findByText(
        /Người khác vừa nhập số dư của ngày này\. Đã tải lại số liệu mới/,
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    await waitFor(() => expect(api.calls(LEDGER_PATH).length).toBeGreaterThan(ledgerCallsBefore));
    await userEvent.click(within(dialog).getByRole("button", { name: "Lưu số dư" }));
    await waitFor(() => expect(api.put).toHaveBeenCalledTimes(2));
    expect(api.put.mock.calls[1]?.[1]).toMatchObject({ version: 4 });
  });

  it("thiếu quyền UPDATE: không có nút nhập; ô 'Chưa nhập' mở ngăn giải thích, không hộp thoại", async () => {
    const grants = ACCOUNTANT_LEDGER.filter((code) => code !== BANK_LEDGER_PERMISSIONS.update);
    mockLedgerApi(grants, { get: ledgerRoutes(LEDGER_NO_OPENING) });
    renderScreen(<BankLedgerView />);
    await userEvent.click(await screen.findByRole("button", { name: "Số dư đầu kỳ: Chưa nhập" }));
    const panel = await screen.findByRole("dialog");
    expect(
      within(panel).getByText(/Chưa nhập số dư đầu kỳ\. Nhập số dư theo sao kê/),
    ).toBeInTheDocument();
    expect(within(panel).queryByRole("button", { name: "Nhập số dư đầu kỳ" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Nhập số dư đầu kỳ" })).toBeNull();
  });
});

describe("phân quyền theo mã", () => {
  it("không có READ (chỉ VIEW_PAGE): không gọi BE, báo không có quyền đọc", async () => {
    const api = mockLedgerApi([BANK_LEDGER_PERMISSIONS.viewPage], { get: ledgerRoutes() });
    renderScreen(<BankLedgerView />);
    expect(
      await screen.findByText("Tài khoản của bạn chưa được cấp quyền đọc sổ dòng tiền."),
    ).toBeInTheDocument();
    expect(api.calls(LEDGER_PATH)).toHaveLength(0);
  });

  it("không có VIEW_PAGE: trang 403, không gọi BE", async () => {
    const api = mockLedgerApi([BANK_LEDGER_PERMISSIONS.read], { get: ledgerRoutes() });
    renderScreen(<BankLedgerView />);
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    // Mã quyền là chữ của máy — không hiện cho người dùng
    expect(screen.queryByText(/VIEW_PAGE/)).not.toBeInTheDocument();
    expect(api.calls(LEDGER_PATH)).toHaveLength(0);
  });

  it("chỉ đọc: không có 'Xuất Excel' và 'Nhập số dư đầu kỳ'", async () => {
    await open(VIEW_AND_READ);
    expect(screen.queryByRole("button", { name: "Xuất Excel" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Nhập số dư đầu kỳ" })).toBeNull();
  });

  it("tài khoản công ty chưa cấu hình: nói rõ, không có nút nhập số dư", async () => {
    mockLedgerApi(ACCOUNTANT_LEDGER, {
      get: ledgerRoutes({ ...LEDGER_NO_OPENING, account: { accountNumber: null, bankName: null } }),
    });
    renderScreen(<BankLedgerView />);
    expect(
      await screen.findByText("Chưa cấu hình tài khoản ngân hàng của công ty."),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Nhập số dư đầu kỳ" })).toBeNull();
  });
});

describe("việc của dòng còn chờ", () => {
  it("chỉ dòng TIỀN RA chưa khớp có mục trong menu ⋯; lý do bắt buộc, gửi tới /ignore của giao dịch", async () => {
    const api = mockLedgerApi(ACCOUNTANT_LEDGER, {
      get: ledgerRoutes(),
      post: { "/bank-transactions/bt-5/ignore": () => ({ id: "bt-5" }) },
    });
    renderScreen(<BankLedgerView />);
    await screen.findByRole("heading", { name: "Vietcombank" });
    // dòng tiền vào còn chờ (bt-1): gán ở trang giao dịch, không bỏ qua được từ sổ
    await userEvent.click(screen.getByRole("button", { name: "Thao tác với giao dịch 92704433" }));
    expect(screen.getByRole("link", { name: "Gán vào đợt" })).toHaveAttribute(
      "href",
      BANK_TRANSACTION_ROUTES.detail("bt-1"),
    );
    expect(screen.queryByRole("button", { name: "Bỏ qua" })).toBeNull();
    await userEvent.keyboard("{Escape}");
    await userEvent.click(screen.getByRole("button", { name: "Thao tác với giao dịch 92704581" }));
    expect(screen.queryByRole("link", { name: "Gán vào đợt" })).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Bỏ qua" }));
    const dialog = await screen.findByRole("dialog");
    const confirm = within(dialog).getByRole("button", { name: "Bỏ qua" });
    expect(confirm).toBeDisabled();
    await userEvent.type(within(dialog).getByRole("textbox"), "Phí ngân hàng");
    await userEvent.click(confirm);
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith("/bank-transactions/bt-5/ignore", {
        reason: "Phí ngân hàng",
      }),
    );
  });

  it("thiếu quyền UPDATE của giao dịch ngân hàng: không gán, không bỏ qua", async () => {
    const grants = ACCOUNTANT_LEDGER.filter(
      (code) => !code.startsWith("payment-bank-transactions:UPDATE"),
    );
    mockLedgerApi(grants, { get: ledgerRoutes() });
    renderScreen(<BankLedgerView />);
    await screen.findByRole("heading", { name: "Vietcombank" });
    await userEvent.click(screen.getByRole("button", { name: "Thao tác với giao dịch 92704581" }));
    expect(screen.queryByRole("button", { name: "Bỏ qua" })).toBeNull();
    await userEvent.keyboard("{Escape}");
    await userEvent.click(screen.getByRole("button", { name: "Thao tác với giao dịch 92704433" }));
    expect(screen.queryByRole("link", { name: "Gán vào đợt" })).toBeNull();
  });

  it("khách của giao dịch còn chờ là khách hệ thống đoán: có chữ 'gợi ý'; phiếu hoàn mở Hoàn tiền của đúng khách", async () => {
    const rows = LEDGER.rows.map((row) => {
      if (row.id === "bt-1") return { ...row, customerId: "c-7", customerName: "Lẩu Thái Phố" };
      if (row.id === "bt-4") return { ...row, customerId: "c-8", customerName: "Trà Sữa Mây" };
      return row;
    });
    await open(ACCOUNTANT_LEDGER, { ...LEDGER, rows });
    expect(bodyRows()[4]).toHaveTextContent("Lẩu Thái Phố · gợi ý");
    expect(bodyRows()[3]).not.toHaveTextContent("gợi ý");
    expect(within(bodyRows()[1]!).getByRole("link", { name: /RF-20261203-002/ })).toHaveAttribute(
      "href",
      "/admin/payment/refunds?customerId=c-8",
    );
  });
});
