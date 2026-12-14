/**
 * Sự cố vận chuyển trên trang chuyến (hợp đồng P5 `POST loads/{id}/incidents`, docs 09 §4.3 bước 9, BR-53): danh sách sự cố, nút
 * "Ghi sự cố" gate theo `fulfillment-tracking-milestones:UPDATE`, gửi `shipmentId` khi mọi thùng cùng một lô + `version` của chuyến.
 */

import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { INCIDENT_MANAGE_LABELS as M, TRANSPORT_INCIDENT_LABELS as I } from "@/constants";
import { ApiError } from "@/lib/api/error";

import { FTL_ID, dispatchedLoad, ftlLoad } from "../../__fixtures__/ftl-load";
import { loadShipment, parcel } from "../../__fixtures__/load";
import {
  SHIPPING_ACTORS as ACTORS,
  mockShippingApi,
  renderShippingScreen,
} from "../../__fixtures__/render";
import { LoadScreen } from "../LoadScreen";

import type { TestActor } from "../../__fixtures__/render";
import type { Load, TransportIncident } from "../../types";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

afterEach(() => {
  vi.restoreAllMocks();
  sessionStorage.clear();
});

const PATH = `/fulfillment/loads/${FTL_ID}`;
const S1 = loadShipment("SO-1-S1", [parcel("PKG-SO-1-1", true), parcel("PKG-SO-1-2", true)], {
  status: "HANDED_OVER",
});
const S2 = loadShipment("SO-2-S1", [parcel("PKG-SO-2-1", true)], {
  status: "DELIVERED_WITH_EXCEPTIONS",
});
const INCIDENT: TransportIncident = {
  incidentId: "inc-1",
  type: "DAMAGED",
  cause: "Ướt do mưa",
  shipmentCode: "SO-2-S1",
  packages: [{ packageId: "PKG-SO-2-1", labelCode: "PKG-SO-2-1" }],
  photos: [],
  recordedAt: "2026-12-11T03:00:00Z",
  recordedByName: "Lê Văn Xế",
  enteredByManager: false,
};

const INC = `${PATH}/incidents/inc-1`;

function renderLoad(actor: TestActor, load: Load, cancel: () => Load = () => load) {
  const spies = mockShippingApi(actor, {
    get: { [PATH]: () => load },
    post: { [`${PATH}/incidents`]: () => load, [`${INC}/cancellation`]: cancel },
    put: { [`${INC}/packages`]: () => load },
  });
  renderShippingScreen(<LoadScreen id={FTL_ID} />);
  return spies;
}

describe("Sự cố vận chuyển trên chuyến (BR-53)", () => {
  it("liệt kê sự cố: loại, nguyên nhân, lô, thùng, người ghi; lô có ngoại lệ hiện 'Đã giao, có ngoại lệ'", async () => {
    renderLoad(
      ACTORS.warehouseStaff,
      dispatchedLoad({ shipments: [S1, S2], incidents: [INCIDENT] }),
    );
    const card = await screen.findByRole("region", { name: `${I.title} (1)` });
    expect(within(card).getByText("Hư hàng")).toBeInTheDocument();
    expect(within(card).getByText("Ướt do mưa")).toBeInTheDocument();
    expect(within(card).getByText(/Lê Văn Xế/)).toBeInTheDocument();
    expect(screen.getAllByText("Đã giao, có ngoại lệ").length).toBeGreaterThan(0);
    // Nhân viên kho không có quyền ghi sự cố
    expect(within(card).queryByRole("button", { name: I.add })).not.toBeInTheDocument();
  });

  it("chuyến chưa rời kho, chưa có sự cố → không có khối", async () => {
    renderLoad(ACTORS.warehouseManager, ftlLoad());
    await screen.findAllByText(FTL_ID);
    expect(screen.queryByRole("region", { name: /Sự cố vận chuyển/ })).not.toBeInTheDocument();
  });

  it("Quản lý kho ghi sự cố: chọn thùng của một lô → gửi shipmentId, loại, nguyên nhân, version của chuyến", async () => {
    const user = userEvent.setup();
    const load = dispatchedLoad({ shipments: [S1, S2], version: 9 });
    const { post } = renderLoad(ACTORS.warehouseManager, load);
    await user.click(await screen.findByRole("button", { name: I.add }));
    const dialog = await screen.findByRole("dialog", { name: new RegExp(I.dialogTitle) });
    const save = within(dialog).getByRole("button", { name: I.submit });
    expect(save).toBeDisabled();
    await user.click(within(dialog).getByRole("radio", { name: "Mất hàng" }));
    await user.type(within(dialog).getByLabelText(new RegExp(I.cause)), "Rơi khỏi xe");
    await user.click(within(dialog).getByRole("checkbox", { name: `${I.cartons} PKG-SO-1-2` }));
    await waitFor(() => expect(save).toBeEnabled());
    await user.click(save);
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(`${PATH}/incidents`, {
        type: "LOST",
        cause: "Rơi khỏi xe",
        packageIds: [S1.packages[1]?.packageId],
        shipmentId: S1.shipmentId,
        version: 9,
      }),
    );
  });
});

describe("Huỷ sự cố / sửa thùng của sự cố (hợp đồng P6, docs 09 §4.3 bước 10)", () => {
  const pkg = { packageId: "pkg-PKG-SO-2-1", labelCode: "PKG-SO-2-1" };
  const load = () =>
    dispatchedLoad({ shipments: [S1, S2], incidents: [{ ...INCIDENT, packages: [pkg] }] });
  const actions = () => screen.findByRole("group", { name: M.actions(1) });

  it("quyền delivery-outcomes:UPDATE (quản lý kho, điều phối) thấy 'Sửa thùng' + 'Huỷ sự cố'; nhân viên kho không", async () => {
    renderLoad(ACTORS.warehouseManager, load());
    const group = await actions();
    expect(within(group).getByRole("button", { name: M.editPackages })).toBeInTheDocument();
    expect(within(group).getByRole("button", { name: M.cancel })).toBeInTheDocument();
  });

  it.each([
    ["nhân viên kho", ACTORS.warehouseStaff, INCIDENT],
    ["sự cố đã huỷ", ACTORS.warehouseManager, { ...INCIDENT, cancelledAt: "2026-12-11T05:00:00Z" }],
  ])("%s: không có thao tác trên sự cố", async (_name, actor, incident) => {
    renderLoad(actor, dispatchedLoad({ shipments: [S1, S2], incidents: [incident] }));
    await screen.findByRole("region", { name: `${I.title} (1)` });
    expect(screen.queryByRole("group", { name: M.actions(1) })).not.toBeInTheDocument();
  });

  it("huỷ: hộp xác nhận, lý do bắt buộc → POST cancellation {reason}", async () => {
    const user = userEvent.setup();
    const { post } = renderLoad(ACTORS.warehouseManager, load());
    await user.click(within(await actions()).getByRole("button", { name: M.cancel }));
    const dialog = await screen.findByRole("dialog", { name: M.cancelTitle });
    const confirm = within(dialog).getByRole("button", { name: M.cancel });
    expect(confirm).toBeDisabled();
    await user.type(within(dialog).getByLabelText(new RegExp(M.cancelReason)), "Ghi nhầm thùng");
    await user.click(confirm);
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(`${INC}/cancellation`, { reason: "Ghi nhầm thùng" }),
    );
  });

  it("huỷ làm thùng thiếu / hư mất sự cố phủ → BE 400 DELIVERY_INCIDENT_REQUIRED, câu nêu mã thùng trong hộp", async () => {
    const user = userEvent.setup();
    renderLoad(ACTORS.warehouseManager, load(), () => {
      throw new ApiError(
        400,
        "DELIVERY_INCIDENT_REQUIRED",
        "en",
        undefined,
        undefined,
        undefined,
        undefined,
        {
          packageIds: [pkg.packageId],
        },
      );
    });
    await user.click(within(await actions()).getByRole("button", { name: M.cancel }));
    const dialog = await screen.findByRole("dialog", { name: M.cancelTitle });
    await user.type(within(dialog).getByLabelText(new RegExp(M.cancelReason)), "x");
    await user.click(within(dialog).getByRole("button", { name: M.cancel }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent("PKG-SO-2-1");
  });

  it("sửa thùng: điền sẵn thùng của sự cố, thêm một thùng → PUT packages {packageIds}", async () => {
    const user = userEvent.setup();
    const { put } = renderLoad(ACTORS.warehouseManager, load());
    await user.click(within(await actions()).getByRole("button", { name: M.editPackages }));
    const dialog = await screen.findByRole("dialog", { name: new RegExp(M.editTitle) });
    expect(within(dialog).getByRole("checkbox", { name: `${I.cartons} PKG-SO-2-1` })).toBeChecked();
    const save = within(dialog).getByRole("button", { name: M.submit });
    expect(save).toBeDisabled();
    await user.click(within(dialog).getByRole("checkbox", { name: `${I.cartons} PKG-SO-1-2` }));
    await waitFor(() => expect(save).toBeEnabled());
    await user.click(save);
    await waitFor(() =>
      expect(put).toHaveBeenCalledWith(`${INC}/packages`, {
        packageIds: [pkg.packageId, S1.packages[1]?.packageId],
      }),
    );
  });
});
