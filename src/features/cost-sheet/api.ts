/**
 * Cost sheets — API (BE `CostSheetController`, `MarginPolicyController` margin-override, `SkuComparisonController`).
 * Parsed once here. Every handler is behind `sales-cost-sheets` except the band (`sales-margin-policies:UPDATE`). There is
 * no `POST /cost-sheets` any more: costs are entered on a pricing request (`pricing-api.ts`, HOP-DONG-API §4.4).
 */

import { z } from "zod";

import { PAGE_SIZE } from "@/constants";
import { api } from "@/lib/api/client";

import { costComparisonDtoSchema } from "./comparison-schemas";
import {
  copyCandidateDtoSchema,
  costSheetDtoSchema,
  costSheetPageDtoSchema,
  expiringSheetDtoSchema,
  printProductTypeOptionSchema,
} from "./schemas";

import type { ListQueryParams, PaginatedResponse } from "@/lib/api/query-factory";
import type { OverrideBody } from "./input-schemas";
import type {
  CopyCandidate,
  CostComparison,
  CostSheet,
  CostSheetState,
  ExpiringSheet,
  MarginLayer,
  PrintProductTypeOption,
} from "./types";

const BASE = "/cost-sheets";
const sheetPath = (id: string, suffix = "") => `${BASE}/${encodeURIComponent(id)}${suffix}`;
const skuPath = (sku: string, suffix: string) =>
  `/customer-skus/${encodeURIComponent(sku)}${suffix}`;

export interface ListCostSheetParams extends ListQueryParams {
  page?: number;
  size?: number;
  sort?: string;
  customerId?: string;
  sku?: string;
  printProductTypeId?: string;
  state?: CostSheetState;
  expiringWithinDays?: number;
  hasOwnBand?: boolean;
  layer?: MarginLayer;
  /** The sheets of one pricing request (HOP-DONG-API §4.4). */
  pricingRequestId?: string;
}

/** `GET /cost-sheets`: the sheets in force, each with its band (one break per request sheet, several on an old one). */
export async function listCostSheets(
  params: ListCostSheetParams,
  signal?: AbortSignal,
): Promise<PaginatedResponse<CostSheet>> {
  const { page = 0, size = PAGE_SIZE.md, sort, ...filters } = params;
  const query = new URLSearchParams({ page: String(Math.max(0, page)), size: String(size) });
  if (sort) query.set("sort", sort);
  for (const [key, value] of Object.entries(filters)) {
    if (value !== undefined && value !== null && value !== "") query.set(key, String(value));
  }
  const { data } = await api.get<unknown>(BASE, { params: query, signal });
  return costSheetPageDtoSchema.parse(data);
}

/** One sheet with its bands and its history. */
export async function getCostSheet(id: string, signal?: AbortSignal): Promise<CostSheet> {
  const { data } = await api.get<unknown>(sheetPath(id), { signal });
  return costSheetDtoSchema.parse(data);
}

/** Every sheet of a SKU, newest first (finds the sheet this one replaced, for "Giữ như bảng trước"). */
export async function listSheetsOfSku(sku: string, signal?: AbortSignal): Promise<CostSheet[]> {
  const { data } = await api.get<unknown>(skuPath(sku, "/cost-sheets"), { signal });
  return z.array(costSheetDtoSchema).parse(data);
}

/** `GET /cost-sheets/expiring?withinDays` — without days, the policy's notice days. */
export async function listExpiringSheets(
  withinDays: number | undefined,
  signal?: AbortSignal,
): Promise<ExpiringSheet[]> {
  const params = withinDays === undefined ? undefined : { withinDays };
  const { data } = await api.get<unknown>(`${BASE}/expiring`, { params, signal });
  return z.array(expiringSheetDtoSchema).parse(data);
}

export async function listCopyCandidates(
  sku: string,
  signal?: AbortSignal,
): Promise<CopyCandidate[]> {
  const { data } = await api.get<unknown>(skuPath(sku, "/cost-copy-candidates"), { signal });
  return z.array(copyCandidateDtoSchema).parse(data);
}

export async function getSheetComparison(
  id: string,
  signal?: AbortSignal,
): Promise<CostComparison> {
  const { data } = await api.get<unknown>(sheetPath(id, "/comparison"), { signal });
  return costComparisonDtoSchema.parse(data);
}

/** "Gia hạn": 409 COST_SHEET_SUPERSEDED carries `details.activeSheetId`. */
export async function extendCostSheet(input: { id: string; version: number }): Promise<CostSheet> {
  const { data } = await api.post<unknown>(sheetPath(input.id, "/extension"), {
    version: input.version,
  });
  return costSheetDtoSchema.parse(data);
}

/** `PUT …/margin-override`: no `version` for the sheet's first band, the band's version after. */
export async function putMarginOverride(input: {
  id: string;
  body: OverrideBody;
}): Promise<CostSheet> {
  const { data } = await api.put<unknown>(sheetPath(input.id, "/margin-override"), input.body);
  return costSheetDtoSchema.parse(data);
}

/** `DELETE …/margin-override?version&note` — the BE names the reason `note` here (MarginPolicyController). */
export async function deleteMarginOverride(input: {
  id: string;
  version: number;
  note: string;
}): Promise<CostSheet> {
  const { data } = await api.delete<unknown>(sheetPath(input.id, "/margin-override"), {
    params: { version: input.version, note: input.note },
  });
  return costSheetDtoSchema.parse(data);
}

/** Print product types for the type filter (`product-print-methods:READ`; the Accountant reads the page's own). */
export async function listPrintProductTypes(
  signal?: AbortSignal,
): Promise<PrintProductTypeOption[]> {
  const { data } = await api.get<unknown>("/print-product-types", { signal });
  return z.array(printProductTypeOptionSchema).parse(data);
}
