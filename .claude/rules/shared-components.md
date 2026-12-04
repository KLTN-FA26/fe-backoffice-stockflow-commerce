---
description: Danh mục shared components — dùng lại cái gì thay vì viết mới, quy ước chung
globs:
  - "src/components/**"
  - "src/features/**/components/**"
---

# Shared components

Nguồn: `FRONTEND-AI-RULES.md` §6. **Trước khi viết component mới, tra bảng này.**
Viết lại thứ đã có là nguyên nhân số một khiến UI lệch nhau giữa các module.

## Ba tầng, đừng nhầm

| Thư mục                                             | Nội dung          | Quy tắc                                                  |
| --------------------------------------------------- | ----------------- | -------------------------------------------------------- |
| `components/ui/`                                    | shadcn nguyên bản | **KHÔNG sửa tay.** Hook `guard-protected-files.mjs` chặn |
| `components/shared/`                                | dùng chung 2 mode | **KHÔNG chứa nghiệp vụ** — nhận data qua props           |
| `components/backoffice/` · `components/storefront/` | riêng từng mode   | được biết mode của mình                                  |

## Layout & khung

`<PageHeader>` (chỉ hero mode B và trang Mode A **chưa** chuyển — Mode A style Vercel không hiện title, xem [3 loại trang](mode-a-backoffice.md#3-loại-trang)) · `<SectionTitle>` ·
`<AppCard>`/`<SurfaceCard>` (biến thể `elevated` cho storefront, `flush` cho back-office) ·
`<BackofficeShell>` (sidebar + topbar; menu drill-down qua `SidebarNav`) · `<StorefrontShell>` (header mỏng + footer +
floating cart/chat) · `<PageContainer>` (max-width + padding theo mode).

## Dữ liệu & hiển thị

`<DataTable>` (chủ lực mode A — xem [data-table-mode-a.md](data-table-mode-a.md); prop
`stickyHeader` cho trang danh sách chính, `emptyState` giữ header khi rỗng) · `<ListToolbar>` (prop
`actions` cho nút của trang, cỡ nút qua `TOOLBAR_ACTION_CLASS`; `columnOptions…` cho ẩn hiện cột) ·
`<ListConfigSummary>` · `ColumnHeaderFilter.tsx` — lọc trên header cột: `ColumnFilterButton` (chữ),
`HeaderOptionFilter` (chọn một id), `HeaderFilterPopover` (nội dung tự do), gắn bằng `withHeaderFilters`
(xem [data-table-mode-a.md §4.1](data-table-mode-a.md)) ·
`<FilterBar>`/`<FilterPanel>` (drawer trên mobile, dùng chung 2 mode) · `<SortDropdown>` ·
`<SearchBar>` · `<StatTile>`/`<KpiCard>` (giá trị mono tabular + nhãn + delta) ·
`<EmptyState>` · `<MoneyText>` (formatVND, tabular-nums, hỗ trợ giá khuyến mãi + % giảm).

`<SplitActions>` / `<ObjectActions>` + `<ActionTrigger>` — nhóm thao tác trong một khối: `SplitActions` = một nút chính +
"▾" dính liền (mục 24 của [backoffice-erp-ui.md](backoffice-erp-ui.md)), `ObjectActions` = nút chính + "⋯" rời (header đối
tượng). Cả hai dùng `ActionTrigger` nên thao tác tự giữ dialog của nó; việc phá huỷ đặt cuối, chữ đỏ.

## Form

`<DatePicker>` / `<DateTimePicker>` — ô ngày `dd/MM/yyyy` và ngày giờ `dd/MM/yyyy HH:mm` (24 giờ) **gõ được** + nút lịch +
nút chọn nhanh (Hôm nay, +7 ngày, "Sớm nhất"…). Tab đi tiếp không bật lịch. **Không dùng** `<input type="date">` /
`datetime-local` gốc (kiểu Mỹ `mm/dd/yyyy`, AM/PM). Giá trị vẫn là `YYYY-MM-DD` / `YYYY-MM-DDTHH:mm` giờ Việt Nam. Hiển
thị ngày nơi khác dùng `formatDate` / `formatDateTime` (`lib/format`), không tự gọi `Intl` với `dateStyle`.

`<InputCombobox>` — combobox **gõ thẳng vào ô input** (kiểu shadcn Combobox): ô input là trigger,
danh sách xổ ngay dưới, ↑/↓ + Enter chọn, Esc đóng. **Bắt buộc** cho mọi combobox chọn-một có tìm
kiếm; không dùng Popover + `CommandInput` (ô tìm nằm trong popover) nữa. Item dùng
`COMBOBOX_ITEM_CLASS`; BE lọc → `shouldFilter={false}` + `search` / `onSearchChange`.
Luật mở (R1, WF4 UX audit): danh sách **chỉ mở khi gõ ≥ 1 ký tự hoặc bấm nút mũi tên** (Alt+↓ cho bàn phím) —
bấm vào thân ô, Enter, ↑/↓ **không** mở, bấm chỉ đặt con trỏ. Giá trị đang chọn **giữ nguyên trong ô** (mở ra không
xoá chữ); truyền `onClear` để có nút ✕ bỏ chọn. Danh sách tối đa `COMBOBOX_MAX_ROWS` (10) dòng: BE lọc → `size` =
`COMBOBOX_MAX_ROWS`, danh sách tải sẵn ở client → `limitComboboxOptions`; còn nữa thì thêm `<ComboboxMoreHint>`
("Còn N kết quả — gõ thêm"). Mỗi dòng 2 tầng (tên đậm / mã · thông tin phụ, `truncate`, không bẻ chữ) — dùng
`flex min-w-0 flex-col` bên trong `CommandItem`. Chọn khách: dùng `<CustomerPicker>` (`mode="pick"` chỉ khách ACTIVE,
`mode="filter"` cho bộ lọc danh sách), không tự dựng. Ô lọc bảng bằng chữ tự do là ô tìm thường (`ListToolbar`), không
phải combobox; không bao giờ bắt gõ UUID / id nội bộ (R2, R3).

## Phản hồi

`<Toast>` (sonner) · `<ConfirmDialog>` (**bắt buộc** cho hành động phá huỷ) ·
`<AlertInline>` (warning không chặn, vd ngày giao quá khứ) · `<Skeleton>` · `<Tooltip>`.

## Back-office chuyên biệt

`<WarehouseMap>` (2D/3D + heatmap) · `<SlottingSuggestionList>` (ranked) ·
`<MatchDiffView>` (three-way) · `<PickList>` · `<ScanInput>` (barcode, auto-focus) ·
`<VariantMatrix>` (Size×Color) · `<ReasonCodePicker>` · `<TimelineEvents>`.

## Storefront chuyên biệt

- **Catalog**: `<ProductCard>` · `<ProductGrid>` · `<ImageGallery>` · `<PriceDisplay>` ·
  `<AvailabilityBadge>` (dựa ATP) · `<VariantSelector>` · `<RatingStars>` ·
  `<WishlistButton>` · `<QuantityStepper>`
- **Cart/Checkout**: `<CartLineItem>` · `<VoucherInput>` · `<OrderTotals>` ·
  `<CheckoutStepper>` · `<AddressForm>` (VN 3 cấp) · `<ShippingMethodSelector>` ·
  `<PaymentMethodSelector>`
- **Order**: `<OrderTimeline>` · `<TrackingProgress>` · `<OrderCard>` · `<ReturnRequestForm>`
- **Chat**: `<ChatBubble>` · `<ChatComposer>` · `<RichLinkCard>` · `<InternalNote>` ·
  `<SLABadge>` · `<CSATSurvey>`
- **Design**: `<DesignCanvas>` · `<CanvasToolbar>` · `<LivePreview3D>` (+fallback) ·
  `<PreflightReport>` · `<DesignVersionList>`
- **Customer**: `<CustomerProfileCard>` · `<AddressBook>` · `<SavedPaymentMethod>` ·
  `<SegmentBadge>` · `<LoyaltyTierBadge>`

## Quy ước chung (§6.3)

- Shared component **không chứa nghiệp vụ cứng** — nhận dữ liệu qua props,
  nhận `density`/`tone`/`size` làm variant.
- Mọi component hỗ trợ **dark mode qua token** — không hardcode màu.
- Mọi component interactive có **focus-visible** rõ (ring `border.strong` / `accent.blue`)
  và tôn trọng **`prefers-reduced-motion`**.
- `<StatusBadge>` là component quan trọng nhất — xem [skill status-badge](../skills/status-badge/SKILL.md).

## Mock data (§8)

- Trạng thái trong mock phải **phủ đủ mọi giá trị** của bảng vòng đời — để demo được
  hết badge màu và action-gating.
- List 15–50 dòng (đủ test pagination), 1–3 detail mẫu.
- Tiền **VND**, đơn vị **mét**, địa chỉ **VN (tỉnh/huyện/xã)**, nhãn song ngữ Việt–Anh
  khi là thuật ngữ.
- Dữ liệu suy đoán → comment `// ASSUMPTION (open-question Dn)`.
- Mock **không kèm hàm xử lý nghiệp vụ** — chỉ dữ liệu tĩnh + (tuỳ chọn) delay giả lập loading.
- `src/lib/mock-data.ts` **không được sửa** (hook chặn). Chỉ `lib/api/mock-adapter.ts` import nó.
