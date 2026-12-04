import { DESIGN_QUOTE_REQUEST_PERMISSIONS } from "@/constants";
import { CUSTOMER_PROJECTS_API } from "@/constants/customer-projects";

import { registerMockRoute } from "./mock-adapter";
import { chatError, guard, isError } from "./mock-chat-http";
import { mockXanhPreviewUrl } from "./mock-chat-seed-projects-data";
import { findMockCustomer } from "./mock-customer-store";
import { MOCK_DESIGN_PROJECTS } from "./mock-quote-project";
import { XANH_SKU } from "./mock-quote-seed";
import { ok } from "./mock-route-utils";
import { mockProjectRequests } from "./mock-routes-project-quote-requests";

export function registerCustomerProjectsMockRoutes() {
  registerMockRoute(
    "GET",
    CUSTOMER_PROJECTS_API(":customerId").replace("%3AcustomerId", ":customerId"),
    async (config) => {
      const request = await guard(config, DESIGN_QUOTE_REQUEST_PERMISSIONS.read);
      if (isError(request)) return request;
      const customerId = request.params.customerId ?? "";
      const found = MOCK_DESIGN_PROJECTS.filter((p) => p.customerId === customerId);
      // BE: an unknown customer is 404; a known customer without a project is an empty list, not an error.
      if (!found.length && !findMockCustomer(customerId)) return chatError("CUSTOMER_NOT_FOUND");
      return ok(
        found.map((p) => ({
          id: p.id,
          name: p.name,
          status: "ACTIVE",
          defaultProject: false,
          approvedDesigns: mockProjectRequests(p.id)
            .flatMap((r) => r.lines)
            .filter(
              (d, i, all) => all.findIndex((other) => other.customerSku === d.customerSku) === i,
            )
            .map((d) => ({
              id: d.designId,
              name: d.designName,
              customerSku: d.customerSku,
              previewUrl: d.customerSku === XANH_SKU ? mockXanhPreviewUrl() : null,
              productName: null,
              variantName: null,
              unitsPerCarton: null,
            })),
        })),
      );
    },
  );
}
