import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  DELIVERY_RECORD_DIALOG_LABELS as D,
  DELIVERY_RECORD_ERROR_MESSAGES as E,
  DELIVERY_RECORD_FIELD_MESSAGES as MSG,
  DELIVERY_RECORD_LABELS as R,
  TRANSPORT_INCIDENT_LABELS as I,
} from "@/constants";
import { SHIPPING_FILE_LABELS } from "@/constants/shipping-files";
import { ApiError } from "@/lib/api/error";

import { clickAction } from "../__fixtures__/header-actions";
import { apiShipment } from "../__fixtures__/load";
import {
  SHIPPING_ACTORS as ACTORS,
  mockShippingApi,
  renderShippingScreen,
} from "../__fixtures__/render";
import { uploadOutcomeEvidence } from "../outcome-evidence-api";
import { ShipmentScreen } from "./ShipmentScreen";

import type { Shipment } from "../types";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
// Bước tải thẳng lên kho có test riêng; ở đây chỉ cần một uploadId theo tên file
vi.mock("../outcome-evidence-api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../outcome-evidence-api")>()),
  uploadOutcomeEvidence: vi.fn(async ({ file }: { file: File }) => `up-${file.name}`),
  listOutcomeCorrections: vi.fn(async () => []),
}));

afterEach(() => vi.clearAllMocks());

const PATH = "/fulfillment/shipments/shp-1";
const CARTONS = [
  { packageId: "pkg-1", labelCode: "PKG-SO-1-1", lpn: "LPN-1", sku: "TSHIRT-M", productName: "Áo" },
  { packageId: "pkg-2", labelCode: "PKG-SO-1-2", lpn: "LPN-2" },
];
const handed = (): Shipment => apiShipment({ status: "HANDED_OVER", version: 7 });

function renderDialog(outcome: (body: Record<string, unknown>) => unknown = () => handed()) {
  const spies = mockShippingApi(ACTORS.orderCoordinator, {
    get: { [PATH]: handed, [`${PATH}/cartons`]: () => CARTONS },
    post: { [`${PATH}/delivery-outcome`]: (_p, body) => outcome(body as Record<string, unknown>) },
  });
  renderShippingScreen(<ShipmentScreen id="shp-1" />);
  return spies;
}

async function openDialog(user: ReturnType<typeof userEvent.setup>) {
  await clickAction(user, D.action);
  return screen.findByRole("dialog", { name: /Nhập thay kết quả giao/ });
}

async function upload(user: ReturnType<typeof userEvent.setup>, region: HTMLElement, name: string) {
  const input = within(region).getByLabelText(SHIPPING_FILE_LABELS.pod.upload);
  await user.upload(input, new File(["x"], name, { type: "image/jpeg" }));
  expect(await within(region).findByText(name)).toBeInTheDocument();
}

const region = (dialog: HTMLElement, name: RegExp) => within(dialog).getByRole("region", { name });

describe("Nhập thay kết quả giao (hợp đồng P5, GT-16)", () => {
  it("có ngoại lệ: thùng thiếu cần sự cố (BR-53); gửi đủ thùng, sự cố, POD (kind POD), lý do nhập thay, version của lô", async () => {
    const user = userEvent.setup();
    const { post } = renderDialog();
    const dialog = await openDialog(user);
    await user.click(within(dialog).getByRole("radio", { name: "Đã giao, có ngoại lệ" }));
    expect(await within(dialog).findByText("PKG-SO-1-2")).toBeInTheDocument();
    // Mọi thùng đang "Nhận": chưa phải giao có ngoại lệ — nói ngay, không chờ bấm lưu
    expect(within(dialog).getByText(MSG.exceptionShape)).toBeInTheDocument();
    const row2 = within(dialog).getByRole("radiogroup", { name: `PKG-SO-1-2 — ${D.cartons}` });
    await user.click(within(row2).getByRole("radio", { name: "Thiếu" }));
    expect(within(dialog).queryByText(MSG.exceptionShape)).not.toBeInTheDocument();
    await upload(user, region(dialog, /^Biên bản giao nhận/), "pod.jpg");
    expect(uploadOutcomeEvidence).toHaveBeenCalledWith(expect.objectContaining({ kind: "POD" }));
    await user.type(within(dialog).getByLabelText(/Lý do nhập thay/), "App tài xế hỏng");
    expect(await within(dialog).findByText(D.incidentsHint("PKG-SO-1-2"))).toBeInTheDocument();
    const save = within(dialog).getByRole("button", { name: D.submit });
    expect(save).toBeDisabled();

    await user.click(within(dialog).getByRole("button", { name: D.addIncident }));
    expect(within(dialog).getByRole("radio", { name: "Mất hàng" })).toHaveAttribute(
      "aria-checked",
      "true",
    );
    expect(within(dialog).getByRole("checkbox", { name: `${I.cartons} PKG-SO-1-2` })).toBeChecked();
    await user.type(within(dialog).getByLabelText(new RegExp(I.cause)), "Rơi khi xe phanh gấp");
    await waitFor(() => expect(save).toBeEnabled());
    await user.click(save);

    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(`${PATH}/delivery-outcome`, expect.anything()),
    );
    expect(post.mock.calls.find(([url]) => url === `${PATH}/delivery-outcome`)?.[1]).toEqual({
      result: "DELIVERED_WITH_EXCEPTIONS",
      onBehalfNote: "App tài xế hỏng",
      podUploadIds: ["up-pod.jpg"],
      reservation: undefined,
      cartons: [
        { packageId: "pkg-1", outcome: "RECEIVED", note: undefined },
        { packageId: "pkg-2", outcome: "MISSING", note: undefined },
      ],
      incidents: [
        { type: "LOST", cause: "Rơi khi xe phanh gấp", packageIds: ["pkg-2"], photoUploadIds: [] },
      ],
      version: 7,
    });
  });

  it("giao thất bại: lý do mới có 'Xe gặp sự cố', không còn LOST / DAMAGED; khách từ chối cả lô → mọi thùng Từ chối, lý do + ảnh từng thùng", async () => {
    const user = userEvent.setup();
    renderDialog();
    const dialog = await openDialog(user);
    await user.click(within(dialog).getByRole("radio", { name: "Giao thất bại" }));
    const reasons = within(dialog).getByRole("radiogroup", { name: D.failureReason });
    expect(within(reasons).getByRole("radio", { name: "Xe gặp sự cố" })).toBeInTheDocument();
    expect(within(reasons).queryByRole("radio", { name: "Thất lạc hàng" })).not.toBeInTheDocument();
    expect(within(reasons).queryByRole("radio", { name: "Hàng hư hỏng" })).not.toBeInTheDocument();
    await user.click(within(reasons).getByRole("radio", { name: "Khách từ chối nhận" }));
    expect(await within(dialog).findByText(D.cartonsRefusedHint)).toBeInTheDocument();
    // Không còn chọn Nhận / Thiếu: mọi thùng là Từ chối
    expect(
      within(dialog).queryByRole("radiogroup", { name: `PKG-SO-1-1 — ${D.cartons}` }),
    ).toBeNull();
    expect(within(dialog).getAllByRole("radiogroup", { name: /— Lý do từ chối/ })).toHaveLength(2);
    expect(within(dialog).getByText(D.tally(0, 2, 0))).toBeInTheDocument();
  });

  it("BE từ chối (DELIVERY_INCIDENT_REQUIRED) → câu tiếng Việt nêu mã thùng trong hộp thoại", async () => {
    const user = userEvent.setup();
    renderDialog(() => {
      throw new ApiError(
        400,
        "DELIVERY_INCIDENT_REQUIRED",
        "en",
        undefined,
        undefined,
        undefined,
        undefined,
        {
          packageIds: ["pkg-1"],
        },
      );
    });
    const dialog = await openDialog(user);
    await user.click(within(dialog).getByRole("radio", { name: "Đã giao" }));
    await upload(user, region(dialog, /^Biên bản giao nhận/), "pod.jpg");
    await user.type(within(dialog).getByLabelText(/Lý do nhập thay/), "x");
    const save = within(dialog).getByRole("button", { name: D.submit });
    await waitFor(() => expect(save).toBeEnabled());
    await user.click(save);
    expect(
      await within(dialog).findByText(new RegExp(E.DELIVERY_INCIDENT_REQUIRED.slice(0, 30))),
    ).toHaveTextContent("PKG-SO-1-1");
  });
});

describe("Khối 'Kết quả giao' trên trang lô (BR-50, BR-52)", () => {
  it("nhập thay: nhãn 'Nhập thay', lý do, số thùng, bảng từng thùng với lý do từ chối và ảnh", async () => {
    const data: Shipment = {
      ...apiShipment({ status: "DELIVERED_WITH_EXCEPTIONS" }),
      deliveryRecord: {
        result: "DELIVERED_WITH_EXCEPTIONS",
        recordedAt: "2026-12-11T03:00:00Z",
        recordedByName: "Quản lý kho A",
        enteredOnBehalf: true,
        onBehalfNote: "App tài xế hỏng",
        deliveredOn: "2026-12-11",
        reservation: "Thùng 2 ướt",
        podFiles: [{ fileId: "f-pod", fileName: "pod.jpg", contentType: "image/jpeg" }],
        evidenceFiles: [],
        cartons: [
          { ...CARTONS[0], outcome: "RECEIVED", photos: [] },
          {
            packageId: "pkg-2",
            labelCode: "PKG-SO-1-2",
            outcome: "REFUSED",
            refusalReason: "WET",
            photos: [{ fileId: "f-ph", fileName: "uot.jpg", contentType: "image/jpeg" }],
          },
        ],
        receivedCartons: 1,
        refusedCartons: 1,
        missingCartons: 0,
      },
    };
    mockShippingApi(ACTORS.warehouseStaff, { get: { [PATH]: () => data } });
    renderShippingScreen(<ShipmentScreen id="shp-1" />);
    const card = await screen.findByRole("region", { name: R.title });
    expect(within(card).getByText(R.onBehalf)).toBeInTheDocument();
    expect(within(card).getByText("App tài xế hỏng")).toBeInTheDocument();
    expect(within(card).getByText(R.tally(1, 1, 0))).toBeInTheDocument();
    expect(within(card).getByRole("button", { name: R.download("pod.jpg") })).toBeInTheDocument();
    const table = screen.getByRole("table", { name: R.cartons.title });
    expect(within(table).getByText("Ướt")).toBeInTheDocument();
    expect(within(table).getByRole("button", { name: R.download("uot.jpg") })).toBeInTheDocument();
    // Trạng thái mới có nhãn tiếng Việt
    expect(screen.getAllByText("Đã giao, có ngoại lệ").length).toBeGreaterThan(0);
  });
});
