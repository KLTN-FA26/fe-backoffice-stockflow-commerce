/** Dữ liệu dạng BE (DesignDraftResponse / DesignArtifactResponse…) cho test màn duyệt thiết kế. */

import { screen, waitFor, within } from "@testing-library/react";
import { expect } from "vitest";

import type userEvent from "@testing-library/user-event";
import type { DesignArtifact } from "../types";

export const DESIGN_ID = "01a1f291-0000-7000-8000-000000000001";
export const CUSTOMER_ID = "0c000000-0000-7000-8000-000000000009";

/** Trường nullable đã bị BE bỏ khỏi JSON (Jackson non_null). */
export const PENDING_DESIGN = {
  id: DESIGN_ID,
  customerId: CUSTOMER_ID,
  productId: "0p000000-0000-7000-8000-000000000001",
  name: "Ly giấy Tết 2027",
  status: "PENDING_REVIEW",
  currentArtifactId: "0a000000-0000-7000-8000-000000000003",
  version: 7,
  productSlug: "ly-giay-12oz",
  sku: "CUP-12OZ-WHT",
  templateCode: "TPL-CUP-12OZ",
  reviewRequestedAt: "2026-11-18T03:00:00Z",
  updatedAt: "2026-11-18T03:00:00Z",
  previewArtifactId: "0a000000-0000-7000-8000-000000000003",
  previewUrl: "https://files.example.com/preview.png?sig=1",
  variantName: "12oz trắng",
  productName: "Ly giấy 12oz",
};

export const CUSTOMER = {
  customerId: CUSTOMER_ID,
  fullName: "Cửa hàng Trà Sen",
  email: "trasen@example.com",
};

function artifact(
  id: string,
  role: DesignArtifact["role"],
  storedAt: string,
  extra: Partial<DesignArtifact> = {},
) {
  return {
    artifactId: id,
    designId: DESIGN_ID,
    role,
    originalName: `${role.toLowerCase()}.${role === "CUSTOMER_PREVIEW" ? "png" : "pdf"}`,
    contentType: role === "CUSTOMER_PREVIEW" ? "image/png" : "application/pdf",
    sizeBytes: 1_048_576,
    storedAt,
    checksum: `sha-${id}`,
    ...extra,
  };
}

/** BE trả mới nhất trước; lần gửi trước còn trong danh sách. */
export const ARTIFACTS = [
  artifact("0a000000-0000-7000-8000-000000000003", "CUSTOMER_PREVIEW", "2026-11-18T02:59:00Z"),
  artifact("0a000000-0000-7000-8000-000000000004", "PRINT_READY", "2026-11-18T02:58:00Z"),
  artifact("0a000000-0000-7000-8000-000000000005", "TECHNICAL_SPEC", "2026-11-18T02:57:00Z"),
  artifact("0a000000-0000-7000-8000-000000000001", "CUSTOMER_PREVIEW", "2026-11-10T02:59:00Z"),
  artifact("0a000000-0000-7000-8000-000000000002", "PRINT_READY", "2026-11-10T02:58:00Z"),
];

/** Ảnh gốc và file nguồn: mặc định khách không tải lên gì. */
export const originalsRoutes = (
  designId: string,
  { assets = [], sources = [] }: { assets?: unknown[]; sources?: unknown[] } = {},
) => ({
  [`/designs/${designId}/assets`]: () => assets,
  [`/designs/${designId}/source-files`]: () => sources,
});

/** SKU riêng test gõ khi duyệt: SKU quy cách của `PENDING_DESIGN` + "-" + đuôi (kltn-docs 12 §4.5, chốt lại 2026-12-05). */
export const TYPED_SKU = "CUP-12OZ-WHT-TS01";

/** BE `GET /designs/{id}/customer-sku-check`: trả mã như sẽ lưu (bỏ khoảng trắng, in hoa). */
export const skuCheckRoute = (designId: string) => ({
  [`/designs/${designId}/customer-sku-check`]: (params: unknown) => ({
    sku: String((params as { sku: string }).sku)
      .trim()
      .toUpperCase(),
  }),
});

/**
 * `GET /designs/{id}/plate-options` of a new design (not a revision) of a method that keeps its plates: NEW is the one
 * kind offered (BE `PlateOptions.of(false, false, null)`).
 */
export const PLATE_OPTIONS_NEW = {
  method: { code: "OFFSET", plateReuse: "REUSABLE" },
  allowed: ["NEW"],
  refused: { REUSE_PARENT: "NOT_A_REVISION", PARTIAL: "NOT_A_REVISION", PER_RUN: "KEPT_METHOD" },
  unitPrice: 400000,
};

/** A revision whose parent SKU's set is in use: NEW, REUSE_PARENT and PARTIAL offered. */
export const PLATE_OPTIONS_REVISION = {
  method: { code: "OFFSET", plateReuse: "REUSABLE" },
  parent: {
    sku: "CUP-12OZ-WHT-OLD",
    plateSet: {
      id: "0s000000-0000-7000-8000-000000000001",
      status: "IN_USE",
      expired: false,
      holderName: "Xưởng Bình Dương",
      lastUsedOn: "2026-11-02",
      unitsPrinted: 12000,
      cost: 1500000,
    },
  },
  allowed: ["NEW", "REUSE_PARENT", "PARTIAL"],
  refused: { PER_RUN: "KEPT_METHOD" },
  unitPrice: 400000,
};

export const plateOptionsRoute = (designId: string, options: unknown = PLATE_OPTIONS_NEW) => ({
  [`/designs/${designId}/plate-options`]: () => options,
});

/** Waits for the plate choice of the (already chosen) kind in `scope`: the approve dialog, or one design's row. */
export const platesShown = (scope: HTMLElement) =>
  within(scope).findByRole("radiogroup", { name: /^Khuôn/ });

/** Gõ phần đuôi vào ô SKU riêng (đã điền sẵn `<SKU quy cách>-`) và chờ BE kiểm xong. */
export async function fillCustomerSku(
  user: ReturnType<typeof userEvent.setup>,
  dialog: HTMLElement,
  suffix = "TS01",
) {
  await user.type(within(dialog).getByLabelText("SKU riêng của khách"), suffix);
  // Mã hợp lệ thì ô hiện "Đang kiểm tra SKU…" ngay khi gõ xong; hết dòng đó (và không lỗi) = BE đã kiểm xong.
  await waitFor(
    () => {
      expect(within(dialog).queryByText("Đang kiểm tra SKU…")).not.toBeInTheDocument();
      expect(within(dialog).getByLabelText("SKU riêng của khách")).not.toHaveAttribute(
        "aria-invalid",
      );
    },
    { timeout: 2000 },
  );
  return screen;
}
