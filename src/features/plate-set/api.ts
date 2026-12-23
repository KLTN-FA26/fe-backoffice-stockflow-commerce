/**
 * Bộ khuôn, base `/api/v1` — BE `PlateSetController` (đọc `production-plate-sets:READ`, ghi `:UPDATE`):
 *
 *   GET  /plate-sets?holderWorkshopId&status&expiringWithinDays&sku&customerId&page&size → PageResponse<PlateSetView>
 *   GET  /plate-sets/{id}                    → PlateSetView + history + productionOrders (404 PLATE_SET_NOT_FOUND)
 *   POST /plate-sets/{id}/extension          {version, until?, units?, note}
 *   POST /plate-sets/{id}/remake             {version, cause, companyBorne, borneForQuoteId?, borneForOrderId?, note?}
 *   POST /plate-sets/{id}/full-set           {version, cause, note?}
 *   POST /plate-sets/{id}/retirement         {version, kind, reason}
 *   POST /plate-sets/{id}/transfer           {version, workshopId, note?}  (404 WORKSHOP_NOT_FOUND, 409 WORKSHOP_INACTIVE)
 *   PUT  /plate-sets/{id}/cost               {version, cost, reason}  (`sales-plate-prices:UPDATE`)
 *   GET|PUT /plate-settings                  {expiryNoticeDays, version}
 *
 * Mọi ghi: 409 OPTIMISTIC_LOCK khi version lệch, 409 PLATE_SET_STATE_INVALID (`details.reason`) khi trạng thái không cho.
 * Làm lại / làm đủ bộ trả bộ MỚI (khác id); tiền của nó BE lấy từ bảng giá khuôn, chưa có giá thì `cost` null.
 */

import { PAGE_SIZE } from "@/constants";
import { api } from "@/lib/api/client";

import { plateSetDto, plateSetPageDto, plateSettingDto } from "./schemas";

import type { PlateSetDisplayStatus } from "@/constants/plate-set";
import type {
  CostBody,
  ExtensionBody,
  FullSetBody,
  PlateSet,
  PlateSetActionInput,
  PlateSetting,
  RemakeBody,
  RetirementBody,
  SettingBody,
  TransferBody,
} from "./types";
import type { ListQueryParams, PaginatedResponse } from "@/lib/api/query-factory";

export const PLATE_SETS_PATH = "/plate-sets";
export const PLATE_SETTINGS_PATH = "/plate-settings";
const setPath = (id: string, tail = "") => `${PLATE_SETS_PATH}/${encodeURIComponent(id)}${tail}`;

export interface ListPlateSetParams extends ListQueryParams {
  /** Xưởng đang giữ khuôn, của bất kỳ kho nào. */
  holderWorkshopId?: string;
  status?: PlateSetDisplayStatus;
  expiringWithinDays?: number;
  sku?: string;
  customerId?: string;
}

export async function listPlateSets(
  params: ListPlateSetParams,
  signal?: AbortSignal,
): Promise<PaginatedResponse<PlateSet>> {
  const { data } = await api.get<unknown>(PLATE_SETS_PATH, {
    params: {
      page: Math.max(0, params.page ?? 0),
      size: params.size ?? PAGE_SIZE.md,
      holderWorkshopId: params.holderWorkshopId || undefined,
      status: params.status || undefined,
      expiringWithinDays: params.expiringWithinDays ?? undefined,
      sku: params.sku?.trim() || undefined,
      customerId: params.customerId || undefined,
    },
    signal,
  });
  return plateSetPageDto.parse(data);
}

export async function getPlateSet(id: string, signal?: AbortSignal): Promise<PlateSet> {
  const { data } = await api.get<unknown>(setPath(id), { signal });
  return plateSetDto.parse(data);
}

const post =
  <B>(tail: string) =>
  async ({ id, version, body }: PlateSetActionInput<B>): Promise<PlateSet> => {
    const { data } = await api.post<unknown>(setPath(id, tail), { version, ...body });
    return plateSetDto.parse(data);
  };

export const extendPlateSet = post<ExtensionBody>("/extension");
export const remakePlateSet = post<RemakeBody>("/remake");
export const fullSetPlateSet = post<FullSetBody>("/full-set");
export const retirePlateSet = post<RetirementBody>("/retirement");
export const transferPlateSet = post<TransferBody>("/transfer");

export async function correctPlateSetCost({
  id,
  version,
  body,
}: PlateSetActionInput<CostBody>): Promise<PlateSet> {
  const { data } = await api.put<unknown>(setPath(id, "/cost"), { version, ...body });
  return plateSetDto.parse(data);
}

export async function getPlateSetting(signal?: AbortSignal): Promise<PlateSetting> {
  const { data } = await api.get<unknown>(PLATE_SETTINGS_PATH, { signal });
  return plateSettingDto.parse(data);
}

export async function updatePlateSetting(
  input: SettingBody & { version: number },
): Promise<PlateSetting> {
  const { data } = await api.put<unknown>(PLATE_SETTINGS_PATH, input);
  return plateSettingDto.parse(data);
}
