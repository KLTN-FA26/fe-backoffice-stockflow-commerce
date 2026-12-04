import { describe, expect, it } from "vitest";

import {
  LINE_A_ID,
  PRINT_SET,
  allPrintedSession,
  apiCarton,
  checkedCarton,
  labeledCarton,
  printedCarton,
  startedSession,
} from "./__fixtures__/carton-check";
import { toCartonCheckSession } from "./carton-check-api";
import {
  completionReadiness,
  findCarton,
  lineCartonUnits,
  removedCartons,
  sortedCartons,
} from "./carton-check-selectors";

import type { CartonCheckSessionDto } from "./carton-check-types";

const session = (dto: CartonCheckSessionDto) => toCartonCheckSession(dto);

describe("completionReadiness — docs 08 §4.4 bước 8, BE-1 (không ai quét thùng)", () => {
  it("(1) chưa in bộ mẫu in (`printSet` null) → chưa Đã kiểm thùng được (BE PACK_PRINT_SET_NOT_PRINTED)", () => {
    const ready = completionReadiness(
      session(startedSession({ cartons: [printedCarton()], printSet: null })),
    );
    expect(ready.printed).toBe(false);
    expect(ready.canFull).toBe(false);
    expect(ready.canPartial).toBe(false);
  });

  it("BE cũ không gửi `printSet` → coi như chưa in", () => {
    const dto = allPrintedSession();
    delete (dto as { printSet?: unknown }).printSet;
    expect(completionReadiness(session(dto)).printed).toBe(false);
  });

  it("(2) thùng chưa có nhãn / nhãn hiện tại chưa in → chưa được (BE LABEL_NOT_PRINTED / LABEL_REPRINT_NEEDED)", () => {
    const ready = completionReadiness(
      session(
        startedSession({
          printSet: PRINT_SET,
          cartons: [
            printedCarton(),
            apiCarton({ packageNo: 2, lpn: "LPN000002" }),
            printedCarton({ packageNo: 3, lpn: "LPN000003", labelVersion: 2, needsReprint: true }),
          ],
        }),
      ),
    );
    expect(ready.unlabeled.map((c) => c.lpn)).toEqual(["LPN000002"]);
    expect(ready.needsReprint.map((c) => c.lpn)).toEqual(["LPN000003"]);
    expect(ready.canFull).toBe(false);
    expect(ready.canPartial).toBe(false);
  });

  it("(3) không có thùng chưa loại chưa vào shipment → không có gì để giao (BE PACK_NOTHING_TO_SHIP)", () => {
    const ready = completionReadiness(
      session(
        startedSession({
          printSet: PRINT_SET,
          cartons: [apiCarton({ status: "REMOVED", removalReason: "DAMAGED" })],
        }),
      ),
    );
    expect(ready.toShip).toEqual([]);
    expect(ready.canFull).toBe(false);
    expect(ready.canPartial).toBe(false);
  });

  it("(4) đã in, thùng To Check có nhãn đã in và đủ số cái → Đã kiểm thùng đủ (không cần quét)", () => {
    const ready = completionReadiness(session(allPrintedSession()));
    expect(ready.toShip).toHaveLength(2);
    expect(ready.missing).toEqual([]);
    expect(ready.canFull).toBe(true);
    expect(ready.canPartial).toBe(false);
  });

  it("(4) thiếu số cái (thùng bị loại) → chỉ giao được một phần; số cái đếm từ thùng, không từ `labeledUnits` của BE", () => {
    const base = allPrintedSession();
    const ready = completionReadiness(
      session({
        ...base,
        cartons: [
          apiCarton({ status: "REMOVED", removalReason: "DAMAGED" }),
          ...base.cartons.slice(1),
        ],
      }),
    );
    expect(ready.missing).toEqual([
      { orderLineId: LINE_A_ID, sku: "TEE-BLK-M", units: 0, wantedUnits: 10 },
    ]);
    expect(ready.canFull).toBe(false);
    expect(ready.canPartial).toBe(true);
  });

  it("thùng đã vào shipment không tính vào shipment kế tiếp, nhưng số cái của nó tính vào dòng (BE unitsOf)", () => {
    const ready = completionReadiness(
      session(
        startedSession({
          printSet: PRINT_SET,
          cartons: [labeledCarton({ shipmentId: "s-1" })],
        }),
      ),
    );
    expect(ready.toShip).toEqual([]);
    expect(ready.missing.map((line) => line.sku)).toEqual(["MUG-WHT-11"]);
    expect(ready.canFull).toBe(false);
  });

  it("dòng không còn cần (wantedUnits = 0) không bị tính thiếu", () => {
    const base = allPrintedSession();
    const ready = completionReadiness(
      session({ ...base, lines: base.lines.map((line) => ({ ...line, wantedUnits: 0 })) }),
    );
    expect(ready.missing).toEqual([]);
  });
});

describe("lineCartonUnits", () => {
  it("cộng số cái các thùng chưa loại của dòng (đã vào shipment hay chưa)", () => {
    const view = session(
      startedSession({
        cartons: [
          printedCarton(),
          labeledCarton({ packageNo: 2, lpn: "LPN000002", shipmentId: "s-1" }),
          apiCarton({
            packageNo: 3,
            lpn: "LPN000003",
            status: "REMOVED",
            removalReason: "DAMAGED",
          }),
        ],
      }),
    );
    expect(lineCartonUnits(view, LINE_A_ID)).toBe(20);
  });
});

describe("findCarton / removedCartons / sortedCartons", () => {
  const mixed = session(
    startedSession({
      cartons: [
        labeledCarton({ packageNo: 3, lpn: "LPN000003" }),
        checkedCarton({ packageNo: 2, lpn: "LPN000002" }),
        apiCarton({ packageNo: 1, lpn: "LPN000001" }),
        apiCarton({ packageNo: 4, lpn: "LPN000004", status: "REMOVED", removalReason: "DAMAGED" }),
      ],
    }),
  );

  it("tìm thùng theo LPN không phân biệt hoa thường", () => {
    expect(findCarton(mixed, " lpn000002 ")?.packageNo).toBe(2);
    expect(findCarton(mixed, "LPN999999")).toBeUndefined();
  });

  it("thùng xếp theo số thứ tự; thùng đã loại liệt kê riêng", () => {
    expect(sortedCartons(mixed).map((c) => c.packageNo)).toEqual([1, 2, 3, 4]);
    expect(removedCartons(mixed).map((c) => c.lpn)).toEqual(["LPN000004"]);
  });
});
