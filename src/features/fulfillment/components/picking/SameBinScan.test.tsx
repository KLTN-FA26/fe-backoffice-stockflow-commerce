import { screen, waitFor, within } from "@testing-library/react";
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
import {
  WALK_ALL,
  linePath,
  openStop,
  renderPickingDetail,
} from "../../__fixtures__/picking-detail";
import { IDENTITIES } from "../../__fixtures__/render";
import { apiTask } from "../../__fixtures__/task";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));

afterEach(() => vi.restoreAllMocks());

const BIN = "HN-A01-01-01-A";
// Dòng 1 + 2 cùng bin (một điểm dừng, 2 thùng); dòng 3 ở bin khác
const lines = () =>
  apiPickLines().map((l) => (l.lineId === PICK_LINE_2 ? { ...l, locationCode: BIN } : l));

describe("Một bin nhiều thùng: quét vị trí một lần, LPN thùng nào trước cũng được (docs 07 §4.2 bước 5, BR-10)", () => {
  it("quét LPN thùng thứ hai trước → xác nhận đúng dòng đó; hộp ở lại, thùng còn lại chỉ cần LPN; hết thùng thì đóng", async () => {
    const user = userEvent.setup();
    const { post } = renderPickingDetail(
      IDENTITIES.warehouseStaff,
      apiTask({ pickStatus: "PICKING" }),
      { lines: lines(), searchParams: WALK_ALL },
    );

    const dialog = await openStop(user, BIN);
    expect(within(dialog).getByText(L.binProgress(0, 2, BIN))).toBeInTheDocument();
    await user.type(within(dialog).getByLabelText(L.scanLocation), `${BIN}{Enter}`);
    // Thùng gợi ý là #1 nhưng picker cầm thùng #2 trước
    await user.type(await within(dialog).findByLabelText(L.scanLpn), `${LPN_2}{Enter}`);
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(
        linePath(PICK_LINE_2, "confirmation"),
        { locationCode: BIN, lpn: LPN_2 },
        expect.anything(),
      ),
    );

    // Hộp ở lại cho thùng còn lại: vị trí đã nhận sẵn, quét thẳng LPN
    expect(await within(dialog).findByText(L.binProgress(1, 2, BIN))).toBeInTheDocument();
    expect(within(dialog).getByLabelText(L.scanLocation)).toBeDisabled();
    await user.type(within(dialog).getByLabelText(L.scanLpn), `${LPN_1}{Enter}`);
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(
        linePath(PICK_LINE_1, "confirmation"),
        { locationCode: BIN, lpn: LPN_1 },
        expect.anything(),
      ),
    );
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

    // Dòng 3 ở bin khác: phải quét vị trí trước, ô LPN còn khoá
    const other = await openStop(user, "HN-A02-02-01-B");
    expect(within(other).getByLabelText(L.scanLocation)).toBeEnabled();
    expect(within(other).getByLabelText(L.scanLpn)).toBeDisabled();
    expect(post).not.toHaveBeenCalledWith(
      linePath(PICK_LINE_3, "confirmation"),
      expect.anything(),
      expect.anything(),
    );
  });
});
