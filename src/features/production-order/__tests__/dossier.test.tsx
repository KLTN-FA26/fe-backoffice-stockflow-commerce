/**
 * Hồ sơ in của một dòng đơn sản xuất (FE-02 §B11, FE-01 §3.2 bước 11): thông tin in + mực, file với nút tải (đọc
 * lại để lấy link mới), cam kết quyền hình ảnh, cảnh báo file thiếu, lỗi kho file.
 */

import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { PRODUCTION_DISPATCH_PERMISSIONS } from "@/constants";
import { ApiError } from "@/lib/api/error";
import { mockProductionApi, renderProductionScreen } from "@/test/production-screen";

import { DossierDialog } from "../components/detail/DossierDialog";

afterEach(() => vi.restoreAllMocks());

const ORDER = "po-1";
const LINE = { id: "line-1", sku: "LY-GIAY-DEMO-12OZ-XANH" };
const URL_PATH = `/production-orders/${ORDER}/lines/${LINE.id}/dossier`;
const DOSSIER = {
  productionOrderId: ORDER,
  productionOrderCode: "SX-0012",
  lineId: LINE.id,
  sku: LINE.sku,
  designSnapshotId: "snap-1",
  printFileChecksum: "abc",
  print: {
    methodCode: "SCREEN",
    methodName: "In lụa",
    layout: "ONE_SIDE",
    colourCount: 2,
    plateCount: 2,
    inks: [{ hex: "#1B3A6B", name: "Xanh logo", ref: "PANTONE 534 C", spot: true }],
  },
  files: [
    {
      kind: "PRINT_READY",
      name: "print.pdf",
      contentType: "application/pdf",
      sizeBytes: 1,
      checksum: "x",
      url: "https://files/print-1",
      expiresAt: "2026-12-14T03:15:00Z",
    },
  ],
  imageRights: {
    terms: "IMAGE-RIGHTS/1",
    confirmedBy: "u",
    confirmedByName: "Nguyễn Văn An",
    confirmedAt: "2026-12-14T02:00:00Z",
  },
  missing: [{ kind: "SOURCE_FILE", name: "logo.ai", reason: "NOT_IN_STORAGE" }],
};

function open(get: () => unknown) {
  const spies = mockProductionApi([PRODUCTION_DISPATCH_PERMISSIONS.read], {
    get: { [URL_PATH]: get },
  });
  renderProductionScreen(<DossierDialog orderId={ORDER} line={LINE} onClose={() => undefined} />);
  return spies;
}

describe("Hồ sơ in", () => {
  it("hiện thông tin in, mực, file, cam kết quyền hình ảnh và cảnh báo file thiếu", async () => {
    open(() => DOSSIER);
    const dialog = await screen.findByRole("dialog");
    expect(await within(dialog).findByText("In lụa · Một mặt · 2 màu (2 bản)")).toBeInTheDocument();
    expect(within(dialog).getByText("Xanh logo")).toBeInTheDocument();
    expect(within(dialog).getByText("print.pdf")).toBeInTheDocument();
    expect(
      within(dialog).getByText(/Do Nguyễn Văn An cam kết lúc .* \(IMAGE-RIGHTS\/1\)\./),
    ).toBeInTheDocument();
    expect(within(dialog).getByText("Thiếu file: logo.ai")).toBeInTheDocument();
  });

  it("chưa có cam kết (bản duyệt trước khi ghi cam kết) → 'Chưa ghi nhận'", async () => {
    open(() => ({ ...DOSSIER, imageRights: null, missing: [] }));
    expect(await screen.findByText("Chưa ghi nhận")).toBeInTheDocument();
    expect(screen.queryByText(/Thiếu file/)).not.toBeInTheDocument();
  });

  it("Tải: đọc lại hồ sơ rồi mở link mới (link cũ có thể đã hết hạn)", async () => {
    let calls = 0;
    const openWindow = vi.spyOn(window, "open").mockImplementation(() => null);
    open(() => {
      calls += 1;
      return { ...DOSSIER, files: [{ ...DOSSIER.files[0], url: `https://files/print-${calls}` }] };
    });
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Tải print.pdf" }));
    await waitFor(() =>
      expect(openWindow).toHaveBeenCalledWith(
        "https://files/print-2",
        "_blank",
        "noopener,noreferrer",
      ),
    );
  });

  it("kho file mất kết nối (503 STORAGE_ERROR) → câu tiếng Việt, không lộ mã", async () => {
    open(() => {
      throw new ApiError(503, "STORAGE_ERROR", "Storage down");
    });
    expect(await screen.findByText("Không kết nối được kho file, thử lại.")).toBeInTheDocument();
  });
});
