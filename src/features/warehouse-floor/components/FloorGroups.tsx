import { ADMIN_ROUTES, WORKSPACE_PATHS } from "@/constants";
import { WAREHOUSE_FLOOR_LABELS as L } from "@/constants/warehouse-floor";

import { FloorSectionCard } from "./FloorSectionCard";
import {
  cycleCountRows,
  floorPath,
  loadRows,
  packingRows,
  pickRows,
  productionRows,
  putawayRows,
  putBackRows,
  receiptRows,
} from "./floor-rows";
import { NextUpHero } from "./NextUpHero";
import { QueueBoard } from "./QueueBoard";
import { ShiftStrip } from "./ShiftStrip";

import type { WarehouseFloor } from "../types";
import type { FloorRow } from "./FloorSectionCard";
import type { QueueDef } from "./QueueBoard";

type SectionKey = keyof typeof L.sections;
type RowsOf = (floor: WarehouseFloor) => FloorRow[];

/**
 * Thứ bậc: việc tiếp theo (điểm nhấn) + ca của tôi → việc được giao → hàng đợi của kho → đơn sản xuất sắp về.
 * Thẻ vắng mặt (không có quyền) không vẽ; thẻ trong `failedSections` báo lỗi riêng.
 */
export function FloorGroups({ floor }: { floor: WarehouseFloor }) {
  const failed = new Set(floor.failedSections);
  const has = (key: SectionKey) => floor[key] !== undefined || failed.has(key);
  const def = (key: SectionKey, rows: RowsOf, viewAllHref?: string): QueueDef => ({
    key,
    title: L.sections[key],
    section: floor[key],
    failed: failed.has(key),
    rows: failed.has(key) ? [] : rows(floor),
    viewAllHref,
  });
  const card = (key: SectionKey, rows: RowsOf, viewAllHref?: string) => {
    const { title, section, failed: isFailed, rows: list } = def(key, rows, viewAllHref);
    return (
      <FloorSectionCard
        id={key}
        title={title}
        section={section}
        failed={isFailed}
        rows={list}
        viewAllHref={viewAllHref}
      />
    );
  };

  const queues: QueueDef[] = [
    def("putawayWaiting", putawayRows, floorPath(floor, WORKSPACE_PATHS.putaway)),
    def("packingQueue", packingRows, floorPath(floor, WORKSPACE_PATHS.packing)),
    def("putBacks", putBackRows, floorPath(floor, WORKSPACE_PATHS.putBacks)),
    def("receiptsInProgress", receiptRows, floorPath(floor, WORKSPACE_PATHS.receiving)),
    def("loadsToLoad", loadRows, ADMIN_ROUTES.loads.list),
  ].filter((q) => has(q.key as SectionKey));
  const mine = has("myPickTasks") || has("myCycleCounts");

  // Tablet: việc trước, "Ca của tôi" xuống cuối; màn rộng: ca nằm cạnh việc tiếp theo
  const wide = "xl:col-span-2";
  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <NextUpHero floor={floor} />
      <div className="order-last xl:order-none">
        <ShiftStrip shift={floor.myShift} />
      </div>
      {mine && (
        <section
          aria-label={L.groups.mine}
          className={`grid grid-cols-1 gap-4 lg:grid-cols-2 ${wide}`}
        >
          {card("myPickTasks", pickRows, floorPath(floor, WORKSPACE_PATHS.picking))}
          {card("myCycleCounts", cycleCountRows, floorPath(floor, WORKSPACE_PATHS.cycleCounts))}
        </section>
      )}
      <div className={wide}>
        <QueueBoard queues={queues} />
      </div>
      {has("incomingProduction") && (
        <div className={wide}>{card("incomingProduction", productionRows)}</div>
      )}
    </div>
  );
}
