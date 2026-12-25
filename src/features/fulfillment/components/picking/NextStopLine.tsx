import { PICK_LINE_LABELS } from "@/constants";
import { CodeText } from "@/components/shared/CodeText";

import type { PickRouteStop } from "@/features/fulfillment/types";

const L = PICK_LINE_LABELS.route;
/** Ô kệ có nhiều thùng hơn số này thì phần còn lại ghi "+N" để vẫn gọn trên bản đồ. */
const MAX_LPNS = 6;

/**
 * Điểm dừng kế tiếp bằng chữ, ngay trên bản đồ: tới ô kệ nào, mấy thùng, rồi mã các thùng cần lấy ở đó — không phải bấm
 * vào kệ rồi bấm tiếp vào ô kệ mới biết. Thứ tự điểm dừng là của BE, ở đây chỉ ghi lại điểm đầu.
 */
export function NextStopLine({
  stop,
  lpnOf,
}: {
  stop: PickRouteStop;
  lpnOf?: (lineId: string) => string | null | undefined;
}) {
  const lpns = stop.lineIds.map((lineId) => lpnOf?.(lineId)).filter((lpn) => !!lpn);
  const hidden = lpns.length - MAX_LPNS;
  return (
    <p className="text-ink-secondary flex flex-wrap items-baseline gap-x-3 gap-y-1 text-[0.8125rem] tabular-nums">
      <span className="text-ink-primary font-semibold">
        <CodeText>{L.goTo(stop.locationCode, stop.lineIds.length)}</CodeText>
      </span>
      {lpns.length > 0 && (
        <span>
          <CodeText>{lpns.slice(0, MAX_LPNS).join(", ")}</CodeText>
          {hidden > 0 && ` +${hidden}`}
        </span>
      )}
    </p>
  );
}
