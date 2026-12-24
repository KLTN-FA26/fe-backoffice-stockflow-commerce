import { PRODUCTION_SCHEDULE_COLUMNS as C, STORAGE_KEYS } from "@/constants";
import { useColumnVisibility } from "@/hooks/use-column-visibility";

export type ScheduleColumn = (typeof C)[keyof typeof C];

/** Thứ tự cột của bảng Đơn sản xuất đang mở. */
export const SCHEDULE_COLUMNS: readonly ScheduleColumn[] = [
  C.CODE,
  C.STATUS,
  C.WORKSHOP,
  C.ORDER,
  C.WINDOW,
  C.WAREHOUSE,
  C.NEED_BY,
  C.EXPECTED,
  C.CARTONS,
  C.ALERTS,
];
/** Ẩn sẵn cho bảng vừa màn 1440: hạn của xưởng là ngày cần hàng — bật lại ở "Chọn cột hiển thị". */
const HIDDEN_BY_DEFAULT: readonly ScheduleColumn[] = [C.WINDOW, C.WAREHOUSE];
const VISIBILITY = {
  defaults: SCHEDULE_COLUMNS.filter((column) => !HIDDEN_BY_DEFAULT.includes(column)),
  /** Mã Đơn sản xuất là link sang chi tiết — luôn hiện. */
  locked: [C.CODE],
};

/** Cột đang hiện của bảng Đơn sản xuất trên lịch — sở thích cá nhân, lưu trên máy, không lên URL. */
export const useScheduleColumns = () =>
  useColumnVisibility<ScheduleColumn>(
    STORAGE_KEYS.adminProductionScheduleConfig,
    SCHEDULE_COLUMNS,
    VISIBILITY,
  );

export type ScheduleColumnsState = ReturnType<typeof useScheduleColumns>;
