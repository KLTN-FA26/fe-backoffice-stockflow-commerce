import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { Suspense, type ReactElement } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { PRODUCT_LIFECYCLE_LABELS, PRODUCT_STATUS, UI_LABELS } from "@/constants";
import { ApiError } from "@/lib/api/error";
import { useBreadcrumbLabelStore } from "@/lib/store/use-breadcrumb-labels";
import { renderWithProviders as renderBase } from "@/test/render";
import { clickRowAction, openRowMenu } from "@/test/ui-actions";

import type { Product } from "@/features/product";

const {
  useProductMock,
  discontinueMutateMock,
  publishMutateAsyncMock,
  unpublishMutateMock,
  deleteMutateMock,
  useOpenReferencesMock,
  pushMock,
  refetchMock,
  useVariantsMock,
} = vi.hoisted(() => ({
  useVariantsMock: vi.fn(),
  useProductMock: vi.fn(),
  discontinueMutateMock: vi.fn(),
  publishMutateAsyncMock: vi.fn(),
  unpublishMutateMock: vi.fn(),
  deleteMutateMock: vi.fn(),
  useOpenReferencesMock: vi.fn(),
  pushMock: vi.fn(),
  refetchMock: vi.fn(),
}));

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: pushMock }) }));

vi.mock("@/lib/auth/components/Can", () => ({
  useCan: () => true,
  usePermissionChecker: () => () => true,
}));

vi.mock("@/features/product", async () => {
  const actual = await vi.importActual<typeof import("@/features/product")>("@/features/product");
  return {
    ...actual,
    useProduct: useProductMock,
    useVariants: useVariantsMock,
    usePublishProduct: () => ({ isPending: false, mutateAsync: publishMutateAsyncMock }),
    useUnpublishProduct: () => ({ isPending: false, mutate: unpublishMutateMock }),
    useDiscontinueProduct: () => ({ isPending: false, mutate: discontinueMutateMock }),
    useDeleteProduct: () => ({ isPending: false, mutate: deleteMutateMock }),
    useOpenReferences: useOpenReferencesMock,
  };
});

vi.mock("./ProductHistory", () => ({ ProductHistory: () => <div>history</div> }));
vi.mock("./ProductAttributesSection", () => ({
  ProductAttributesSection: () => <div>attributes</div>,
}));

vi.mock("./variants/VariantsSection", () => ({ VariantsSection: () => <div>variants</div> }));
// Nút thêm / sinh trên tiêu đề mục Biến thể đọc trục qua React Query — test riêng ở VariantsSection.test.
vi.mock("./variants/VariantsActions", () => ({ VariantsActions: () => null }));
vi.mock("./variants/VariantMediaGallery", () => ({
  VariantMediaGallery: () => <div>gallery</div>,
}));

import { ProductDetail } from "./ProductDetail";

/** Trang chi tiết đọc tab đang mở từ URL (nuqs). */
const renderWithProviders = (ui: ReactElement) =>
  renderBase(<NuqsTestingAdapter hasMemory>{ui}</NuqsTestingAdapter>);

const product = (status: Product["status"], version = 3): Product => ({
  productId: "product-1",
  code: "PRD-1",
  name: "Ly giấy",
  type: "Standard",
  status,
  version,
  description: "",
  images: [],
  taxClass: "standard",
  brand: "Brand",
  createdAt: "2026-01-01T00:00:00Z",
  createdBy: "tester",
});

/** `React.use` đọc ngay một promise đã đánh dấu fulfilled — không treo ở Suspense trong test. */
const resolvedParams = Object.assign(Promise.resolve({ id: "product-1" }), {
  status: "fulfilled" as const,
  value: { id: "product-1" },
});

async function renderDetail() {
  // The detail reads the approver's name and refetches itself after a transition (React Query).
  renderWithProviders(
    <Suspense fallback={null}>
      <ProductDetail params={resolvedParams} />
    </Suspense>,
  );
  // Ngừng kinh doanh / Xoá (việc nguy hiểm) nằm trong menu "⋯" của header.
  await screen.findByRole("heading", { level: 1, name: "Ly giấy" });
}

const noReferences = {
  isLoading: false,
  isError: false,
  data: { references: [], truncated: false },
};

beforeEach(() => {
  vi.clearAllMocks();
  useVariantsMock.mockReturnValue({ data: [], isLoading: false, isSuccess: true });
  useOpenReferencesMock.mockReturnValue(noReferences);
  useProductMock.mockReturnValue({
    data: product(PRODUCT_STATUS.PUBLISHED),
    isLoading: false,
    refetch: refetchMock,
  });
});

describe("ProductDetail — ngừng kinh doanh cần lý do + version (BE DiscontinueProductRequest)", () => {
  it("mở hộp thoại hỏi lý do, gửi { id, reason, version } của lần đọc", async () => {
    const user = userEvent.setup();
    await renderDetail();
    await clickRowAction(user, "Ngừng kinh doanh");

    const dialog = await screen.findByRole("dialog", { name: "Ngừng kinh doanh sản phẩm?" });
    const confirm = within(dialog).getByRole("button", { name: "Ngừng kinh doanh" });
    expect(confirm).toBeDisabled(); // lý do bắt buộc
    expect(discontinueMutateMock).not.toHaveBeenCalled();

    await user.type(within(dialog).getByRole("textbox"), "  Ngừng sản xuất  ");
    await user.click(confirm);

    await waitFor(() =>
      expect(discontinueMutateMock).toHaveBeenCalledWith(
        { id: "product-1", reason: "Ngừng sản xuất", version: 3 },
        expect.any(Object),
      ),
    );
  });

  it("lý do tối đa 500 ký tự (chặn ở ô nhập)", async () => {
    const user = userEvent.setup();
    await renderDetail();
    await clickRowAction(user, "Ngừng kinh doanh");
    const dialog = await screen.findByRole("dialog", { name: "Ngừng kinh doanh sản phẩm?" });
    expect(within(dialog).getByRole("textbox")).toHaveAttribute("maxlength", "500");
  });

  // Tải lại sản phẩm khi 409 nằm ở mutation (withStaleRefetch, mutations.test.tsx).
  it("409 OPTIMISTIC_LOCK: báo người khác đã sửa trong hộp thoại", async () => {
    const user = userEvent.setup();
    discontinueMutateMock.mockImplementation(
      (_input: unknown, options: { onError: (error: unknown) => void }) =>
        options.onError(Object.assign(new Error("x"), { code: "OPTIMISTIC_LOCK" })),
    );
    await renderDetail();
    await clickRowAction(user, "Ngừng kinh doanh");
    const dialog = await screen.findByRole("dialog", { name: "Ngừng kinh doanh sản phẩm?" });
    await user.type(within(dialog).getByRole("textbox"), "Lý do");
    await user.click(within(dialog).getByRole("button", { name: "Ngừng kinh doanh" }));

    expect(await within(dialog).findByRole("alert")).toHaveTextContent(/người khác sửa/);
  });

  it("sản phẩm ngừng xuất bản (Unpublished) vẫn ngừng kinh doanh được và hiện nhãn Ngừng xuất bản", async () => {
    useProductMock.mockReturnValue({
      data: product(PRODUCT_STATUS.UNPUBLISHED),
      isLoading: false,
      refetch: refetchMock,
    });
    const user = userEvent.setup();
    await renderDetail();
    expect(screen.getAllByText("Ngừng xuất bản").length).toBeGreaterThan(0);
    const menu = await openRowMenu(user);
    expect(within(menu).getByRole("button", { name: "Ngừng kinh doanh" })).toBeEnabled();
  });
});

describe("ProductDetail — hộp thoại ngừng kinh doanh hiện chứng từ còn mở và cảnh báo sau khi ngừng", () => {
  it("liệt kê Đơn sản xuất / đơn bán còn mở tham chiếu SKU trong hộp thoại, trước khi xác nhận", async () => {
    useOpenReferencesMock.mockReturnValue({
      isLoading: false,
      isError: false,
      data: {
        references: [
          {
            kind: "PRODUCTION_ORDER_LINE",
            documentNumber: "PO-1",
            documentId: "p1",
            sku: "CUP-12OZ",
          },
          { kind: "SALES_ORDER_LINE", documentNumber: "ORD-9", documentId: "o9", sku: "CUP-16OZ" },
        ],
        truncated: false,
      },
    });
    const user = userEvent.setup();
    await renderDetail();
    await clickRowAction(user, "Ngừng kinh doanh");
    const dialog = await screen.findByRole("dialog", { name: "Ngừng kinh doanh sản phẩm?" });
    expect(within(dialog).getByText("PO-1")).toBeInTheDocument();
    expect(within(dialog).getByText("ORD-9")).toBeInTheDocument();
    expect(within(dialog).getByText(/Dòng Đơn sản xuất/)).toBeInTheDocument();
    expect(within(dialog).getByText(/Dòng đơn bán/)).toBeInTheDocument();
  });

  it("đang tải lại khi mở hộp thoại: không trình bày danh sách cũ (thẻ cột phải) như số liệu hiện tại", async () => {
    // Thẻ và hộp thoại dùng chung khoá: hộp thoại mở ra có thể thấy dữ liệu thẻ đã tải trong khi
    // đang lấy bản mới — phải nói đang kiểm tra, không đưa danh sách cũ trước nút xác nhận.
    useOpenReferencesMock.mockReturnValue({
      isLoading: false,
      isFetching: true,
      isError: false,
      data: {
        references: [
          { kind: "PRODUCTION_ORDER_LINE", documentNumber: "PO-OLD", documentId: "p", sku: "CUP" },
        ],
        truncated: false,
      },
    });
    const user = userEvent.setup();
    await renderDetail();
    await clickRowAction(user, "Ngừng kinh doanh");
    const dialog = await screen.findByRole("dialog", { name: "Ngừng kinh doanh sản phẩm?" });
    expect(within(dialog).getByText(/Đang kiểm tra chứng từ còn mở/)).toBeInTheDocument();
    expect(within(dialog).queryByText("PO-OLD")).not.toBeInTheDocument();
  });

  it("không tải được chứng từ vẫn ngừng kinh doanh được", async () => {
    useOpenReferencesMock.mockReturnValue({ isLoading: false, isError: true, data: undefined });
    const user = userEvent.setup();
    await renderDetail();
    await clickRowAction(user, "Ngừng kinh doanh");
    const dialog = await screen.findByRole("dialog", { name: "Ngừng kinh doanh sản phẩm?" });
    expect(
      within(dialog).getByText(/Không tải được danh sách chứng từ còn mở/),
    ).toBeInTheDocument();
    await user.type(within(dialog).getByRole("textbox"), "Lý do");
    expect(within(dialog).getByRole("button", { name: "Ngừng kinh doanh" })).toBeEnabled();
  });

  it("sau khi ngừng: cảnh báo hiện bằng tiếng Việt kèm chứng từ — không lộ mã OPEN_PRODUCTION_ORDER_LINES", async () => {
    discontinueMutateMock.mockImplementation(
      (_input: unknown, options: { onSuccess: (result: unknown) => void }) =>
        options.onSuccess({
          product: product(PRODUCT_STATUS.DISCONTINUED),
          warnings: ["OPEN_PRODUCTION_ORDER_LINES", "UNSHIPPED_ORDER_LINES"],
          openReferences: [
            {
              kind: "PRODUCTION_ORDER_LINE",
              documentNumber: "PO-7",
              documentId: "p7",
              sku: "CUP-12OZ",
            },
          ],
          openReferencesTruncated: true,
        }),
    );
    const user = userEvent.setup();
    await renderDetail();
    await clickRowAction(user, "Ngừng kinh doanh");
    const dialog = await screen.findByRole("dialog", { name: "Ngừng kinh doanh sản phẩm?" });
    await user.type(within(dialog).getByRole("textbox"), "Hết mẫu");
    await user.click(within(dialog).getByRole("button", { name: "Ngừng kinh doanh" }));

    const result = await screen.findByRole("dialog", { name: "Đã ngừng kinh doanh sản phẩm" });
    expect(within(result).getByText(/dòng Đơn sản xuất đang mở/i)).toBeInTheDocument();
    expect(within(result).getByText(/dòng đơn bán đã đặt chưa giao/i)).toBeInTheDocument();
    expect(within(result).getByText("PO-7")).toBeInTheDocument();
    expect(within(result).getByText(/Còn nhiều chứng từ nữa/)).toBeInTheDocument();
    expect(result).not.toHaveTextContent("OPEN_PRODUCTION_ORDER_LINES");
    expect(result).not.toHaveTextContent("UNSHIPPED_ORDER_LINES");
  });
});

// Docs 01 §5.1 (chốt lại 2026-12-04, vòng đời mới): Nháp → Đã xuất bản ⇄ Ngừng xuất bản; không có gửi duyệt / duyệt
// / tạm ngưng. Ngừng xuất bản cần lý do ≤ 500; xuất bản lại báo quy cách chưa về (không chặn).
describe("ProductDetail — xuất bản, ngừng xuất bản, xoá nháp", () => {
  it.each([
    ["tester", "tester"],
    ["system", "Hệ thống"],
  ])("says who created it as the account the server keeps: %s → %s", async (createdBy, shown) => {
    useProductMock.mockReturnValue({
      data: { ...product(PRODUCT_STATUS.PUBLISHED), createdBy },
      isLoading: false,
      isFetching: false,
      refetch: refetchMock,
    });
    await renderDetail();
    expect(await screen.findByText("Tài khoản tạo")).toBeInTheDocument();
    expect(screen.getByText(shown)).toBeInTheDocument();
  });

  it("Published: Ngừng xuất bản hỏi lý do (≤ 500) rồi gửi { id, reason }", async () => {
    const user = userEvent.setup();
    await renderDetail();
    await user.click(screen.getByRole("button", { name: "Ngừng xuất bản" }));
    const dialog = await screen.findByRole("dialog", { name: "Ngừng xuất bản sản phẩm?" });
    const confirm = within(dialog).getByRole("button", { name: "Ngừng xuất bản" });
    expect(confirm).toBeDisabled();
    expect(within(dialog).getByRole("textbox")).toHaveAttribute("maxlength", "500");
    await user.type(within(dialog).getByRole("textbox"), "  Đổi bao bì  ");
    await user.click(confirm);
    await waitFor(() =>
      expect(unpublishMutateMock).toHaveBeenCalledWith(
        { id: "product-1", reason: "Đổi bao bì" },
        expect.any(Object),
      ),
    );
  });

  it("Unpublished: hiện lý do ngừng; Xuất bản lại chạy thẳng và báo quy cách chưa về theo SKU", async () => {
    useProductMock.mockReturnValue({
      data: {
        ...product(PRODUCT_STATUS.UNPUBLISHED, 5),
        unpublishedAt: "2026-12-01T00:00:00Z",
        unpublishReason: "Đợi lô hàng mới",
      },
      isLoading: false,
      refetch: refetchMock,
    });
    useVariantsMock.mockReturnValue({
      data: [{ variantId: "v-1", sku: "PRD-1-12OZ", status: "UNPUBLISHED", publishedAt: null }],
      isLoading: false,
      isSuccess: true,
    });
    publishMutateAsyncMock.mockResolvedValue({ variantsLeftUnpublished: ["v-1"] });
    const user = userEvent.setup();
    await renderDetail();
    expect(screen.getByText("Đợi lô hàng mới")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Xuất bản lại" }));
    expect(publishMutateAsyncMock).toHaveBeenCalledWith("product-1");
    expect(
      await screen.findByText(PRODUCT_LIFECYCLE_LABELS.leftUnpublishedTitle),
    ).toBeInTheDocument();
    expect(screen.getByText(/PRD-1-12OZ/)).toBeInTheDocument();
    expect(screen.queryByText(/v-1/)).not.toBeInTheDocument();
  });

  it("Draft: xuất bản bị từ chối (thiếu thương hiệu) → báo nội dòng bằng tiếng Việt", async () => {
    useProductMock.mockReturnValue({
      data: product(PRODUCT_STATUS.DRAFT, 2),
      isLoading: false,
      refetch: refetchMock,
    });
    publishMutateAsyncMock.mockRejectedValue(
      new ApiError(409, "PRODUCT_BRAND_REQUIRED", "A brand is required"),
    );
    const user = userEvent.setup();
    await renderDetail();
    await user.click(screen.getByRole("button", { name: "Xuất bản" }));
    expect(await screen.findByText(/Chưa chọn Thương hiệu/)).toBeInTheDocument();
  });

  it("Discontinued: không còn nút chuyển trạng thái nào (terminal)", async () => {
    useProductMock.mockReturnValue({
      data: product(PRODUCT_STATUS.DISCONTINUED),
      isLoading: false,
      refetch: refetchMock,
    });
    await renderDetail();
    for (const name of ["Xuất bản", "Xuất bản lại", "Ngừng xuất bản"])
      expect(screen.queryByRole("button", { name })).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Thao tác khác với sản phẩm" }),
    ).not.toBeInTheDocument();
  });

  it("Draft: Xoá sản phẩm cần xác nhận, gửi { id, version } và về danh sách khi xong", async () => {
    useProductMock.mockReturnValue({
      data: product(PRODUCT_STATUS.DRAFT, 2),
      isLoading: false,
      refetch: refetchMock,
    });
    deleteMutateMock.mockImplementation((_input: unknown, options: { onSuccess: () => void }) =>
      options.onSuccess(),
    );
    const user = userEvent.setup();
    renderWithProviders(
      <Suspense fallback={null}>
        <ProductDetail params={resolvedParams} />
      </Suspense>,
    );
    await screen.findByRole("heading", { level: 1, name: "Ly giấy" });
    await clickRowAction(user, "Xoá sản phẩm");
    const dialog = await screen.findByRole("dialog", { name: "Xoá sản phẩm nháp?" });
    expect(deleteMutateMock).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole("button", { name: "Xoá sản phẩm" }));
    await waitFor(() =>
      expect(deleteMutateMock).toHaveBeenCalledWith(
        { id: "product-1", version: 2 },
        expect.any(Object),
      ),
    );
    expect(pushMock).toHaveBeenCalledWith("/admin/products");
  });

  it("xoá bị từ chối (PRODUCT_IN_USE) → báo trong hộp thoại bằng tiếng Việt, không điều hướng", async () => {
    useProductMock.mockReturnValue({
      data: product(PRODUCT_STATUS.DRAFT, 2),
      isLoading: false,
      refetch: refetchMock,
    });
    deleteMutateMock.mockImplementation(
      (_input: unknown, options: { onError: (error: unknown) => void }) =>
        options.onError(Object.assign(new Error("x"), { code: "PRODUCT_IN_USE" })),
    );
    const user = userEvent.setup();
    renderWithProviders(
      <Suspense fallback={null}>
        <ProductDetail params={resolvedParams} />
      </Suspense>,
    );
    await screen.findByRole("heading", { level: 1, name: "Ly giấy" });
    await clickRowAction(user, "Xoá sản phẩm");
    const dialog = await screen.findByRole("dialog", { name: "Xoá sản phẩm nháp?" });
    await user.click(within(dialog).getByRole("button", { name: "Xoá sản phẩm" }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(/không xoá được/);
    expect(pushMock).not.toHaveBeenCalled();
  });
});

describe("ProductDetail — mục Mô tả", () => {
  // Mô tả nằm thẳng trong khung hồ sơ khi vào trang (không phải bấm mới thấy).
  async function openDescription() {
    renderWithProviders(
      <Suspense fallback={null}>
        <ProductDetail params={resolvedParams} />
      </Suspense>,
    );
    expect(await screen.findByText("Mô tả")).toBeVisible();
  }

  it("mô tả rỗng (BE không trả / chuỗi trắng): hiện 'Chưa có mô tả', không để mục trống", async () => {
    useProductMock.mockReturnValue({
      data: { ...product(PRODUCT_STATUS.DRAFT), description: "  " },
      isLoading: false,
      refetch: refetchMock,
    });
    await openDescription();
    expect(await screen.findByText(`${UI_LABELS.product.description.empty}.`)).toBeInTheDocument();
  });

  it("có mô tả (HTML của Tiptap, ADR-0013): hiện có định dạng, bỏ thẻ ngoài danh sách cho phép", async () => {
    useProductMock.mockReturnValue({
      data: {
        ...product(PRODUCT_STATUS.DRAFT),
        description: "<p>Ly giấy <strong>2 lớp</strong></p><script>alert(1)</script>",
      },
      isLoading: false,
      refetch: refetchMock,
    });
    await openDescription();
    const bold = (await screen.findAllByText("2 lớp"))[0];
    expect(bold.tagName).toBe("STRONG");
    expect(bold.closest(".rich-text")?.querySelector("script")).toBeNull();
    expect(screen.queryByText(`${UI_LABELS.product.description.empty}.`)).not.toBeInTheDocument();
  });
});

describe("ProductDetail — tab Chứng từ còn mở", () => {
  const renderPage = () =>
    renderWithProviders(
      <Suspense fallback={null}>
        <ProductDetail params={resolvedParams} />
      </Suspense>,
    );

  it("đã xuất bản: tab luôn có (không cần mở hộp thoại ngừng kinh doanh)", async () => {
    renderPage();
    await userEvent
      .setup()
      .click(await screen.findByRole("tab", { name: UI_LABELS.product.openReferences.title }));
    expect(
      await screen.findByRole("region", { name: UI_LABELS.product.openReferences.title }),
    ).toBeInTheDocument();
    expect(screen.getByText(UI_LABELS.product.openReferences.empty)).toBeInTheDocument();
    expect(useOpenReferencesMock).toHaveBeenCalledWith("product-1", true, { cached: true });
  });

  it("nháp: không có tab", async () => {
    useProductMock.mockReturnValue({
      data: product(PRODUCT_STATUS.DRAFT),
      isLoading: false,
      refetch: refetchMock,
    });
    renderPage();
    await screen.findByRole("button", { name: "Xuất bản" });
    expect(screen.getByRole("tab", { name: "Lịch sử" })).toBeInTheDocument();
    expect(
      screen.queryByRole("tab", { name: UI_LABELS.product.openReferences.title }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("region", { name: UI_LABELS.product.openReferences.title }),
    ).not.toBeInTheDocument();
  });
});

describe("ProductDetail — breadcrumb và nhóm thuế", () => {
  it("breadcrumb hiện mã sản phẩm thay cho UUID trên URL; nhóm thuế nhãn tiếng Việt", async () => {
    useProductMock.mockReturnValue({
      data: { ...product(PRODUCT_STATUS.PUBLISHED), taxClass: "reduced" },
      isLoading: false,
      refetch: refetchMock,
    });
    renderWithProviders(
      <Suspense fallback={null}>
        <ProductDetail params={resolvedParams} />
      </Suspense>,
    );
    await screen.findByRole("heading", { level: 1, name: "Ly giấy" });
    expect(useBreadcrumbLabelStore.getState().labels["product-1"]).toBe("PRD-1");
    expect(screen.getByText("Giảm thuế")).toBeInTheDocument();
    expect(screen.queryByText("reduced")).not.toBeInTheDocument();
  });
});

describe("ProductDetail — lỗi tải: chỉ 404 mới là không tìm thấy (api-conventions §8)", () => {
  const renderError = (error: unknown) => {
    useProductMock.mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: true,
      error,
      refetch: refetchMock,
    });
    renderWithProviders(
      <Suspense fallback={null}>
        <ProductDetail params={resolvedParams} />
      </Suspense>,
    );
  };

  it("404 PRODUCT_NOT_FOUND: báo không tìm thấy, không có nút thử lại, không nhắc dữ liệu mock", async () => {
    renderError(new ApiError(404, "PRODUCT_NOT_FOUND", "Product not found"));
    expect(await screen.findByText(UI_LABELS.product.notFound.title)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: UI_LABELS.common.retry })).not.toBeInTheDocument();
    expect(screen.queryByText(/mock/)).not.toBeInTheDocument();
  });

  it("500: báo lỗi máy chủ + traceId, nút Thử lại gọi refetch", async () => {
    renderError(new ApiError(500, "INTERNAL", "boom", undefined, "trace-123"));
    expect(await screen.findByText(UI_LABELS.loadError.serverTitle)).toBeInTheDocument();
    expect(screen.queryByText(UI_LABELS.product.notFound.title)).not.toBeInTheDocument();
    expect(screen.getByText("trace-123")).toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole("button", { name: UI_LABELS.common.retry }));
    expect(refetchMock).toHaveBeenCalled();
  });

  it("mất mạng: báo không kết nối được máy chủ, không thành không tìm thấy", async () => {
    renderError(new ApiError(0, "NETWORK_ERROR", "Network"));
    expect(await screen.findByText(UI_LABELS.loadError.networkTitle)).toBeInTheDocument();
  });

  it("403: báo không có quyền, không có nút thử lại", async () => {
    renderError(new ApiError(403, "FORBIDDEN", "Forbidden"));
    expect(await screen.findByText(UI_LABELS.loadError.forbiddenTitle)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: UI_LABELS.common.retry })).not.toBeInTheDocument();
  });
});

// Sản phẩm lên trước, quy cách xuất bản sau, từng cái một (docs 01 §5.1, chốt lại 2026-12-04, vòng đời mới).
describe("ProductDetail — đã xuất bản mà chưa quy cách nào trên sàn: nhắc một dòng", () => {
  const notice = UI_LABELS.product.actionCard.noVariantOnStorefront;
  const variant = (status: string, publishedAt: string | null) => ({
    variantId: "v-1",
    sku: "PRD-1-12OZ",
    status,
    publishedAt,
  });

  it("đã xuất bản, chưa quy cách nào xuất bản: hiện lời nhắc", async () => {
    useVariantsMock.mockReturnValue({
      data: [variant("UNPUBLISHED", null)],
      isLoading: false,
      isSuccess: true,
    });
    await renderDetail();
    expect(screen.getByText(notice)).toBeInTheDocument();
  });

  it("có quy cách đã xuất bản: không nhắc", async () => {
    useVariantsMock.mockReturnValue({
      data: [variant("PUBLISHED", "2026-12-04T00:00:00Z")],
      isLoading: false,
      isSuccess: true,
    });
    await renderDetail();
    expect(screen.queryByText(notice)).not.toBeInTheDocument();
  });

  it("sản phẩm ngừng xuất bản: không nhắc", async () => {
    useProductMock.mockReturnValue({
      data: product(PRODUCT_STATUS.UNPUBLISHED),
      isLoading: false,
      refetch: refetchMock,
    });
    await renderDetail();
    expect(screen.queryByText(notice)).not.toBeInTheDocument();
  });
});

describe("ProductDetail — SKU khách đã chuyển sang trang quy cách", () => {
  it("link cũ ?tab=customerSkus mở tab đầu, không còn tab SKU khách", async () => {
    useProductMock.mockReturnValue({
      data: { ...product(PRODUCT_STATUS.PUBLISHED), type: "Customizable" },
      isLoading: false,
      refetch: refetchMock,
    });
    renderBase(
      <NuqsTestingAdapter searchParams="?tab=customerSkus">
        <Suspense fallback={null}>
          <ProductDetail params={resolvedParams} />
        </Suspense>
      </NuqsTestingAdapter>,
    );
    expect(await screen.findByText("attributes")).toBeInTheDocument();
    expect(screen.queryByRole("tab", { name: "SKU khách" })).not.toBeInTheDocument();
  });
});
