/**
 * Câu tiếng Việt cho lỗi BE khi xuất bản sản phẩm và nhãn của vòng đời sản phẩm / quy cách (BE `ProductController`,
 * `CatalogManagementController`). Tách khỏi `labels.ts` cho gọn, như labels-taxonomy.
 */

/** Rẽ theo `errorCode` của BE (`ErrorCode.java`), không hiện câu tiếng Anh của server. */
export const PRODUCT_ERROR_MESSAGES = {
  // BE `Product.publish` (docs 01 §3, §5.1): 409 PRODUCT_BRAND_REQUIRED kèm fieldErrors[brandId] — xuất bản chỉ có ở
  // trang chi tiết (không có form) nên câu chỉ thẳng ô Thương hiệu ở màn Chỉnh sửa.
  brandRequired:
    "Chưa chọn Thương hiệu nên chưa xuất bản được — hãy Chỉnh sửa sản phẩm, chọn thương hiệu rồi xuất bản lại.",
  // BE `ProductPublicationAdapter.publish`: không có danh mục đang dùng gắn với sản phẩm.
  categoryRequired:
    "Chưa xuất bản được: sản phẩm cần một danh mục đang dùng — danh mục hiện tại chưa gán hoặc đã ngưng dùng.",
  // BE `Product.publish`: 409 PRODUCT_DETAILS_REQUIRED kèm fieldErrors[taxClass] (docs 01 §3)
  detailsRequired:
    "Chưa chọn Nhóm thuế nên chưa xuất bản được — hãy Chỉnh sửa sản phẩm, chọn nhóm thuế rồi xuất bản lại.",
} as const;

/**
 * Vòng đời sản phẩm và quy cách — docs 01 §5.1–5.2 (chốt lại 2026-12-04, vòng đời mới). Hộp thoại ngừng xuất bản
 * (lý do bắt buộc ≤ 500), thông báo sau khi xuất bản lại, nhãn thao tác từng quy cách.
 */
export const PRODUCT_LIFECYCLE_LABELS = {
  publish: "Xuất bản",
  republish: "Xuất bản lại",
  unpublish: "Ngừng xuất bản",
  discontinue: "Ngừng kinh doanh",
  delete: "Xoá sản phẩm",
  moreActions: "Thao tác khác với sản phẩm",
  unpublishDialog: {
    title: "Ngừng xuất bản sản phẩm?",
    description: (name: string) =>
      `${name} sẽ ẩn khỏi sàn; mọi quy cách đang xuất bản ngừng theo (do sản phẩm). Không nhận thiết kế, báo giá hay đơn mới qua SKU riêng của sản phẩm; đơn đang chạy vẫn đi tiếp. Xuất bản lại thì các quy cách đó tự về.`,
    reasonLabel: "Lý do ngừng xuất bản",
    confirm: "Ngừng xuất bản",
  },
  // BE `ProductPublicationResponse.variantsLeftUnpublished` — không chặn, chỉ báo (docs 01 §5.1, câu hỏi mở G19)
  leftUnpublished: (count: number, skus: readonly string[]) =>
    `Đã xuất bản lại, nhưng ${count} quy cách ngừng do sản phẩm chưa về được vì không còn ảnh riêng đã xuất bản${skus.length > 0 ? `: ${skus.join(", ")}` : ""}. Xuất bản ảnh rồi xuất bản từng quy cách.`,
  leftUnpublishedTitle: "Còn quy cách chưa xuất bản lại",
  variant: {
    publish: "Xuất bản",
    unpublish: "Ngừng xuất bản",
    obsolete: "Ngừng dùng",
    // Docs 01 §5.2: quy cách chỉ xuất bản khi sản phẩm đã xuất bản
    productNotPublished:
      "Sản phẩm chưa xuất bản — hãy xuất bản sản phẩm trước rồi mới xuất bản quy cách.",
    causeLabel: "Lý do ngừng",
    cause: { PRODUCT: "Do sản phẩm", OWN: "Tự thân" },
    unpublishTitle: "Ngừng xuất bản quy cách?",
    unpublishDescription: (sku: string) =>
      `${sku} ẩn khỏi sàn: không thiết kế mới, không sinh SKU riêng; SKU riêng vẽ trên quy cách này không báo giá / đặt đơn mới cho tới khi xuất bản lại. Đơn đang chạy vẫn đi tiếp.`,
    obsoleteTitle: "Ngừng dùng quy cách?",
    obsoleteDescription: (sku: string) =>
      `${sku} sẽ không bán và không nhận ảnh mới nữa. Không hoàn tác được.`,
  },
} as const;

/** Trang chi tiết + form sản phẩm — `UI_LABELS.product` trỏ về đây. */
export const PRODUCT_UI_LABELS = {
  pageTitle: "Sản phẩm",
  // Ô chọn thương hiệu / danh mục: giá trị hiện tại đã ngưng dùng (vẫn giữ, không mời chọn cái khác)
  inactiveOption: " (đã ngưng)",
  // Trang chi tiết tải lỗi — chỉ 404 mới là "không tìm thấy" (api-conventions §8)
  notFound: {
    title: "Không tìm thấy sản phẩm",
    description: "Sản phẩm không tồn tại hoặc đã bị xoá.",
  },
  forbiddenDescription: "Tài khoản của bạn chưa được cấp quyền xem sản phẩm này.",
  // Form sửa bị 409 OPTIMISTIC_LOCK (BE `Product.requireVersion`, `UpdateProductRequest.version`):
  // giữ nội dung đang nhập, lấy `version` mới và nêu ô người khác vừa đổi
  edit: {
    // Tên ô như nhãn trên form — dùng khi liệt kê ô bị đổi (mã sản phẩm bất biến nên không có)
    fields: {
      name: "Tên sản phẩm",
      brandId: "Thương hiệu",
      categoryId: "Danh mục",
      taxClass: "Nhóm thuế",
      shortDescription: "Mô tả ngắn",
      description: "Mô tả",
    },
    checking:
      "Sản phẩm vừa được người khác sửa — đang tải bản mới nhất để so với nội dung bạn nhập…",
    stale: (changed: readonly string[]) =>
      `Sản phẩm vừa được người khác sửa${
        changed.length > 0 ? ` (người khác đổi: ${changed.join(", ")})` : ""
      }. Nội dung bạn nhập vẫn giữ nguyên — kiểm tra lại rồi bấm "Lưu thay đổi" lần nữa để lưu bản của bạn${
        changed.length > 0 ? " (ghi đè các ô trên)" : ""
      }.`,
    reloadFailed:
      "Sản phẩm vừa được người khác sửa nhưng không tải được bản mới nhất. Hãy tải lại trang rồi thử lại.",
  },
  // Thẻ trạng thái + hành động ở cột phải (như thẻ hành động trang chi tiết NCC)
  actionCard: {
    edit: "Chỉnh sửa sản phẩm",
    noActions: "Bạn không có thao tác nào với sản phẩm ở trạng thái này.",
    draftOnly: "Chỉ sản phẩm Nháp mới sửa được thông tin chung.",
    pending: "Đang xử lý…",
    // Docs 01 §5.1 (chốt lại 2026-12-04): xuất bản sản phẩm không tự xuất bản quy cách Nháp — sản phẩm đã xuất bản mà
    // chưa có quy cách nào xuất bản thì sàn không hiện gì: nhắc một dòng, không chặn.
    noVariantOnStorefront: "Chưa có quy cách nào xuất bản — xuất bản từng quy cách để khách thấy.",
  },
  // Tên / mã BE trả cạnh id (issue #286) — hiện thay UUID, không tra danh sách chỉ để lấy tên
  names: {
    noCategory: "Chưa chọn danh mục",
    missing: "—",
    mediaUploadedBy: (name: string) => `Tải lên: ${name}`,
    mediaPublishedBy: (name: string) => `Xuất bản: ${name}`,
    // Dòng lịch sử của chính sản phẩm (không gắn biến thể / ảnh)
    historyProductRow: "Sản phẩm",
    // BE không trả `subjectSku` / `subjectLabel` cho đối tượng đã xoá — không hiện id thô
    historyDeletedSubject: "Đã xoá",
  },
  // BE chỉ trả các trường này khi UNPUBLISHED (ngừng xuất bản) / DISCONTINUED
  statusReason: {
    unpublishedAt: "Ngừng xuất bản từ",
    unpublishReason: "Lý do ngừng xuất bản",
    discontinuedAt: "Ngừng kinh doanh từ",
    discontinueReason: "Lý do ngừng kinh doanh",
  },
  // BE `TaxClass` (PR #71) → nhãn tiếng Việt
  taxClass: {
    STANDARD: "Tiêu chuẩn",
    REDUCED: "Giảm thuế",
    EXEMPT: "Miễn thuế",
  },
  // Mục Mô tả — BE có thể trả mô tả rỗng
  description: {
    title: "Mô tả",
    empty: "Chưa có mô tả",
  },
  // Dòng thời gian vòng đời ở cột phải
  lifecycle: {
    title: "Vòng đời sản phẩm",
    current: "Hiện tại",
  },
  // Chứng từ còn mở — BE `GET /products/{id}/open-references` (BR-PRD-005: chỉ cảnh báo, không chặn)
  openReferences: {
    title: "Chứng từ còn mở",
    hint: "Dòng Đơn sản xuất / đơn bán chưa xong có SKU của sản phẩm — ngừng xuất bản hay ngừng kinh doanh không huỷ các dòng này.",
    loading: "Đang kiểm tra chứng từ còn mở…",
    loadFailed: "Không tải được chứng từ còn mở.",
    empty: "Không còn chứng từ nào đang mở.",
  },
  // Form tạo: trục điền sẵn theo danh mục (BE `CategoryAttributeService`, spec D9 — chỉ là gợi ý) và
  // xác nhận số SKU trước khi tạo cả ma trận (BE PR #116: một giao dịch, tối đa 100 tổ hợp)
  create: {
    prefilled: (names: readonly string[]) =>
      `Danh mục gợi ý trục bắt buộc: ${names.join(", ")} — đã điền sẵn. Chọn giá trị cho từng trục, hoặc gỡ nếu sản phẩm không cần.`,
    quickAdd: "Trục gợi ý của danh mục:",
    confirmTitle: (count: number) => `Tạo sản phẩm và ${count} SKU?`,
    confirmDescription: (count: number) =>
      `Hệ thống tạo sản phẩm, trục và ${count} biến thể Nháp trong cùng một lần; biến thể đầu tiên là biến thể mặc định. Bị từ chối thì không có gì được tạo.`,
    confirm: "Tạo sản phẩm",
  },
  // Wizard tạo / sửa sản phẩm — cùng bố cục wizard PO / NCC (stepper, thanh dưới, bước rà soát)
  wizard: {
    process: "Quy trình",
    next: "Tiếp tục",
    create: "Tạo bản nháp",
    save: "Lưu thay đổi",
    saving: "Đang lưu...",
    stepIssuesTitle: "Cần xử lý trước khi tiếp tục",
    // Ô của bước rà soát chưa có trong `edit.fields` (mã bất biến khi sửa nên không ở đó)
    fields: {
      productCode: "Mã sản phẩm",
      name: "Tên",
    },
  },
  // Ô chọn trục biến thể (dialog "Trục biến thể" + form tạo) — lý do khoá hiện thành chữ, không chỉ
  // `title` trên nút bị vô hiệu (trình duyệt không hiện). Luật: BE `ProductAttributeSet.replaceAxes`.
  axes: {
    description:
      "Mỗi trục là một thuộc tính (màu, cỡ…) và các giá trị sản phẩm có. Thứ tự trục là thứ tự trong tên và SKU của biến thể.",
    // `requireDraft` → 409 PRODUCT_AXES_LOCKED
    lockNotDraft:
      "Bộ trục đã khoá vì sản phẩm không còn ở trạng thái Nháp: không thêm, gỡ trục được — chỉ thêm được giá trị mới cho trục hiện có.",
    // `valueIdsUsedByVariants` không rỗng → 409 PRODUCT_AXES_LOCKED khi thêm trục
    lockOptionUsed:
      "Không thêm trục mới được vì đã có biến thể dùng giá trị của trục — trục mới sẽ làm các biến thể đó thiếu giá trị. Vẫn gỡ được trục chưa có biến thể dùng và thêm giá trị mới cho trục hiện có.",
    // Gỡ trục / bỏ giá trị đang có biến thể mang → 409 ATTRIBUTE_IN_USE
    axisInUse:
      "Có biến thể đang dùng giá trị của trục này — không gỡ được trục và không bỏ chọn được các giá trị đó.",
    noCandidates:
      "Không còn thuộc tính kiểu Chọn một / Màu sắc nào để thêm làm trục — đã dùng hết, đã ngưng dùng, hoặc đang là thuộc tính mô tả của sản phẩm.",
    manageAttributes: "Tạo hoặc bật lại thuộc tính ở trang Thuộc tính (mở tab mới)",
  },
  // Mục Biến thể — nút trên dòng tiêu đề mục
  variants: {
    /** Trang chi tiết một biến thể (`/products/<id>/variants/<variantId>`). */
    detail: {
      general: "Thông tin chung",
      description: "Mô tả biến thể",
      descriptiveValues: "Thông số mô tả",
      media: "Hình ảnh",
      productLink: (code: string) => `Sản phẩm ${code}`,
      notFoundTitle: "Không tìm thấy biến thể",
      notFoundDescription: "Biến thể này không còn thuộc sản phẩm hoặc đã bị xoá.",
      backToProduct: "Về trang sản phẩm",
    },
    generate: "Sinh tổ hợp biến thể",
    add: "Thêm biến thể",
    // Panel biến thể khi sản phẩm không nhận thay đổi (BE `Product.acceptsChanges` / requireChangeable)
    lockedHint: "Sản phẩm đã ngừng kinh doanh nên không sửa được biến thể và ảnh.",
    // Link ở panel biến thể tới trang cấu hình in (chỉ sản phẩm tuỳ chỉnh)
    printConfigLink: "Cấu hình in",
    // SKU riêng của khách (docs 01 §1, §4.8): sinh khi thiết kế được duyệt, không phải quy cách
    customerSku: "SKU riêng của khách",
    customerSkuHint:
      "SKU riêng của một khách, sinh tự động khi thiết kế của khách được duyệt — không có cấu hình in riêng (cấu hình in thuộc quy cách gốc).",
    customerSkuCount: "Trong đó SKU riêng của khách",
    // Docs 01 §5.1 (chốt lại 2026-12-04): SKU ACTIVE nhưng cha chưa xuất bản thì không bán được
    customerSkuUnsellableProduct: "Không bán được: sản phẩm chưa xuất bản",
    customerSkuUnsellableVariant: "Không bán được: quy cách gốc chưa xuất bản",
    // BE #490 (Q9): cờ xoay thùng thuộc quy cách gốc, áp cho mọi SKU riêng vẽ trên nó
    rotatable: "Cho phép xoay",
    rotatableHint:
      "Thùng của quy cách này được xoay khi xếp xe và xếp ô kệ — áp cho mọi SKU riêng của khách vẽ trên quy cách này.",
  },
} as const;
