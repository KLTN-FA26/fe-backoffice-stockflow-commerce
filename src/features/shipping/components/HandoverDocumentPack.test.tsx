import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { UI_LABELS } from "@/constants";
import { ApiError } from "@/lib/api/error";

import {
  FTL_ID,
  PACK_PRINT_ID,
  blockedOrder,
  assignedLoad,
  documentPack,
  ftlLoad,
  packPrintedLoad,
} from "../__fixtures__/ftl-load";
import {
  SHIPPING_ACTORS as ACTORS,
  mockShippingApi,
  renderShippingScreen,
} from "../__fixtures__/render";
import { LoadScreen } from "./LoadScreen";

import type { TestActor } from "../__fixtures__/render";
import type { Load } from "../types";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

const PATH = `/fulfillment/loads/${FTL_ID}`;
const P = UI_LABELS.shipping.pack;
const L = UI_LABELS.shipping;
const STRIP = P.nextStep.title;

beforeEach(() => {
  vi.stubGlobal("URL", { createObjectURL: () => "blob:pack", revokeObjectURL: vi.fn() });
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

/** Lỗi BE kèm `details` (tham số thứ 8 của `ApiError`). */
const be = (code: string, details?: Record<string, unknown>) =>
  new ApiError(409, code, "x", undefined, undefined, undefined, undefined, details);

interface Handlers {
  pack?: () => unknown;
  handover?: (body: Record<string, unknown>) => unknown;
}

function renderLoad(actor: TestActor, load: Load, handlers: Handlers = {}) {
  const spies = mockShippingApi(actor, {
    get: {
      [PATH]: () => load,
      [`${PATH}/assignment-options`]: () => ({ vehicles: [], drivers: [] }),
    },
    post: {
      [`${PATH}/document-pack`]: () =>
        (handlers.pack ?? (() => new Blob(["%PDF"], { type: "application/pdf" })))(),
      [`${PATH}/handover`]: (_p, body) => (handlers.handover ?? (() => load))(body as never),
    },
  });
  renderShippingScreen(<LoadScreen id={FTL_ID} />);
  return spies;
}

const strip = async () => within(await screen.findByRole("region", { name: STRIP }));
const openMenu = (user: ReturnType<typeof userEvent.setup>) =>
  user.click(screen.getAllByRole("button", { name: P.moreActions })[0] as HTMLElement);

describe("chuyến đã phân xe — thiếu điều kiện để in bộ chứng từ (BR-23)", () => {
  const notEligible = () => ftlLoad({ missingForPack: ["DRIVER_NOT_ELIGIBLE"] });

  it("tài xế không còn hợp lệ: In bộ chứng từ khoá; dòng dưới nút mở 'Đổi xe / tài xế'", async () => {
    const user = userEvent.setup();
    renderLoad(ACTORS.warehouseStaff, notEligible());
    expect(await screen.findByRole("button", { name: P.printPack })).toBeDisabled();
    const lines = screen.getAllByRole("button", { name: P.missing.driverNotEligible });
    await user.click(lines[0] as HTMLElement);
    expect(await screen.findByRole("dialog")).toHaveTextContent(L.assignment.dialog.reassignTitle);
  });

  it("dải việc tiếp theo: câu thiếu + nút 'Đổi xe / tài xế'", async () => {
    renderLoad(ACTORS.warehouseStaff, notEligible());
    const region = await strip();
    expect(region.getByText(P.missing.driverNotEligible)).toBeInTheDocument();
    expect(region.getByRole("button", { name: P.nextStep.reassign })).toBeInTheDocument();
  });

  it("không còn dòng 'Thiếu mã vận đơn' / 'Thiếu biển số' — mã chuyến là mã duy nhất (BR-24)", async () => {
    renderLoad(ACTORS.warehouseStaff, ftlLoad());
    expect(await screen.findByRole("button", { name: P.printPack })).toBeEnabled();
    expect(screen.queryByText(/mã vận đơn|biển số/i, { selector: "li" })).not.toBeInTheDocument();
  });

  it("còn thùng cần in lại nhãn: nêu số thùng, liên kết tới trạm đóng gói của đơn", async () => {
    const user = userEvent.setup();
    renderLoad(
      ACTORS.warehouseStaff,
      packPrintedLoad({
        shipments: [
          {
            ...(ftlLoad().shipments[0] as Load["shipments"][number]),
            taskId: "task-9",
            packages: [
              {
                packageId: "p1",
                labelCode: "PKG-SO-1-1",
                loaded: false,
                needsReprint: true,
              },
            ],
          },
        ],
      }),
    );
    const link = await screen.findByRole("link", { name: P.missing.reprint(1) });
    expect(link).toHaveAttribute("href", "/admin/packing/task-9");
    // Bộ đã in nhưng còn thùng in lại → không "Xác nhận bàn giao" được; In bộ chứng từ khoá (nút chính hoặc trong ▾)
    if (!screen.queryByRole("button", { name: P.printPack })) await openMenu(user);
    expect(screen.getByRole("button", { name: P.printPack })).toBeDisabled();
  });

  it("không có nút / dòng bấm được với người chỉ có quyền xem; dải việc tiếp theo nói đang chờ ai", async () => {
    renderLoad(ACTORS.viewOnly, ftlLoad({ missingForPack: ["DRIVER_NOT_ELIGIBLE"] }));
    await screen.findByRole("heading", { name: `${L.load.title} · ${FTL_ID}` });
    expect(screen.queryByRole("button", { name: P.printPack })).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: P.missing.driverNotEligible }),
    ).not.toBeInTheDocument();
    expect((await strip()).getByText(`${P.nextStep.actors.warehouse}:`)).toBeInTheDocument();
    expect((await strip()).getByText(P.missing.driverNotEligible)).toBeInTheDocument();
    expect((await strip()).queryByRole("button")).not.toBeInTheDocument();
  });
});

describe("chuyến đã bàn giao — xem / tải lại bản sao bộ chứng từ", () => {
  // Thiếu tài xế vẫn phải mở: BE in bản sao, không kiểm tài xế / biển số / nhãn
  const dispatched = () => packPrintedLoad({ status: "DISPATCHED", driverName: undefined });

  it("nút chính 'Xem / tải bộ chứng từ' luôn mở, không lý do khoá, không dải nhắc in; bấm → POST document-pack, mở tab mới", async () => {
    const user = userEvent.setup();
    const opened: string[] = [];
    vi.spyOn(window, "open").mockImplementation((url) => {
      opened.push(String(url));
      return window;
    });
    const { post } = renderLoad(ACTORS.warehouseStaff, dispatched());
    const button = await screen.findByRole("button", { name: P.viewPack });
    expect(button).toBeEnabled();
    expect(screen.queryByRole("button", { name: P.printPack })).not.toBeInTheDocument();
    expect(screen.queryByText(L.load.disabledReason.missingForPack)).not.toBeInTheDocument();
    expect(screen.queryByText(P.nextStep.printPack.text)).not.toBeInTheDocument();
    await user.click(button);
    await waitFor(() => expect(opened).toEqual(["blob:pack"]));
    expect(post.mock.calls.map(([url]) => url)).toEqual([`${PATH}/document-pack`]);
  });

  it("'Tải PDF' trong ▾ POST document-pack và lưu file về máy, không mở tab", async () => {
    const user = userEvent.setup();
    const open = vi.spyOn(window, "open").mockImplementation(() => window);
    const saved: string[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      saved.push(this.download);
    });
    const { post } = renderLoad(ACTORS.warehouseStaff, dispatched());
    await screen.findByRole("button", { name: P.viewPack });
    await openMenu(user);
    await user.click(screen.getByRole("button", { name: P.downloadPackCopy }));
    await waitFor(() => expect(saved).toEqual([`bo-chung-tu-ban-giao-${FTL_ID}.pdf`]));
    expect(open).not.toHaveBeenCalled();
    expect(post.mock.calls.map(([url]) => url)).toEqual([`${PATH}/document-pack`]);
  });
});

describe("in bộ chứng từ bàn giao", () => {
  it("đủ thông tin, chưa in: nút chính là In bộ chứng từ; bấm → POST document-pack, lưu PDF với tên theo mã chuyến", async () => {
    const user = userEvent.setup();
    const saved: string[] = [];
    vi.spyOn(window, "open").mockImplementation((url) => {
      saved.push(String(url));
      return window;
    });
    const { post } = renderLoad(ACTORS.warehouseStaff, assignedLoad());
    // Chưa in → chưa có nút "Xác nhận bàn giao" làm nút chính; dải việc tiếp theo mời in bộ
    expect(await (await strip()).findByText(P.nextStep.printPack.text)).toBeInTheDocument();
    const button = await screen.findByRole("button", { name: P.printPack });
    expect(button).toBeEnabled();
    await user.click(button);
    await waitFor(() => expect(saved).toEqual(["blob:pack"]));
    expect(post.mock.calls.map(([url]) => url)).toEqual([`${PATH}/document-pack`]);
  });

  it("'Tải PDF bộ chứng từ' (trong ▾) cũng POST document-pack nhưng lưu file về máy, không mở tab", async () => {
    const user = userEvent.setup();
    const open = vi.spyOn(window, "open").mockImplementation(() => window);
    const saved: string[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      saved.push(this.download);
    });
    const { post } = renderLoad(ACTORS.warehouseStaff, assignedLoad());
    await screen.findByRole("button", { name: P.printPack });
    await openMenu(user);
    await user.click(screen.getByRole("button", { name: P.downloadPack }));
    await waitFor(() => expect(saved).toEqual([`bo-chung-tu-ban-giao-${FTL_ID}.pdf`]));
    expect(open).not.toHaveBeenCalled();
    expect(post.mock.calls.map(([url]) => url)).toEqual([`${PATH}/document-pack`]);
  });

  it("nút của dải việc tiếp theo cũng in bộ (một việc, hai chỗ bấm)", async () => {
    const user = userEvent.setup();
    vi.spyOn(window, "open").mockImplementation(() => window);
    const { post } = renderLoad(ACTORS.warehouseStaff, assignedLoad());
    await user.click(
      await (await strip()).findByRole("button", { name: P.nextStep.printPack.button }),
    );
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
  });

  it("BE từ chối in (còn thùng cần in lại nhãn) → câu lỗi ngay dưới đầu trang, không toast", async () => {
    const user = userEvent.setup();
    renderLoad(ACTORS.warehouseStaff, assignedLoad(), {
      pack: () => {
        throw be("LABEL_REPRINT_NEEDED", { labelCodes: ["SO-1-C1-V2", "SO-1-C2-V2"] });
      },
    });
    await user.click(await screen.findByRole("button", { name: P.printPack }));
    expect(
      await screen.findByText("Còn 2 thùng cần in lại nhãn: SO-1-C1-V2, SO-1-C2-V2"),
    ).toBeInTheDocument();
  });

  it("đã in: dòng 'Đã in <lúc> · <người>'; nút chính là Xác nhận bàn giao, In bộ chứng từ nằm trong danh sách ▾", async () => {
    const user = userEvent.setup();
    renderLoad(ACTORS.warehouseStaff, packPrintedLoad());
    expect(await screen.findByText(/^Đã in .* · Nhân viên kho$/)).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: L.load.actions.handover })[0]).toBeEnabled();
    await openMenu(user);
    expect(await screen.findByRole("button", { name: P.printPack })).toBeEnabled();
  });

  it("chuyến đã đổi sau lần in: 'Chuyến đã đổi — in lại', nút chính quay về In bộ chứng từ, xác nhận bị khoá", async () => {
    const user = userEvent.setup();
    renderLoad(
      ACTORS.warehouseStaff,
      packPrintedLoad({ documentPack: documentPack({ current: false }) }),
    );
    expect(await screen.findAllByText(P.outdated)).not.toHaveLength(0);
    expect(
      (await strip()).getByRole("button", { name: P.nextStep.reprintPack.button }),
    ).toBeEnabled();
    expect(screen.queryByText(/^Đã in /)).not.toBeInTheDocument();
    await openMenu(user);
    expect(await screen.findByRole("button", { name: L.load.actions.handover })).toBeDisabled();
  });

  it("cảnh báo bàn giao (đơn chưa được phép đi) hiện ngay ở chuyến đã đặt xe, xác nhận bị khoá", async () => {
    renderLoad(ACTORS.warehouseStaff, packPrintedLoad({ handoverWarnings: [blockedOrder()] }));
    expect(await screen.findByText(L.waybill.warnings.title)).toBeInTheDocument();
    const confirm = screen.getAllByRole("button", { name: L.load.actions.handover })[0];
    expect(confirm).toBeDisabled();
    expect(confirm).toHaveAttribute("title", L.load.disabledReason.ordersBlocked);
  });
});

describe("xác nhận bàn giao — hộp thoại tick chứng từ", () => {
  async function openDialog(user: ReturnType<typeof userEvent.setup>) {
    await user.click(
      await (await strip()).findByRole("button", { name: P.nextStep.confirm.button }),
    );
    return screen.getByRole("dialog");
  }

  it("liệt kê từng chứng từ của lần in; nút Xác nhận bàn giao chỉ mở khi tick đủ", async () => {
    const user = userEvent.setup();
    renderLoad(ACTORS.warehouseStaff, packPrintedLoad());
    const dialog = await openDialog(user);
    const boxes = within(dialog).getAllByRole("checkbox");
    expect(boxes.map((box) => box.closest("label")?.textContent)).toEqual([
      `Phiếu xuất kho ${FTL_ID}/SO-1`,
      "Biên bản bàn giao",
      "Biên bản giao nhận SO-1-S1",
      "Phiếu xếp hàng",
    ]);
    const submit = within(dialog).getByRole("button", { name: P.confirm });
    expect(submit).toBeDisabled();
    for (const box of boxes.slice(0, 3)) await user.click(box);
    expect(submit).toBeDisabled();
    await user.click(boxes[3] as HTMLElement);
    expect(submit).toBeEnabled();
    // Không còn ô người ký / mã biên bản / "hai bên đã ký"
    expect(within(dialog).queryByText(/Người ký/)).not.toBeInTheDocument();
    expect(within(dialog).getByLabelText(P.note)).toBeInTheDocument();
  });

  it("gửi version, printId, mọi khoá chứng từ và ghi chú; thành công → hộp kết quả bàn giao", async () => {
    const user = userEvent.setup();
    const after = { ...packPrintedLoad(), status: "DISPATCHED" as const, version: 5 };
    const handover = vi.fn(() => after);
    renderLoad(ACTORS.warehouseStaff, packPrintedLoad({ version: 4 }), { handover });
    const dialog = await openDialog(user);
    for (const box of within(dialog).getAllByRole("checkbox")) await user.click(box);
    await user.type(within(dialog).getByLabelText(P.note), "  Giao 8h sáng ");
    await user.click(within(dialog).getByRole("button", { name: P.confirm }));
    await waitFor(() => expect(handover).toHaveBeenCalledTimes(1));
    expect(handover).toHaveBeenCalledWith({
      version: 4,
      printId: PACK_PRINT_ID,
      confirmedDocuments: [
        "ISSUE_VOUCHER:ord-SO-1-S1",
        "MANIFEST",
        "DELIVERY_NOTE:shp-SO-1-S1",
        "LOADING_SHEET",
      ],
      note: "Giao 8h sáng",
    });
    expect(await screen.findByText(L.ftl.handover.doneTitle, { exact: false })).toBeInTheDocument();
  });

  it("BE từ chối vì chuyến đã đổi sau lần in: câu LOAD_DOCUMENTS_OUTDATED ngay trong hộp thoại", async () => {
    const user = userEvent.setup();
    renderLoad(ACTORS.warehouseStaff, packPrintedLoad(), {
      handover: () => {
        throw be("LOAD_DOCUMENTS_OUTDATED");
      },
    });
    const dialog = await openDialog(user);
    for (const box of within(dialog).getAllByRole("checkbox")) await user.click(box);
    await user.click(within(dialog).getByRole("button", { name: P.confirm }));
    expect(await within(dialog).findByText(P.staleDialog)).toBeInTheDocument();
  });

  it("OPTIMISTIC_LOCK: báo chuyến vừa đổi và bỏ tick — xem lại rồi tick lại mới xác nhận tiếp được", async () => {
    const user = userEvent.setup();
    renderLoad(ACTORS.warehouseStaff, packPrintedLoad(), {
      handover: () => {
        throw be("OPTIMISTIC_LOCK");
      },
    });
    const dialog = await openDialog(user);
    for (const box of within(dialog).getAllByRole("checkbox")) await user.click(box);
    await user.click(within(dialog).getByRole("button", { name: P.confirm }));
    expect(await within(dialog).findByText(/vừa được cập nhật/)).toBeInTheDocument();
    for (const box of within(dialog).getAllByRole("checkbox")) {
      expect(box).not.toBeChecked();
    }
    expect(within(dialog).getByRole("button", { name: P.confirm })).toBeDisabled();
  });

  it("LOAD_HANDOVER_BLOCKED: liệt kê từng đơn chặn kèm lý do trong hộp thoại", async () => {
    const user = userEvent.setup();
    renderLoad(ACTORS.warehouseStaff, packPrintedLoad(), {
      handover: () => {
        throw be("LOAD_HANDOVER_BLOCKED", { orders: [blockedOrder()] });
      },
    });
    const dialog = await openDialog(user);
    for (const box of within(dialog).getAllByRole("checkbox")) await user.click(box);
    await user.click(within(dialog).getByRole("button", { name: P.confirm }));
    expect(await within(dialog).findByText(L.waybill.blocked.title)).toBeInTheDocument();
    expect(within(dialog).getByRole("link", { name: "SO-2" })).toBeInTheDocument();
  });

  it("chuyến cũ còn LOADING: in bộ rồi xác nhận được như xe đã đặt (SPEC §4.3)", async () => {
    const user = userEvent.setup();
    renderLoad(
      ACTORS.warehouseStaff,
      packPrintedLoad({ status: "LOADING", loadingStartedAt: "2026-10-21T03:00:00Z" }),
    );
    const dialog = await openDialog(user);
    expect(within(dialog).getAllByRole("checkbox")).toHaveLength(4);
  });
});

describe("không còn quét ghi / bắt đầu xếp xe / huỷ có kiểm soát trên chuyến", () => {
  it("chuyến đã đặt xe: không nút 'Bắt đầu xếp hàng', không ô quét ghi, không huỷ có kiểm soát; có Thử quét", async () => {
    renderLoad(ACTORS.warehouseManager, assignedLoad());
    await screen.findByRole("heading", { name: `${L.load.title} · ${FTL_ID}` });
    expect(screen.queryByText("Bắt đầu xếp hàng")).not.toBeInTheDocument();
    expect(screen.queryByText(/Huỷ có kiểm soát/)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Quét mã trên nhãn vận chuyển/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Kiện đã lên xe/)).not.toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: P.scanPreview.title })).toBeInTheDocument();
    // Câu cũ đã bỏ khỏi khối đặt xe
    expect(screen.queryByText(/bấm bắt đầu xếp hàng/)).not.toBeInTheDocument();
  });

  it("khối 'Xe của kế hoạch xếp xe' không còn câu 'Chuyến do kế hoạch xếp xe tạo ra…'", async () => {
    renderLoad(ACTORS.warehouseStaff, assignedLoad());
    await screen.findByText(L.ftl.planCard);
    expect(screen.queryByText(/Chuyến do kế hoạch xếp xe tạo ra/)).not.toBeInTheDocument();
  });
});
