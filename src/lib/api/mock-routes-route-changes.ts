/**
 * Mock of the route changes (HOP-DONG-API §5): ask (coordinator), cost (accountant: a rise waits for the Sales Manager,
 * no rise applies at once), approve / reject (never the asker or the coster: 403 ROUTE_CHANGE_SAME_PERSON), withdraw.
 */

import { ROUTE_CHANGE_PERMISSIONS } from "@/constants";

import { registerMockRoute } from "./mock-adapter";
import { permissionGuard } from "./mock-permission-guard";
import {
  MOCK_PRICING_PRODUCERS,
  MOCK_PRICING_WAREHOUSES,
  addMockRouteChange,
  mockIso,
  mockPricingRequests,
  mockRouteChanges,
  mockUser,
} from "./mock-pricing-request-store";
import { bodyOf, fail, ok, optimisticLock, pageOf, pathParams, queryOf } from "./mock-route-utils";
import { currentActor } from "./mock-routes-fulfillment-store";

import type { MockRouteChange } from "./mock-pricing-request-store";
import type { PermissionCode } from "@/lib/auth";
import type { AxiosRequestConfig } from "axios";

const notAllowed = () =>
  fail(409, "ROUTE_CHANGE_NOT_ALLOWED", "The route change's status does not allow this");

function locked(config: AxiosRequestConfig, statuses: readonly string[]) {
  const change = mockRouteChanges().find((item) => item.id === pathParams(config).id);
  if (!change) return fail(404, "ROUTE_CHANGE_NOT_FOUND", "No route change");
  if (Number(bodyOf(config).version) !== change.version) return optimisticLock();
  if (!statuses.includes(change.status)) return notAllowed();
  return change;
}
const isChange = (value: unknown): value is MockRouteChange =>
  typeof value === "object" && value !== null && "pricingRequestId" in value;

function close(change: MockRouteChange, patch: Record<string, unknown>) {
  Object.assign(change, patch, { version: change.version + 1 });
  const request = mockPricingRequests().find((item) => item.id === change.pricingRequestId);
  if (request) request.openRouteChange = null;
  return ok(change);
}

const actorId = async () => (await currentActor()).userId;

export function registerRouteChangeMockRoutes(): void {
  registerMockRoute("POST", "/pricing-requests/:id/route-changes", (config) =>
    permissionGuard(ROUTE_CHANGE_PERMISSIONS.create, async () => {
      const request = mockPricingRequests().find((item) => item.id === pathParams(config).id);
      if (!request?.route) return fail(404, "PRICING_REQUEST_NOT_FOUND", "No pricing request");
      if (request.openRouteChange || !["COSTED", "QUOTED"].includes(request.status))
        return notAllowed();
      const body = bodyOf(config) as {
        warehouseId: string | null;
        lines: { lineId: string; producerId: string }[];
        reason: string;
      };
      const route = request.route as {
        lines: { lineId: string; sku: string; producer: unknown }[];
      };
      const change: MockRouteChange = {
        id: `rc-mock-${mockRouteChanges().length + 1}`,
        pricingRequestId: request.id,
        requestNumber: request.requestNumber,
        customerName: String(request.customerName),
        status: "REQUESTED",
        reason: body.reason,
        fromRoute: request.route,
        warehouse: MOCK_PRICING_WAREHOUSES.find((item) => item.id === body.warehouseId) ?? null,
        lines: route.lines.map((line) => ({
          lineId: line.lineId,
          sku: line.sku,
          fromProducer: line.producer,
          toProducer:
            MOCK_PRICING_PRODUCERS.find(
              (p) => p.id === body.lines.find((l) => l.lineId === line.lineId)?.producerId,
            ) ?? null,
        })),
        requestedBy: mockUser(await actorId(), "Điều phối demo"),
        requestedAt: mockIso(),
        version: 0,
      };
      addMockRouteChange(change);
      request.openRouteChange = {
        id: change.id,
        status: "REQUESTED",
        requestedAt: String(change.requestedAt),
      };
      return ok(change, 201);
    }),
  );
  registerMockRoute("GET", "/route-changes", (config) =>
    permissionGuard(ROUTE_CHANGE_PERMISSIONS.read, () => {
      const query = queryOf(config);
      const rows = mockRouteChanges()
        .filter((change) => !query.get("status") || change.status === query.get("status"))
        .filter(
          (change) =>
            !query.get("pricingRequestId") ||
            change.pricingRequestId === query.get("pricingRequestId"),
        );
      return ok(pageOf(rows, Number(query.get("page") ?? 0), Number(query.get("size") ?? 20)));
    }),
  );
  registerMockRoute("GET", "/route-changes/:id", (config) =>
    permissionGuard(ROUTE_CHANGE_PERMISSIONS.read, () => {
      const change = mockRouteChanges().find((item) => item.id === pathParams(config).id);
      return change ? ok(change) : fail(404, "ROUTE_CHANGE_NOT_FOUND", "No route change");
    }),
  );
  registerMockRoute("POST", "/route-changes/:id/costing", (config) =>
    permissionGuard(ROUTE_CHANGE_PERMISSIONS.update, async () => {
      const change = locked(config, ["REQUESTED"]);
      if (!isChange(change)) return change;
      const body = bodyOf(config) as {
        lines: { lineId: string; unitCost: number }[];
        note: string | null;
      };
      const lines = (change.lines as Record<string, unknown>[]).map((line) => {
        const proposed = body.lines.find((item) => item.lineId === line.lineId)?.unitCost ?? 0;
        return {
          ...line,
          currentUnitCost: 1000,
          proposedUnitCost: proposed,
          rose: proposed > 1000,
        };
      });
      const rose = lines.some((line) => line.rose);
      const patch = {
        lines,
        costRose: rose,
        costNote: body.note,
        costedBy: mockUser(await actorId(), "Kế toán demo"),
        costedAt: mockIso(),
      };
      if (rose)
        return ok(
          Object.assign(change, patch, {
            status: "AWAITING_APPROVAL",
            version: change.version + 1,
          }),
        );
      return close(change, { ...patch, status: "APPLIED", appliedRouteNo: 2 });
    }),
  );
  const decide = (tail: string, permission: PermissionCode, statuses: string[], status: string) =>
    registerMockRoute("POST", `/route-changes/:id/${tail}`, (config) =>
      permissionGuard(permission, async () => {
        const change = locked(config, statuses);
        if (!isChange(change)) return change;
        const me = await actorId();
        const asker = (change.requestedBy as { id: string }).id;
        const coster = (change.costedBy as { id: string } | undefined)?.id;
        if (tail !== "withdrawal" && (me === asker || me === coster))
          return fail(403, "ROUTE_CHANGE_SAME_PERSON", "Not by the same person");
        return close(change, {
          status,
          decidedAt: mockIso(),
          decisionNote: bodyOf(config).reason ?? null,
        });
      }),
    );
  decide("approval", ROUTE_CHANGE_PERMISSIONS.approve, ["AWAITING_APPROVAL"], "APPLIED");
  decide("rejection", ROUTE_CHANGE_PERMISSIONS.approve, ["AWAITING_APPROVAL"], "REJECTED");
  decide(
    "withdrawal",
    ROUTE_CHANGE_PERMISSIONS.create,
    ["REQUESTED", "AWAITING_APPROVAL"],
    "WITHDRAWN",
  );
}
