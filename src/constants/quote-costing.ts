/**
 * Enums of the quote round (BE PR #680, ADR-0021; pricing requests 18/12): price bands, pricing requests, plate sets, the price
 * review by margin, progress trackers. Values are the BE's Java enum constants verbatim — never translate them; labels
 * live in `labels-quote-costing.ts`. Import straight from `@/constants/quote-costing`.
 *
 * `*_TONES` give the `StatusTag` tone of each value (`neutral` / `warning` / `positive` / `danger`).
 */

export type QuoteCostingTone = "neutral" | "warning" | "positive" | "danger";

/** BE `PriceCheckResponses.TierResponse.verdict` / `QuoteResponse.PriceCheckTier.verdict` — Sales' view (no BELOW_COST). */
export const PRICE_CHECK_VERDICTS = [
  "AT_OR_ABOVE_SUGGESTED",
  "DISCRETION",
  "BELOW_FLOOR",
  "NO_COST",
  "COST_EXPIRED",
  "BELOW_LOWEST_BREAK",
  "NOT_PRICED",
] as const;
export type PriceCheckVerdict = (typeof PRICE_CHECK_VERDICTS)[number];
/** BE `QuoteFloorCheck.Verdict.notReady`: no band to measure by — the send answers 409 QUOTE_PRICING_NOT_READY. */
export const PRICE_CHECK_NOT_READY_VERDICTS = [
  "NO_COST",
  "COST_EXPIRED",
  "BELOW_LOWEST_BREAK",
] as const satisfies readonly PriceCheckVerdict[];
export const PRICE_CHECK_VERDICT_TONES = {
  AT_OR_ABOVE_SUGGESTED: "positive",
  DISCRETION: "neutral",
  BELOW_FLOOR: "warning",
  NO_COST: "danger",
  COST_EXPIRED: "danger",
  BELOW_LOWEST_BREAK: "danger",
  NOT_PRICED: "neutral",
} as const satisfies Record<PriceCheckVerdict, QuoteCostingTone>;

/** BE `PriceZone` — the Sales Manager's view (margins, report) has BELOW_COST; Sales never read it. */
export const PRICE_ZONES = [
  "AT_OR_ABOVE_SUGGESTED",
  "DISCRETION",
  "BELOW_FLOOR",
  "BELOW_COST",
] as const;
export type PriceZone = (typeof PRICE_ZONES)[number];
export const PRICE_ZONE_TONES = {
  AT_OR_ABOVE_SUGGESTED: "positive",
  DISCRETION: "neutral",
  BELOW_FLOOR: "warning",
  BELOW_COST: "danger",
} as const satisfies Record<PriceZone, QuoteCostingTone>;

/** BE `MarginLayer` (policy layers, cost sheet filter `layer`). */
export const MARGIN_LAYERS = ["DEFAULT", "PRODUCT_TYPE", "SKU"] as const;
export type MarginLayer = (typeof MARGIN_LAYERS)[number];
/** BE `BandSnapshot.Layer` (a break's band: SKU_BREAK = the SKU band's own pair for that break). */
export const BAND_LAYERS = ["DEFAULT", "PRODUCT_TYPE", "SKU", "SKU_BREAK"] as const;
export type BandLayer = (typeof BAND_LAYERS)[number];

/** BE `QuotePriceReviewMarginsResponse.figuresAt`. */
export const PRICE_REVIEW_FIGURES_AT = ["NOW", "APPROVAL", "SUBMISSION"] as const;
export type PriceReviewFiguresAt = (typeof PRICE_REVIEW_FIGURES_AT)[number];

/** BE `PlateFeeRule.Decision`. */
export const PLATE_FEE_DECISIONS = ["REQUIRED", "REFUSED", "NOT_READY"] as const;
export type PlateFeeDecision = (typeof PLATE_FEE_DECISIONS)[number];
export const PLATE_FEE_DECISION_TONES = {
  REQUIRED: "warning",
  REFUSED: "neutral",
  NOT_READY: "danger",
} as const satisfies Record<PlateFeeDecision, QuoteCostingTone>;

/** BE `PlateFeeRule.Reason` (its decision in the comment). */
export const PLATE_FEE_REASONS = [
  "FIRST_MAKING", // REQUIRED
  "PER_RUN", // REQUIRED
  "REMAKE", // REQUIRED
  "UNPAID_MAKING", // REQUIRED
  "USABLE_SET", // REFUSED
  "FEE_CARRIED", // REFUSED
  "COMPANY_BORNE", // REFUSED
  "SHARED_ON_QUOTE", // REFUSED
  "PLATE_REMAKE_COST_MISSING", // NOT_READY
  "PLATE_COST_MISSING", // NOT_READY
  "PLATE_SET_MISSING", // NOT_READY
] as const;
export type PlateFeeReason = (typeof PLATE_FEE_REASONS)[number];

/** BE `PlateSetStatus`. */
export const PLATE_SET_STATUSES = ["NOT_MADE", "IN_USE", "RETIRED"] as const;
export type PlateSetStatus = (typeof PLATE_SET_STATUSES)[number];
export const PLATE_SET_STATUS_TONES = {
  NOT_MADE: "neutral",
  IN_USE: "positive",
  RETIRED: "danger",
} as const satisfies Record<PlateSetStatus, QuoteCostingTone>;

/** BE `PlateSetCause`. */
export const PLATE_SET_CAUSES = [
  "NEW_DESIGN",
  "PARTIAL",
  "PER_RUN",
  "REMAKE_EXPIRED",
  "REMAKE_WORN",
  "REMAKE_WORKSHOP",
  "REMAKE_PRODUCER",
  "BACKFILL",
] as const;
export type PlateSetCause = (typeof PLATE_SET_CAUSES)[number];
/** `POST /plate-sets/{id}/remake` and `/full-set` accept these causes only (BE `PlateSetController`). */
export const PLATE_REMAKE_CAUSES = [
  "REMAKE_EXPIRED",
  "REMAKE_WORN",
  "REMAKE_WORKSHOP",
] as const satisfies readonly PlateSetCause[];

/** BE `PlateFeeState` — who pays the set's making. */
export const PLATE_FEE_STATES = ["NONE", "OWED", "CARRIED", "BORNE"] as const;
export type PlateFeeState = (typeof PLATE_FEE_STATES)[number];
export const PLATE_FEE_STATE_TONES = {
  NONE: "neutral",
  OWED: "warning",
  CARRIED: "positive",
  BORNE: "neutral",
} as const satisfies Record<PlateFeeState, QuoteCostingTone>;

/** BE `PlateRetiredKind`; `POST /plate-sets/{id}/retirement` takes the first three (REPLACED / SKU_RETIRED are system's). */
export const PLATE_RETIRED_KINDS = [
  "WORN",
  "DAMAGED_OR_LOST_BY_WORKSHOP",
  "OTHER",
  "REPLACED",
  "SKU_RETIRED",
] as const;
export type PlateRetiredKind = (typeof PLATE_RETIRED_KINDS)[number];
export const PLATE_RETIREMENT_KINDS = [
  "WORN",
  "DAMAGED_OR_LOST_BY_WORKSHOP",
  "OTHER",
] as const satisfies readonly PlateRetiredKind[];

/** BE `PlateSetChangeAction` (a set's history). */
export const PLATE_SET_CHANGE_ACTIONS = [
  "CREATED",
  "COST_CORRECTED",
  "MADE",
  "EXTENDED",
  "TRANSFERRED",
  "RETIRED",
  "SKU_ADDED",
  "FEE_RECORDED",
  "FEE_RELEASED",
  "BASE_ADOPTED",
] as const;
export type PlateSetChangeAction = (typeof PLATE_SET_CHANGE_ACTIONS)[number];

/** BE `ProductionOrder.PlateAction` (body `lines[].plateAction`). */
export const PLATE_ACTIONS = ["TRANSFER", "NEW_AT_PRODUCER"] as const;
export type PlateAction = (typeof PLATE_ACTIONS)[number];

/** BE `CostSheetService.State` (filter `state` of `GET /cost-sheets`). */
export const COST_SHEET_STATES = ["VALID", "EXPIRED", "SUPERSEDED"] as const;
export type CostSheetState = (typeof COST_SHEET_STATES)[number];
export const COST_SHEET_STATE_TONES = {
  VALID: "positive",
  EXPIRED: "danger",
  SUPERSEDED: "neutral",
} as const satisfies Record<CostSheetState, QuoteCostingTone>;
/** The list never returns SUPERSEDED (`CostSheetService.list` answers an empty page), so it is no filter value. */
export const COST_SHEET_LIST_STATES = [
  "VALID",
  "EXPIRED",
] as const satisfies readonly CostSheetState[];

/** BE `CostSheet.Origin`; REUSED / ROUTE_CHANGE come from a pricing request's costs (HOP-DONG-API 18/12 §4.3). */
export const COST_SHEET_ORIGINS = [
  "ENTERED",
  "EXTENDED",
  "COPIED_FROM_PARENT",
  "REUSED",
  "ROUTE_CHANGE",
] as const;
export type CostSheetOrigin = (typeof COST_SHEET_ORIGINS)[number];

/** BE `CostSheet.Status`; CLOSED is an old per-SKU sheet, read only (HOP-DONG-API 18/12 §4.4). */
export const COST_SHEET_STATUSES = ["ACTIVE", "SUPERSEDED", "CLOSED"] as const;
export type CostSheetStatus = (typeof COST_SHEET_STATUSES)[number];
export const COST_SHEET_CLOSED_STATUS = "CLOSED" satisfies CostSheetStatus;

/** BE `PrintComparison.Difference` (the print comparison of a revised SKU, quote line and cost sheet alike). */
export const PRINT_DIFFERENCES = [
  "METHOD",
  "LAYOUT",
  "COLOUR_COUNT",
  "PLATE_COUNT",
  "INKS",
] as const;
export type PrintDifference = (typeof PRINT_DIFFERENCES)[number];

/**
 * Pricing request ("yêu cầu xin giá", HOP-DONG-API 18/12 §1): Sale confirms cartons, address and batches, the Production
 * Coordinator locks one warehouse and one producer per line, the Accountant enters one cost per line, Sale draws the
 * quote. RETURNED / CANCELLED / SUPERSEDED end a revision; a correction is a new revision.
 */
export const PRICING_REQUEST_STATUSES = [
  "AWAITING_ROUTE",
  "AWAITING_COST",
  "COSTED",
  "QUOTED",
  "RETURNED",
  "CANCELLED",
  "SUPERSEDED",
] as const;
export type PricingRequestStatus = (typeof PRICING_REQUEST_STATUSES)[number];
export const PRICING_REQUEST_STATUS_TONES = {
  AWAITING_ROUTE: "warning",
  AWAITING_COST: "warning",
  COSTED: "positive",
  QUOTED: "positive",
  RETURNED: "danger",
  CANCELLED: "neutral",
  SUPERSEDED: "neutral",
} as const satisfies Record<PricingRequestStatus, QuoteCostingTone>;
/** The four steps of the status strip, in order (the ends RETURNED / CANCELLED / SUPERSEDED sit beside it). */
export const PRICING_REQUEST_FLOW = [
  "AWAITING_ROUTE",
  "AWAITING_COST",
  "COSTED",
  "QUOTED",
] as const satisfies readonly PricingRequestStatus[];
/** BE `PricingRequestSource`. */
export const PRICING_REQUEST_SOURCES = [
  "QUOTE_REQUEST",
  "REORDER",
  "REQUOTE",
  "MERGE",
  "SUPPLEMENT",
] as const;
export type PricingRequestSource = (typeof PRICING_REQUEST_SOURCES)[number];
/** Query `step` of `GET /pricing-requests`: ROUTING = AWAITING_ROUTE, COSTING = AWAITING_COST (§2.1). */
export const PRICING_REQUEST_STEPS = ["ROUTING", "COSTING"] as const;
export type PricingRequestStep = (typeof PRICING_REQUEST_STEPS)[number];
/** `PricingRequestResponse.actions`: what the caller may do now (§2.2) — the BE decides, the FE only draws. */
export const PRICING_REQUEST_ACTIONS = [
  "LOCK_ROUTE",
  "CORRECT_ROUTE",
  "RETURN_ROUTING",
  "ENTER_COSTS",
  "RETURN_COSTING",
  "DRAW_QUOTE",
  "REVISE",
  "CANCEL",
  "ASK_ROUTE_CHANGE",
] as const;
export type PricingRequestAction = (typeof PRICING_REQUEST_ACTIONS)[number];
/** `Route.cause`. */
export const ROUTE_CAUSES = ["INITIAL", "CORRECTION", "CHANGE"] as const;
export type RouteCause = (typeof ROUTE_CAUSES)[number];
/** Route change (§5): the Coordinator asks, the Accountant costs, the Sales Manager decides when a cost rose. */
export const ROUTE_CHANGE_STATUSES = [
  "REQUESTED",
  "AWAITING_APPROVAL",
  "APPLIED",
  "REJECTED",
  "WITHDRAWN",
] as const;
export type RouteChangeStatus = (typeof ROUTE_CHANGE_STATUSES)[number];
export const ROUTE_CHANGE_STATUS_TONES = {
  REQUESTED: "warning",
  AWAITING_APPROVAL: "warning",
  APPLIED: "positive",
  REJECTED: "danger",
  WITHDRAWN: "neutral",
} as const satisfies Record<RouteChangeStatus, QuoteCostingTone>;
/** Field limits of the pricing request and route change bodies (§2.5, §2.6, §2.7, §3.2, §5). */
export const PRICING_REQUEST_LIMITS = {
  maxBatches: 20,
  maxLines: 50,
  maxCartons: 1_000_000,
  salesNoteMax: 1000,
  reasonMax: 500,
  /** HOP-DONG-API-L6 §F(1): `belowMoqNote`. */
  belowMoqNoteMax: 500,
  productionNoteMax: 1000,
  routeChangeReasonMax: 1000,
  costNoteMax: 500,
} as const;

/** Step state of both progress trackers (BE `QuoteRequestProgress.State`, `OrderProgressSteps.State`). */
export const PROGRESS_STEP_STATES = ["DONE", "CURRENT", "TODO", "SKIPPED"] as const;
export type ProgressStepState = (typeof PROGRESS_STEP_STATES)[number];
/** BE `QuoteRequestProgress.StepKey` (staff view, 9 steps; HOP-DONG-API 18/12 §7). */
export const QUOTE_REQUEST_PROGRESS_STEPS = [
  "SALES_REVIEW",
  "TECHNICAL_REVIEW",
  "SALES_CONFIRM",
  "ROUTING",
  "COSTING",
  "DRAFTING",
  "PRICE_REVIEW",
  "SENT",
  "CUSTOMER_ANSWER",
] as const;
export type QuoteRequestProgressStep = (typeof QUOTE_REQUEST_PROGRESS_STEPS)[number];
/** BE `QuoteRequestProgress.HolderRole`. */
export const QUOTE_REQUEST_HOLDER_ROLES = [
  "SALES",
  "PRODUCTION_COORDINATOR",
  "ACCOUNTANT",
  "SALES_MANAGER",
  "CUSTOMER",
] as const;
export type QuoteRequestHolderRole = (typeof QUOTE_REQUEST_HOLDER_ROLES)[number];
/** BE `OrderProgressSteps.Key` (per delivery batch, 10 steps). */
export const ORDER_PROGRESS_STEPS = [
  "CONTRACT",
  "PAYMENT",
  "PRODUCTION",
  "RECEIVING",
  "PICKING",
  "CARTON_CHECK",
  "VEHICLE",
  "DEPARTED",
  "IN_TRANSIT",
  "DELIVERED",
] as const;
export type OrderProgressStep = (typeof ORDER_PROGRESS_STEPS)[number];
/** BE `OrderProgressSteps.Party`. */
export const ORDER_PROGRESS_PARTIES = [
  "SALES",
  "SALES_MANAGER",
  "ACCOUNTANT",
  "CUSTOMER",
  "PRODUCTION_COORDINATOR",
  "PRODUCER",
  "WAREHOUSE",
  "DRIVER",
] as const;
export type OrderProgressParty = (typeof ORDER_PROGRESS_PARTIES)[number];

/** `GET /reports/margins/summary?basis=`. */
export const MARGIN_REPORT_BASES = ["QUOTES", "ORDERS"] as const;
export type MarginReportBasis = (typeof MARGIN_REPORT_BASES)[number];
/** BE `QuoteMargins.RowKind`. */
export const MARGIN_REPORT_ROW_KINDS = ["STANDARD", "SUPPLEMENT", "PLATE"] as const;
export type MarginReportRowKind = (typeof MARGIN_REPORT_ROW_KINDS)[number];

/** Quote price check (`POST /quotes/price-check`, BE `PriceCheckRequests`): at most 100 lines, 20 breaks a line. */
export const QUOTE_PRICE_CHECK = {
  path: "/quotes/price-check",
  queryKey: "price-check",
  maxLines: 100,
  maxTiers: 20,
  debounceMs: 300,
} as const;
