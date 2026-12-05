/**
 * Mốc hành trình của chuyến (docs 09 §4.5, BR-36; BE #569): Quản lý kho ghi tay khi bên vận chuyển báo lại — đã lấy hàng / đang giao,
 * kèm thời điểm bên vận chuyển báo; chỉ chuyến đã rời kho; mỗi mốc một lần; danh sách chỉ đọc. Gate theo mã quyền
 * `fulfillment-tracking-milestones:UPDATE`, không theo vai trò.
 */

import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { SHIPPING_ERROR_MESSAGES as ERR, UI_LABELS } from "@/constants";
import { ApiError } from "@/lib/api/error";

import { FTL_ID, dispatchedLoad, loadingFtl } from "../__fixtures__/ftl-load";
import {
  SHIPPING_ACTORS as ACTORS,
  mockShippingApi,
  renderShippingScreen,
} from "../__fixtures__/render";
import { LoadScreen } from "./LoadScreen";

import type { TestActor } from "../__fixtures__/render";
import type { Load } from "../types";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

afterEach(() => {
  vi.restoreAllMocks();
  sessionStorage.clear();
});

const PATH = `/fulfillment/loads/${FTL_ID}`;
const L = UI_LABELS.shipping;
const M = L.ftl.milestones;

const PICKED_UP = {
  milestone: "PICKED_UP" as const,
  reportedAt: "2026-10-21T05:30:00Z",
  recordedAt: "2026-10-21T05:40:00Z",
  recordedBy: "u-wm",
  recordedByName: "Quản lý kho Lan",
};
const IN_TRANSIT = {
  ...PICKED_UP,
  milestone: "IN_TRANSIT" as const,
  reportedAt: "2026-10-21T08:00:00Z",
};

function renderLoad(actor: TestActor, initial: Load, record?: (body: unknown) => Load) {
  let current = initial;
  const spies = mockShippingApi(actor, {
    get: { [PATH]: () => current },
    post: {
      [`${PATH}/tracking-milestones`]: (_p, body) => {
        current = record ? record(body) : current;
        return current;
      },
    },
  });
  renderShippingScreen(<LoadScreen id={FTL_ID} />);
  return spies;
}

const card = async () =>
  within((await screen.findByRole("heading", { name: M.title })).closest("section") as HTMLElement);

describe("Thẻ 'Mốc hành trình' (BR-36)", () => {
  it("chuyến chưa rời kho và chưa có mốc: không hiện thẻ; không hiện nút ghi mốc dù có quyền", async () => {
    renderLoad(ACTORS.warehouseManager, loadingFtl());
    await screen.findByRole("heading", { name: `${L.load.title} · ${FTL_ID}` });
    expect(screen.queryByRole("heading", { name: M.title })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: M.add })).not.toBeInTheDocument();
  });

  it("chuyến đã rời kho, chưa có mốc: Quản lý kho thấy câu 'Chưa ghi mốc nào' và nút ghi mốc", async () => {
    renderLoad(ACTORS.warehouseManager, dispatchedLoad());
    const inside = await card();
    expect(inside.getByText(M.empty)).toBeInTheDocument();
    expect(inside.getByRole("button", { name: M.add })).toBeInTheDocument();
  });

  it("danh sách chỉ đọc: tên mốc, lúc bên vận chuyển báo, người ghi, lúc ghi; theo thứ tự BE gửi (cũ nhất trước)", async () => {
    renderLoad(
      ACTORS.warehouseManager,
      dispatchedLoad({ trackingMilestones: [PICKED_UP, IN_TRANSIT] }),
    );
    const inside = await card();
    const items = inside.getAllByRole("listitem");
    expect(items).toHaveLength(2);
    expect(within(items[0] as HTMLElement).getByText(M.name.PICKED_UP)).toBeInTheDocument();
    expect(within(items[1] as HTMLElement).getByText(M.name.IN_TRANSIT)).toBeInTheDocument();
    expect(within(items[0] as HTMLElement).getByText(/Quản lý kho Lan/)).toBeInTheDocument();
    expect(within(items[0] as HTMLElement).getByText(new RegExp(M.reportedAt))).toBeInTheDocument();
    // Không có nút sửa / xoá từng mốc
    expect(inside.queryByRole("button", { name: /Sửa|Xoá/ })).not.toBeInTheDocument();
  });

  it("đã ghi đủ hai mốc: không còn nút ghi mốc", async () => {
    renderLoad(
      ACTORS.warehouseManager,
      dispatchedLoad({ trackingMilestones: [PICKED_UP, IN_TRANSIT] }),
    );
    const inside = await card();
    expect(inside.queryByRole("button", { name: M.add })).not.toBeInTheDocument();
  });

  it.each([
    ["nhân viên kho (chỉ dispatch)", ACTORS.warehouseStaff, false],
    ["điều phối đơn hàng", ACTORS.orderCoordinator, false],
    ["chỉ xem", ACTORS.viewOnly, false],
    ["quản lý kho (fulfillment-tracking-milestones:UPDATE)", ACTORS.warehouseManager, true],
  ])("%s: nút ghi mốc = %s; danh sách mốc vẫn xem được", async (_name, actor, allowed) => {
    renderLoad(actor, dispatchedLoad({ trackingMilestones: [PICKED_UP] }));
    const inside = await card();
    expect(inside.getByText(M.name.PICKED_UP)).toBeInTheDocument();
    expect(inside.queryByRole("button", { name: M.add }) !== null).toBe(allowed);
  });
});

describe("Ghi mốc hành trình", () => {
  it("chỉ mời chọn mốc chưa ghi; ghi PICKED_UP → POST {milestone, reportedAt UTC}; thẻ cập nhật theo phản hồi và hộp thoại đóng", async () => {
    const user = userEvent.setup();
    const { post } = renderLoad(ACTORS.warehouseManager, dispatchedLoad(), () =>
      dispatchedLoad({ trackingMilestones: [PICKED_UP] }),
    );
    await user.click((await card()).getByRole("button", { name: M.add }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByRole("radio", { name: M.name.PICKED_UP })).toBeChecked();
    expect(within(dialog).getByRole("radio", { name: M.name.IN_TRANSIT })).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: M.submit }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    const [url, body] = post.mock.calls[0] ?? [];
    expect(url).toBe(`${PATH}/tracking-milestones`);
    expect(body).toMatchObject({ milestone: "PICKED_UP" });
    expect((body as { reportedAt: string }).reportedAt).toMatch(/^\d{4}-\d{2}-\d{2}T.*Z$/);
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    // Đã ghi một mốc: thẻ hiện mốc đó, hộp thoại lần sau chỉ còn mốc kia
    const inside = await card();
    expect(await inside.findByText(M.name.PICKED_UP)).toBeInTheDocument();
  });

  it("mốc đã ghi không còn trong hộp thoại: chỉ còn 'Đang giao' để chọn", async () => {
    const user = userEvent.setup();
    renderLoad(ACTORS.warehouseManager, dispatchedLoad({ trackingMilestones: [PICKED_UP] }));
    await user.click((await card()).getByRole("button", { name: M.add }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).queryByRole("radio", { name: M.name.PICKED_UP })).not.toBeInTheDocument();
    expect(within(dialog).getByRole("radio", { name: M.name.IN_TRANSIT })).toBeChecked();
  });

  it("409 TRACKING_MILESTONE_ALREADY_RECORDED (người khác vừa ghi) → câu tiếng Việt trong hộp thoại, hộp thoại giữ nguyên", async () => {
    const user = userEvent.setup();
    const { post } = renderLoad(ACTORS.warehouseManager, dispatchedLoad());
    post.mockRejectedValueOnce(new ApiError(409, "TRACKING_MILESTONE_ALREADY_RECORDED", "en"));
    await user.click((await card()).getByRole("button", { name: M.add }));
    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: M.submit }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      ERR.TRACKING_MILESTONE_ALREADY_RECORDED,
    );
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("thời điểm bên vận chuyển báo trước lúc xe rời kho bị chặn ở ô (không gửi); BE 400 cũng hiện câu chung trong hộp thoại", async () => {
    const user = userEvent.setup();
    // Xe rời kho trong tương lai gần so với "bây giờ" của hộp thoại → thời điểm mặc định đã trước lúc rời kho
    const future = new Date(Date.now() + 2 * 3_600_000).toISOString();
    const { post } = renderLoad(ACTORS.warehouseManager, dispatchedLoad({ dispatchedAt: future }));
    await user.click((await card()).getByRole("button", { name: M.add }));
    const dialog = await screen.findByRole("dialog");
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(/trước lúc xe rời kho/);
    expect(within(dialog).getByRole("button", { name: M.submit })).toBeDisabled();
    expect(post).not.toHaveBeenCalled();
  });
});
