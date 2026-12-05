import { useState } from "react";

import { cartonCheckErrorMessage } from "@/features/fulfillment/carton-check-errors";
import { cartonsWithoutLabel } from "@/features/fulfillment/carton-check-lifecycle";
import { useLabelCartons } from "@/features/fulfillment/carton-check-mutations";

import type { CartonCheckSession } from "@/features/fulfillment/carton-check-types";

/** Hộp in PDF nhãn đang mở: `lpns` bỏ trống = mọi thùng có nhãn chưa vào shipment. */
export interface LabelPrintRequest {
  lpns: readonly string[] | undefined;
  autoGenerate: boolean;
}

/**
 * Phát nhãn (SPEC 04/12 §1: bắt đầu phiên → máy chủ phát nhãn → "In bộ mẫu in"): `issueOnly()` ngay sau `packing-start` phát
 * nhãn v1 cho thùng chưa có nhãn, KHÔNG mở PDF — in là việc của "Tạo mẫu in" / "In mẫu in" (`CartonCheckHeaderActions`); `issue({ all: false })`
 * (mục "In nhãn thùng mới (n)") phát rồi in đúng các thùng vừa được phát (BE ghi lần in của nhãn lẻ). Đơn treo (`PACK_ORDER_ON_HOLD`) và SKU thiếu quy cách
 * (`CARTON_SPEC_UNMEASURED`) đã có thông báo riêng ở đầu trạm nên không hiện thêm lỗi; lỗi khác hiện một câu ngắn
 * (không toast). Hộp thoại được màn trạm dựng, các nút (Bắt đầu, In nhãn thùng mới, In từng thùng) cùng dùng.
 */
export function useLabelPrint(session: CartonCheckSession) {
  const label = useLabelCartons();
  const [dialog, setDialog] = useState<LabelPrintRequest | null>(null);
  const [error, setError] = useState<string | null>(null);

  const issue = ({ all, print = true }: { all: boolean; print?: boolean }) => {
    setError(null);
    // Các thùng chưa có nhãn lúc bấm — chỉ in đúng những thùng này khi không phải lần in đầu của phiên
    const fresh = cartonsWithoutLabel(session).map((carton) => carton.lpn);
    label.mutate(
      { taskId: session.taskId },
      {
        onSuccess: () => {
          if (print) {
            setDialog({ lpns: all || fresh.length === 0 ? undefined : fresh, autoGenerate: true });
          }
        },
        onError: (failure) => {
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
    error,
    dialog,
    openPrint: (request: LabelPrintRequest) => setDialog(request),
    closePrint: () => setDialog(null),
  };
}

export type LabelPrint = ReturnType<typeof useLabelPrint>;
