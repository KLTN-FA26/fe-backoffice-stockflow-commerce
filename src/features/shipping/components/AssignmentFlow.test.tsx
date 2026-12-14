/**
 * Phân xe & tài xế trên màn chuyến (hợp đồng P2; docs 09 §4.2 bước 6, BR-42, BR-49 — XR-2): phân xe cho chuyến PLANNED (ứng viên
 * bận hiện mờ "Đang ở chuyến …"), đổi xe / tài xế và bỏ phân xe ở chuyến ASSIGNED, lịch sử phân xe, gate theo mã quyền, chuyến
 * cũ còn "Thông tin đặt xe (cũ)".
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { UI_LABELS } from "@/constants";
import { ApiError } from "@/lib/api/error";

import { FTL_ID, assignedLoad, legacyPlannedLoad, plannedLoad } from "../__fixtures__/ftl-load";
import {
  SHIPPING_ACTORS as ACTORS,
  mockShippingApi,
  renderShippingScreen,
} from "../__fixtures__/render";
import { LoadScreen } from "./LoadScreen";

import type { TestActor } from "../__fixtures__/render";
import type { AssignmentOptions, Load, LoadAssignment } from "../types";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

afterEach(() => vi.restoreAllMocks());

const PATH = `/fulfillment/loads/${FTL_ID}`;
const A = UI_LABELS.shipping.assignment;
const BUSY_CODE = "SFC-HAN-261211-009-3";
const OPTIONS: AssignmentOptions = {
  vehicleType: {
    typeCode: "TRUCK-1T25",
    typeName: "Box truck 1.25 t",
    kind: "TRUCK",
    boxLengthMm: 3100,
    boxWidthMm: 1600,
    boxHeightMm: 1600,
    maxPayloadKg: 1250,
  },
  vehicles: [
    { vehicleId: "veh-busy", plate: "51C-111.11", busyLoadId: "ld-9", busyLoadCode: BUSY_CODE },
    { vehicleId: "veh-2", plate: "51C-222.22" },
  ],
  drivers: [{ userId: "drv-2", name: "Nguyễn Văn Lái", phone: "0902000111", licenseClass: "C" }],
};
const HISTORY: LoadAssignment[] = [
  {
    id: "h-2",
    action: "UNASSIGN",
    vehiclePlate: "51C-999.99",
    reason: "Xe hỏng máy",
    actedBy: "u-1",
    actedByName: "Quản lý kho",
    actedAt: "2026-10-21T00:50:00Z",
  },
];

function renderLoad(
  actor: TestActor,
  load: Load,
  post: Record<string, (params: unknown, body?: unknown) => unknown> = {},
) {
  const spies = mockShippingApi(actor, {
    get: {
      [PATH]: () => load,
      [`${PATH}/assignment-options`]: () => OPTIONS,
      [`${PATH}/assignments`]: () => HISTORY,
    },
    post,
  });
  renderShippingScreen(<LoadScreen id={FTL_ID} />);
  return spies;
}

const card = async () =>
  (await screen.findByRole("heading", { name: A.card.title })).closest("section") as HTMLElement;

async function openAssignDialog(user: ReturnType<typeof userEvent.setup>) {
  await user.click(within(await card()).getByRole("button", { name: A.card.assign }));
  return screen.findByRole("dialog", { name: new RegExp(A.dialog.title) });
}

async function pick(
  user: ReturnType<typeof userEvent.setup>,
  dialog: HTMLElement,
  label: string,
  option: RegExp,
) {
  await user.click(within(dialog).getByRole("combobox", { name: label }));
  await user.click(await screen.findByRole("option", { name: option }));
}

describe("Phân xe & tài xế — chuyến PLANNED", () => {
  it("hộp thoại: loại xe / thùng xe (mm) / tải trọng chỉ đọc; xe bận hiện mờ 'Đang ở chuyến …'; gửi POST /assignment đúng thân", async () => {
    const user = userEvent.setup();
    const { post } = renderLoad(ACTORS.warehouseStaff, plannedLoad(), {
      [`${PATH}/assignment`]: () => assignedLoad({ version: 5 }),
    });
    const dialog = await openAssignDialog(user);
    expect(await within(dialog).findByText(/3\.100 × 1\.600 × 1\.600/)).toBeInTheDocument();
    expect(within(dialog).queryByRole("textbox", { name: /Giá|Biển số/ })).not.toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: A.dialog.submit })).toBeDisabled();

    await user.click(within(dialog).getByRole("combobox", { name: A.dialog.vehicle }));
    const busy = await screen.findByRole("option", { name: /51C-111\.11/ });
    expect(busy).toHaveAttribute("aria-disabled", "true");
    expect(busy).toHaveTextContent(A.dialog.busy(BUSY_CODE));
    await user.click(screen.getByRole("option", { name: /51C-222\.22/ }));
    await pick(user, dialog, A.dialog.driver, /Nguyễn Văn Lái/);
    await user.type(within(dialog).getByLabelText(A.dialog.note), "Đi sớm");
    await user.click(within(dialog).getByRole("button", { name: A.dialog.submit }));

    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(`${PATH}/assignment`, {
        vehicleId: "veh-2",
        driverUserId: "drv-2",
        note: "Đi sớm",
        version: 4,
      }),
    );
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("xe vừa bận ở chuyến khác (409 LOAD_VEHICLE_BUSY) → lỗi tiếng Việt nêu mã chuyến, hộp thoại giữ nguyên, tải lại ứng viên", async () => {
    const user = userEvent.setup();
    const { get } = renderLoad(ACTORS.warehouseStaff, plannedLoad(), {
      [`${PATH}/assignment`]: () => {
        throw new ApiError(
          409,
          "LOAD_VEHICLE_BUSY",
          "en",
          undefined,
          undefined,
          undefined,
          undefined,
          {
            loadCode: BUSY_CODE,
          },
        );
      },
    });
    const dialog = await openAssignDialog(user);
    await pick(user, dialog, A.dialog.vehicle, /51C-222\.22/);
    await pick(user, dialog, A.dialog.driver, /Nguyễn Văn Lái/);
    await user.click(within(dialog).getByRole("button", { name: A.dialog.submit }));
    expect(
      await within(dialog).findByText(`Xe đang ở chuyến ${BUSY_CODE} — chọn xe khác.`),
    ).toBeInTheDocument();
    const optionCalls = () =>
      get.mock.calls.filter(([url]) => url === `${PATH}/assignment-options`);
    await waitFor(() => expect(optionCalls().length).toBeGreaterThan(1));
  });
});

describe("Xe & tài xế — chuyến ASSIGNED", () => {
  it("thẻ hiện biển số, tài xế, điện thoại, người phân; 'Đổi xe / tài xế' giữ nguyên cả hai → báo không đổi, không gọi BE", async () => {
    const user = userEvent.setup();
    const { post } = renderLoad(ACTORS.warehouseStaff, assignedLoad());
    const section = await card();
    expect(within(section).getByText("51C-628.14")).toBeInTheDocument();
    expect(within(section).getByText("Lê Văn Xế")).toBeInTheDocument();
    expect(within(section).getByText("Nhân viên kho")).toBeInTheDocument();
    await user.click(within(section).getByRole("button", { name: A.card.reassign }));
    const dialog = await screen.findByRole("dialog", { name: new RegExp(A.dialog.reassignTitle) });
    expect(within(dialog).getByRole("combobox", { name: A.dialog.vehicle })).toHaveValue(
      "51C-628.14",
    );
    await user.click(within(dialog).getByRole("button", { name: A.dialog.submit }));
    expect(await within(dialog).findByText(A.dialog.unchanged)).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });

  it("bỏ phân xe cần lý do → POST /unassignment {reason, version}", async () => {
    const user = userEvent.setup();
    const { post } = renderLoad(ACTORS.warehouseStaff, assignedLoad(), {
      [`${PATH}/unassignment`]: () => plannedLoad({ version: 5 }),
    });
    await user.click(within(await card()).getByRole("button", { name: A.card.moreActions }));
    await user.click(await screen.findByRole("button", { name: A.card.unassign }));
    const dialog = screen.getByRole("dialog");
    const confirm = within(dialog).getByRole("button", { name: A.unassign.confirm });
    expect(confirm).toBeDisabled();
    await user.type(within(dialog).getByRole("textbox"), "Tài xế nghỉ ốm");
    await user.click(confirm);
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(`${PATH}/unassignment`, {
        reason: "Tài xế nghỉ ốm",
        version: 4,
      }),
    );
  });

  it("lịch sử phân xe: bảng mới nhất trước, có lý do bỏ phân", async () => {
    const user = userEvent.setup();
    renderLoad(ACTORS.warehouseStaff, assignedLoad());
    await user.click(within(await card()).getByRole("button", { name: A.card.moreActions }));
    await user.click(await screen.findByRole("button", { name: A.card.history }));
    const dialog = await screen.findByRole("dialog", { name: new RegExp(A.history.title) });
    expect(await within(dialog).findByText("Xe hỏng máy")).toBeInTheDocument();
    expect(within(dialog).getByText(A.history.action.UNASSIGN)).toBeInTheDocument();
  });
});

describe("Gate theo mã quyền, không theo vai trò", () => {
  it.each([
    ["điều phối (chỉ quyền kết quả giao)", ACTORS.orderCoordinator],
    ["người chỉ xem", ACTORS.viewOnly],
  ])("%s: không có phân / đổi / bỏ phân xe, vẫn xem lịch sử", async (_name, actor) => {
    renderLoad(actor, assignedLoad());
    const section = await card();
    for (const name of [A.card.assign, A.card.reassign, A.card.unassign])
      expect(within(section).queryByRole("button", { name })).not.toBeInTheDocument();
    expect(within(section).getByRole("button", { name: A.card.history })).toBeInTheDocument();
  });

  it("quản lý kho đổi / bỏ phân xe được như nhân viên kho", async () => {
    renderLoad(ACTORS.warehouseManager, assignedLoad());
    expect(within(await card()).getByRole("button", { name: A.card.reassign })).toBeInTheDocument();
  });
});

describe("Chuyến cũ — 'Thông tin đặt xe (cũ)' chỉ đọc", () => {
  it("chuyến đặt xe thuê ngoài được đưa về PLANNED: hiện mã vận đơn, giá, biển số cũ; vẫn phân xe được", async () => {
    renderLoad(ACTORS.warehouseStaff, legacyPlannedLoad());
    const legacy = (await screen.findByRole("heading", { name: A.legacy.title })).closest(
      "section",
    ) as HTMLElement;
    expect(within(legacy).getByText("SFC-HAN-261020-004-1")).toBeInTheDocument();
    expect(within(legacy).getByText("29C-123.45")).toBeInTheDocument();
    expect(within(legacy).getByText(/2\.300\.000/)).toBeInTheDocument();
    // Không có thao tác sửa đặt xe / tải file vận đơn
    expect(within(legacy).queryByRole("button")).not.toBeInTheDocument();
    expect(within(await card()).getByRole("button", { name: A.card.assign })).toBeInTheDocument();
  });
});
