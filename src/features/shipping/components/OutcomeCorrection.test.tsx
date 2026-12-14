/**
 * "Sửa kết quả giao" của Quản lý kho (hợp đồng P6, docs 09 §4.3 bước 10, §5.1): action-gating, hộp thoại (kết quả mới theo chiều
 * cho phép, bảng từng thùng điền sẵn, sự cố, 1–5 file, lý do, xem trước số thùng nhận), lỗi BE, lịch sử sửa + kết quả hiện hành.
 */

import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  DELIVERY_RECORD_DIALOG_LABELS as R,
  OUTCOME_CORRECTION_DIALOG_LABELS as D,
  OUTCOME_CORRECTION_HISTORY_LABELS as H,
  OUTCOME_CURRENT_LABELS as CUR,
  SHIPPING_ERROR_MESSAGES as ERR,
  TRANSPORT_INCIDENT_LABELS as I,
  UI_LABELS,
} from "@/constants";
import { SHIPPING_FILE_LABELS } from "@/constants/shipping-files";
import { ApiError } from "@/lib/api/error";

import { clickAction, visibleActions } from "../__fixtures__/header-actions";
import { apiShipment } from "../__fixtures__/load";
import {
  SHIPPING_ACTORS as ACTORS,
  mockShippingApi,
  renderShippingScreen,
} from "../__fixtures__/render";
import { uploadOutcomeEvidence } from "../outcome-evidence-api";
import { ShipmentScreen } from "./ShipmentScreen";

import type { TestActor } from "../__fixtures__/render";
import type { DeliveryRecord, Shipment, ShipmentRow } from "../types";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
// Bước tải thẳng lên kho có test riêng; ở đây chỉ cần một uploadId theo tên file
vi.mock("../outcome-evidence-api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../outcome-evidence-api")>()),
  uploadOutcomeEvidence: vi.fn(async ({ file }: { file: File }) => `up-${file.name}`),
}));

afterEach(() => vi.clearAllMocks());

const PATH = "/fulfillment/shipments/shp-1";
const ACTION = UI_LABELS.shipping.shipment.correction.action;
const CARTONS = [
  { packageId: "pkg-1", labelCode: "PKG-SO-1-1" },
  { packageId: "pkg-2", labelCode: "PKG-SO-1-2" },
];
const record = (patch: Partial<DeliveryRecord> = {}): DeliveryRecord => ({
  result: "DELIVERED",
  recordedAt: "2026-12-11T03:00:00Z",
  recordedByName: "Lê Văn Xế",
  enteredOnBehalf: false,
  podFiles: [],
  evidenceFiles: [],
  cartons: [],
  receivedCartons: 2,
  refusedCartons: 0,
  missingCartons: 0,
  ...patch,
});
const shipment = (status: ShipmentRow["status"], r?: DeliveryRecord): Shipment => ({
  ...apiShipment({ status, version: 7 }),
  deliveryRecord: r,
});
const withExceptions = () =>
  shipment(
    "DELIVERED_WITH_EXCEPTIONS",
    record({
      result: "DELIVERED_WITH_EXCEPTIONS",
      cartons: [
        { packageId: "pkg-1", labelCode: "PKG-SO-1-1", outcome: "RECEIVED", photos: [] },
        { packageId: "pkg-2", labelCode: "PKG-SO-1-2", outcome: "MISSING", photos: [] },
      ],
      receivedCartons: 1,
      missingCartons: 1,
    }),
  );

function renderShipment(
  actor: TestActor,
  data: Shipment,
  correct: (body: Record<string, unknown>) => unknown = () => data,
) {
  const spies = mockShippingApi(actor, {
    get: { [PATH]: () => data, [`${PATH}/cartons`]: () => CARTONS },
    post: {
      [`${PATH}/delivery-outcome-correction`]: (_p, body) =>
        correct(body as Record<string, unknown>),
    },
  });
  renderShippingScreen(<ShipmentScreen id="shp-1" />);
  return spies;
}

async function openDialog(user: ReturnType<typeof userEvent.setup>) {
  await clickAction(user, ACTION);
  return screen.findByRole("dialog", { name: /Sửa kết quả giao/ });
}

async function uploadPod(user: ReturnType<typeof userEvent.setup>, dialog: HTMLElement) {
  const region = within(dialog).getByRole("region", { name: /^Biên bản giao nhận/ });
  await user.upload(
    within(region).getByLabelText(SHIPPING_FILE_LABELS.pod.upload),
    new File(["x"], "pod.jpg", { type: "image/jpeg" }),
  );
  expect(await within(region).findByText("pod.jpg")).toBeInTheDocument();
}

const correctionBody = (post: { mock: { calls: unknown[][] } }) =>
  post.mock.calls.find(([url]) => url === `${PATH}/delivery-outcome-correction`)?.[1];

describe("Sửa kết quả giao — action-gating (09 §5.1, quyền giữ như cũ)", () => {
  it.each(["DELIVERED", "DELIVERED_WITH_EXCEPTIONS", "DELIVERY_FAILED"] as const)(
    "quản lý kho có quyền sửa: lô %s có thao tác 'Sửa kết quả giao'",
    async (status) => {
      renderShipment(ACTORS.warehouseManagerFull, shipment(status));
      expect(await visibleActions(userEvent.setup())).toContain(ACTION);
    },
  );

  it.each([
    ["quản lý kho thiếu mã quyền sửa", ACTORS.warehouseManager],
    ["điều phối", ACTORS.orderCoordinator],
    ["nhân viên kho", ACTORS.warehouseStaff],
  ])("%s: không thấy thao tác sửa", async (_name, actor) => {
    renderShipment(actor, withExceptions());
    expect(await visibleActions(userEvent.setup())).not.toContain(ACTION);
  });

  it("hàng đã hoàn về kho (RETURNED): không sửa dù có quyền", async () => {
    renderShipment(ACTORS.warehouseManagerFull, shipment("RETURNED"));
    expect(await visibleActions(userEvent.setup())).not.toContain(ACTION);
  });
});

describe("Sửa kết quả giao — hộp thoại", () => {
  it("giao thất bại chỉ sửa thành đã giao / có ngoại lệ (không có 'Giao thất bại')", async () => {
    const user = userEvent.setup();
    renderShipment(ACTORS.warehouseManagerFull, shipment("DELIVERY_FAILED"));
    const dialog = await openDialog(user);
    const results = within(dialog).getByRole("radiogroup", { name: R.result });
    expect(
      within(results)
        .getAllByRole("radio")
        .map((r) => r.textContent),
    ).toEqual(["Đã giao", "Đã giao, có ngoại lệ"]);
  });

  it("đã giao → có ngoại lệ: từng thùng, sự cố cho thùng thiếu, file POD, lý do; xem trước 2 → 1; gửi đúng thân + version", async () => {
    const user = userEvent.setup();
    const { post } = renderShipment(ACTORS.warehouseManagerFull, shipment("DELIVERED", record()));
    const dialog = await openDialog(user);
    expect(within(dialog).getByText("0/500")).toBeInTheDocument();
    await user.click(within(dialog).getByRole("radio", { name: "Đã giao, có ngoại lệ" }));
    const row2 = await within(dialog).findByRole("radiogroup", {
      name: `PKG-SO-1-2 — ${R.cartons}`,
    });
    await user.click(within(row2).getByRole("radio", { name: "Thiếu" }));
    expect(within(dialog).getByText(D.receivedChange(2, 1))).toBeInTheDocument();
    expect(within(dialog).getByText(D.invoiceDecrease)).toBeInTheDocument();
    await uploadPod(user, dialog);
    expect(uploadOutcomeEvidence).toHaveBeenCalledWith(expect.objectContaining({ kind: "POD" }));
    await user.type(within(dialog).getByLabelText(/Lý do sửa/), "Khách báo thiếu thùng 2");
    const save = within(dialog).getByRole("button", { name: D.submit });
    expect(save).toBeDisabled();
    await user.click(within(dialog).getByRole("button", { name: R.addIncident }));
    await user.type(within(dialog).getByLabelText(new RegExp(I.cause)), "Rơi dọc đường");
    await waitFor(() => expect(save).toBeEnabled());
    await user.click(save);

    await waitFor(() => expect(correctionBody(post)).toBeDefined());
    expect(correctionBody(post)).toEqual({
      outcome: "DELIVERED_WITH_EXCEPTIONS",
      reason: "Khách báo thiếu thùng 2",
      evidenceUploadIds: ["up-pod.jpg"],
      cartons: [
        { packageId: "pkg-1", outcome: "RECEIVED" },
        { packageId: "pkg-2", outcome: "MISSING" },
      ],
      incidents: [
        { type: "LOST", cause: "Rơi dọc đường", packageIds: ["pkg-2"], photoUploadIds: [] },
      ],
      version: 7,
    });
  });

  it("có ngoại lệ: bảng điền sẵn từ kết quả hiện hành; sửa thành đã giao → xem trước 1 → 2, điều chỉnh tăng, không gửi thùng", async () => {
    const user = userEvent.setup();
    const { post } = renderShipment(ACTORS.warehouseManagerFull, withExceptions());
    const dialog = await openDialog(user);
    await user.click(within(dialog).getByRole("radio", { name: "Đã giao, có ngoại lệ" }));
    const row2 = await within(dialog).findByRole("radiogroup", {
      name: `PKG-SO-1-2 — ${R.cartons}`,
    });
    await waitFor(() =>
      expect(within(row2).getByRole("radio", { name: "Thiếu" })).toHaveAttribute(
        "aria-checked",
        "true",
      ),
    );
    await user.click(within(dialog).getByRole("radio", { name: "Đã giao" }));
    expect(within(dialog).getByText(D.receivedChange(1, 2))).toBeInTheDocument();
    expect(within(dialog).getByText(D.invoiceIncrease)).toBeInTheDocument();
    await uploadPod(user, dialog);
    await user.type(within(dialog).getByLabelText(/Lý do sửa/), "Tìm thấy thùng 2 ở lễ tân");
    const save = within(dialog).getByRole("button", { name: D.submit });
    await waitFor(() => expect(save).toBeEnabled());
    await user.click(save);
    await waitFor(() => expect(correctionBody(post)).toBeDefined());
    expect(correctionBody(post)).toMatchObject({
      outcome: "DELIVERED",
      cartons: undefined,
      version: 7,
    });
  });

  it("BE từ chối thùng đã nhập Hàng hoàn → câu tiếng Việt nêu mã thùng, trong hộp thoại", async () => {
    const user = userEvent.setup();
    renderShipment(ACTORS.warehouseManagerFull, withExceptions(), () => {
      throw new ApiError(
        409,
        "DELIVERY_CORRECTION_RETURNED_CARTON",
        "en",
        undefined,
        undefined,
        undefined,
        undefined,
        {
          packageIds: ["pkg-2"],
        },
      );
    });
    const dialog = await openDialog(user);
    await user.click(within(dialog).getByRole("radio", { name: "Đã giao" }));
    await uploadPod(user, dialog);
    await user.type(within(dialog).getByLabelText(/Lý do sửa/), "x");
    const save = within(dialog).getByRole("button", { name: D.submit });
    await waitFor(() => expect(save).toBeEnabled());
    await user.click(save);
    expect(
      await within(dialog).findByText(
        new RegExp(ERR.DELIVERY_CORRECTION_RETURNED_CARTON.slice(0, 20)),
      ),
    ).toHaveTextContent("PKG-SO-1-2");
  });
});

describe("Kết quả hiện hành + lịch sử sửa (cạnh bản ghi của tài xế)", () => {
  it("tiêu đề là kết quả hiện hành; tài xế ghi vẫn nêu; lịch sử: trước → sau, thùng nhận, lý do, người, file", async () => {
    const data: Shipment = {
      ...withExceptions(),
      shipment: { ...withExceptions().shipment, status: "DELIVERED" },
      deliveryRecord: {
        ...record({ result: "DELIVERED_WITH_EXCEPTIONS", receivedCartons: 1, missingCartons: 1 }),
        current: {
          status: "DELIVERED",
          cartons: [],
          receivedCartons: 2,
          refusedCartons: 0,
          missingCartons: 0,
        },
      },
      corrections: [
        {
          correctionId: "c-1",
          fromStatus: "DELIVERED_WITH_EXCEPTIONS",
          toStatus: "DELIVERED",
          receivedBefore: 1,
          receivedAfter: 2,
          cartonOutcomesChanged: true,
          reason: "Tìm thấy thùng 2",
          correctedAt: "2026-12-12T03:00:00Z",
          correctedByName: "Quản lý kho A",
          files: [{ fileId: "f-1", fileName: "xac-nhan.pdf", contentType: "application/pdf" }],
        },
      ],
    };
    renderShipment(ACTORS.warehouseStaff, data);
    const card = await screen.findByRole("region", { name: /Kết quả giao/ });
    expect(within(card).getByText(CUR.corrected)).toBeInTheDocument();
    expect(within(card).getByText(CUR.current).nextSibling).toHaveTextContent("Đã giao");
    expect(within(card).getByText(CUR.driverResult).nextSibling).toHaveTextContent(
      "Đã giao, có ngoại lệ",
    );
    const history = screen.getByRole("region", { name: `${H.title} (1)` });
    expect(
      within(history).getByText(H.change("Đã giao, có ngoại lệ", "Đã giao")),
    ).toBeInTheDocument();
    expect(within(history).getByText(H.received(1, 2))).toBeInTheDocument();
    expect(within(history).getByText(H.cartonsChanged)).toBeInTheDocument();
    expect(within(history).getByText(/Tìm thấy thùng 2/)).toBeInTheDocument();
    expect(within(history).getByText(/Quản lý kho A/)).toBeInTheDocument();
    expect(within(history).getByRole("button", { name: /xac-nhan\.pdf/ })).toBeInTheDocument();
  });

  it("chưa sửa lần nào: không có khối lịch sử", async () => {
    renderShipment(ACTORS.warehouseStaff, withExceptions());
    await screen.findByRole("region", { name: /Kết quả giao/ });
    expect(screen.queryByRole("region", { name: new RegExp(H.title) })).not.toBeInTheDocument();
  });
});
