import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { PICK_LINE_LABELS as L } from "@/constants";

import {
  LPN_1,
  LPN_2,
  PICK_LINE_1,
  PICK_LINE_2,
  PICK_LINE_3,
  apiPickLines,
} from "../../__fixtures__/pick-lines";
import { linePath, renderPickingDetail } from "../../__fixtures__/picking-detail";
import { IDENTITIES } from "../../__fixtures__/render";
import { apiTask } from "../../__fixtures__/task";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));

afterEach(() => vi.restoreAllMocks());

const BIN = "HN-A01-01-01-A";
// Dòng 1 + 2 cùng bin (một điểm dừng, 2 thùng); dòng 3 ở bin khác
const lines = () =>
  apiPickLines().map((l) => (l.lineId === PICK_LINE_2 ? { ...l, locationCode: BIN } : l));

describe("Một điểm dừng nhiều thùng: quét vị trí một lần, LPN từng thùng (docs 07 §4.2 bước 5, BR-10)", () => {
  it("thùng kế cùng bin chỉ cần quét LPN; bin khác phải quét lại vị trí", async () => {
    const user = userEvent.setup();
    const { post } = renderPickingDetail(
      IDENTITIES.warehouseStaff,
      apiTask({ pickStatus: "PICKING" }),
      {
        lines: lines(),
      },
    );

    // Cùng bin sắp theo SKU: dòng #2 (MUG-WHT) trước #1 (TEE-BLK-M)
    expect(await screen.findByText(L.confirmTitle(2))).toBeInTheDocument();
    await user.type(screen.getByLabelText(L.scanLocation), `${BIN}{Enter}`);
    await user.type(await screen.findByLabelText(L.scanLpn), `${LPN_2}{Enter}`);

    // Dòng #1 cùng bin: ô vị trí đã nhận sẵn, quét thẳng LPN
    expect(await screen.findByText(L.confirmTitle(1))).toBeInTheDocument();
    expect(screen.getByLabelText(L.scanLocation)).toBeDisabled();
    expect(screen.getAllByText(L.locationOk(BIN)).length).toBeGreaterThan(0);
    await user.type(screen.getByLabelText(L.scanLpn), `${LPN_1}{Enter}`);
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(
        linePath(PICK_LINE_1, "confirmation"),
        { locationCode: BIN, lpn: LPN_1 },
        expect.anything(),
      ),
    );

    // Dòng 3 ở bin khác: phải quét vị trí trước, ô LPN còn khoá
    expect(await screen.findByText(L.confirmTitle(3))).toBeInTheDocument();
    expect(screen.getByLabelText(L.scanLocation)).toBeEnabled();
    expect(screen.getByLabelText(L.scanLpn)).toBeDisabled();
    expect(post).not.toHaveBeenCalledWith(
      linePath(PICK_LINE_3, "confirmation"),
      expect.anything(),
      expect.anything(),
    );
  });
});
