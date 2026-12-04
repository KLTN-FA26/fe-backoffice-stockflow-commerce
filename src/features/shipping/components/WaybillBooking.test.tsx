import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ADMIN_ROUTES, UI_LABELS } from "@/constants";
import { ApiError } from "@/lib/api/error";
import { formatMoney } from "@/lib/format/money";

import {
  FTL_ID,
  blockedOrder,
  dispatchedLoad,
  ftlLoad,
  loadingFtl,
  plannedLoad,
} from "../__fixtures__/ftl-load";
import {
  SHIPPING_ACTORS as ACTORS,
  mockShippingApi,
  renderShippingScreen,
} from "../__fixtures__/render";
import { LoadScreen } from "./LoadScreen";

import type { TestActor } from "../__fixtures__/render";
import type { Load } from "../types";

/** Xe của kế hoạch (NC-1b), như BE `LoadResponse.vehicle`. */
const PLAN_VEHICLE: Load["vehicle"] = {
  typeId: "vt-1",
  typeCode: "TRUCK-1T25",
  typeName: "Box truck 1.25 t (xe tải 1,25 tấn)",
  kind: "TRUCK",
  boxLengthMm: 3100,
  boxWidthMm: 1600,
  boxHeightMm: 1600,
  maxPayloadKg: 1250,
};

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

afterEach(() => {
  vi.restoreAllMocks();
  sessionStorage.clear();
});

const PATH = `/fulfillment/loads/${FTL_ID}`;
const L = UI_LABELS.shipping;
const F = L.ftl;
/** Việc chính của xe chưa đặt nằm ở dải "Việc tiếp theo" (SPEC 04/12/2026). */
const BOOK = L.pack.nextStep.planned.button;
const W = L.waybill.card;
const WARN = L.waybill.warnings;
const BLOCKED = L.waybill.blocked;

interface Handlers {
  booking?: (body: unknown) => Load;
}

/** GET chuyến luôn trả bản mới nhất mà một thao tác ghi vừa trả về (như BE). */
function renderLoad(actor: TestActor, initial: Load, handlers: Handlers = {}) {
  let current = initial;
  const write =
    (handler: ((body: unknown) => Load) | undefined) => (_p: unknown, body?: unknown) => {
      current = handler ? handler(body) : current;
      return current;
    };
  const spies = mockShippingApi(actor, {
    get: { [PATH]: () => current },
    post: { [`${PATH}/booking`]: write(handlers.booking) },
  });
  renderShippingScreen(<LoadScreen id={FTL_ID} />);
  return spies;
}

const ready = () => screen.findByRole("heading", { name: `${L.load.title} · ${FTL_ID}` });
const waybillSection = () =>
  within(screen.getByRole("heading", { name: W.title }).closest("section") as HTMLElement);
/** Thân yêu cầu đúng như đi qua JSON: trường `undefined` không có trong body gửi BE. */
const sent = (body: unknown): unknown => JSON.parse(JSON.stringify(body));

const PRICE = /Giá xe đã thoả thuận/;

async function fillRequired(dialog: HTMLElement, user: ReturnType<typeof userEvent.setup>) {
  await user.type(
    within(dialog).getByLabelText(F.bookDialog.vehiclePlate, { exact: false }),
    "51C-628.14",
  );
  await user.type(
    within(dialog).getByLabelText(F.bookDialog.driverName, { exact: false }),
    "Lê Văn Xế",
  );
  await user.type(
    within(dialog).getByLabelText(F.bookDialog.driverPhone, { exact: false }),
    "0903111222",
  );
}

describe("Đặt xe — khai báo tay, không chọn hãng (NC-1)", () => {
  it("form: biển số, tài xế, SĐT, giá bắt buộc + ghi chú; không có ô hãng, mã vận đơn, giờ hẹn; xe của kế hoạch hiện chỉ đọc (NC-1b)", async () => {
    const user = userEvent.setup();
    renderLoad(ACTORS.warehouseStaff, plannedLoad({ vehicle: PLAN_VEHICLE }));
    await user.click(await screen.findByRole("button", { name: BOOK }));
    const dialog = await screen.findByRole("dialog");
    for (const label of [
      F.bookDialog.vehiclePlate,
      F.bookDialog.driverName,
      F.bookDialog.driverPhone,
      F.bookDialog.note,
    ]) {
      expect(within(dialog).getByLabelText(label, { exact: false })).toBeInTheDocument();
    }
    expect(within(dialog).queryByRole("combobox")).not.toBeInTheDocument();
    expect(within(dialog).queryByText(/Hãng/)).not.toBeInTheDocument();
    expect(within(dialog).queryByLabelText(/Mã vận đơn/)).not.toBeInTheDocument();
    expect(within(dialog).queryByLabelText(/Giờ hẹn lấy hàng/)).not.toBeInTheDocument();
    // Xe của kế hoạch: loại xe + thùng xe + tải trọng, không sửa được
    const spec = within(dialog).getByTestId("load-vehicle-spec");
    expect(spec).toHaveTextContent("Xe tải 1,25 tấn");
    expect(spec).toHaveTextContent("3.100 × 1.600 × 1.600 mm");
    expect(spec).toHaveTextContent("1.250 kg");
    expect(within(spec).queryByRole("textbox")).not.toBeInTheDocument();
    expect(within(dialog).getByText(F.bookDialog.waybillAuto)).toBeInTheDocument();
  });

  it("POST /booking mang biển số, tài xế, SĐT, giá, ghi chú — không carrierId, không waybillNo; thẻ hiện mã vận đơn hệ thống cấp", async () => {
    const user = userEvent.setup();
    const { post } = renderLoad(ACTORS.warehouseStaff, plannedLoad(), {
      booking: () => ftlLoad({ waybillNo: "SFC-HAN-261204-007-7", bookingNote: "Giao trước 9h" }),
    });
    await user.click(await screen.findByRole("button", { name: BOOK }));
    const dialog = await screen.findByRole("dialog");
    await fillRequired(dialog, user);
    await user.type(
      within(dialog).getByLabelText(F.bookDialog.note, { exact: false }),
      "Giao trước 9h",
    );
    await user.type(within(dialog).getByRole("textbox", { name: PRICE }), "1900000");
    await user.click(within(dialog).getByRole("button", { name: F.bookDialog.submit }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    const [url, body] = post.mock.calls[0] ?? [];
    expect(url).toBe(`${PATH}/booking`);
    expect(sent(body)).toEqual({
      vehiclePlate: "51C-628.14",
      driverName: "Lê Văn Xế",
      driverPhone: "0903111222",
      agreedPrice: 1_900_000,
      note: "Giao trước 9h",
    });
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(await waybillSection().findByText("SFC-HAN-261204-007-7")).toBeInTheDocument();
    expect(await screen.findByText("Giao trước 9h")).toBeInTheDocument();
  });

  it("ghi chú trống thì thân gửi không có `note`", async () => {
    const user = userEvent.setup();
    const { post } = renderLoad(ACTORS.warehouseStaff, plannedLoad());
    await user.click(await screen.findByRole("button", { name: BOOK }));
    const dialog = await screen.findByRole("dialog");
    await fillRequired(dialog, user);
    await user.type(within(dialog).getByRole("textbox", { name: PRICE }), "2100000");
    await user.click(within(dialog).getByRole("button", { name: F.bookDialog.submit }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(sent(post.mock.calls[0]?.[1])).toEqual({
      vehiclePlate: "51C-628.14",
      driverName: "Lê Văn Xế",
      driverPhone: "0903111222",
      agreedPrice: 2_100_000,
    });
  });

  it.each([
    ["biển số", F.bookDialog.vehiclePlate],
    ["tên tài xế", F.bookDialog.driverName],
    ["điện thoại tài xế", F.bookDialog.driverPhone],
  ])("thiếu %s → nút Lưu khoá, không gửi", async (_name, missing) => {
    const user = userEvent.setup();
    const { post } = renderLoad(ACTORS.warehouseStaff, plannedLoad());
    await user.click(await screen.findByRole("button", { name: BOOK }));
    const dialog = await screen.findByRole("dialog");
    await fillRequired(dialog, user);
    await user.clear(within(dialog).getByLabelText(missing, { exact: false }));
    await user.type(within(dialog).getByRole("textbox", { name: PRICE }), "100");
    expect(within(dialog).getByRole("button", { name: F.bookDialog.submit })).toBeDisabled();
    expect(post).not.toHaveBeenCalled();
  });

  it("giá đã thoả thuận bắt buộc: chưa nhập → nút khoá; BE 400 agreedPrice → lỗi hiện dưới ô giá", async () => {
    const user = userEvent.setup();
    const { post } = renderLoad(ACTORS.warehouseStaff, plannedLoad());
    post.mockRejectedValueOnce(
      new ApiError(400, "VALIDATION_FAILED", "en", { agreedPrice: "must not be null" }),
    );
    await user.click(await screen.findByRole("button", { name: BOOK }));
    const dialog = await screen.findByRole("dialog");
    await fillRequired(dialog, user);
    const submit = within(dialog).getByRole("button", { name: F.bookDialog.submit });
    expect(submit).toBeDisabled();
    await user.type(within(dialog).getByRole("textbox", { name: PRICE }), "100");
    await waitFor(() => expect(submit).toBeEnabled());
    await user.click(submit);
    expect(await within(dialog).findByText("must not be null")).toBeInTheDocument();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });
});

describe("Đặt lại xe đã đặt", () => {
  it("điền sẵn biển số, tài xế, SĐT, giá, ghi chú đang có; không còn ô hãng để khoá (BR-16 đã bỏ)", async () => {
    const user = userEvent.setup();
    renderLoad(
      ACTORS.warehouseStaff,
      ftlLoad({ driverPhone: "0911222333", bookingNote: "Cổng 2", bookedPrice: 1_500_000 }),
    );
    await user.click(await screen.findByRole("button", { name: F.booking.rebook }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByLabelText(F.bookDialog.vehiclePlate, { exact: false })).toHaveValue(
      "51C-628.14",
    );
    expect(within(dialog).getByLabelText(F.bookDialog.driverPhone, { exact: false })).toHaveValue(
      "0911222333",
    );
    expect(within(dialog).getByLabelText(F.bookDialog.note, { exact: false })).toHaveValue(
      "Cổng 2",
    );
    expect(within(dialog).queryByRole("combobox")).not.toBeInTheDocument();
  });
});

describe("Thẻ mã vận đơn — chỉ đọc (NC-2)", () => {
  it("xe chưa đặt: chưa có thẻ mã vận đơn", async () => {
    renderLoad(ACTORS.warehouseManager, plannedLoad());
    await ready();
    expect(screen.queryByRole("heading", { name: W.title })).not.toBeInTheDocument();
  });

  it("xe đã đặt: hiện mã hệ thống cấp, không có nút nhập / sửa mã, không có lịch sử mã; còn liên kết đặt xe từ file", async () => {
    renderLoad(ACTORS.warehouseStaff, ftlLoad());
    await ready();
    const card = waybillSection();
    expect(card.getByText("SFC-HAN-261021-001-1")).toBeInTheDocument();
    expect(card.getByText(W.hint)).toBeInTheDocument();
    // NC-2b: QR + mã vạch Code 128 của mã vận đơn
    expect(card.getByRole("img", { name: /QR.*SFC-HAN-261021-001-1/ })).toBeInTheDocument();
    expect(card.getByRole("img", { name: /Mã vạch.*SFC-HAN-261021-001-1/ })).toBeInTheDocument();
    expect(card.queryByRole("button")).not.toBeInTheDocument();
    expect(card.getByRole("link", { name: W.importLink })).toHaveAttribute(
      "href",
      ADMIN_ROUTES.loads.waybillImport,
    );
  });

  it("mã vận đơn hiện cả trên thẻ thông tin chuyến", async () => {
    renderLoad(ACTORS.viewOnly, ftlLoad({ waybillNo: "SFC-HAN-261204-007-7" }));
    await ready();
    expect(screen.getAllByText("SFC-HAN-261204-007-7").length).toBeGreaterThan(0);
  });

  it("sau khi rời kho: vẫn hiện mã, không có liên kết đặt xe từ file", async () => {
    renderLoad(ACTORS.warehouseManager, dispatchedLoad());
    await ready();
    const card = waybillSection();
    expect(card.getByText("SFC-HAN-261021-001-1")).toBeInTheDocument();
    expect(card.queryByRole("link", { name: W.importLink })).not.toBeInTheDocument();
  });

  it.each([
    ["nhân viên kho", ACTORS.warehouseStaff, true],
    ["quản lý kho", ACTORS.warehouseManager, true],
    ["điều phối đơn hàng", ACTORS.orderCoordinator, false],
    ["chỉ xem", ACTORS.viewOnly, false],
  ])("%s: liên kết đặt xe từ file theo mã quyền = %s", async (_name, actor, allowed) => {
    renderLoad(actor, ftlLoad());
    await ready();
    expect(waybillSection().queryByRole("link", { name: W.importLink }) !== null).toBe(allowed);
  });

  it("không còn gọi PUT /waybill hay GET /waybill-history", async () => {
    const { put, get } = renderLoad(ACTORS.warehouseManager, ftlLoad());
    await ready();
    expect(put).not.toHaveBeenCalled();
    expect(get.mock.calls.some(([url]) => String(url).includes("waybill-history"))).toBe(false);
  });
});

describe("Cảnh báo bàn giao trên xe đã đặt (mọi lần đọc)", () => {
  const unpaid = blockedOrder();
  const early = blockedOrder({
    orderId: "ord-SO-3",
    orderNumber: "SO-3",
    reasonCode: "ORDER_INVALID_TRANSITION",
    amountDue: undefined,
    deliveryBatchSeq: 2,
  });

  it("xe đã đặt: cảnh báo còn hiệu lực có sẵn trong GET — từng đơn kèm lý do tiếng Việt, liên kết sang đơn, không có nút Ẩn", async () => {
    renderLoad(ACTORS.warehouseStaff, ftlLoad({ handoverWarnings: [unpaid, early] }));
    const notice = (await screen.findByText(WARN.title)).parentElement as HTMLElement;
    expect(within(notice).getByText(WARN.description)).toBeInTheDocument();
    const items = within(notice).getAllByRole("listitem");
    expect(items).toHaveLength(2);
    expect(within(items[0] as HTMLElement).getByRole("link", { name: "SO-2" })).toHaveAttribute(
      "href",
      ADMIN_ROUTES.orders.detail("ord-SO-2"),
    );
    // Intl dùng khoảng trắng không ngắt giữa số và ₫; DOM text được chuẩn hoá thành dấu cách thường
    const due = formatMoney(15_000_000, "VND").replace(/\s/g, " ");
    expect(items[0]).toHaveTextContent(BLOCKED.unpaidBatch(due, 1));
    expect(items[1]).toHaveTextContent("SO-3");
    expect(items[1]).toHaveTextContent(BLOCKED.onHold);
    expect(within(notice).queryByRole("button")).not.toBeInTheDocument();
  });

  it("chuyến cũ còn LOADING: cảnh báo vẫn hiện", async () => {
    renderLoad(ACTORS.warehouseStaff, loadingFtl({ handoverWarnings: [unpaid] }));
    const notice = (await screen.findByText(WARN.title)).parentElement as HTMLElement;
    expect(within(notice).getAllByRole("listitem")).toHaveLength(1);
    expect(within(notice).getByRole("link", { name: "SO-2" })).toBeInTheDocument();
  });

  it("GET không còn cảnh báo (đã thu tiền) → không hiện khối cảnh báo", async () => {
    renderLoad(ACTORS.warehouseStaff, loadingFtl());
    await ready();
    expect(screen.queryByText(WARN.title)).not.toBeInTheDocument();
  });

  it("một đơn vừa còn thiếu tiền vừa đang tạm giữ (reasonCodes) → nêu đủ cả hai lý do, như bước ký", async () => {
    renderLoad(
      ACTORS.warehouseStaff,
      loadingFtl({
        handoverWarnings: [
          blockedOrder({
            reasonCodes: ["ORDER_BALANCE_NOT_PAID", "ORDER_INVALID_TRANSITION"],
          }),
        ],
      }),
    );
    const notice = (await screen.findByText(WARN.title)).parentElement as HTMLElement;
    const reasons = within(notice).getAllByRole("listitem");
    // 1 đơn + 2 lý do lồng bên trong
    expect(reasons).toHaveLength(3);
    const due = formatMoney(15_000_000, "VND").replace(/\s/g, " ");
    expect(reasons[1]).toHaveTextContent(BLOCKED.unpaidBatch(due, 1));
    expect(reasons[2]).toHaveTextContent(BLOCKED.onHold);
  });

  it("BE cũ chỉ gửi reasonCode → vẫn một câu như trước", async () => {
    renderLoad(ACTORS.warehouseStaff, loadingFtl({ handoverWarnings: [unpaid] }));
    const notice = (await screen.findByText(WARN.title)).parentElement as HTMLElement;
    expect(within(notice).getAllByRole("listitem")).toHaveLength(1);
  });
});

describe("Gate nút đặt xe theo mã quyền", () => {
  it.each([
    ["nhân viên kho", ACTORS.warehouseStaff, true],
    ["quản lý kho", ACTORS.warehouseManager, true],
    ["điều phối đơn hàng", ACTORS.orderCoordinator, false],
    ["chỉ xem", ACTORS.viewOnly, false],
  ])("xe chưa đặt — %s: nút Đặt xe = %s", async (_name, actor, allowed) => {
    renderLoad(actor, plannedLoad());
    await ready();
    expect(screen.queryByRole("button", { name: BOOK }) !== null).toBe(allowed);
  });
});
