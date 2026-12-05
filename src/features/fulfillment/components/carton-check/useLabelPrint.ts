import { useState } from "react";

import { openPendingTab } from "@/lib/files/open-blob";
import { cartonCheckErrorMessage } from "@/features/fulfillment/carton-check-errors";
import { cartonsWithoutLabel } from "@/features/fulfillment/carton-check-lifecycle";
import {
  useLabelCartons,
  usePrintShippingLabels,
} from "@/features/fulfillment/carton-check-mutations";

import type { PendingTab } from "@/lib/files/open-blob";
import type { CartonCheckSession } from "@/features/fulfillment/carton-check-types";

/** In PDF nhãn: `lpns` bỏ trống = mọi thùng có nhãn chưa bàn giao; `tab` = tab đã mở sẵn lúc bấm (vd hộp In lại nhãn). */
export interface LabelPrintRequest {
  lpns: readonly string[] | undefined;
  tab?: PendingTab;
}

/**
 * Phát nhãn và in PDF nhãn giao hàng của trạm (SPEC 04/12 §1): `issueOnly()` ngay sau `packing-start` phát nhãn v1 cho thùng
 * chưa có nhãn, KHÔNG mở PDF — in cả phiên là việc của "Tạo mẫu in" / "In mẫu in" (`CartonCheckHeaderActions`). `openPrint`
 * (in nhãn một thùng, các thùng đã có nhãn, nhãn vừa in lại) mở PDF ở TAB MỚI — trang xem PDF bình thường của trình duyệt,
 * không hộp xem trước trong trang, không tự gọi lệnh in (anh chốt 05/12/2026); BE ghi lần in khi tạo file. Đơn treo
 * (`PACK_ORDER_ON_HOLD`) và SKU thiếu quy cách (`CARTON_SPEC_UNMEASURED`) đã có thông báo riêng ở đầu trạm nên không hiện
 * thêm lỗi khi phát nhãn; lỗi khác hiện một câu ngắn (không toast).
 */
export function useLabelPrint(session: CartonCheckSession) {
  const label = useLabelCartons();
  const labels = usePrintShippingLabels();
  const [error, setError] = useState<string | null>(null);

  const openPrint = ({ lpns, tab = openPendingTab() }: LabelPrintRequest) => {
    setError(null);
    labels.mutate(
      { taskId: session.taskId, lpns },
      {
        onSuccess: ({ blob, fileName }) => tab.show(blob, fileName),
        onError: (failure) => {
          tab.close();
          setError(cartonCheckErrorMessage(failure, { context: "print" }));
        },
      },
    );
  };

  const issue = ({ all, print = true }: { all: boolean; print?: boolean }) => {
    setError(null);
    // Các thùng chưa có nhãn lúc bấm — chỉ in đúng những thùng này khi không phải lần in đầu của phiên
    const fresh = cartonsWithoutLabel(session).map((carton) => carton.lpn);
    const tab = print ? openPendingTab() : undefined;
    label.mutate(
      { taskId: session.taskId },
      {
        onSuccess: () => {
          if (tab) openPrint({ lpns: all || fresh.length === 0 ? undefined : fresh, tab });
        },
        onError: (failure) => {
          tab?.close();
          const known = ["PACK_ORDER_ON_HOLD", "CARTON_SPEC_UNMEASURED"];
          const code = failure instanceof Error && "code" in failure ? failure.code : undefined;
          if (typeof code === "string" && known.includes(code)) return;
          setError(cartonCheckErrorMessage(failure, { starterName: session.startedByName }));
        },
      },
    );
  };

  return {
    issue,
    issueOnly: () => issue({ all: true, print: false }),
    issuing: label.isPending,
    printing: labels.isPending,
    error,
    openPrint,
  };
}

export type LabelPrint = ReturnType<typeof useLabelPrint>;
