import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  ORDER_PERMISSIONS,
  SHIPPING_DELIVERY_TIME_MESSAGES as DT,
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
    put: { [`${PATH}/carrier`]: () => data },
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
        carrierName: "GHN",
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
    "%s: hãng chỉ là chữ (hãng của xe chở lô), không có ô chọn hãng, không gọi PUT",
    async (_n, actor) => {
      const { put } = renderShipment(actor, shipment({ carrierId: "car-ghn", carrierName: "GHN" }));
      await screen.findByRole("heading", { name: "SO-1-S1" });
      expect(screen.getByText("GHN")).toBeInTheDocument();
      expect(screen.queryByRole("combobox", { name: /hãng/i })).not.toBeInTheDocument();
      expect(put).not.toHaveBeenCalled();
    },
  );

  it("lô chưa có xe / hãng: hiện 'Chưa chọn hãng', không có liên kết chuyến", async () => {
    renderShipment(ACTORS.warehouseStaff, shipment());
    await screen.findByRole("heading", { name: "SO-1-S1" });
    expect(screen.getByText(UI_LABELS.shipping.field.carrierNone)).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /LOAD-/ })).not.toBeInTheDocument();
  });

  it("kiện chỉ hiện mã + trạng thái + cân nặng: không còn nhãn 'Cần in lại nhãn' hay chữ thu hộ", async () => {
    renderShipment(ACTORS.warehouseStaff, shipment());
    await screen.findByText("PKG-SO-1-1");
    expect(screen.queryByText(/in lại nhãn/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/thu hộ|COD/i)).not.toBeInTheDocument();
  });
});

describe("ShipmentScreen — ghi nhận kết quả giao (BR-02)", () => {
  it("điều phối đơn với lô đã bàn giao: nút chính Đã giao, Giao thất bại trong '▾', không có Hoàn hàng", async () => {
    renderShipment(ACTORS.orderCoordinator, shipment({ status: "HANDED_OVER" }));
    const actions = await visibleActions(userEvent.setup());
    expect(actions[0]).toBe(L.outcomeAction.DELIVERED);
    expect(actions).toContain(L.outcomeAction.DELIVERY_FAILED);
    expect(actions).not.toContain(L.outcomeAction.RETURNED);
  });

  it("giao thất bại rồi: quản lý kho (UPDATE + APPROVE, seed BE) thấy giao lại / hoàn hàng", async () => {
    renderShipment(
      ACTORS.warehouseManagerFull,
      shipment({ status: "DELIVERY_FAILED", failureReason: "REFUSED" }),
    );
    const actions = await visibleActions(userEvent.setup());
    expect(actions).toEqual(
      expect.arrayContaining([L.outcomeAction.DELIVERED, L.outcomeAction.RETURNED]),
    );
    expect(screen.getByText(/Khách từ chối nhận/)).toBeInTheDocument();
  });

  it("WF-05 BO-05 + D58: hộp thoại hàng hoàn về nói rõ hậu quả theo lý do — chờ Sale quyết giao lại / chấm dứt, lỗi hãng thì đóng phần hàng", async () => {
    renderShipment(
      ACTORS.warehouseManagerFull,
      shipment({ status: "DELIVERY_FAILED", failureReason: "REFUSED" }),
    );
    await clickAction(userEvent, L.outcomeAction.RETURNED);
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText(/bị đóng khỏi đơn/)).toBeInTheDocument();
    expect(within(dialog).getByText(/Sale quyết giao lại/)).toBeInTheDocument();
    expect(within(dialog).queryByText(/tạo đơn mới/)).not.toBeInTheDocument();
    expect(within(dialog).getByText(/không sửa lại được/)).toBeInTheDocument();
  });

  it("WF-05 BO-05 (Q-7, F-6): chỉ có delivery-outcomes:UPDATE → KHÔNG ghi được hàng hoàn về, nói cần quyền phê duyệt", async () => {
    renderShipment(
      ACTORS.warehouseManager,
      shipment({ status: "DELIVERY_FAILED", failureReason: "REFUSED" }),
    );
    expect(await screen.findByText(L.noActions.needsApproval)).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: L.outcomeAction.RETURNED }),
    ).not.toBeInTheDocument();
  });

  it("nhân viên kho / chỉ xem / lô chưa bàn giao / lô đã kết thúc → không nút kết quả, kèm lý do", async () => {
    renderShipment(ACTORS.warehouseStaff, shipment({ status: "HANDED_OVER" }));
    expect(await screen.findByText(L.noActions.viewOnly)).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: L.outcomeAction.DELIVERED }),
    ).not.toBeInTheDocument();
  });

  it("chỉ xem: lô đã bàn giao không có nút kết quả nào, kèm lý do", async () => {
    renderShipment(ACTORS.viewOnly, shipment({ status: "HANDED_OVER" }));
    expect(await screen.findByText(L.noActions.viewOnly)).toBeInTheDocument();
    for (const outcome of ["DELIVERED", "DELIVERY_FAILED", "RETURNED"] as const) {
      expect(
        screen.queryByRole("button", { name: L.outcomeAction[outcome] }),
      ).not.toBeInTheDocument();
    }
  });

  it("không có quyền xem trang → không gọi API chi tiết lô", async () => {
    const { get } = renderShipment(ACTORS.noAccess, shipment({ status: "HANDED_OVER" }));
    await waitFor(() =>
      expect(
        screen.queryByRole("button", { name: L.outcomeAction.DELIVERED }),
      ).not.toBeInTheDocument(),
    );
    expect(get.mock.calls.some(([url]) => url === PATH)).toBe(false);
  });

  it("quản lý kho (chỉ delivery-outcomes:UPDATE) thấy lô HANDED_OVER: không nút kết quả, nói cần quyền phê duyệt", async () => {
    renderShipment(ACTORS.warehouseManager, shipment({ status: "HANDED_OVER" }));
    expect(await screen.findByText(L.noActions.needsApproval)).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: L.outcomeAction.DELIVERED }),
    ).not.toBeInTheDocument();
  });

  it("lô chưa bàn giao: không có hộp giải thích, không nút ghi nhận kết quả", async () => {
    renderShipment(ACTORS.orderCoordinator, shipment());
    await screen.findByRole("heading", { name: /^SO-1-S1$/ });
    // Không còn hộp giải thích "lô chưa bàn giao" (UI audit WF04 mục 27): trạng thái đầu trang đã nói rõ
    expect(screen.queryByText(/chưa bàn giao/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/kết quả giao chỉ ghi nhận/i)).not.toBeInTheDocument();
  });

  it("ghi chú chỉ có ở lần giao thất bại (BE không lưu ghi chú của kết quả khác)", async () => {
    const user = userEvent.setup();
    renderShipment(ACTORS.orderCoordinator, shipment({ status: "HANDED_OVER" }));
    await clickAction(user, L.outcomeAction.DELIVERED);
    // Đã giao chỉ có ô thời điểm giao (ô gõ ngày giờ), không có ô ghi chú
    expect(document.getElementById("outcome-note")).toBeNull();
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Huỷ" }));
    await clickAction(user, L.outcomeAction.DELIVERY_FAILED);
    expect(document.getElementById("outcome-note")).not.toBeNull();
  });

  it("đã giao: xác nhận trong hộp thoại → POST {outcome: DELIVERED}", async () => {
    const user = userEvent.setup();
    const { post } = renderShipment(ACTORS.orderCoordinator, shipment({ status: "HANDED_OVER" }));
    await clickAction(user, L.outcomeAction.DELIVERED);
    const dialog = screen.getByRole("dialog");
    await attachEvidence(user, dialog);
    await user.click(within(dialog).getByRole("button", { name: O.confirm }));
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(`${PATH}/delivery-outcome`, {
        outcome: "DELIVERED",
        failureReason: undefined,
        note: undefined,
        evidenceUploadIds: EVIDENCE,
      }),
    );
  });

  it("đã giao (chốt 04/12/2026): chưa tải file bằng chứng thì không xác nhận được; xoá file thì khoá lại", async () => {
    const user = userEvent.setup();
    const { post } = renderShipment(ACTORS.orderCoordinator, shipment({ status: "HANDED_OVER" }));
    await clickAction(user, L.outcomeAction.DELIVERED);
    const dialog = screen.getByRole("dialog");
    const confirm = within(dialog).getByRole("button", { name: O.confirm });
    expect(confirm).toBeDisabled();
    await attachEvidence(user, dialog);
    await waitFor(() => expect(confirm).toBeEnabled());
    await user.click(
      within(dialog).getByRole("button", { name: OUTCOME_EVIDENCE_LABELS.remove("bien-ban.pdf") }),
    );
    expect(confirm).toBeDisabled();
    expect(post).not.toHaveBeenCalled();
  });

  it("giao thất bại: bắt buộc lý do; 'Lý do khác' bắt buộc ghi chú; gửi đúng body", async () => {
    const user = userEvent.setup();
    const { post } = renderShipment(ACTORS.orderCoordinator, shipment({ status: "HANDED_OVER" }));
    await clickAction(user, L.outcomeAction.DELIVERY_FAILED);
    const dialog = screen.getByRole("dialog");
    const confirm = within(dialog).getByRole("button", { name: O.confirm });
    expect(confirm).toBeDisabled();
    await user.click(within(dialog).getByRole("radio", { name: "Lý do khác" }));
    await waitFor(() => expect(confirm).toBeDisabled());
    await user.type(within(dialog).getByLabelText(new RegExp(O.note)), "Khách chuyển nhà");
    await waitFor(() => expect(confirm).toBeEnabled());
    await user.click(confirm);
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(`${PATH}/delivery-outcome`, {
        outcome: "DELIVERY_FAILED",
        failureReason: "OTHER",
        note: "Khách chuyển nhà",
      }),
    );
  });

  it("BE từ chối (409 SHIPMENT_STATE_CONFLICT) → lỗi tiếng Việt trong hộp thoại", async () => {
    const user = userEvent.setup();
    renderShipment(ACTORS.orderCoordinator, shipment({ status: "HANDED_OVER" }), () => {
      throw new ApiError(409, "SHIPMENT_STATE_CONFLICT", "en");
    });
    await clickAction(user, L.outcomeAction.DELIVERED);
    const dialog = screen.getByRole("dialog");
    await attachEvidence(user, dialog);
    await user.click(within(dialog).getByRole("button", { name: O.confirm }));
    expect(await within(dialog).findByText(ERR.SHIPMENT_STATE_CONFLICT)).toBeInTheDocument();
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

describe("ShipmentScreen — hộp thoại ghi nhận theo artboard", () => {
  const handedOver = () =>
    shipment({
      status: "HANDED_OVER",
      carrierName: "Ahamove",
      loadId: "L1",
      loadCode: "LD-1",
      handedOverAt: "2026-10-21T03:00:00Z",
    });

  it("đã giao: có bảng tóm tắt đơn / hãng / chuyến / số kiện kèm cân nặng; không còn câu mở, câu gợi ý ngày giao, dòng lưu người ghi nhận (mục 38)", async () => {
    const user = userEvent.setup();
    renderShipment(ACTORS.orderCoordinator, handedOver());
    await clickAction(user, L.outcomeAction.DELIVERED);
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByText(O.summary.order)).toBeInTheDocument();
    expect(within(dialog).getByText("SO-1")).toBeInTheDocument();
    expect(within(dialog).getByText("Ahamove")).toBeInTheDocument();
    expect(within(dialog).getByText("LD-1")).toBeInTheDocument();
    // hai kiện 1,5 + 0,8 kg
    expect(within(dialog).getByText(/2 kiện · 2,3 kg/)).toBeInTheDocument();
    expect(within(dialog).queryByText(O.audit)).not.toBeInTheDocument();
    expect(within(dialog).queryByText(/Hãng báo đã giao thành công/)).not.toBeInTheDocument();
    expect(within(dialog).queryByText(/Giờ hãng báo đã giao/)).not.toBeInTheDocument();
    // Ô thời điểm giao vẫn còn
    expect(within(dialog).getByLabelText(O.deliveredAt)).toBeInTheDocument();
  });

  it("giao thất bại: sáu thẻ lý do hiện sẵn, không có bảng tóm tắt", async () => {
    const user = userEvent.setup();
    renderShipment(ACTORS.orderCoordinator, handedOver());
    await clickAction(user, L.outcomeAction.DELIVERY_FAILED);
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getAllByRole("radio")).toHaveLength(6);
    expect(within(dialog).queryByText(O.summary.order)).not.toBeInTheDocument();
    // Mục 39: bỏ câu mở; ghi chú không bắt buộc là chữ mờ trong ô (không còn câu dưới ô)
    expect(within(dialog).queryByText(/Hãng báo không giao được/)).not.toBeInTheDocument();
    expect(within(dialog).getByPlaceholderText(O.notePlaceholder)).toBeInTheDocument();
    expect(within(dialog).queryByText(/Chỉ nhân viên xem/)).not.toBeInTheDocument();
  });

  it("lô giao thất bại ghi nhận đã giao (giao lại): nêu kết quả hiện tại và lý do", async () => {
    const user = userEvent.setup();
    renderShipment(
      ACTORS.orderCoordinator,
      shipment({ status: "DELIVERY_FAILED", failureReason: "CUSTOMER_ABSENT" }),
    );
    await clickAction(user, L.outcomeAction.DELIVERED);
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByText(O.summary.currentResult)).toBeInTheDocument();
    expect(within(dialog).getByText(/Khách vắng mặt/)).toBeInTheDocument();
  });
});

describe("ShipmentScreen — thời điểm giao khi ghi tay (docs 09 §4.3 bước 2)", () => {
  const handedOver = () =>
    shipment({ status: "HANDED_OVER", handedOverAt: "2026-10-21T03:00:00Z" });

  async function openDelivered(actor: TestActor = ACTORS.orderCoordinator, data = handedOver()) {
    const user = userEvent.setup();
    const spies = renderShipment(actor, data);
    await clickAction(user, L.outcomeAction.DELIVERED);
    const dialog = screen.getByRole("dialog");
    return { user, dialog, post: spies.post, time: within(dialog).getByLabelText(O.deliveredAt) };
  }

  it("có ô thời điểm giao, mặc định bây giờ; chặn từ lúc bàn giao (giờ Việt Nam) đến bây giờ", async () => {
    const { dialog, time } = await openDelivered();
    // Ô gõ dd/MM/yyyy HH:mm 24 giờ, không phải ô datetime-local gốc (mm/dd/yyyy, AM/PM)
    expect(time).toHaveAttribute("type", "text");
    expect((time as HTMLInputElement).value).toMatch(/^\d{2}\/\d{2}\/\d{4} \d{2}:\d{2}$/);
    expect(within(dialog).queryByText(/để nguyên là lúc ghi nhận/i)).not.toBeInTheDocument();
  });

  it("không đụng vào ô → không gửi deliveredAt (BE lấy lúc ghi nhận)", async () => {
    const { user, dialog, post } = await openDelivered();
    await attachEvidence(user, dialog);
    await user.click(within(dialog).getByRole("button", { name: O.confirm }));
    await waitFor(() => expect(post).toHaveBeenCalled());
    expect(post.mock.calls[0]?.[1]).not.toHaveProperty("deliveredAt", expect.any(String));
  });

  it("nhập giờ hãng báo → gửi Instant ISO của giờ Việt Nam", async () => {
    const { user, dialog, post, time } = await openDelivered();
    await typeDateTime(user, time, "2026-10-22T09:15");
    await attachEvidence(user, dialog);
    await user.click(within(dialog).getByRole("button", { name: O.confirm }));
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(`${PATH}/delivery-outcome`, {
        outcome: "DELIVERED",
        failureReason: undefined,
        note: undefined,
        deliveredAt: "2026-10-22T02:15:00.000Z",
        evidenceUploadIds: EVIDENCE,
      }),
    );
  });

  it("thời điểm ở tương lai → báo lỗi tiếng Việt, nút Ghi nhận bị khoá", async () => {
    const { user, dialog, time } = await openDelivered();
    // Năm sau (trong khoảng năm của lịch): ngày giờ thật nhưng ở tương lai
    await typeDateTime(user, time, `${new Date().getFullYear() + 1}-01-01T10:00`);
    expect(await within(dialog).findByText(DT.future)).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: O.confirm })).toBeDisabled();
  });

  it("thời điểm gõ sai (31/11/2026 08:30) → báo lỗi, nút Ghi nhận khoá, không gửi deliveredAt", async () => {
    const { user, dialog, post, time } = await openDelivered();
    await user.clear(time);
    await user.type(time, "311120260830");
    expect(await within(dialog).findByText(DT.invalid)).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: O.confirm })).toBeDisabled();
    expect(post).not.toHaveBeenCalled();
  });

  it("thời điểm trước lúc bàn giao → báo lỗi, nút Ghi nhận bị khoá", async () => {
    const { user, dialog, time } = await openDelivered();
    await typeDateTime(user, time, "2026-10-20T09:00");
    expect(await within(dialog).findByText(DT.beforeHandover)).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: O.confirm })).toBeDisabled();
  });

  it("BE từ chối thời điểm (422) → câu tiếng Việt của mã đó trong hộp thoại", async () => {
    const user = userEvent.setup();
    renderShipment(ACTORS.orderCoordinator, handedOver(), () => {
      throw new ApiError(422, "SHIPMENT_DELIVERY_TIME_BEFORE_HANDOVER", "en");
    });
    await clickAction(user, L.outcomeAction.DELIVERED);
    const dialog = screen.getByRole("dialog");
    await attachEvidence(user, dialog);
    await user.click(within(dialog).getByRole("button", { name: O.confirm }));
    expect(
      await within(dialog).findByText(ERR.SHIPMENT_DELIVERY_TIME_BEFORE_HANDOVER),
    ).toBeInTheDocument();
  });

  it("giao thất bại / hàng hoàn không có ô thời điểm giao", async () => {
    const user = userEvent.setup();
    renderShipment(ACTORS.orderCoordinator, handedOver());
    await clickAction(user, L.outcomeAction.DELIVERY_FAILED);
    expect(screen.queryByLabelText(O.deliveredAt)).not.toBeInTheDocument();
  });
});

describe("ShipmentScreen — sửa tay kết quả giao (docs 09 §4.3 bước 5)", () => {
  const delivered = () =>
    shipment({
      status: "DELIVERED",
      carrierName: "Ahamove",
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
    expect(actions).toContain(L.outcomeAction.DELIVERED);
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
      carrierName: "Ahamove",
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
      L.carrierCard,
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

  it("mục 29 + 31: nút chính 'Ghi nhận đã giao ▾' (trong ▾: giao thất bại, Tải PDF biên bản); 'Về đơn' là nút phụ", async () => {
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
    expect(actions).toEqual([
      L.outcomeAction.DELIVERED,
      L.outcomeAction.DELIVERY_FAILED,
      L.deliveryNote.button,
    ]);
    // Tải về = "Tải PDF biên bản", khác chữ với hộp tải biên bản đã ký lên
    expect(L.deliveryNote.button).not.toBe(UI_LABELS.shipping.shipment.deliveryNote.downloading);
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
