import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  DELIVERY_RECORD_DIALOG_LABELS,
  ORDER_PERMISSIONS,
  SHIPPING_ERROR_MESSAGES as ERR,
  UI_LABELS,
} from "@/constants";
import { OUTCOME_EVIDENCE_LABELS } from "@/constants/labels-shipping-evidence";
import { SHIPPING_FILE_LABELS } from "@/constants/shipping-files";
import { ApiError } from "@/lib/api/error";
import { typeDateTime } from "@/test/date-picker";

import { clickAction, visibleActions } from "../__fixtures__/header-actions";
import { apiShipment } from "../__fixtures__/load";
import {
  SHIPPING_ACTORS as ACTORS,
  mockShippingApi,
  renderShippingScreen,
} from "../__fixtures__/render";
import { ShipmentScreen } from "./ShipmentScreen";

import type { TestActor } from "../__fixtures__/render";
import type { Shipment, ShipmentRow } from "../types";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
// Bằng chứng của kết quả giao (chốt 04/12/2026): bước tải thẳng lên kho có test riêng; ở đây chỉ cần một uploadId
vi.mock("../outcome-evidence-api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../outcome-evidence-api")>()),
  uploadOutcomeEvidence: vi.fn(async ({ file }: { file: File }) => `up-${file.name}`),
  listOutcomeCorrections: vi.fn(async () => []),
}));

afterEach(() => vi.restoreAllMocks());

const PATH = "/fulfillment/shipments/shp-1";
const L = UI_LABELS.shipping.shipment;
const O = L.outcomeDialog;
const C = L.correction;
const R = DELIVERY_RECORD_DIALOG_LABELS;
const EVIDENCE = ["up-bien-ban.pdf"];

/** Tải một file bằng chứng trong hộp thoại (bắt buộc khi ghi nhận đã giao và khi sửa kết quả — chốt 04/12/2026). */
async function attachEvidence(user: ReturnType<typeof userEvent.setup>, dialog: HTMLElement) {
  const input = within(dialog).getByLabelText(SHIPPING_FILE_LABELS.pod.upload);
  await user.upload(input, new File(["%PDF"], "bien-ban.pdf", { type: "application/pdf" }));
  expect(await within(dialog).findByText(OUTCOME_EVIDENCE_LABELS.uploaded)).toBeInTheDocument();
}

const shipment = (patch: Partial<ShipmentRow> = {}): Shipment => apiShipment(patch);

function renderShipment(
  actor: TestActor,
  data: Shipment,
  outcome?: (body: Record<string, unknown>) => unknown,
  correction?: (body: Record<string, unknown>) => unknown,
) {
  const spies = mockShippingApi(actor, {
    get: { [PATH]: () => data },
    post: {
      [`${PATH}/delivery-outcome`]: (_p, body) => (outcome ?? (() => data))(body as never),
      [`${PATH}/delivery-outcome-correction`]: (_p, body) =>
        (correction ?? (() => data))(body as never),
    },
  });
  renderShippingScreen(<ShipmentScreen id="shp-1" />);
  return spies;
}

describe("ShipmentScreen — chi tiết lô giao", () => {
  it("hiện đơn (liên kết), kho, kiện, lịch sử với người ghi nhận; không mã vận đơn", async () => {
    renderShipment(
      ACTORS.warehouseStaff,
      shipment({
        status: "HANDED_OVER",
        loadId: "L1",
        loadCode: "LOAD-1",
        handedOverAt: "2026-10-21T03:00:00Z",
      }),
    );
    expect(await screen.findByRole("heading", { name: "SO-1-S1" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "SO-1" })).toHaveAttribute(
      "href",
      "/admin/orders/ord-1",
    );
    expect(screen.getByRole("link", { name: "LOAD-1" })).toHaveAttribute("href", "/admin/loads/L1");
    expect(screen.getByText("PKG-SO-1-1")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: L.historyRow(1) }));
    expect(await screen.findByText(/Packer/)).toBeInTheDocument();
    expect(screen.queryByText(/mã vận đơn: /i)).not.toBeInTheDocument();
  });

  it.each([
    ["nhân viên kho", ACTORS.warehouseStaff],
    ["quản lý kho", ACTORS.warehouseManager],
    ["điều phối đơn", ACTORS.orderCoordinator],
  ])(
    "%s: không có hãng ở chi tiết lô (NC-3), không có ô chọn hãng, không gọi PUT",
    async (_n, actor) => {
      const { put } = renderShipment(actor, shipment({ loadId: "L1", loadCode: "LOAD-1" }));
      await screen.findByRole("heading", { name: "SO-1-S1" });
      expect(screen.queryByText(/Hãng/i)).not.toBeInTheDocument();
      expect(screen.queryByRole("combobox", { name: /hãng/i })).not.toBeInTheDocument();
      expect(put).not.toHaveBeenCalled();
    },
  );

  it("lô chưa có xe: không có liên kết chuyến", async () => {
    renderShipment(ACTORS.warehouseStaff, shipment());
    await screen.findByRole("heading", { name: "SO-1-S1" });
    expect(screen.queryByRole("link", { name: /LOAD-/ })).not.toBeInTheDocument();
  });

  it("kiện chỉ hiện mã + trạng thái + cân nặng: không còn nhãn 'Cần in lại nhãn' hay chữ thu hộ", async () => {
    renderShipment(ACTORS.warehouseStaff, shipment());
    await screen.findByText("PKG-SO-1-1");
    expect(screen.queryByText(/in lại nhãn/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/thu hộ|COD/i)).not.toBeInTheDocument();
  });
});

describe("ShipmentScreen — nhập thay kết quả giao (hợp đồng P5, GT-16): action-gating", () => {
  it.each([
    ["điều phối", ACTORS.orderCoordinator],
    ["quản lý kho đủ UPDATE + APPROVE", ACTORS.warehouseManagerFull],
  ])("%s với lô đã bàn giao: nút chính 'Nhập thay kết quả giao'", async (_name, actor) => {
    renderShipment(actor, shipment({ status: "HANDED_OVER" }));
    const actions = await visibleActions(userEvent.setup());
    expect(actions[0]).toBe(R.action);
  });

  it.each(["DELIVERED", "DELIVERED_WITH_EXCEPTIONS", "DELIVERY_FAILED"] as const)(
    "lô %s: không nhập thay nữa, nói lô đã có kết quả cuối",
    async (status) => {
      renderShipment(ACTORS.orderCoordinator, shipment({ status }));
      expect(await screen.findByText(L.noActions.terminal)).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: R.action })).not.toBeInTheDocument();
    },
  );

  it("chỉ delivery-outcomes:UPDATE → không nút, nói cần quyền phê duyệt", async () => {
    renderShipment(ACTORS.warehouseManager, shipment({ status: "HANDED_OVER" }));
    expect(await screen.findByText(L.noActions.needsApproval)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: R.action })).not.toBeInTheDocument();
  });

  it.each([
    ["nhân viên kho", ACTORS.warehouseStaff],
    ["chỉ xem", ACTORS.viewOnly],
  ])("%s → không nút, kèm lý do", async (_name, actor) => {
    renderShipment(actor, shipment({ status: "HANDED_OVER" }));
    expect(await screen.findByText(L.noActions.viewOnly)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: R.action })).not.toBeInTheDocument();
  });

  it("không có quyền xem trang → không gọi API chi tiết lô", async () => {
    const { get } = renderShipment(ACTORS.noAccess, shipment({ status: "HANDED_OVER" }));
    await waitFor(() =>
      expect(screen.queryByRole("button", { name: R.action })).not.toBeInTheDocument(),
    );
    expect(get.mock.calls.some(([url]) => url === PATH)).toBe(false);
  });

  it("lô chưa bàn giao: không có hộp giải thích, không nút nhập thay", async () => {
    renderShipment(ACTORS.orderCoordinator, shipment());
    await screen.findByRole("heading", { name: /^SO-1-S1$/ });
    expect(screen.queryByText(/chưa bàn giao/i)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: R.action })).not.toBeInTheDocument();
  });

  it("không tồn tại → màn không tìm thấy", async () => {
    mockShippingApi(ACTORS.orderCoordinator, {
      get: {
        [PATH]: () => {
          throw new ApiError(404, "SHIPMENT_NOT_FOUND", "en");
        },
      },
    });
    renderShippingScreen(<ShipmentScreen id="shp-1" />);
    expect(await screen.findByText(UI_LABELS.shipping.notFoundTitle)).toBeInTheDocument();
  });
});

describe("ShipmentScreen — sửa tay kết quả giao (docs 09 §4.3 bước 5)", () => {
  const delivered = () =>
    shipment({
      status: "DELIVERED",
      handedOverAt: "2026-10-21T03:00:00Z",
      outcomeAt: "2026-10-22T03:00:00Z",
    });
  const failed = () =>
    shipment({
      status: "DELIVERY_FAILED",
      failureReason: "REFUSED",
      handedOverAt: "2026-10-21T03:00:00Z",
      outcomeAt: "2026-10-22T03:00:00Z",
    });

  it("chỉ người có mã quyền sửa kết quả thấy nút; lô chưa có kết quả thì không", async () => {
    renderShipment(ACTORS.warehouseManagerFull, delivered());
    expect(await visibleActions(userEvent.setup())).toContain(C.action);
  });

  it.each([
    ["quản lý kho thiếu mã quyền sửa", ACTORS.warehouseManager],
    ["điều phối (chỉ ghi nhận kết quả)", ACTORS.orderCoordinator],
    ["nhân viên kho", ACTORS.warehouseStaff],
    ["chỉ xem", ACTORS.viewOnly],
  ])("%s: không thấy nút sửa", async (_name, actor) => {
    renderShipment(actor, delivered());
    await screen.findByRole("heading", { name: "SO-1-S1" });
    expect(await visibleActions(userEvent.setup())).not.toContain(C.action);
  });

  it("lô đã bàn giao (chưa có kết quả) không có nút sửa dù có quyền", async () => {
    renderShipment(ACTORS.warehouseManagerFull, shipment({ status: "HANDED_OVER" }));
    const actions = await visibleActions(userEvent.setup());
    expect(actions).toContain(R.action);
    expect(actions).not.toContain(C.action);
  });

  it("đã giao → giao thất bại: bắt buộc lý do sửa và lý do thất bại; gửi đúng body", async () => {
    const user = userEvent.setup();
    const { post } = renderShipment(ACTORS.warehouseManagerFull, delivered());
    await clickAction(user, C.action);
    const dialog = screen.getByRole("dialog");
    const save = within(dialog).getByRole("button", { name: C.submit });
    expect(save).toBeDisabled();
    await user.click(within(dialog).getByRole("radio", { name: "Thất lạc hàng" }));
    await waitFor(() => expect(save).toBeDisabled());
    await user.type(within(dialog).getByLabelText(new RegExp(C.reason)), "Khách báo chưa nhận");
    await attachEvidence(user, dialog);
    await waitFor(() => expect(save).toBeEnabled());
    expect(within(dialog).getByText(C.invoiceNote)).toBeInTheDocument();
    await user.click(save);
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(`${PATH}/delivery-outcome-correction`, {
        outcome: "DELIVERY_FAILED",
        failureReason: "LOST",
        note: undefined,
        reason: "Khách báo chưa nhận",
        deliveredAt: undefined,
        evidenceUploadIds: EVIDENCE,
      }),
    );
  });

  it("giao thất bại → đã giao: có ô thời điểm giao; không nhập lý do sửa thì không lưu được", async () => {
    const user = userEvent.setup();
    const { post } = renderShipment(ACTORS.warehouseManagerFull, failed());
    await clickAction(user, C.action);
    const dialog = screen.getByRole("dialog");
    const save = within(dialog).getByRole("button", { name: C.submit });
    expect(save).toBeDisabled();
    expect(within(dialog).queryAllByRole("radio")).toHaveLength(0);
    await typeDateTime(user, within(dialog).getByLabelText(O.deliveredAt), "2026-10-22T09:15");
    expect(save).toBeDisabled();
    await user.type(within(dialog).getByLabelText(new RegExp(C.reason)), "Tìm thấy ở lễ tân");
    await attachEvidence(user, dialog);
    await waitFor(() => expect(save).toBeEnabled());
    await user.click(save);
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(`${PATH}/delivery-outcome-correction`, {
        outcome: "DELIVERED",
        failureReason: undefined,
        note: undefined,
        reason: "Tìm thấy ở lễ tân",
        deliveredAt: "2026-10-22T02:15:00.000Z",
        evidenceUploadIds: EVIDENCE,
      }),
    );
  });

  // Audit r3 EINV-1: X giao ngày D1 (hoá đơn gốc D1); D1 QLK sửa thành thất bại; D2 biết khách đã nhận → sửa ngược. Trước
  // đây ô mặc định "bây giờ" (D2) → BE coi là lần giao mới: hoá đơn D1 bị giảm về 0 và lập hoá đơn D2 sai ngày.
  describe("audit r3 EINV-1 — sửa ngược một lần thất bại vốn sửa từ đã giao", () => {
    // D1 = 2026-10-22 10:00 giờ Việt Nam
    const undone = () => ({ ...failed(), undoneDeliveredAt: "2026-10-22T03:00:00Z" });

    it("ô điền sẵn thời điểm giao cũ; để nguyên thì không gửi deliveredAt (BE lấy lại đúng lần giao cũ), không cảnh báo", async () => {
      const user = userEvent.setup();
      const { post } = renderShipment(ACTORS.warehouseManagerFull, undone());
      await clickAction(user, C.action);
      const dialog = screen.getByRole("dialog");
      expect(within(dialog).getByLabelText(O.deliveredAt)).toHaveValue("22/10/2026 10:00");
      expect(within(dialog).getByText(C.deliveredAtUndoneHint)).toBeInTheDocument();
      expect(within(dialog).queryByText(C.otherDayWarning)).not.toBeInTheDocument();
      await user.type(
        within(dialog).getByLabelText(new RegExp(C.reason)),
        "Khách xác nhận đã nhận",
      );
      await attachEvidence(user, dialog);
      await user.click(within(dialog).getByRole("button", { name: C.submit }));
      await waitFor(() =>
        expect(post).toHaveBeenCalledWith(
          `${PATH}/delivery-outcome-correction`,
          expect.objectContaining({ outcome: "DELIVERED", deliveredAt: undefined }),
        ),
      );
    });

    it("đổi giờ cùng ngày: gửi giờ mới, không cảnh báo; đổi sang ngày khác: cảnh báo hoá đơn cũ bị giảm về 0", async () => {
      const user = userEvent.setup();
      const { post } = renderShipment(ACTORS.warehouseManagerFull, undone());
      await clickAction(user, C.action);
      const dialog = screen.getByRole("dialog");
      const field = within(dialog).getByLabelText(O.deliveredAt);
      await typeDateTime(user, field, "2026-10-22T15:30");
      expect(within(dialog).queryByText(C.otherDayWarning)).not.toBeInTheDocument();
      await typeDateTime(user, field, "2026-10-23T09:00");
      expect(within(dialog).getByText(C.otherDayWarning)).toBeInTheDocument();
      expect(C.otherDayWarning).toContain("hoá đơn cũ bị giảm về 0 và lập hoá đơn mới");
      await user.type(within(dialog).getByLabelText(new RegExp(C.reason)), "Giao lại hôm sau");
      await attachEvidence(user, dialog);
      await user.click(within(dialog).getByRole("button", { name: C.submit }));
      await waitFor(() =>
        expect(post).toHaveBeenCalledWith(
          `${PATH}/delivery-outcome-correction`,
          expect.objectContaining({ deliveredAt: "2026-10-23T02:00:00.000Z" }),
        ),
      );
    });

    it("không có lần giao bị sửa (BE cũ / thất bại do hãng): ô mặc định bây giờ, câu nói rõ BE tự lấy lại nếu có", async () => {
      const user = userEvent.setup();
      renderShipment(ACTORS.warehouseManagerFull, failed());
      await clickAction(user, C.action);
      const dialog = screen.getByRole("dialog");
      expect(within(dialog).getByText(C.deliveredAtCorrectionHint)).toBeInTheDocument();
      expect(within(dialog).queryByText(C.otherDayWarning)).not.toBeInTheDocument();
    });
  });

  it("hộp thoại cao cuộn được, nút Lưu nằm ngoài vùng cuộn (màn thấp vẫn bấm được)", async () => {
    const user = userEvent.setup();
    renderShipment(ACTORS.warehouseManagerFull, delivered());
    await clickAction(user, C.action);
    const dialog = screen.getByRole("dialog");
    const scroll = within(dialog).getByLabelText(new RegExp(C.reason)).closest(".overflow-y-auto");
    expect(scroll).not.toBeNull();
    expect(scroll).not.toContainElement(within(dialog).getByRole("button", { name: C.submit }));
  });

  it("đơn đã hoàn tất (409 ORDER_DELIVERY_NOT_CORRECTABLE) → câu tiếng Việt trong hộp thoại", async () => {
    const user = userEvent.setup();
    renderShipment(ACTORS.warehouseManagerFull, failed(), undefined, () => {
      throw new ApiError(409, "ORDER_DELIVERY_NOT_CORRECTABLE", "en");
    });
    await clickAction(user, C.action);
    const dialog = screen.getByRole("dialog");
    await user.type(within(dialog).getByLabelText(new RegExp(C.reason)), "Nhầm kết quả");
    await attachEvidence(user, dialog);
    await user.click(within(dialog).getByRole("button", { name: C.submit }));
    expect(await within(dialog).findByText(ERR.ORDER_DELIVERY_NOT_CORRECTABLE)).toBeInTheDocument();
  });
});

describe("ShipmentScreen — object page (UI audit WF04, C2)", () => {
  const delivered = () =>
    shipment({
      status: "DELIVERED",
      loadId: "L1",
      loadCode: "LD-1",
      handedOverAt: "2026-10-21T03:00:00Z",
      outcomeAt: "2026-10-22T03:00:00Z",
    });

  it("mục 28: đầu trang chuẩn (mã lô + trạng thái), vòng đời Sẵn sàng xuất → Đã bàn giao → Đã giao, đủ 8 ô thông tin", async () => {
    renderShipment(ACTORS.warehouseStaff, shipment({ status: "HANDED_OVER" }));
    await screen.findByRole("heading", { name: "SO-1-S1" });
    const steps = within(screen.getByRole("list", { name: L.lifecycle })).getAllByRole("listitem");
    expect(steps.map((step) => step.textContent)).toEqual([
      "Sẵn sàng xuất",
      "Đã bàn giao",
      "Đã giao",
    ]);
    expect(steps[1]).toHaveAttribute("aria-current", "step");
    const frame = screen.getByRole("region", { name: L.profile });
    const labels = within(frame)
      .getAllByRole("term")
      .map((term) => term.textContent);
    expect(labels).toEqual([
      L.code,
      L.order,
      UI_LABELS.shipping.field.warehouse,
      L.onLoad,
      L.readyAt,
      L.handedOverAt,
      L.outcomeAt,
    ]);
  });

  it("mục 28: lô giao thất bại — bước cuối là kết quả, lý do nằm ở chân khung", async () => {
    renderShipment(
      ACTORS.warehouseStaff,
      shipment({ status: "DELIVERY_FAILED", failureReason: "REFUSED" }),
    );
    await screen.findByRole("heading", { name: "SO-1-S1" });
    const steps = within(screen.getByRole("list", { name: L.lifecycle })).getAllByRole("listitem");
    expect(steps.at(-1)).toHaveTextContent("Giao thất bại");
    expect(screen.getByText(`${L.failureReason}:`)).toBeInTheDocument();
  });

  it("mục 29 + 31: nút chính 'Nhập thay kết quả giao ▾' (trong ▾: Xem PDF biên bản, Tải PDF biên bản); 'Về đơn' là nút phụ", async () => {
    renderShipment(
      {
        permissions: [
          ...ACTORS.orderCoordinator.permissions,
          ORDER_PERMISSIONS.viewPage,
          ORDER_PERMISSIONS.read,
        ],
      },
      shipment({ status: "HANDED_OVER" }),
    );
    const user = userEvent.setup();
    const actions = await visibleActions(user);
    expect(actions).toEqual([R.action, L.deliveryNote.button, L.deliveryNote.download]);
    // Xem = "Xem PDF biên bản" (tab mới), tải = "Tải PDF biên bản"; khác chữ với hộp tải biên bản đã ký lên
    expect(L.deliveryNote.button).not.toBe(L.deliveryNote.download);
    const back = screen.getByRole("link", { name: /Về đơn/ });
    expect(back).toHaveAttribute("href", "/admin/orders/ord-1");
    expect(back).not.toHaveClass("bg-brand");
  });

  it("mục 32: ô Kho giao tra tên kho ('HCM · Kho TP.HCM'), không còn '—'", async () => {
    renderShipment(ACTORS.warehouseStaff, shipment({ status: "HANDED_OVER" }));
    expect(await screen.findByText("HCM · Kho TP.HCM")).toBeInTheDocument();
  });

  it("mục 33–35: bảng kiện đặt thẳng (không viền ngoài), không cột 'Trạng thái kiện', lịch sử là dòng 'Lịch sử (n)' đóng mặc định", async () => {
    const user = userEvent.setup();
    renderShipment(ACTORS.warehouseStaff, delivered());
    await screen.findByText("PKG-SO-1-1");
    const table = screen.getByRole("table");
    expect(within(table).queryByRole("columnheader", { name: "Trạng thái kiện" })).toBeNull();
    expect(within(table).getByRole("columnheader", { name: L.parcelCode })).toBeInTheDocument();
    // Mục của bảng không phải thẻ có khung (DetailSection bare)
    const section = screen.getByRole("region", { name: `${L.packages} (2)` });
    expect(section.className).not.toContain("border");
    // Lịch sử gọn, đóng mặc định
    const row = screen.getByRole("button", { name: L.historyRow(1) });
    expect(row).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByText(/Packer/)).not.toBeInTheDocument();
    await user.click(row);
    expect(await screen.findByText(/Packer/)).toBeInTheDocument();
  });

  it("mục 35: lô chưa có bước nào vẫn có dòng 'Lịch sử (0)', mở ra thấy câu trống", async () => {
    const user = userEvent.setup();
    renderShipment(ACTORS.warehouseStaff, { ...delivered(), timeline: [] });
    await user.click(await screen.findByRole("button", { name: L.historyRow(0) }));
    expect(await screen.findByText(L.timelineEmpty)).toBeInTheDocument();
  });

  it("mục 27: lô chưa bàn giao không còn hộp xanh 'kết quả giao chỉ ghi nhận…'", async () => {
    renderShipment(ACTORS.warehouseStaff, shipment());
    await screen.findByRole("heading", { name: "SO-1-S1" });
    expect(screen.queryByText(/kết quả giao chỉ ghi nhận/)).not.toBeInTheDocument();
  });

  it("mục 41: hộp 'Sửa kết quả giao' không có câu mở, có bộ đếm 0/500 thay câu gợi ý, giữ cảnh báo hoá đơn nháp", async () => {
    const user = userEvent.setup();
    renderShipment(ACTORS.warehouseManagerFull, delivered());
    await clickAction(user, C.action);
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).queryByText(/Dùng khi hãng báo sai kết quả/)).not.toBeInTheDocument();
    expect(within(dialog).queryByText(/tối đa 500 ký tự/)).not.toBeInTheDocument();
    expect(within(dialog).getByText("0/500")).toBeInTheDocument();
    await user.click(within(dialog).getByRole("radio", { name: "Thất lạc hàng" }));
    await user.type(within(dialog).getByLabelText(new RegExp(C.reason)), "abc");
    expect(within(dialog).getByText("3/500")).toBeInTheDocument();
    expect(within(dialog).getByText(C.invoiceNote)).toBeInTheDocument();
  });

  it("mục 26 (chi tiết): thiếu số đơn / mã chuyến thì '—', không hiện UUID", async () => {
    const uuid = "0f8fad5b-d9cb-469f-a165-70867728950e";
    renderShipment(
      ACTORS.warehouseStaff,
      shipment({
        orderId: uuid,
        orderNumber: undefined,
        loadId: "9b2e6f0a-3c1d",
        loadCode: undefined,
      }),
    );
    await screen.findByRole("heading", { name: "SO-1-S1" });
    expect(document.body.textContent).not.toContain(uuid);
    expect(document.body.textContent).not.toContain("9b2e6f0a");
  });
});
