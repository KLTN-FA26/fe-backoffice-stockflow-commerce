import { ADMIN_ROUTES } from "@/constants";
import { NOTIFICATION_CONFIG } from "@/constants/notifications";

// Printable ASCII without space. Anything else — tab/CR/LF (stripped by the URL parser, so
// "/\t/evil" would become "//evil"), DEL, Unicode look-alikes — is refused, not cleaned.
const PATH_CHARS = /^[\x21-\x7E]+$/;
// Encoded separators and dots decode back into `/`, `\` or `..` in later routing layers.
const ENCODED_SEPARATOR = /%(2f|5c|2e)/i;
// Throwaway origin: only used to let the URL parser canonicalize, never navigated to.
const PROBE_ORIGIN = "https://notification.invalid";
/**
 * Back-office sections whose links the BE writes as its `@PermissionResource` routes, relative to
 * `/admin` (e.g. invoicing's `/invoicing/einvoices/{id}`, production's `/production/...`; WF-05 BO-11).
 * Only these get `/admin` put in front; any other path outside `/admin` is still refused.
 */
const ADMIN_RELATIVE_SECTIONS = ["invoicing", "payment", "production", "sales"] as const;

/**
 * A pricing request's notice (HOP-DONG-API 18/12 §13): the contract names `/sales/pricing-requests/{id}`, the BE
 * listener writes `/admin/pricing-requests/{id}`; both open the request's page under `/admin/sales`.
 */
const PRICING_REQUEST_LINK = /^\/(?:admin\/)?pricing-requests\/([A-Za-z0-9-]+)$/;

/** "N thùng của Đơn sản xuất … đang chờ kho đếm" (BE `ProductionHandoverNotificationListener`): kho mở phiếu nhập để đếm. */
const GOODS_RECEIPT_LINK = /^\/procurement\/goods-receipts\/([A-Za-z0-9-]+)$/;

/**
 * BE route names with a different back-office page: the production schedule is now the tabs of the production orders
 * page (`productionScheduleDrawUpFor`) — flow audit L5/L18, "Đợt … thiếu … thùng" opens the draw-up of that batch, its
 * `tab` / `drawOrder` / `drawBatch` query kept.
 */
const BE_ROUTE_ALIASES: Readonly<Record<string, string>> = {
  "/production/schedule": ADMIN_ROUTES.productionOrders.list,
  // Xe được chuyển tới kho (docs 09 BR-48): `?vehicleId=` giữ lại, trang xe mở nhật ký của xe đó
  "/fulfillment/vehicles": ADMIN_ROUTES.vehicles,
  // Tài xế được chuyển tới kho (P1 q5, như xe): `?driverId=` giữ lại, trang tài xế mở nhật ký của hồ sơ đó
  "/fulfillment/drivers": ADMIN_ROUTES.drivers,
};

/**
 * Canonical in-app target of a notification `link`, or null when it is not a plain root-relative
 * back-office path. BE (V20261014000400 ck_user_notification_link) only promises `/%` and not
 * `//%`; this is the stricter client policy (SCRUM-147): the canonical path must stay on
 * `/admin`, so no absolute, protocol-relative, backslash or dot-segment trick reaches the router.
 */
export function toSafeNotificationPath(raw: string): string | null {
  if (raw.length > NOTIFICATION_CONFIG.maxLinkLength || !PATH_CHARS.test(raw)) return null;
  if (!raw.startsWith("/") || raw.startsWith("//") || raw.includes("\\")) return null;
  let url: URL;
  try {
    url = new URL(raw, PROBE_ORIGIN);
  } catch {
    return null;
  }
  if (url.origin !== PROBE_ORIGIN || ENCODED_SEPARATOR.test(url.pathname)) return null;
  const admin = ADMIN_ROUTES.home;
  const section = url.pathname.split("/")[1] ?? "";
  const productionOrder = /^\/production\/orders\/([^/]+)$/.exec(url.pathname);
  const pricingRequest = PRICING_REQUEST_LINK.exec(url.pathname);
  const goodsReceipt = GOODS_RECEIPT_LINK.exec(url.pathname);
  const path = productionOrder?.[1]
    ? ADMIN_ROUTES.productionOrders.detail(productionOrder[1])
    : pricingRequest?.[1]
      ? ADMIN_ROUTES.pricingRequests.detail(pricingRequest[1])
      : goodsReceipt?.[1]
        ? ADMIN_ROUTES.receipts.detail(goodsReceipt[1])
        : (BE_ROUTE_ALIASES[url.pathname] ??
          ((ADMIN_RELATIVE_SECTIONS as readonly string[]).includes(section)
            ? `${admin}${url.pathname}`
            : url.pathname));
  if (path !== admin && !path.startsWith(`${admin}/`)) return null;
  return `${path}${url.search}${url.hash}`;
}
