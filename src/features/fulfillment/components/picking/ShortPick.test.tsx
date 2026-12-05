import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  PICK_LINE_ERROR_MESSAGES as LE,
  PICK_LINE_LABELS as L,
  SHORT_PICK_REASONS,
} from "@/constants";
import { ApiError } from "@/lib/api/error";
import { toast } from "@/components/shared/Toast";

import {
  LPN_1,
  LPN_2,
  PICK_LINE_1,
  apiPickLine,
  apiPickLines,
} from "../../__fixtures__/pick-lines";
import {
  REALLOCATED_BIN,
  WALK_ALL,
  linePath,
  openStop,
  renderPickingDetail,
  scanWalkLpn,
} from "../../__fixtures__/picking-detail";
import { IDENTITIES, scanCode } from "../../__fixtures__/render";
import { OTHER_PICKER_ID, apiTask } from "../../__fixtures__/task";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

afterEach(() => vi.restoreAllMocks());

const picking = (assignedUserId?: string) =>
  apiTask({ pickStatus: "PICKING", ...(assignedUserId ? { assignedUserId } : {}) });
/** Dòng 1 đã báo thiếu cả thùng (không thấy thùng ở vị trí), hai dòng còn lại mở. */
const withShortLine = () =>
  apiPickLines().map((line) =>
    line.lineId === PICK_LINE_1
      ? {
          ...line,
          status: "SHORT" as const,
          shortQty: line.allocatedQty,
          shortReason: "NOT_FOUND" as const,
        }
      : line,
  );
const shortCalls = (post: { mock: { calls: unknown[][] } }) =>
  post.mock.calls.filter(([url]) => url === linePath(PICK_LINE_1, "short"));

const BIN_1 = "HN-A01-01-01-A";
const BIN_2 = "HN-A01-01-02-A";

/** Màn đi lượt → mở hộp quét của bin → bấm "Báo thiếu thùng" (panel trong cùng hộp, issue #420). */
async function openShortPanel(user: ReturnType<typeof userEvent.setup>, bin = BIN_1) {
  const dialog = await openStop(user, bin);
  await user.click(within(dialog).getByRole("button", { name: L.shortAction }));
  await within(dialog).findByText(L.binShort.title(bin));
  return dialog;
}

/** Quét tem bin trong panel (khi chưa quét ở hộp quét) rồi bấm nút lý do — bấm là gửi. */
async function fillShort(
  user: ReturnType<typeof userEvent.setup>,
  location: string,
  reason: "NOT_FOUND" | "DAMAGED",
) {
  const dialog = screen.getByRole("dialog");
  await scanCode(user, L.shortScanLocation, location, dialog);
  await user.click(within(dialog).getByRole("button", { name: L.shortReasons[reason] }));
}

const reasonButtons = (dialog: HTMLElement) =>
  SHORT_PICK_REASONS.map((reason) =>
    within(dialog).getByRole("button", { name: L.shortReasons[reason] }),
  );

describe("Báo thiếu thùng trong hộp quét theo bin (BE POST …/short, X-SHORT, docs 07 §4.4 bước 9, issue #420)", () => {
  it("người được gán báo thiếu: quét tem bin + bấm lý do → POST short {locationCode, reason}, không có số tìm thấy", async () => {
    const user = userEvent.setup();
    const success = vi.spyOn(toast, "success").mockImplementation(() => "");
    const { post } = renderPickingDetail(IDENTITIES.warehouseStaff, picking(), {
      searchParams: WALK_ALL,
    });
    await openShortPanel(user);
    await fillShort(user, BIN_1, "DAMAGED");
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(
        linePath(PICK_LINE_1, "short"),
        { locationCode: BIN_1, reason: "DAMAGED" },
        { headers: { "Idempotency-Key": expect.any(String) } },
      ),
    );
    expect(shortCalls(post)[0]?.[1]).not.toHaveProperty("foundQuantity");
    // Bin chỉ một thùng → báo xong là hết thùng chờ lấy ở bin, hộp đóng
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(success).toHaveBeenCalledWith(L.binShort.done(1));
  });

  it("hộp bin chỉ có ô LPN, không có ô vị trí; báo thiếu vẫn bắt quét tem bin (BE kiểm vị trí của dòng)", async () => {
    const user = userEvent.setup();
    renderPickingDetail(IDENTITIES.warehouseStaff, picking(), { searchParams: WALK_ALL });
    const dialog = await openStop(user, BIN_1);
    expect(within(dialog).getByLabelText(L.scanLpn)).toBeEnabled();
    expect(within(dialog).queryByLabelText(L.shortScanLocation)).toBeNull();
    await user.click(within(dialog).getByRole("button", { name: L.shortAction }));
    await within(dialog).findByText(L.binShort.title(BIN_1));
    expect(within(dialog).getByLabelText(L.shortScanLocation)).toBeEnabled();
    for (const button of reasonButtons(dialog)) expect(button).toBeDisabled();
  });

  it("chưa quét tem bin → nút lý do khoá, không gửi", async () => {
    const user = userEvent.setup();
    const { post } = renderPickingDetail(IDENTITIES.warehouseStaff, picking(), {
      searchParams: WALK_ALL,
    });
    const dialog = await openShortPanel(user);
    for (const button of reasonButtons(dialog)) expect(button).toBeDisabled();
    expect(shortCalls(post)).toHaveLength(0);
  });

  it("quét sai vị trí → báo ngay tại ô nêu vị trí đúng, nút lý do khoá, không gọi BE", async () => {
    const user = userEvent.setup();
    const { post } = renderPickingDetail(IDENTITIES.warehouseStaff, picking(), {
      searchParams: WALK_ALL,
    });
    const dialog = await openShortPanel(user);
    await scanCode(user, L.shortScanLocation, "HN-STAGE-01", dialog);
    expect((await within(dialog).findAllByText(LE.locationMismatch(BIN_1))).length).toBeGreaterThan(
      0,
    );
    for (const button of reasonButtons(dialog)) expect(button).toBeDisabled();
    expect(shortCalls(post)).toHaveLength(0);
  });

  it("BE vẫn từ chối vị trí (PICK_LOCATION_MISMATCH) → lỗi tại ô quét, mở lại để quét lại, hộp vẫn mở", async () => {
    const user = userEvent.setup();
    renderPickingDetail(IDENTITIES.warehouseStaff, picking(), {
      searchParams: WALK_ALL,
      short: () => {
        throw new ApiError(409, "PICK_LOCATION_MISMATCH", "x");
      },
    });
    const dialog = await openShortPanel(user);
    await fillShort(user, BIN_1, "NOT_FOUND");
    expect((await within(dialog).findAllByText(LE.locationMismatch(BIN_1))).length).toBeGreaterThan(
      0,
    );
    expect(within(dialog).getByLabelText(L.shortScanLocation)).toBeEnabled();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("sau báo thiếu: bảng dòng hiện Thiếu + lý do + SL thiếu (cả thùng), có ghi chú tạm giữ", async () => {
    const user = userEvent.setup();
    vi.spyOn(toast, "success").mockImplementation(() => "");
    renderPickingDetail(IDENTITIES.warehouseStaff, picking(), { searchParams: WALK_ALL });
    await openShortPanel(user);
    await fillShort(user, BIN_1, "NOT_FOUND");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    // Về bảng chọn thùng để xem dòng
    await user.click(screen.getByRole("button", { name: L.route.chooseAgain }));
    expect(await screen.findByText(L.onHoldForShort(1))).toBeInTheDocument();
    const table = screen.getByRole("table", { name: L.sectionTitle });
    expect(within(table).getByRole("columnheader", { name: L.shortColumn })).toBeInTheDocument();
    // Dòng chờ lấy xếp lên đầu → tìm dòng thiếu theo nội dung, không theo vị trí
    const row = within(table)
      .getAllByRole("row")
      .find((r) => within(r).queryByText("Thiếu")) as HTMLElement;
    expect(row).toBeDefined();
    expect(within(row).getByText(L.shortReasons.NOT_FOUND)).toBeInTheDocument();
    expect(within(row).getAllByText("3").length).toBeGreaterThan(0);
  });

  it("vừa xác nhận dòng 1 rồi báo thiếu dòng 2 → bỏ câu 'Đã lấy dòng #1' (chỉ nói thao tác vừa làm)", async () => {
    const user = userEvent.setup();
    vi.spyOn(toast, "success").mockImplementation(() => "");
    renderPickingDetail(IDENTITIES.warehouseStaff, picking(), { searchParams: WALK_ALL });
    await scanWalkLpn(user, LPN_1);
    expect(await screen.findByText(L.done(1))).toBeInTheDocument();
    await openShortPanel(user, BIN_2);
    await fillShort(user, BIN_2, "NOT_FOUND");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(screen.queryByText(L.done(1))).toBeNull();
  });

  it("đơn đã huỷ còn dòng Thiếu (BE chỉ huỷ dòng Open) → không báo 'đơn đang tạm giữ chờ phân bổ lại'", async () => {
    renderPickingDetail(IDENTITIES.warehouseManager, apiTask({ pickStatus: "CANCELLED" }), {
      lines: withShortLine(),
    });
    expect(await screen.findByRole("table", { name: L.sectionTitle })).toBeInTheDocument();
    expect(screen.queryByText(L.onHoldForShort(1))).toBeNull();
  });

  it("NV kho không được gán không thấy nút Báo thiếu hàng", async () => {
    renderPickingDetail(IDENTITIES.warehouseStaff, picking(OTHER_PICKER_ID));
    expect(await screen.findByText(L.progress(0, 3))).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: L.shortAction })).toBeNull();
  });
});

describe("Phân bổ lại dòng thiếu — người phân việc (BE POST …/reallocation)", () => {
  it("điều phối thấy Phân bổ lại ở dòng SHORT, xác nhận → POST reallocation, dòng mới (chờ lấy) nằm trong nhóm chờ lấy ở đầu bảng", async () => {
    const user = userEvent.setup();
    vi.spyOn(toast, "success").mockImplementation(() => "");
    const { post } = renderPickingDetail(IDENTITIES.orderCoordinator, picking(OTHER_PICKER_ID), {
      lines: withShortLine(),
      userId: "coordinator-id",
    });
    expect(await screen.findByText(L.onHoldForShort(1))).toBeInTheDocument();
    const buttons = screen.getAllByRole("button", { name: new RegExp(L.reallocate) });
    expect(buttons).toHaveLength(1);
    await user.click(buttons[0] as HTMLElement);
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText(L.reallocateConfirm("TEE-BLK-M", LPN_1))).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: L.reallocate }));
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(linePath(PICK_LINE_1, "reallocation"), undefined, {
        headers: { "Idempotency-Key": expect.any(String) },
      }),
    );
    const table = screen.getByRole("table", { name: L.sectionTitle });
    await waitFor(() => {
      // Dòng mới là dòng chờ lấy → nằm trong nhóm chờ lấy ở đầu bảng (trước dòng Thiếu đã huỷ)
      const texts = within(table)
        .getAllByRole("row")
        .map((r) => r.textContent ?? "");
      const at = texts.findIndex((t) => t.includes(REALLOCATED_BIN));
      expect(at).toBeGreaterThan(0);
      expect(texts.slice(1, at + 1).every((t) => t.includes("Chờ lấy"))).toBe(true);
    });
    expect(screen.queryByText(L.onHoldForShort(1))).toBeNull();
  });

  it("quản lý kho được gán: xác nhận dòng 2 rồi phân bổ lại dòng 1 → bỏ câu 'Đã lấy dòng 2/3'", async () => {
    const user = userEvent.setup();
    vi.spyOn(toast, "success").mockImplementation(() => "");
    renderPickingDetail(IDENTITIES.warehouseManager, picking(), {
      lines: withShortLine(),
      searchParams: WALK_ALL,
    });
    await scanWalkLpn(user, LPN_2);
    expect(await screen.findByText(L.done(2))).toBeInTheDocument();
    // Phân bổ lại nằm ở bảng dòng → về bảng chọn thùng
    await user.click(await screen.findByRole("button", { name: L.route.chooseAgain }));
    await user.click(await screen.findByRole("button", { name: new RegExp(L.reallocate) }));
    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: L.reallocate }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    // Tiến độ bỏ dòng huỷ ("Đã lấy 1/3 dòng") — tiêu đề không được ghi một mẫu số khác bên cạnh
    expect(screen.queryByText(/Xác nhận dòng \d+\/\d+/)).toBeNull();
    expect(screen.queryByText(L.done(2))).toBeNull();
  });

  it("INSUFFICIENT_STOCK → câu 'Không đủ thùng khác ở kho để phân bổ lại'", async () => {
    const user = userEvent.setup();
    renderPickingDetail(IDENTITIES.orderCoordinator, picking(OTHER_PICKER_ID), {
      lines: withShortLine(),
      userId: "coordinator-id",
      reallocate: () => {
        throw new ApiError(409, "INSUFFICIENT_STOCK", "Not enough available stock");
      },
    });
    await user.click(await screen.findByRole("button", { name: new RegExp(L.reallocate) }));
    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: L.reallocate }));
    expect(await within(dialog).findByText(LE.insufficientStock)).toBeInTheDocument();
  });

  it("NV kho (không có task-assignment:UPDATE) không thấy Phân bổ lại", async () => {
    renderPickingDetail(IDENTITIES.warehouseStaff, picking(), { lines: withShortLine() });
    expect(await screen.findByText(L.onHoldForShort(1))).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: new RegExp(L.reallocate) })).toBeNull();
  });

  it("dòng huỷ do đã phân bổ lại vẫn giữ SL thiếu, không có nút", async () => {
    renderPickingDetail(IDENTITIES.orderCoordinator, picking(OTHER_PICKER_ID), {
      lines: [
        apiPickLine({ status: "CANCELLED", shortQty: 3 }),
        apiPickLine({ lineId: "new-line", sequenceNo: 2, locationCode: REALLOCATED_BIN }),
      ],
      userId: "coordinator-id",
    });
    const table = await screen.findByRole("table", { name: L.sectionTitle });
    expect(within(table).getByRole("columnheader", { name: L.shortColumn })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: new RegExp(L.reallocate) })).toBeNull();
  });
});

describe("Bù thùng hư đã loại ở trạm kiểm thùng — task Picked, đang kiểm thùng (BE reallocation → replaceRemoved)", () => {
  /** Ca SO-…37: dòng 1 vẫn PICKED, thùng bị loại vì hư hỏng; task Picked, phiên kiểm thùng đang làm. */
  const inCheck = (packStatus: "IN_PROGRESS" | "COMPLETED" = "IN_PROGRESS") =>
    apiTask({ pickStatus: "PICKED", packStatus, assignedUserId: OTHER_PICKER_ID });
  const linesWithRemoved = (patch: Record<string, unknown> = {}) =>
    apiPickLines().map((line) =>
      line.lineId === PICK_LINE_1
        ? {
            ...line,
            status: "PICKED" as const,
            pickedQty: line.allocatedQty,
            removalReason: "DAMAGED",
            replacementPending: true,
            ...patch,
          }
        : { ...line, status: "PICKED" as const, pickedQty: line.allocatedQty },
    );

  it("quản lý kho thấy 'Bù thùng' ở dòng thùng hư; xác nhận → POST reallocation, nút biến mất", async () => {
    const user = userEvent.setup();
    vi.spyOn(toast, "success").mockImplementation(() => "");
    const { post } = renderPickingDetail(IDENTITIES.warehouseManager, inCheck(), {
      lines: linesWithRemoved(),
      userId: "manager-id",
    });
    expect(await screen.findByText(L.removedDamaged)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: new RegExp(L.reallocate) })).toBeNull();
    await user.click(screen.getByRole("button", { name: L.replaceRemovedLine(1) }));
    const dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).getByText(L.replaceRemovedConfirm("TEE-BLK-M", LPN_1)),
    ).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: L.replaceRemoved }));
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(linePath(PICK_LINE_1, "reallocation"), undefined, {
        headers: { "Idempotency-Key": expect.any(String) },
      }),
    );
    await waitFor(() =>
      expect(screen.queryByRole("button", { name: L.replaceRemovedLine(1) })).toBeNull(),
    );
  });

  it("đã bù rồi (replacementPending=false) → không còn nút, kể cả với quản lý kho", async () => {
    renderPickingDetail(IDENTITIES.warehouseManager, inCheck(), {
      lines: linesWithRemoved({ replacementPending: false }),
      userId: "manager-id",
    });
    expect(await screen.findByText(L.removedDamaged)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: L.replaceRemoved })).toBeNull();
  });

  it("kiểm thùng xong (Completed) → không có nút (BE PICK_TASK_STATE_CONFLICT)", async () => {
    renderPickingDetail(IDENTITIES.warehouseManager, inCheck("COMPLETED"), {
      lines: linesWithRemoved(),
      userId: "manager-id",
    });
    expect(await screen.findByText(L.removedDamaged)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: L.replaceRemoved })).toBeNull();
  });

  it("NV kho (không có task-assignment:UPDATE) không thấy 'Bù thùng'", async () => {
    renderPickingDetail(IDENTITIES.warehouseStaff, inCheck(), { lines: linesWithRemoved() });
    expect(await screen.findByText(L.removedDamaged)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: L.replaceRemoved })).toBeNull();
  });

  it("dòng PICKED bình thường (thùng không bị loại) không có nút", async () => {
    renderPickingDetail(IDENTITIES.warehouseManager, inCheck(), {
      lines: linesWithRemoved({ removalReason: undefined, replacementPending: undefined }),
      userId: "manager-id",
    });
    await screen.findByText(L.progress(3, 3));
    expect(screen.queryByRole("button", { name: L.replaceRemoved })).toBeNull();
    expect(screen.queryByText(L.removedDamaged)).toBeNull();
  });
});
