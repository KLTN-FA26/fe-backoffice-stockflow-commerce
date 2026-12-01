/**
 * Phí vận chuyển theo ngân sách xe (QUYET-DINH VC-11 … VC-15) — đường dẫn BE và mã nguyên văn của HOP-DONG-API §3. File
 * riêng, import thẳng `@/constants/freight`. Nhãn ở `labels-freight.ts`, ngưỡng ở `numbers.ts`, trạng thái yêu cầu duyệt ở
 * `statuses.ts`.
 */

/** Đường dẫn BE (axios đã có tiền tố `/api/v1`). */
export const FREIGHT_API = {
  /** S1, S2 — % dự phòng và ngưỡng duyệt vượt ngân sách (VC-14). */
  budgetSetting: "/freight-settings/budget",
  /** S3 — nhật ký đổi hai tham số trên, mới nhất trước. */
  budgetSettingChanges: "/freight-settings/budget/changes",
  /** S4, S5 — công tắc ghép đơn trên xe (VC-13). */
  consolidationSetting: "/fulfillment/consolidation-setting",
  /** S6 — nhật ký bật / tắt công tắc. */
  consolidationSettingChanges: "/fulfillment/consolidation-setting/changes",
  /** F5 (`/fulfillment/loads/{id}/freight-overrun-reviews`), F6–F10 — yêu cầu duyệt vượt ngân sách (VC-12). */
  overrunReviews: "/fulfillment/freight-overrun-reviews",
  /** R1 — lãi lỗ vận chuyển (VC-15). */
  pnl: "/reports/freight-pnl",
} as const;

/** Đoạn đường dẫn con của một chuyến xe (`/fulfillment/loads/{id}/…`): F3 ngân sách chuyến, F5 gửi yêu cầu duyệt. */
export const FREIGHT_LOAD_PATHS = {
  budget: "freight-budget",
  reviews: "freight-overrun-reviews",
} as const;

/** Đoạn đường dẫn quyết định một yêu cầu (F6 duyệt, F7 từ chối, F8 rút). */
export const FREIGHT_REVIEW_ACTION_PATHS = {
  approve: "approval",
  reject: "rejection",
  withdraw: "withdrawal",
} as const;

/**
 * Ngân sách của chuyến (HOP-DONG-API §1.9): FULL — mọi thùng có ngân sách, giá được kiểm; PARTIAL — một phần (thùng thiếu
 * tính 0; review fix 2026-12-01: KHÔNG kiểm, như NONE); NONE — đơn lên trước khi áp dụng, không kiểm vượt ngân sách.
 */
export const FREIGHT_BUDGET_STATUSES = ["FULL", "PARTIAL", "NONE"] as const;
export type FreightBudgetStatus = (typeof FREIGHT_BUDGET_STATUSES)[number];
export const FREIGHT_BUDGET_STATUS = {
  FULL: "FULL",
  PARTIAL: "PARTIAL",
  NONE: "NONE",
} as const satisfies Record<string, FreightBudgetStatus>;

/**
 * Nguồn giá xe lúc đặt (VC-11, §1.10): ước tính của hãng có API, hoặc giá Điều phối nhập (đã thoả thuận, chưa VAT). Review
 * fix 2026-12-01: UNAVAILABLE — chuyến không được kiểm (NONE / PARTIAL) đặt qua hãng API mà hãng không báo giá loại xe đã
 * xếp: đặt như cũ, giá null (P&L đếm riêng, `priceUnavailableLoads`).
 */
export const FREIGHT_PRICE_SOURCES = ["CARRIER_ESTIMATE", "DISPATCHER", "UNAVAILABLE"] as const;
export type FreightPriceSource = (typeof FREIGHT_PRICE_SOURCES)[number];
export const FREIGHT_PRICE_SOURCE = {
  CARRIER_ESTIMATE: "CARRIER_ESTIMATE",
  DISPATCHER: "DISPATCHER",
  UNAVAILABLE: "UNAVAILABLE",
} as const satisfies Record<string, FreightPriceSource>;

/** Báo cáo lãi lỗ (§1.12, §3.5): phí của đơn chia theo ngân sách từng thùng hay theo số thùng. */
export const FREIGHT_PNL_WEIGHT_BASES = ["BUDGET", "CARTONS"] as const;
/** Cước của chuyến chia cho đơn theo thể tích, hoặc có chuyến phải chia theo số thùng (thùng thiếu kích thước). */
export const FREIGHT_PNL_SHARE_BASES = ["VOLUME", "MIXED"] as const;
