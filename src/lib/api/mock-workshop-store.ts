/**
 * Mock store — xưởng in của kho (ADR-0023; BE `WorkshopResponse`). Dùng chung cho màn Xưởng in, Đơn sản xuất, hàng chờ mẫu
 * in và bộ khuôn. ASSUMPTION (mock-only): ba xưởng của kho HCM, một xưởng đã ngừng dùng và chưa khai cách in nào.
 */

import { MOCK_PRINT_METHODS } from "./mock-print-methods";
import { MOCK_WAREHOUSE_ID } from "./mock-routes-goods-receipts-store";
import { getWarehouseStore } from "./mock-warehouse-store";

export interface MockWorkshopMethod {
  id: string;
  minOrderQuantity: number | null;
  leadTimeDays: number | null;
}

export interface MockWorkshop {
  id: string;
  warehouseId: string;
  code: string;
  name: string;
  managerName: string | null;
  managerPhone: string | null;
  standardLeadDays: number;
  status: "ACTIVE" | "INACTIVE";
  printMethods: MockWorkshopMethod[];
  version: number;
}

/** Id và tên cố định: đơn sản xuất và bộ khuôn mẫu trỏ tới hai xưởng này. */
export const MOCK_WORKSHOPS = [
  { id: "33333333-3333-4333-8333-333333333301", code: "HCM-X1", name: "Xưởng Bình Dương" },
  { id: "33333333-3333-4333-8333-333333333302", code: "HCM-X2", name: "Xưởng Long An" },
] as const;

const methodId = (code: string) =>
  MOCK_PRINT_METHODS.find((method) => method.code === code)?.id ?? "";
const prints = (code: string, minOrderQuantity: number | null = null) => ({
  id: methodId(code),
  minOrderQuantity,
  leadTimeDays: null,
});

function seed(): MockWorkshop[] {
  const [first, second] = MOCK_WORKSHOPS;
  const base = { warehouseId: MOCK_WAREHOUSE_ID, status: "ACTIVE" as const, version: 0 };
  return [
    {
      ...base,
      ...first,
      managerName: "Tổ trưởng xưởng 1",
      managerPhone: "0900 000 001",
      standardLeadDays: 14,
      printMethods: [prints("SCREEN", 5_000), prints("FLEXO")],
    },
    {
      ...base,
      ...second,
      managerName: null,
      managerPhone: null,
      standardLeadDays: 10,
      printMethods: [prints("FLEXO"), prints("OFFSET", 10_000)],
    },
    {
      ...base,
      id: "33333333-3333-4333-8333-333333333303",
      code: "HCM-X3",
      name: "Xưởng Thủ Đức",
      managerName: null,
      managerPhone: null,
      standardLeadDays: 14,
      status: "INACTIVE",
      printMethods: [],
    },
  ];
}

let workshops = seed();

export const mockWorkshops = (): MockWorkshop[] => workshops;
export const mockWorkshopOf = (id: string) => workshops.find((workshop) => workshop.id === id);
export const addMockWorkshop = (workshop: MockWorkshop): void => {
  workshops = [...workshops, workshop];
};
export const resetMockWorkshops = (): void => {
  workshops = seed();
};

/** BE `WorkshopResponse`: tên kho, tên và số đang áp dụng của từng cách in; `usage` chỉ ở chi tiết. */
export function mockWorkshopView(workshop: MockWorkshop, usage?: Record<string, number>) {
  const warehouse = getWarehouseStore().warehouses.get(workshop.warehouseId);
  return {
    ...workshop,
    warehouseCode: warehouse?.prefix ?? null,
    warehouseName: warehouse?.name ?? null,
    printMethods: workshop.printMethods.flatMap((declared) => {
      const method = MOCK_PRINT_METHODS.find((item) => item.id === declared.id);
      if (!method) return [];
      return {
        ...declared,
        code: method.code,
        name: method.name,
        status: method.status,
        effectiveMinOrderQuantity: declared.minOrderQuantity,
        effectiveLeadTimeDays: declared.leadTimeDays,
      };
    }),
    usage: usage ?? null,
  };
}
