/**
 * Mock routes of the quote round's packages (BE PR #680), registered as one block right after the work queue and
 * BEFORE the order / WF-02 modules, so `/orders/:id/progress`, `/quote-requests/:id/progress`, `/quotes/requotes`
 * match ahead of any generic pattern (the adapter matches in registration order).
 *
 * A package adds its own `mock-routes-<feature>.ts` and fills ONLY its own two slots below (the import and the call),
 * leaving the slot comments of the other packages as they are, so package merges do not touch the same lines.
 */

// slot P1 import
import { registerQuoteFormMockRoutes } from "./mock-routes-quote-form";

// slot P2 import
import { registerPriceReviewMockRoutes } from "./mock-routes-price-review";

// slot P3 import
import { registerCostSheetMockRoutes } from "./mock-routes-cost-sheet";

// slot P4 import
import { registerMarginPolicyMockRoutes } from "./mock-routes-margin-policy";

// slot P5 import
import { registerPlateSetMockRoutes } from "./mock-routes-plate-sets";

// slot P6 import
import { registerCustomerHistoryMockRoutes } from "./mock-routes-customer-history";

// slot P7 import
import { registerMarginReportMockRoutes } from "./mock-routes-margin-report";

// slot P8 import
import { registerProgressMockRoutes } from "./mock-routes-progress";

// slot P9 import
import { registerPricingRequestMockRoutes } from "./mock-routes-pricing-requests";

// slot P10 import
import { registerPlatePriceMockRoutes } from "./mock-routes-plate-prices";

export function registerQuoteRoundMockRoutes(): void {
  // slot P1 call
  registerQuoteFormMockRoutes();
  // slot P2 call
  registerPriceReviewMockRoutes();
  // slot P3 call
  registerCostSheetMockRoutes();
  // slot P4 call
  registerMarginPolicyMockRoutes();
  // slot P5 call
  registerPlateSetMockRoutes();
  // slot P6 call
  registerCustomerHistoryMockRoutes();
  // slot P7 call
  registerMarginReportMockRoutes();
  // slot P8 call
  registerProgressMockRoutes();
  // slot P9 call
  registerPricingRequestMockRoutes();
  // slot P10 call
  registerPlatePriceMockRoutes();
}
