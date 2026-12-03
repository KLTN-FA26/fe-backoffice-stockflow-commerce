import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { PICK_LINE_LABELS as L } from "@/constants";

import {
  LPN_1,
  LPN_2,
  LPN_3,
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
import { IDENTITIES, scanCode } from "../../__fixtures__/render";
import { apiTask } from "../../__fixtures__/task";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));

afterEach(() => vi.restoreAllMocks());

const BIN = "HN-A01-01-01-A";
const OTHER_BIN = "HN-A02-02-01-B";
// Dòng 1 + 2 cùng bin (một điểm dừng, 2 thùng); dòng 3 ở bin khác
const lines = () =>
  apiPickLines().map((l) => (l.lineId === PICK_LINE_2 ? { ...l, locationCode: BIN } : l));

describe("Một bin nhiều thùng: chỉ quét LPN, thùng nào trước cũng được (PICK-LPN-0303, BR-10)", () => {
  it("quét LPN thùng thứ hai trước → xác nhận đúng dòng đó với vị trí của dòng; hộp ở lại cho thùng còn lại; hết thùng thì đóng", async () => {
    const user = userEvent.setup();
    const { post } = renderPickingDetail(
      IDENTITIES.warehouseStaff,
      apiTask({ pickStatus: "PICKING" }),
      { lines: lines(), searchParams: WALK_ALL },
    );

    const dialog = await openStop(user, BIN);
    expect(within(dialog).getByText(L.binProgress(0, 2, BIN))).toBeInTheDocument();
    // Hộp chỉ có ô LPN — không có bước quét vị trí
    expect(within(dialog).queryByLabelText(/vị trí/i)).toBeNull();
    // Thùng gợi ý là #1 nhưng picker cầm thùng #2 trước
    await scanCode(user, L.scanLpn, LPN_2, dialog);
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(
        linePath(PICK_LINE_2, "confirmation"),
        { locationCode: BIN, lpn: LPN_2 },
        expect.anything(),
      ),
    );

    // Hộp ở lại cho thùng còn lại, quét thẳng LPN
    expect(await within(dialog).findByText(L.binProgress(1, 2, BIN))).toBeInTheDocument();
    await scanCode(user, L.scanLpn, LPN_1, dialog);
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(
        linePath(PICK_LINE_1, "confirmation"),
        { locationCode: BIN, lpn: LPN_1 },
        expect.anything(),
      ),
    );
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("bin khác cũng không đòi quét vị trí: hộp chỉ có ô LPN, chưa quét thì chưa gọi BE", async () => {
    const user = userEvent.setup();
    const { post } = renderPickingDetail(
      IDENTITIES.warehouseStaff,
      apiTask({ pickStatus: "PICKING" }),
      { lines: lines(), searchParams: WALK_ALL },
    );
    const other = await openStop(user, OTHER_BIN);
    expect(within(other).getByLabelText(L.scanLpn)).toBeEnabled();
    expect(post.mock.calls.some(([url]) => url === linePath(PICK_LINE_3, "confirmation"))).toBe(
      false,
    );
    // Quét LPN của thùng ở bin này → gửi vị trí của chính dòng 3
    await scanCode(user, L.scanLpn, LPN_3, other);
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(
        linePath(PICK_LINE_3, "confirmation"),
        { locationCode: OTHER_BIN, lpn: LPN_3 },
        expect.anything(),
      ),
    );
  });
});
