import { ADMIN_ROUTES } from "@/constants";
import { DISTANCE_FEE_LABELS as D } from "@/constants/labels-quote-pricing";
import { PRODUCT_PERMISSIONS } from "@/constants/permissions";
import { PermittedLink } from "@/components/backoffice/PermittedLink";
import { Notice } from "@/components/shared/Notice";

/**
 * Pricing round 2 item 5 (`unmeasuredSkus`, status INCOMPLETE): the SKUs whose carton has no size, who fixes them and
 * where — the carton spec lives on the variant page (`VariantCartonSpec`, `product-products:UPDATE`) — and that the
 * quote is not sent meanwhile. Each SKU links to the product list searched by it (shown only to who may open it).
 * ASSUMPTION: the product list's search finds a customer SKU by its code; the variant id is not in the run's answer.
 */
export function UnmeasuredSkusNotice({ skus }: { skus: readonly string[] }) {
  if (skus.length === 0) return null;
  return (
    <Notice tone="warning">
      <span className="block font-medium">{D.unmeasured(skus.join(", "))}</span>
      <span className="block">{D.unmeasuredWho}</span>
      <span className="block">{D.unmeasuredBlocksSend}</span>
      <span className="mt-1 flex flex-wrap gap-x-3">
        {skus.map((sku) => (
          <PermittedLink
            key={sku}
            permission={PRODUCT_PERMISSIONS.viewPage}
            href={ADMIN_ROUTES.products.search(sku)}
            className="text-accent-text hover:underline"
            fallback={null}
          >
            {D.unmeasuredOpen(sku)}
          </PermittedLink>
        ))}
      </span>
    </Notice>
  );
}
