/**
 * Hợp đồng P6 — hoá đơn theo sau lần Quản lý kho sửa kết quả giao (docs 21 §4.4, BR-19, TT-9; quyết định impl-giao-p6-q1):
 * căn cứ `DELIVERY_CORRECTED` "Sửa kết quả giao" (hệ thống lập, không bắt văn bản thoả thuận), chiều `direction` — điều chỉnh
 * tăng hiện số dương + thẻ "Điều chỉnh tăng", điều chỉnh giảm thẻ "Điều chỉnh giảm".
 */

import { screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ADJUSTMENT_DIRECTION_LABELS, CORRECTION_BASIS_LABELS } from "@/constants/labels-einvoice";

import {
  ACCOUNTANT_GRANTS,
  detailJson,
  listItemJson,
  mockEInvoiceApi,
  renderEInvoiceScreen,
} from "../__fixtures__/screen";
import { EInvoiceDetail } from "../components/EInvoiceDetail";
import { isSystemDrawn } from "../lifecycle";
import { einvoiceDtoSchema, einvoiceListItemDtoSchema } from "../schemas";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => "/admin/invoicing/einvoices/einv-1",
  useSearchParams: () => new URLSearchParams(),
}));

afterEach(() => vi.restoreAllMocks());

const get = (invoice: Record<string, unknown>, corrections: unknown[] = []) => ({
  "/einvoices/einv-1": () => invoice,
  "/einvoices/einv-1/provider-calls": () => [],
  "/einvoices/einv-1/error-notices": () => [],
  "/einvoices/einv-1/corrections": () => corrections,
});

describe("DTO: căn cứ DELIVERY_CORRECTED + chiều điều chỉnh", () => {
  it("đọc căn cứ mới và chiều; chiều lạ → UNKNOWN, vắng (BE cũ) → không có", () => {
    const invoice = einvoiceDtoSchema.parse(
      detailJson({
        type: "ADJUSTMENT",
        correctionBasis: "DELIVERY_CORRECTED",
        direction: "INCREASE",
      }),
    );
    expect(invoice.correctionBasis).toBe("DELIVERY_CORRECTED");
    expect(invoice.direction).toBe("INCREASE");
    expect(CORRECTION_BASIS_LABELS.DELIVERY_CORRECTED).toBe("Sửa kết quả giao");
    expect(einvoiceListItemDtoSchema.parse(listItemJson({ direction: "SIDEWAYS" })).direction).toBe(
      "UNKNOWN",
    );
    expect(einvoiceDtoSchema.parse(detailJson()).direction ?? null).toBeNull();
  });

  it("hệ thống lập (như DELIVERY_FAILED): không bắt văn bản thoả thuận, không huỷ nháp thường", () => {
    expect(isSystemDrawn({ correctionBasis: "DELIVERY_CORRECTED" })).toBe(true);
  });
});

describe("EInvoiceDetail — điều chỉnh do sửa kết quả giao", () => {
  it("điều chỉnh tăng: căn cứ 'Sửa kết quả giao', thẻ 'Điều chỉnh tăng', số lượng dương", async () => {
    mockEInvoiceApi(ACCOUNTANT_GRANTS, {
      get: get(
        detailJson({
          type: "ADJUSTMENT",
          originalEInvoiceId: "einv-0",
          correctionBasis: "DELIVERY_CORRECTED",
          correctionReason: "Số thùng nhận 98 → 100",
          direction: "INCREASE",
          lines: [
            {
              id: "line-1",
              lineNo: 1,
              kind: "GOODS",
              itemName: "Ly giấy 8oz in logo",
              unit: "Thùng",
              quantity: 2,
              unitsPerCarton: 1000,
              unitPrice: 780_000,
              taxRate: 8,
              amount: 1_560_000,
              taxAmount: 124_800,
            },
          ],
        }),
      ),
    });
    renderEInvoiceScreen(<EInvoiceDetail id="einv-1" />);
    expect(
      await screen.findByText(/Sửa kết quả giao — Số thùng nhận 98 → 100/),
    ).toBeInTheDocument();
    expect(screen.getByText(ADJUSTMENT_DIRECTION_LABELS.INCREASE)).toBeInTheDocument();
    const row = screen.getByRole("row", { name: /Ly giấy 8oz in logo/ });
    expect(within(row).getByText("2 Thùng")).toBeInTheDocument();
    expect(row.textContent).not.toMatch(/-2|−2/);
  });

  it("điều chỉnh giảm: thẻ 'Điều chỉnh giảm'", async () => {
    mockEInvoiceApi(ACCOUNTANT_GRANTS, {
      get: get(
        detailJson({
          type: "ADJUSTMENT",
          originalEInvoiceId: "einv-0",
          correctionBasis: "DELIVERY_CORRECTED",
          direction: "DECREASE",
        }),
      ),
    });
    renderEInvoiceScreen(<EInvoiceDetail id="einv-1" />);
    expect(await screen.findByText(ADJUSTMENT_DIRECTION_LABELS.DECREASE)).toBeInTheDocument();
    expect(screen.queryByText(ADJUSTMENT_DIRECTION_LABELS.INCREASE)).not.toBeInTheDocument();
  });
});
