/**
 * Xưởng in của kho (ADR-0023), base `/api/v1` — BE `WorkshopController`:
 *
 *   GET  /workshops?warehouseId&status   → Workshop[]  (workshops:READ; theo mã kho rồi mã xưởng, không phân trang)
 *   GET  /workshops/progress?warehouseId → WorkshopProgress[]  (workshops:READ; mọi xưởng đang dùng, xưởng đã ngừng chỉ khi
 *                                          còn đơn đang làm; người theo kho chỉ nhận xưởng của kho mình, khác /workshops)
 *   GET  /workshops/{id}                 → Workshop kèm `usage` (404 WORKSHOP_NOT_FOUND)
 *   POST /workshops                      → 201 Workshop (:CREATE; 409 WORKSHOP_CODE_TAKEN / WORKSHOP_NAME_TAKEN)
 *   PUT  /workshops/{id} {version, …}    → Workshop     (:UPDATE; kho và mã không đổi)
 *   POST /workshops/{id}/deactivation · /activation {version} → Workshop  (:UPDATE; không bao giờ bị từ chối vì còn việc)
 */

import { WORKSHOP_LIMITS } from "@/constants";
import { api } from "@/lib/api/client";

import {
  printMethodChoiceListDto,
  workshopDto,
  workshopListDto,
  workshopProgressListDto,
} from "./schemas";

import type {
  CreateWorkshopBody,
  PrintMethodChoice,
  UpdateWorkshopInput,
  Workshop,
  WorkshopFormValues,
  WorkshopProgress,
  WorkshopVersionInput,
} from "./types";

export const WORKSHOPS_PATH = "/workshops";
const workshopPath = (id: string, tail = "") =>
  `${WORKSHOPS_PATH}/${encodeURIComponent(id)}${tail}`;

export async function listWorkshops(signal?: AbortSignal): Promise<Workshop[]> {
  const { data } = await api.get<unknown>(WORKSHOPS_PATH, { signal });
  return workshopListDto.parse(data);
}

export async function listWorkshopProgress(signal?: AbortSignal): Promise<WorkshopProgress[]> {
  const { data } = await api.get<unknown>(`${WORKSHOPS_PATH}/progress`, { signal });
  return workshopProgressListDto.parse(data);
}

export async function getWorkshop(id: string, signal?: AbortSignal): Promise<Workshop> {
  const { data } = await api.get<unknown>(workshopPath(id), { signal });
  return workshopDto.parse(data);
}

export async function createWorkshop(body: CreateWorkshopBody): Promise<Workshop> {
  const { data } = await api.post<unknown>(WORKSHOPS_PATH, body);
  return workshopDto.parse(data);
}

export async function updateWorkshop({ id, body }: UpdateWorkshopInput): Promise<Workshop> {
  const { data } = await api.put<unknown>(workshopPath(id), body);
  return workshopDto.parse(data);
}

const changeStatus =
  (tail: "/deactivation" | "/activation") =>
  async ({ id, version }: WorkshopVersionInput): Promise<Workshop> => {
    const { data } = await api.post<unknown>(workshopPath(id, tail), { version });
    return workshopDto.parse(data);
  };

export const deactivateWorkshop = changeStatus("/deactivation");
export const activateWorkshop = changeStatus("/activation");

/** Cách in đang dùng để khai (cần `product-print-methods:READ`). */
export async function listPrintMethodChoices(signal?: AbortSignal): Promise<PrintMethodChoice[]> {
  const { data } = await api.get<unknown>("/print-methods", {
    params: { status: "ACTIVE" },
    signal,
  });
  return printMethodChoiceListDto.parse(data);
}

const optional = (value: string) => (value === "" ? undefined : value);
const optionalInt = (value: string) => (value === "" ? null : Number(value));

/** Giá trị form đã kiểm → phần chung của body. Ngày làm chuẩn trống → 14 ngày. */
function fieldsOf(values: WorkshopFormValues) {
  return {
    name: values.name,
    managerName: optional(values.managerName),
    managerPhone: optional(values.managerPhone),
    standardLeadDays:
      values.standardLeadDays === ""
        ? WORKSHOP_LIMITS.leadDaysDefault
        : Number(values.standardLeadDays),
    printMethods: values.printMethods.map((method) => ({
      id: method.id,
      minOrderQuantity: optionalInt(method.minOrderQuantity),
      leadTimeDays: optionalInt(method.leadTimeDays),
    })),
  };
}

export const createBodyOf = (values: WorkshopFormValues): CreateWorkshopBody => ({
  warehouseId: values.warehouseId,
  code: values.code.toUpperCase(),
  ...fieldsOf(values),
});

export const updateInputOf = (
  values: WorkshopFormValues,
  workshop: Pick<Workshop, "id" | "version">,
): UpdateWorkshopInput => ({
  id: workshop.id,
  body: { version: workshop.version, ...fieldsOf(values) },
});

const textOf = (value: number | null | undefined) => (value == null ? "" : String(value));

/** Bản ghi → giá trị form (sửa); không có bản ghi → form trống. */
export function workshopFormValuesOf(workshop?: Workshop): WorkshopFormValues {
  return {
    warehouseId: workshop?.warehouseId ?? "",
    code: workshop?.code ?? "",
    name: workshop?.name ?? "",
    managerName: workshop?.managerName ?? "",
    managerPhone: workshop?.managerPhone ?? "",
    standardLeadDays: String(workshop?.standardLeadDays ?? WORKSHOP_LIMITS.leadDaysDefault),
    printMethods: (workshop?.printMethods ?? []).map((method) => ({
      id: method.id,
      minOrderQuantity: textOf(method.minOrderQuantity),
      leadTimeDays: textOf(method.leadTimeDays),
    })),
  };
}
