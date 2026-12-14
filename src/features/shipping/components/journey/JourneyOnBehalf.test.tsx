/**
 * Khối "Hành trình" + nhập thay mốc (hợp đồng P4, docs 09 §4.5, BR-51, BR-55, GT-16): mốc tài xế bấm / Quản lý kho nhập thay, mốc
 * cũ chỉ đọc; hộp thoại chỉ mời mốc làm được lúc này, lý do bắt buộc, gửi `version`; lỗi BE thành câu tiếng Việt. Gate theo mã quyền
 * `fulfillment-tracking-milestones:UPDATE`, không theo vai trò.
 */

import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { SHIPPING_ERROR_MESSAGES as ERR, UI_LABELS } from "@/constants";
import { ApiError } from "@/lib/api/error";

import { FTL_ID, dispatchedLoad, loadingFtl } from "../../__fixtures__/ftl-load";
import { loadShipment } from "../../__fixtures__/load";
import {
  SHIPPING_ACTORS as ACTORS,
  mockShippingApi,
  renderShippingScreen,
} from "../../__fixtures__/render";
import { LoadScreen } from "../LoadScreen";

import type { TestActor } from "../../__fixtures__/render";
import type { Load, TrackingMilestone } from "../../types";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

afterEach(() => {
  vi.restoreAllMocks();
  sessionStorage.clear();
});

const PATH = `/fulfillment/loads/${FTL_ID}`;
const L = UI_LABELS.shipping;
const J = L.journey;
const AT = "2026-12-11T02:00:00Z";
const S1 = loadShipment("SO-1-S1", [], { status: "HANDED_OVER" });
const S2 = loadShipment("SO-2-S1", [], { status: "HANDED_OVER" });
const DEPARTED: TrackingMilestone = {
  milestone: "DEPARTED",
  recordedAt: AT,
  recordedByName: "Lê Văn Xế",
  enteredOnBehalf: false,
};
const trip = (patch: Partial<Load> = {}) => dispatchedLoad({ shipments: [S1, S2], ...patch });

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
  within((await screen.findByRole("heading", { name: J.title })).closest("section") as HTMLElement);

const openDialog = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click((await card()).getByRole("button", { name: J.add }));
  return within(await screen.findByRole("dialog"));
};

describe("Khối 'Hành trình' (BR-51, BR-55)", () => {
  it("chuyến chưa bàn giao và chưa có mốc: không hiện khối, không nút nhập thay", async () => {
    renderLoad(ACTORS.warehouseManager, loadingFtl());
    await screen.findByRole("heading", { name: `${L.load.title} · ${FTL_ID}` });
    expect(screen.queryByRole("heading", { name: J.title })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: J.add })).not.toBeInTheDocument();
  });

  it("mốc mới: người bấm, nhãn 'Nhập thay' + lý do, Đã tới nơi kèm mã lô; mốc cũ giữ nhãn cũ, chỉ đọc", async () => {
    const legacy: TrackingMilestone = {
      milestone: "PICKED_UP",
      reportedAt: "2026-12-10T05:00:00Z",
    };
    const arrived: TrackingMilestone = {
      milestone: "ARRIVED",
      shipmentId: S1.shipmentId,
      shipmentCode: "SO-1-S1",
      recordedAt: AT,
      recordedByName: "Quản lý kho Lan",
      enteredOnBehalf: true,
      note: "App mất sóng",
    };
    renderLoad(ACTORS.warehouseManager, trip({ trackingMilestones: [legacy, DEPARTED, arrived] }));
    const items = (await card()).getAllByRole("listitem");
    expect(items).toHaveLength(3);
    const [old, left, there] = items.map((item) => within(item));
    expect(old?.getByText(J.name.PICKED_UP)).toBeInTheDocument();
    expect(old?.getByText(J.legacy)).toBeInTheDocument();
    expect(old?.getByText(new RegExp(J.carrierReportedAt))).toBeInTheDocument();
    expect(left?.getByText(J.name.DEPARTED)).toBeInTheDocument();
    expect(left?.getByText(/Lê Văn Xế/)).toBeInTheDocument();
    expect(left?.queryByText(J.onBehalf)).not.toBeInTheDocument();
    expect(there?.getByText(`${J.name.ARRIVED} · SO-1-S1`)).toBeInTheDocument();
    expect(there?.getByText(J.onBehalf)).toBeInTheDocument();
    expect(there?.getByText(/App mất sóng/)).toBeInTheDocument();
  });

  it.each([
    ["nhân viên kho (chỉ dispatch)", ACTORS.warehouseStaff, false],
    ["điều phối đơn hàng", ACTORS.orderCoordinator, false],
    ["chỉ xem", ACTORS.viewOnly, false],
    ["quản lý kho (fulfillment-tracking-milestones:UPDATE)", ACTORS.warehouseManager, true],
  ])("%s: nút 'Nhập thay mốc' = %s; mốc vẫn xem được", async (_name, actor, allowed) => {
    renderLoad(actor, trip({ trackingMilestones: [DEPARTED] }));
    const inside = await card();
    expect(inside.getByText(J.name.DEPARTED)).toBeInTheDocument();
    expect(inside.queryByRole("button", { name: J.add }) !== null).toBe(allowed);
  });

  it("chuyến đã về kho: không còn nút nhập thay; thông tin chuyến có lúc về kho + người bấm (nhập thay)", async () => {
    renderLoad(
      ACTORS.warehouseManager,
      trip({
        status: "COMPLETED",
        completedAt: AT,
        completedByName: "Quản lý kho Lan",
        completedOnBehalf: true,
        trackingMilestones: [
          DEPARTED,
          { milestone: "RETURNED", recordedAt: AT, enteredOnBehalf: true },
        ],
      }),
    );
    const inside = await card();
    expect(inside.getByText(J.name.RETURNED)).toBeInTheDocument();
    expect(inside.queryByRole("button", { name: J.add })).not.toBeInTheDocument();
    expect(screen.getByText(J.completedAt)).toBeInTheDocument();
    expect(screen.getByText(`Quản lý kho Lan (${J.onBehalf})`)).toBeInTheDocument();
  });
});

describe("JourneyOnBehalfDialog — mốc mời chọn theo luật hiện tại", () => {
  const radios = (dialog: Awaited<ReturnType<typeof openDialog>>) =>
    dialog.getAllByRole("radio").map((radio) => radio.textContent);

  it("chưa rời kho: chỉ 'Rời kho'", async () => {
    const user = userEvent.setup();
    renderLoad(ACTORS.warehouseManager, trip());
    expect(radios(await openDialog(user))).toEqual([J.name.DEPARTED]);
  });

  it("đã rời kho: 'Đã tới nơi' cho từng lô còn chờ kết quả chưa tới; chưa có 'Về kho'", async () => {
    const user = userEvent.setup();
    const arrivedS1: TrackingMilestone = {
      milestone: "ARRIVED",
      shipmentId: S1.shipmentId,
      recordedAt: AT,
    };
    renderLoad(ACTORS.warehouseManager, trip({ trackingMilestones: [DEPARTED, arrivedS1] }));
    expect(radios(await openDialog(user))).toEqual([`${J.name.ARRIVED} · SO-2-S1`]);
  });

  it("mọi lô đã có kết quả: chỉ 'Về kho', kèm câu giải thích xe & tài xế rảnh lại", async () => {
    const user = userEvent.setup();
    const shipments = [
      { ...S1, status: "DELIVERED" as const },
      { ...S2, status: "DELIVERY_FAILED" as const },
    ];
    renderLoad(ACTORS.warehouseManager, trip({ shipments, trackingMilestones: [DEPARTED] }));
    const dialog = await openDialog(user);
    expect(radios(dialog)).toEqual([J.name.RETURNED]);
    expect(dialog.getByText(J.dialog.returnedHint)).toBeInTheDocument();
  });
});

describe("JourneyOnBehalfDialog — gửi", () => {
  it("lý do bắt buộc; chọn lô → POST {milestone: ARRIVED, shipmentId, note, version}; hộp thoại đóng", async () => {
    const user = userEvent.setup();
    const load = trip({ trackingMilestones: [DEPARTED] });
    const { post } = renderLoad(ACTORS.warehouseManager, load, () => load);
    const dialog = await openDialog(user);
    const submit = dialog.getByRole("button", { name: J.dialog.submit });
    expect(submit).toBeDisabled();
    await user.click(dialog.getByRole("radio", { name: `${J.name.ARRIVED} · SO-2-S1` }));
    await user.type(dialog.getByLabelText(new RegExp(J.dialog.note)), "  Tài xế gọi báo  ");
    await waitFor(() => expect(submit).toBeEnabled());
    await user.click(submit);
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post.mock.calls[0]).toEqual([
      `${PATH}/tracking-milestones`,
      {
        milestone: "ARRIVED",
        shipmentId: S2.shipmentId,
        note: "Tài xế gọi báo",
        version: load.version,
      },
    ]);
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it.each([
    [
      "TRIP_SHIPMENTS_PENDING nêu tên lô",
      new ApiError(
        409,
        "TRIP_SHIPMENTS_PENDING",
        "en",
        undefined,
        undefined,
        undefined,
        undefined,
        {
          shipmentCodes: ["SO-1-S1"],
        },
      ),
      /SO-1-S1/,
    ],
    ["TRIP_NOT_DEPARTED", new ApiError(409, "TRIP_NOT_DEPARTED", "en"), ERR.TRIP_NOT_DEPARTED],
    [
      "SHIPMENT_ALREADY_SETTLED",
      new ApiError(409, "SHIPMENT_ALREADY_SETTLED", "en"),
      ERR.SHIPMENT_ALREADY_SETTLED,
    ],
  ])(
    "lỗi %s → câu tiếng Việt trong hộp thoại, hộp thoại giữ nguyên",
    async (_name, error, text) => {
      const user = userEvent.setup();
      const { post } = renderLoad(ACTORS.warehouseManager, trip());
      post.mockRejectedValueOnce(error);
      const dialog = await openDialog(user);
      await user.type(dialog.getByLabelText(new RegExp(J.dialog.note)), "Mất sóng");
      const submit = dialog.getByRole("button", { name: J.dialog.submit });
      await waitFor(() => expect(submit).toBeEnabled());
      await user.click(submit);
      expect(await dialog.findByRole("alert")).toHaveTextContent(text);
      expect(screen.getByRole("dialog")).toBeInTheDocument();
    },
  );
});
