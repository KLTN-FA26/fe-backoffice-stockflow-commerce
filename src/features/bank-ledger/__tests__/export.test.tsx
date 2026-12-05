import { cleanup, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { BANK_LEDGER_PERMISSIONS } from "@/constants/permissions";
import { ApiError } from "@/lib/api/error";
import { getFile, saveFile } from "@/lib/api/file-download";

import { BankLedgerView } from "../components/BankLedgerView";

import {
  ACCOUNTANT_LEDGER,
  LEDGER,
  LEDGER_PATH,
  mockLedgerApi,
  renderScreen,
} from "./ledger-fixtures";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/admin/payment/bank-ledger",
}));
vi.mock("@/lib/api/file-download", () => ({ getFile: vi.fn(), saveFile: vi.fn() }));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.mocked(getFile).mockReset();
  vi.mocked(saveFile).mockReset();
});

describe("Xuất Excel của sổ dòng tiền", () => {
  it("gửi đúng kỳ đang chọn tới /bank-ledger/export, lưu file BE trả về", async () => {
    const file = { blob: new Blob(["x"]), fileName: "so-dong-tien.xlsx" };
    vi.mocked(getFile).mockResolvedValue(file);
    mockLedgerApi(ACCOUNTANT_LEDGER, { get: { [LEDGER_PATH]: () => LEDGER } });
    renderScreen(<BankLedgerView />);
    await userEvent.click(await screen.findByRole("button", { name: "Xuất Excel" }));
    await waitFor(() => expect(saveFile).toHaveBeenCalled());
    expect(vi.mocked(saveFile).mock.calls[0]?.[0]).toBe(file);
    expect(vi.mocked(getFile).mock.calls[0]?.[0]).toBe(
      "/bank-ledger/export?from=2026-12-01&to=2026-12-05",
    );
  });

  it("xuất lỗi: báo ngay cạnh nút bằng chữ, không toast, không lưu file; thiếu quyền EXPORT thì không có nút", async () => {
    vi.mocked(getFile).mockRejectedValue(new ApiError(500, "INTERNAL", "boom"));
    mockLedgerApi(ACCOUNTANT_LEDGER, { get: { [LEDGER_PATH]: () => LEDGER } });
    renderScreen(<BankLedgerView />);
    await userEvent.click(await screen.findByRole("button", { name: "Xuất Excel" }));
    expect(
      await screen.findByText("Chưa xuất được file Excel. Vui lòng thử lại."),
    ).toBeInTheDocument();
    expect(saveFile).not.toHaveBeenCalled();
    cleanup();
    const withoutExport = ACCOUNTANT_LEDGER.filter(
      (code) => code !== BANK_LEDGER_PERMISSIONS.export,
    );
    mockLedgerApi(withoutExport, { get: { [LEDGER_PATH]: () => LEDGER } });
    renderScreen(<BankLedgerView />);
    await screen.findByRole("heading", { name: "Vietcombank" });
    expect(screen.queryByRole("button", { name: "Xuất Excel" })).toBeNull();
  });
});
