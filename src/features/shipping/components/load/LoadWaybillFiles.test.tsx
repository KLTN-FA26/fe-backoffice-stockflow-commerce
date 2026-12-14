/**
 * File vận đơn của chuyến cũ (09 §5.2 ⚠️): chỉ đọc với mọi người, chỉ hiện trên màn chuyến có thông tin đặt xe cũ.
 */
import { configure, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { UI_LABELS } from "@/constants";
import { SHIPPING_FILE_LABELS as L } from "@/constants/shipping-files";

import { LOAD_ID, apiLoad } from "../../__fixtures__/load";
import {
  SHIPPING_ACTORS as ACTORS,
  mockShippingApi,
  renderShippingScreen,
} from "../../__fixtures__/render";
import { LoadScreen } from "../LoadScreen";
import { LoadWaybillFiles } from "./LoadWaybillFiles";

import type { TestActor } from "../../__fixtures__/render";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

// Màn có nhiều truy vấn nối tiếp (quyền → chuyến → file): chờ lâu hơn 1 s mặc định khi máy tải nặng
configure({ asyncUtilTimeout: 5000 });

afterEach(() => vi.restoreAllMocks());

const PATH = `/fulfillment/loads/${LOAD_ID}`;
const FILE = {
  fileId: "11111111-1111-4111-8111-111111111111",
  loadId: LOAD_ID,
  fileName: "van-don-hang-NB.pdf",
  contentType: "application/pdf",
  sizeBytes: 48213,
  uploadedBy: "33333333-3333-4333-8333-333333333333",
  uploadedAt: "2026-11-17T13:24:10Z",
};
const input = () => document.querySelector<HTMLInputElement>("input[type='file']");

function renderCard(actor: TestActor) {
  mockShippingApi(actor, { get: { [`${PATH}/waybill-files`]: () => [FILE] } });
  renderShippingScreen(<LoadWaybillFiles load={{ loadId: LOAD_ID }} />);
}

describe("LoadWaybillFiles — file vận đơn cũ chỉ còn đọc (XR-2, hợp đồng P2 bỏ tải lên)", () => {
  it.each([
    ["quản lý kho", ACTORS.warehouseManager],
    ["nhân viên kho", ACTORS.warehouseStaff],
    ["người chỉ xem", ACTORS.viewOnly],
  ] as const)("%s: xem danh sách, không có hộp tải lên", async (_name, actor) => {
    renderCard(actor);
    expect(await screen.findByText("van-don-hang-NB.pdf")).toBeInTheDocument();
    expect(input()).toBeNull();
  });
});

describe("LoadScreen — thẻ File vận đơn (cũ)", () => {
  it("chuyến cũ có thông tin đặt xe: thẻ File vận đơn (cũ) kèm file của chuyến", async () => {
    mockShippingApi(ACTORS.warehouseStaff, {
      get: {
        [PATH]: () => apiLoad({ status: "DISPATCHED", waybillNo: "GHN-250000" }),
        [`${PATH}/waybill-files`]: () => [FILE],
      },
    });
    renderShippingScreen(<LoadScreen id={LOAD_ID} />);
    expect(
      await screen.findByRole("heading", { name: `${L.waybill.title} (1)` }),
    ).toBeInTheDocument();
    expect(screen.getByText("van-don-hang-NB.pdf")).toBeInTheDocument();
    expect(input()).toBeNull();
  });

  it("chuyến mới (đã phân xe, không có đặt xe cũ): không có thẻ file vận đơn", async () => {
    const assigned = apiLoad({
      status: "ASSIGNED",
      waybillNo: undefined,
      bookedAt: undefined,
      assignedVehicle: { vehicleId: "veh-1", plate: "51C-628.14" },
      assignedDriver: { userId: "drv-1", name: "Lê Văn Xế" },
    });
    mockShippingApi(ACTORS.warehouseStaff, { get: { [PATH]: () => assigned } });
    renderShippingScreen(<LoadScreen id={LOAD_ID} />);
    expect(
      await screen.findByRole("heading", { name: UI_LABELS.shipping.assignment.card.title }),
    ).toBeInTheDocument();
    expect(screen.queryByText(L.waybill.title, { exact: false })).not.toBeInTheDocument();
  });
});
