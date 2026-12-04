import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { PICK_LINE_LABELS as L } from "@/constants";
import { ApiError } from "@/lib/api/error";
import { toPickLine } from "@/features/fulfillment/pick-line-api";
import { toast } from "@/components/shared/Toast";

import {
  LPN_1,
  LPN_2,
  LPN_3,
  PICK_LINE_1,
  PICK_LINE_2,
  PICK_LINE_3,
  apiPickLine,
} from "../../__fixtures__/pick-lines";
import { linePath } from "../../__fixtures__/picking-detail";
import {
  IDENTITIES,
  mockFulfillmentApi,
  renderFulfillmentScreen,
  scanCode,
} from "../../__fixtures__/render";
import { TASK_ID } from "../../__fixtures__/task";
import { BinShortPanel } from "./BinShortPanel";

import type { RouteHandler } from "../../__fixtures__/render";

afterEach(() => vi.restoreAllMocks());

const BIN = "HN-A01-01-01-A";
/** Ba thùng cùng một bin. */
const DTOS = [
  apiPickLine(),
  apiPickLine({ lineId: PICK_LINE_2, sequenceNo: 2, lpn: LPN_2 }),
  apiPickLine({ lineId: PICK_LINE_3, sequenceNo: 3, lpn: LPN_3 }),
];
const LINES = DTOS.map(toPickLine);
const shortOk =
  (dto: (typeof DTOS)[number]): RouteHandler =>
  () => ({ ...dto, status: "SHORT", shortQty: dto.allocatedQty, shortReason: "NOT_FOUND" });

function renderPanel(
  postRoutes: Record<string, RouteHandler>,
  props: {
    lines?: typeof LINES;
    scannedLocation?: string | null;
    scope?: React.ComponentProps<typeof BinShortPanel>["scope"];
  } = {},
) {
  const onDone = vi.fn();
  const api = mockFulfillmentApi(IDENTITIES.warehouseStaff, {}, postRoutes);
  renderFulfillmentScreen(
    <BinShortPanel
      taskId={TASK_ID}
      scope={props.scope ?? { kind: "bin", location: BIN }}
      lines={props.lines ?? LINES}
      scannedLocation={props.scannedLocation ?? null}
      onDone={onDone}
      onBack={vi.fn()}
    />,
  );
  return { ...api, onDone };
}

const allRoutes = () =>
  Object.fromEntries(DTOS.map((dto) => [linePath(dto.lineId, "short"), shortOk(dto)]));
const reasonButton = (reason: "NOT_FOUND" | "DAMAGED") =>
  screen.getByRole("button", { name: L.shortReasons[reason] });

describe("Báo thiếu theo bin trong hộp quét (issue #420, docs 07 §4.4 bước 9)", () => {
  it("bin trống: chọn tất cả → quét tem bin một lần → mỗi thùng một POST short, key riêng; xong gọi onDone", async () => {
    const user = userEvent.setup();
    vi.spyOn(toast, "success").mockImplementation(() => "");
    const { post, onDone } = renderPanel(allRoutes());
    expect(reasonButton("NOT_FOUND")).toBeDisabled();
    await user.click(screen.getByRole("button", { name: L.binShort.selectAll }));
    await scanCode(user, L.shortScanLocation, BIN);
    await user.click(reasonButton("NOT_FOUND"));
    await waitFor(() => expect(onDone).toHaveBeenCalledOnce());
    const calls = post.mock.calls;
    expect(calls.map(([url]) => url)).toEqual(DTOS.map((dto) => linePath(dto.lineId, "short")));
    for (const [, body] of calls) expect(body).toEqual({ locationCode: BIN, reason: "NOT_FOUND" });
    const keys = calls.map(([, , config]) => JSON.stringify(config));
    expect(new Set(keys).size).toBe(3);
    expect(toast.success).toHaveBeenCalledWith(L.binShort.done(3));
  });

  it("chỉ tick một thùng giữa bin → chỉ báo đúng thùng đó (không phải thùng chờ lấy đầu tiên)", async () => {
    const user = userEvent.setup();
    vi.spyOn(toast, "success").mockImplementation(() => "");
    const { post } = renderPanel(allRoutes(), { scannedLocation: BIN });
    // Vị trí đã quét ở hộp quét → không bắt quét lại
    expect(screen.queryByLabelText(L.shortScanLocation)).not.toBeInTheDocument();
    await user.click(screen.getByRole("checkbox", { name: new RegExp(LPN_2) }));
    await user.click(reasonButton("DAMAGED"));
    await waitFor(() => expect(post).toHaveBeenCalledOnce());
    expect(post.mock.calls[0]?.[0]).toBe(linePath(PICK_LINE_2, "short"));
    expect(post.mock.calls[0]?.[1]).toEqual({ locationCode: BIN, reason: "DAMAGED" });
  });

  it("một thùng bị BE từ chối → lỗi ở đúng dòng đó, thùng khác vẫn ghi nhận, không đóng", async () => {
    const user = userEvent.setup();
    vi.spyOn(toast, "success").mockImplementation(() => "");
    const routes = allRoutes();
    routes[linePath(PICK_LINE_2, "short")] = () => {
      throw new ApiError(409, "PICK_LINE_NOT_OPEN", "x");
    };
    const { post, onDone } = renderPanel(routes, { scannedLocation: BIN });
    await user.click(screen.getByRole("button", { name: L.binShort.selectAll }));
    await user.click(reasonButton("NOT_FOUND"));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(3));
    const failed = screen.getByRole("checkbox", { name: new RegExp(LPN_2) }).closest("label");
    expect(within(failed as HTMLElement).getByRole("alert")).toBeInTheDocument();
    expect(onDone).not.toHaveBeenCalled();
    expect(toast.success).toHaveBeenCalledWith(L.binShort.done(2));
  });

  it("BE báo sai vị trí → dừng sau thùng đầu, mở lại ô quét tem bin", async () => {
    const user = userEvent.setup();
    const routes = allRoutes();
    routes[linePath(PICK_LINE_1, "short")] = () => {
      throw new ApiError(409, "PICK_LOCATION_MISMATCH", "x");
    };
    const { post, onDone } = renderPanel(routes, { scannedLocation: BIN });
    await user.click(screen.getByRole("button", { name: L.binShort.selectAll }));
    await user.click(reasonButton("NOT_FOUND"));
    expect(await screen.findByLabelText(L.shortScanLocation)).toBeInTheDocument();
    expect(post).toHaveBeenCalledOnce();
    expect(onDone).not.toHaveBeenCalled();
  });

  it("theo kệ: thùng ở nhiều bin, quét tem một bin bất kỳ của kệ → mỗi thùng gửi đúng bin của nó", async () => {
    const user = userEvent.setup();
    vi.spyOn(toast, "success").mockImplementation(() => "");
    const OTHER_BIN = "HN-A01-02-01-B";
    const shelfDtos = [DTOS[0], { ...DTOS[1], locationCode: OTHER_BIN }] as typeof DTOS;
    const { post, onDone } = renderPanel(
      Object.fromEntries(shelfDtos.map((dto) => [linePath(dto.lineId, "short"), shortOk(dto)])),
      { lines: shelfDtos.map(toPickLine), scope: { kind: "shelf", shelf: "A01" } },
    );
    // Mỗi thùng ghi bin để đối chiếu tem
    expect(screen.getByText(OTHER_BIN)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: L.binShort.selectAll }));
    await scanCode(user, L.shortScanLocation, OTHER_BIN);
    await user.click(reasonButton("NOT_FOUND"));
    await waitFor(() => expect(onDone).toHaveBeenCalledOnce());
    expect(post.mock.calls.map(([url, body]) => [url, body])).toEqual([
      [linePath(PICK_LINE_1, "short"), { locationCode: BIN, reason: "NOT_FOUND" }],
      [linePath(PICK_LINE_2, "short"), { locationCode: OTHER_BIN, reason: "NOT_FOUND" }],
    ]);
  });

  it("theo kệ: quét tem không thuộc kệ → báo ngay, nút lý do khoá", async () => {
    const user = userEvent.setup();
    const { post } = renderPanel(allRoutes(), { scope: { kind: "shelf", shelf: "A01" } });
    await scanCode(user, L.shortScanLocation, "HN-Z99-01-01-A");
    expect((await screen.findAllByText(L.binShort.shelfScanWrong("A01"))).length).toBeGreaterThan(
      0,
    );
    expect(reasonButton("NOT_FOUND")).toBeDisabled();
    expect(post).not.toHaveBeenCalled();
  });

  it("bin một thùng → tick sẵn, không có 'chọn tất cả'", () => {
    renderPanel(allRoutes(), { lines: [LINES[0] as (typeof LINES)[number]] });
    expect(screen.getByRole("checkbox", { name: new RegExp(LPN_1) })).toBeChecked();
    expect(screen.queryByRole("button", { name: L.binShort.selectAll })).not.toBeInTheDocument();
  });
});
