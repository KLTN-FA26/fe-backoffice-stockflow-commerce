import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  CARTON_CHECK_ERROR_MESSAGES,
  LOAD_PLAN_PERMISSIONS,
  ORDER_PERMISSIONS,
  STOCK_PACKAGE_PERMISSIONS,
  UI_LABELS,
} from "@/constants";
import { PAYMENT_INSTALLMENT_PERMISSIONS } from "@/constants/payment";
import { ApiError } from "@/lib/api/error";
import { toast } from "@/components/shared/Toast";
import { clickRowAction, openRowMenu } from "@/test/ui-actions";

import {
  CARTON_CHECK_PATH,
  LINE_A_ID,
  OTHER_STARTER_ID,
  PRINT_SET,
  allLabeledSession,
  allPrintedSession,
  apiCarton,
  apiSession,
  labeledCarton,
  printedCarton,
  startedSession,
} from "../__fixtures__/carton-check";
import { renderCartonCheckStation, stubUuids } from "../__fixtures__/carton-check-render";
import { IDENTITIES } from "../__fixtures__/render";
import { apiTask, stagedTask } from "../__fixtures__/task";

import type { CartonCheckSessionDto } from "../carton-check-types";

const replaceSpy = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: replaceSpy }) }));

const L = UI_LABELS.cartonCheck;
const START = `${CARTON_CHECK_PATH}/packing-start`;
const PRINT_SET_PATH = `${CARTON_CHECK_PATH}/print-set`;
const SCAN_PREVIEW = `${CARTON_CHECK_PATH}/scan-preview`;
const LABELS = `${CARTON_CHECK_PATH}/carton-labels`;
const PDF = `${CARTON_CHECK_PATH}/shipping-labels`;
const COMPLETION = `${CARTON_CHECK_PATH}/packing-completion`;
const cartonPath = (lpn: string, action: string) => `${CARTON_CHECK_PATH}/cartons/${lpn}/${action}`;

/** Tab mới mà PDF mở vào (anh chốt 05/12/2026: mọi PDF của trạm mở ở tab mới, không xem trước trong trang). */
let tabs: { location: { href: string }; closed: boolean; close: () => void; opener: unknown }[] =
  [];
const lastTab = () => tabs[tabs.length - 1];

beforeEach(() => {
  // jsdom không có blob URL
  URL.createObjectURL = vi.fn(() => "blob:carton-labels");
  URL.revokeObjectURL = vi.fn();
  tabs = [];
  vi.spyOn(window, "open").mockImplementation(() => {
    const tab = { location: { href: "" }, closed: false, close: vi.fn(), opener: null };
    tabs.push(tab);
    return tab as unknown as Window;
  });
});

/** PDF đã mở ở tab mới (tab thứ `index`, mặc định tab cuối). */
async function expectPdfTab(index?: number) {
  await waitFor(() =>
    expect((index === undefined ? lastTab() : tabs[index])?.location.href).toBe(
      "blob:carton-labels",
    ),
  );
}

afterEach(() => {
  vi.restoreAllMocks();
  sessionStorage.clear();
});

const rowOf = (lpn: string) => screen.getByText(lpn).closest("tr") as HTMLElement;
const pdfBlob = () => new Blob(["%PDF-1.4"], { type: "application/pdf" });

/** Mở nút ▾ dính liền nút chính ở góc phải trên (nút chia) rồi bấm một mục trong danh sách. */
async function pickPrintMore(user: ReturnType<typeof userEvent.setup>, name: string | RegExp) {
  await user.click(await screen.findByRole("button", { name: L.action.printMore }));
  await user.click(await screen.findByRole("button", { name }));
}

/** Phiên với thùng đầu đổi sang `patch`; thùng thứ hai giữ nguyên. */
function withFirst(
  session: CartonCheckSessionDto,
  patch: Partial<CartonCheckSessionDto["cartons"][number]>,
): CartonCheckSessionDto {
  const [first, ...rest] = session.cartons;
  return { ...session, cartons: [{ ...(first ?? apiCarton()), ...patch }, ...rest] };
}

describe("CartonCheckStation — phiên chưa bắt đầu (Pending)", () => {
  it("hiện dòng hàng, thùng To Check, hướng dẫn bắt đầu; chưa có Thử quét / In bộ mẫu in / Đã kiểm thùng", async () => {
    renderCartonCheckStation();
    expect(await screen.findByText(L.notice.pendingStart)).toBeInTheDocument();
    expect(screen.getByText("LPN000001")).toBeInTheDocument();
    expect(within(rowOf("LPN000001")).getByText(L.cartons.phase.toCheck)).toBeInTheDocument();
    expect(screen.queryByLabelText(L.tryScan.label)).toBeNull();
    expect(screen.queryByRole("button", { name: L.action.createSet })).toBeNull();
    expect(screen.queryByRole("button", { name: L.action.printSet })).toBeNull();
    expect(screen.queryByRole("button", { name: L.action.complete })).toBeNull();
    expect(screen.getByRole("button", { name: L.action.start })).toBeEnabled();
  });

  it("số lô nằm dưới SKU trong cùng một ô (bảng không có cột Lô riêng)", async () => {
    renderCartonCheckStation({
      session: withFirst(apiSession(), { lotNumber: "PRD-20261126-0005" }),
    });
    expect(
      await screen.findByRole("link", { name: `${L.cartons.lotLine} PRD-20261126-0005` }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("columnheader", { name: "Lô" })).toBeNull();
  });

  it("lối sang màn lấy hàng của task (trong ▾ ở góc phải trên) ở lại trong kho của tab", async () => {
    const user = userEvent.setup();
    renderCartonCheckStation();
    await user.click(await screen.findByRole("button", { name: L.action.printMore }));
    expect(
      await screen.findByRole("link", {
        name: new RegExp(UI_LABELS.fulfillment.action.openPicking),
      }),
    ).toHaveAttribute("href", expect.stringMatching(/^\/admin\/warehouse-map\/HCM\/picking\//));
  });

  it("Bắt đầu kiểm thùng → packing-start, rồi carton-labels (không body), KHÔNG mở PDF; hiện Thử quét, Tạo mẫu in và Đã kiểm thùng (tắt: chưa tạo)", async () => {
    const user = userEvent.setup();
    const { post } = renderCartonCheckStation({
      post: (state) => ({
        [START]: () => {
          state.session = startedSession();
          return state.session;
        },
        [LABELS]: () => {
          state.session = {
            ...state.session,
            cartons: state.session.cartons.map((c) => ({ ...c, labelVersion: 1 })),
          };
          return state.session;
        },
      }),
    });
    await user.click(await screen.findByRole("button", { name: L.action.start }));
    expect(await screen.findByLabelText(L.tryScan.label)).toBeInTheDocument();
    expect(post).toHaveBeenCalledWith(START);
    await waitFor(() => expect(post).toHaveBeenCalledWith(LABELS, undefined));
    // In là việc của "In bộ mẫu in": bắt đầu phiên không tự mở hộp PDF nhãn
    expect(window.open).not.toHaveBeenCalled();
    expect(post.mock.calls.map((call) => call[0])).not.toContain(
      `${CARTON_CHECK_PATH}/shipping-labels`,
    );
    expect(screen.getByRole("button", { name: L.action.createSet })).toBeEnabled();
    expect(screen.getByRole("button", { name: L.action.complete })).toBeDisabled();
    expect(screen.getByText(L.printSet.completeAfterCreate)).toBeInTheDocument();
  });

  it("task còn Staged (thùng ở khu chờ xuất): không có nút Bắt đầu, báo chờ quản lý kho chuyển sang khu xuất hàng", async () => {
    renderCartonCheckStation({ task: stagedTask() });
    // Thông báo ở đầu trạm và câu giải thích ở thẻ trạng thái
    expect((await screen.findAllByText(L.notice.waitingPick)).length).toBeGreaterThan(0);
    expect(screen.queryByRole("button", { name: L.action.start })).toBeNull();
  });

  it("người khác bắt đầu trước: BE trả 409 PACKING_TAKEN → câu tiếng Việt nêu tên người đang kiểm", async () => {
    const user = userEvent.setup();
    const error = vi.spyOn(toast, "error").mockImplementation(() => "");
    renderCartonCheckStation({
      session: apiSession({ startedByName: "Nguyễn Văn Đạt" }),
      post: () => ({
        [START]: () => {
          throw new ApiError(409, "PACKING_TAKEN", "Another worker");
        },
      }),
    });
    await user.click(await screen.findByRole("button", { name: L.action.start }));
    await waitFor(() => expect(error).toHaveBeenCalledWith(L.notice.takenTitle("Nguyễn Văn Đạt")));
  });
});

describe("CartonCheckStation — Thử quét (BE-1, SPEC 04/12 §6.1): chỉ đọc, không ghi gì", () => {
  const preview = (data: Record<string, unknown>) => () => ({ inThisContext: true, ...data });
  const scan = async (user: ReturnType<typeof userEvent.setup>, code: string) => {
    await user.type(await screen.findByLabelText(L.tryScan.label), `${code}{Enter}`);
  };

  it("ô Thử quét nằm cột phải (dính), một mình; nút in và Đã kiểm thùng ở góc phải trên cùng hàng số đơn", async () => {
    renderCartonCheckStation({ session: allPrintedSession() });
    const input = await screen.findByLabelText(L.tryScan.label);
    const column = input.closest("div.xl\\:sticky");
    expect(column).not.toBeNull();
    expect(column).toHaveClass("order-first", "xl:top-0", "xl:self-start");
    const complete = await screen.findByRole("button", { name: L.action.complete });
    expect(column).not.toContainElement(complete);
    // Cùng khối đầu trang với số đơn (h1), như "Biên bản bàn giao" của trang chuyến
    const header = screen.getByRole("heading", { level: 1 }).closest("header");
    expect(header).toContainElement(complete);
    expect(header).toContainElement(screen.getByRole("button", { name: L.action.printSet }));
    expect(screen.queryByText("Quét mã LPN")).toBeNull();
    expect(screen.queryByText("Quét mã nhãn vận chuyển")).toBeNull();
    expect(screen.queryByRole("button", { name: /Quét lại LPN/ })).toBeNull();
  });

  it("quét LPN → GET scan-preview?code, một dòng 'LPN · thùng C1 · đơn … · phiên này'; không POST / PUT nào", async () => {
    const user = userEvent.setup();
    const { get, post, put } = renderCartonCheckStation({
      session: allPrintedSession(),
      get: {
        [SCAN_PREVIEW]: preview({
          kind: "LPN",
          code: "LPN000001",
          lpn: "LPN000001",
          packageNo: 1,
          orderNumber: "SO-20261010-000431",
          cartonStatus: "TO_CHECK",
        }),
      },
    });
    await scan(user, "LPN000001");
    expect(
      (await screen.findAllByText("LPN · thùng C1 · đơn SO-20261010-000431 · phiên này")).length,
    ).toBeGreaterThan(0);
    expect(get).toHaveBeenCalledWith(
      SCAN_PREVIEW,
      expect.objectContaining({ params: { code: "LPN000001" } }),
    );
    expect(post).not.toHaveBeenCalled();
    expect(put).not.toHaveBeenCalled();
    // Kết quả ở lại cho tới lần thử kế (người thử cần đọc), không tự tắt
    await new Promise((resolve) => setTimeout(resolve, 1700));
    expect(screen.getAllByText(/^LPN · thùng C1/).length).toBeGreaterThan(0);
  });

  it("nhãn mới nhất: 'Nhãn C3-V2 · … · mới nhất'", async () => {
    const user = userEvent.setup();
    renderCartonCheckStation({
      session: allPrintedSession(),
      get: {
        [SCAN_PREVIEW]: preview({
          kind: "LABEL",
          packageNo: 3,
          scannedVersion: 2,
          currentVersion: 2,
          current: true,
          orderNumber: "SO-1",
        }),
      },
    });
    await scan(user, "SO-1-C3-V2");
    expect((await screen.findAllByText("Nhãn C3-V2 · đơn SO-1 · mới nhất")).length).toBeGreaterThan(
      0,
    );
  });

  it("nhãn cũ: 'Nhãn cũ v1 · … · mới nhất v2'", async () => {
    const user = userEvent.setup();
    renderCartonCheckStation({
      session: allPrintedSession(),
      get: {
        [SCAN_PREVIEW]: preview({
          kind: "LABEL",
          packageNo: 3,
          scannedVersion: 1,
          currentVersion: 2,
          current: false,
          orderNumber: "SO-1",
        }),
      },
    });
    await scan(user, "SO-1-C3-V1");
    expect(
      (await screen.findAllByText("Nhãn cũ v1 · thùng C3 · đơn SO-1 · mới nhất v2")).length,
    ).toBeGreaterThan(0);
  });

  it("thùng đã loại / không thuộc phiên này / mã lạ: câu ngắn đúng spec", async () => {
    const user = userEvent.setup();
    let next: Record<string, unknown> = {
      kind: "LPN",
      packageNo: 2,
      orderNumber: "SO-1",
      cartonStatus: "REMOVED",
    };
    renderCartonCheckStation({
      session: allPrintedSession(),
      get: { [SCAN_PREVIEW]: () => ({ inThisContext: true, ...next }) },
    });
    await scan(user, "A");
    expect(
      (await screen.findAllByText("LPN · thùng C2 · đơn SO-1 · phiên này · Thùng đã loại")).length,
    ).toBeGreaterThan(0);
    next = { kind: "LPN", packageNo: 5, orderNumber: "SO-9", inThisContext: false };
    await scan(user, "B");
    expect(
      (await screen.findAllByText("LPN · thùng C5 · đơn SO-9 · Không thuộc phiên này")).length,
    ).toBeGreaterThan(0);
    next = { kind: "UNKNOWN", inThisContext: false };
    await scan(user, "C");
    expect((await screen.findAllByText("Không nhận ra mã")).length).toBeGreaterThan(0);
  });

  it("ô trống → nhắc nhập mã, không gọi BE; mạng chưa thông → 'Chưa gửi được. Quét lại.' (không toast)", async () => {
    const user = userEvent.setup();
    const error = vi.spyOn(toast, "error").mockImplementation(() => "");
    const { get } = renderCartonCheckStation({
      session: allPrintedSession(),
      get: {
        [SCAN_PREVIEW]: () => {
          throw new ApiError(0, "NETWORK_ERROR", "offline");
        },
      },
    });
    await user.type(await screen.findByLabelText(L.tryScan.label), "{Enter}");
    expect(
      (await screen.findAllByText(UI_LABELS.cartonCheck.tryScan.label)).length,
    ).toBeGreaterThan(0);
    expect(get.mock.calls.some((call) => call[0] === SCAN_PREVIEW)).toBe(false);
    await scan(user, "LPN000001");
    expect((await screen.findAllByText(L.tryScan.notSent)).length).toBeGreaterThan(0);
    expect(error).not.toHaveBeenCalled();
  });

  it("chỉ có quyền đọc (packages:READ): vẫn Thử quét được; không có nút ghi nào", async () => {
    renderCartonCheckStation({
      identity: { permissions: ["fulfillment-packages:VIEW_PAGE", "fulfillment-packages:READ"] },
      session: startedSession(),
    });
    expect(await screen.findByLabelText(L.tryScan.label)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: L.action.printSet })).toBeNull();
    expect(screen.queryByRole("button", { name: L.action.complete })).toBeNull();
  });
});

describe("CartonCheckStation — mẫu in ở góc phải trên: Tạo → In (nhiều lần) → Đã kiểm thùng (anh chốt 05/12/2026)", () => {
  const PRINT_OPTIONS = {
    responseType: "blob",
    headers: { Accept: "application/pdf, application/json" },
  };
  const READY = {
    shipmentId: "s-1",
    code: "SO-20261010-000431-S1",
    status: "READY_TO_DISPATCH" as const,
    packageCount: 2,
    partial: false,
    readyAt: "2026-10-10T05:00:00Z",
  };
  const completedSession = (): CartonCheckSessionDto => {
    const base = allLabeledSession();
    return {
      ...base,
      status: "COMPLETED",
      completedAt: "2026-10-10T05:00:00Z",
      shipments: [READY],
      cartons: base.cartons.map((c) => ({ ...c, shipmentId: READY.shipmentId })),
      printSetHistory: [PRINT_SET, { ...PRINT_SET, printedAt: "2026-10-10T04:00:00Z" }],
    };
  };

  it("bước 1: '＋ Tạo mẫu in' → POST print-set (không body, nhận PDF), mở bản in; làm mới phiên thì nút chính thành 'In mẫu in', dòng 'Tạo lúc … · tên · đã in 1 lần', Đã kiểm thùng bật", async () => {
    const user = userEvent.setup();
    const { post } = renderCartonCheckStation({
      session: startedSession({
        cartons: [
          printedCarton({ labelPrintedAt: undefined, needsReprint: true }),
          printedCarton({
            packageNo: 2,
            lpn: "LPN000002",
            labelCode: "SO-20261010-000431-C2",
            labelPrintedAt: undefined,
            needsReprint: true,
          }),
        ],
      }),
      post: (state) => ({
        [PRINT_SET_PATH]: () => {
          state.session = allPrintedSession();
          return pdfBlob();
        },
      }),
    });
    expect(await screen.findByRole("button", { name: L.action.complete })).toBeDisabled();
    expect(screen.getByText(L.printSet.completeAfterCreate)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: L.action.printSet })).toBeNull();
    await user.click(screen.getByRole("button", { name: L.action.createSet }));
    // Mở ở tab mới, không hộp xem trước trong trang
    await expectPdfTab();
    expect(window.open).toHaveBeenCalledWith("", "_blank");
    expect(screen.queryByTitle(L.printSet.preview)).toBeNull();
    expect(post).toHaveBeenCalledWith(PRINT_SET_PATH, undefined, PRINT_OPTIONS);
    expect(await screen.findByRole("button", { name: L.action.printSet })).toBeEnabled();
    expect(screen.queryByRole("button", { name: L.action.createSet })).toBeNull();
    expect(
      screen.getByText(new RegExp(`^Tạo lúc .* · ${PRINT_SET.printedByName} · đã in 1 lần$`)),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByRole("button", { name: L.action.complete })).toBeEnabled(),
    );
    expect(screen.queryByText(L.printSet.completeAfterCreate)).toBeNull();
  });

  it("bước 2: 'In mẫu in' in lại bao nhiêu lần cũng được — mỗi lần một POST print-set; ▾ có in nhãn, Lịch sử in, Tạo lại (tắt)", async () => {
    const user = userEvent.setup();
    const { post } = renderCartonCheckStation({
      session: allPrintedSession(),
      post: () => ({ [PRINT_SET_PATH]: pdfBlob }),
    });
    const main = await screen.findByRole("button", { name: L.action.printSet });
    const caret = screen.getByRole("button", { name: L.action.printMore });
    // Nút chia dính liền: cùng một nhóm, nút chính bo trái, nút ▾ bo phải
    expect(main.parentElement).toBe(caret.parentElement);
    expect(main).toHaveClass("rounded-r-none");
    expect(caret).toHaveClass("rounded-l-none");
    await user.click(main);
    await expectPdfTab(0);
    await user.click(screen.getByRole("button", { name: L.action.printSet }));
    await expectPdfTab(1);
    expect(post.mock.calls.filter((call) => call[0] === PRINT_SET_PATH)).toHaveLength(2);

    await user.click(caret);
    expect(
      await screen.findByRole("button", { name: new RegExp(`^${L.action.printAll} \\(2\\)$`) }),
    ).toBeEnabled();
    expect(screen.queryByText(/In toàn bộ/)).toBeNull();
    expect(screen.getByRole("button", { name: L.action.printHistory(1) })).toBeEnabled();
    const recreate = screen.getByRole("button", { name: L.action.recreateSet });
    expect(recreate).toBeDisabled();
    expect(recreate).toHaveAttribute("title", L.action.recreateSetIdle);
  });

  it("'Tải PDF mẫu in' (trong ▾) tải file về máy, không mở tab; BE vẫn ghi lần in (POST print-set)", async () => {
    const user = userEvent.setup();
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    const { post } = renderCartonCheckStation({
      session: allPrintedSession(),
      post: () => ({ [PRINT_SET_PATH]: pdfBlob }),
    });
    await pickPrintMore(user, L.action.downloadSet);
    await waitFor(() => expect(click).toHaveBeenCalled());
    expect(post).toHaveBeenCalledWith(PRINT_SET_PATH, undefined, PRINT_OPTIONS);
    expect(window.open).not.toHaveBeenCalled();
  });

  it("Lịch sử in (n lần) mở danh sách từng lần in: lúc in, người in, số nhãn", async () => {
    const user = userEvent.setup();
    renderCartonCheckStation({
      session: {
        ...allPrintedSession(),
        printSetHistory: [
          PRINT_SET,
          { printedAt: "2026-10-10T04:00:00Z", printedByName: "Lê Văn Bình", count: 2 },
        ],
      },
    });
    await pickPrintMore(user, L.action.printHistory(2));
    const dialog = await screen.findByRole("dialog", { name: L.printSet.history.title });
    expect(within(dialog).getByText(PRINT_SET.printedByName)).toBeInTheDocument();
    expect(within(dialog).getByText("Lê Văn Bình")).toBeInTheDocument();
    expect(within(dialog).getAllByRole("row")).toHaveLength(3);
  });

  it("bước 2b: mẫu đã cũ → nút chính '↻ Tạo lại mẫu in', Đã kiểm thùng tắt 'mở sau khi tạo lại mẫu in'; tạo lại → POST print-set", async () => {
    const user = userEvent.setup();
    const { post } = renderCartonCheckStation({
      session: { ...allPrintedSession(), printSetStale: true, printSetCreated: null },
      post: (state) => ({
        [PRINT_SET_PATH]: () => {
          state.session = allPrintedSession();
          return pdfBlob();
        },
      }),
    });
    expect(await screen.findByRole("button", { name: L.action.complete })).toBeDisabled();
    expect(screen.getByText(L.printSet.completeAfterRecreate)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: L.action.printSet })).toBeNull();
    await user.click(screen.getByRole("button", { name: L.action.recreateSet }));
    await expectPdfTab();
    expect(post).toHaveBeenCalledWith(PRINT_SET_PATH, undefined, PRINT_OPTIONS);
    await waitFor(() =>
      expect(screen.getByRole("button", { name: L.action.complete })).toBeEnabled(),
    );
  });

  it("bước 3: đã kiểm thùng → nút riêng 'Lập kế hoạch xếp xe' (mở sẵn lô giao) và 'Về đơn'; chip 'Đã kiểm thùng HH:mm'; nút chia 'In nhãn thùng' (POST print-set) + ▾ Xem, Tải, Lịch sử in", async () => {
    const user = userEvent.setup();
    const { post } = renderCartonCheckStation({
      identity: {
        permissions: [
          ...IDENTITIES.warehouseStaff.permissions,
          LOAD_PLAN_PERMISSIONS.create,
          ORDER_PERMISSIONS.viewPage,
          ORDER_PERMISSIONS.read,
        ],
      },
      session: completedSession(),
      post: () => ({ [PRINT_SET_PATH]: pdfBlob }),
    });
    expect(await screen.findByRole("link", { name: L.action.planLoad })).toHaveAttribute(
      "href",
      "/admin/load-plans/create?warehouse=wh-hcm-0001&shipment=s-1",
    );
    const back = screen.getByRole("link", { name: L.action.backToOrder("SO-20261010-000431") });
    const main = screen.getByRole("button", { name: L.action.printSet });
    const caret = screen.getByRole("button", { name: L.action.printMore });
    // "Về đơn" không nằm trong nút chia
    expect(main.parentElement).toBe(caret.parentElement);
    expect(main.parentElement).not.toContainElement(back);
    expect(screen.getByText(/^Đã kiểm thùng \d{2}:\d{2}$/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: L.action.complete })).toBeNull();
    await user.click(caret);
    expect(await screen.findByRole("button", { name: L.action.viewSet })).toBeEnabled();
    expect(screen.getByRole("button", { name: L.action.downloadSet })).toBeEnabled();
    expect(screen.queryByText(/In toàn bộ/)).toBeNull();
    expect(screen.getByRole("button", { name: L.action.printHistory(2) })).toBeEnabled();
    expect(screen.queryByRole("button", { name: L.action.recreateSet })).toBeNull();
    await user.click(screen.getByRole("button", { name: L.action.viewSet }));
    await expectPdfTab();
    expect(post).toHaveBeenCalledWith(PRINT_SET_PATH, undefined, PRINT_OPTIONS);
  });

  it("sau bàn giao: In / Xem / Tải nhãn thùng tắt, di chuột thấy 'Đơn đã giao cho khách'; không gọi BE", async () => {
    const user = userEvent.setup();
    const { post, get } = renderCartonCheckStation({
      session: { ...completedSession(), shipments: [{ ...READY, status: "DELIVERED" as const }] },
    });
    const main = await screen.findByRole("button", { name: L.action.printSet });
    expect(main).toBeDisabled();
    expect(main).toHaveAttribute("title", L.action.handedOverTooltip);
    await user.click(screen.getByRole("button", { name: L.action.printMore }));
    for (const name of [L.action.viewSet, L.action.downloadSet]) {
      const item = await screen.findByRole("button", { name });
      expect(item).toBeDisabled();
      expect(item).toHaveAttribute("title", L.action.handedOverTooltip);
    }
    expect(screen.getByRole("button", { name: L.action.printHistory(2) })).toBeEnabled();
    expect(post).not.toHaveBeenCalled();
    expect(get.mock.calls.some((call) => String(call[0]).includes("packing-sheet"))).toBe(false);
    expect(screen.queryByRole("link", { name: L.action.planLoad })).toBeNull();
  });

  it("Tạo mẫu in lỗi → đóng tab trống, một câu ngắn dưới nút, không toast", async () => {
    const user = userEvent.setup();
    const error = vi.spyOn(toast, "error").mockImplementation(() => "");
    renderCartonCheckStation({
      session: startedSession({ cartons: [apiCarton()] }),
      post: () => ({
        [PRINT_SET_PATH]: () => {
          throw new ApiError(409, "PACK_STATE_CONFLICT", "x");
        },
      }),
    });
    await user.click(await screen.findByRole("button", { name: L.action.createSet }));
    expect(
      await screen.findByText(CARTON_CHECK_ERROR_MESSAGES.PACK_STATE_CONFLICT),
    ).toBeInTheDocument();
    expect(lastTab()?.close).toHaveBeenCalled();
    expect(error).not.toHaveBeenCalled();
  });

  it("đã in nhưng còn thùng cần in lại nhãn → Đã kiểm thùng tắt: 'Còn k thùng cần in lại nhãn'; thùng hiện 'Cần in lại nhãn'", async () => {
    const base = allPrintedSession();
    renderCartonCheckStation({
      session: {
        ...base,
        cartons: [
          printedCarton({ labelVersion: 2, needsReprint: true, labelPrintedAt: undefined }),
          ...base.cartons.slice(1),
        ],
      },
    });
    expect(await screen.findByRole("button", { name: L.action.complete })).toBeDisabled();
    expect(screen.getByText(L.complete.blockedReprint(1))).toBeInTheDocument();
    expect(within(rowOf("LPN000001")).getByText(L.cartons.phase.needsReprint)).toBeInTheDocument();
    expect(within(rowOf("LPN000002")).getByText(L.cartons.phase.toCheck)).toBeInTheDocument();
  });

  it("đã in và mọi nhãn đã in → Đã kiểm thùng bật, không có dòng lý do; thùng 'Chưa kiểm' tới khi hoàn tất", async () => {
    renderCartonCheckStation({ session: allPrintedSession() });
    expect(await screen.findByRole("button", { name: L.action.complete })).toBeEnabled();
    expect(screen.queryByText(L.printSet.completeAfterCreate)).toBeNull();
    expect(within(rowOf("LPN000001")).getByText(L.cartons.phase.toCheck)).toBeInTheDocument();
  });

  it("người khác (không phải người bắt đầu) in được mẫu in nhưng không bấm được Đã kiểm thùng", async () => {
    const { post } = renderCartonCheckStation({
      session: allPrintedSession(),
      userId: OTHER_STARTER_ID,
    });
    expect(await screen.findByRole("button", { name: L.action.printSet })).toBeEnabled();
    expect(screen.queryByRole("button", { name: L.action.complete })).toBeNull();
    expect(post).not.toHaveBeenCalled();
  });

  it("đơn treo: In mẫu in và Đã kiểm thùng đều tắt, nói lý do", async () => {
    renderCartonCheckStation({ session: { ...allPrintedSession(), holdReason: "ADDRESS" } });
    const reason = "Sai địa chỉ / bên vận chuyển không giao tới";
    expect(await screen.findByRole("button", { name: L.action.printSet })).toBeDisabled();
    expect(screen.getByRole("button", { name: L.action.complete })).toBeDisabled();
    expect(screen.getAllByText(L.hold.blocked(reason)).length).toBeGreaterThan(0);
  });

  it("▾ không còn 'In toàn bộ' / 'Tải PDF In toàn bộ' (bảng LPN | mã nhãn đã bỏ): chỉ nhãn dán thùng", async () => {
    const user = userEvent.setup();
    const { get } = renderCartonCheckStation({ session: allPrintedSession() });
    await user.click(await screen.findByRole("button", { name: L.action.printMore }));
    expect(
      await screen.findByRole("button", { name: new RegExp(`^${L.action.printAll}`) }),
    ).toBeEnabled();
    expect(screen.queryByText(/toàn bộ/i)).toBeNull();
    expect(get.mock.calls.some((call) => String(call[0]).includes("packing-sheet"))).toBe(false);
  });
});

describe("CartonCheckStation — PDF nhãn và in lại (docs 08 §4.3)", () => {
  it("In nhãn các thùng đã có nhãn (trong ▾): PDF không chọn thùng, mở ở tab mới", async () => {
    const user = userEvent.setup();
    const { post } = renderCartonCheckStation({
      session: allPrintedSession(),
      post: () => ({ [PDF]: pdfBlob }),
    });
    await pickPrintMore(user, new RegExp(L.action.printAll));
    await expectPdfTab();
    expect(post.mock.calls[0]?.[1]).toBeUndefined();
  });

  it("PDF lỗi (409 LABEL_NOT_PRINTED) → đóng tab trống, báo một câu ngắn", async () => {
    const user = userEvent.setup();
    renderCartonCheckStation({
      session: allPrintedSession(),
      post: () => ({
        [PDF]: () => {
          throw new ApiError(409, "LABEL_NOT_PRINTED", "x");
        },
      }),
    });
    await pickPrintMore(user, new RegExp(L.action.printAll));
    expect(
      await screen.findByText(CARTON_CHECK_ERROR_MESSAGES.LABEL_NOT_PRINTED),
    ).toBeInTheDocument();
    expect(lastTab()?.close).toHaveBeenCalled();
  });

  it("In lại nhãn: xác nhận → POST label-reprint?fromVersion=<đang dán>, rồi mở PDF (chỉ in, không quét lại); nhãn in xong thì thùng hết 'Cần in lại nhãn'", async () => {
    const user = userEvent.setup();
    const { post } = renderCartonCheckStation({
      session: allPrintedSession(),
      post: (state) => ({
        [cartonPath("LPN000001", "label-reprint")]: () => {
          state.session = withFirst(state.session, { labelVersion: 2, needsReprint: true });
          return state.session;
        },
        [PDF]: () => {
          // BE-1: in nhãn lẻ ghi lần in trên thùng
          state.session = withFirst(state.session, { needsReprint: false });
          return pdfBlob();
        },
      }),
    });
    // Mọi thao tác của thùng nằm trong menu "⋯" của dòng
    await clickRowAction(user, L.action.reprint, await waitForRow("LPN000001"));
    expect(screen.getByText(L.reprint.description(1))).toBeInTheDocument();
    expect(screen.getByText(L.reprint.reasonNote)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: L.reprint.submit }));
    await expectPdfTab();
    expect(post).toHaveBeenCalledWith(cartonPath("LPN000001", "label-reprint"), undefined, {
      params: { fromVersion: 1, reason: undefined },
    });
    expect(post).toHaveBeenCalledWith(
      PDF,
      { lpns: ["LPN000001"] },
      { responseType: "blob", headers: { Accept: "application/pdf, application/json" } },
    );
    await waitFor(() =>
      expect(within(rowOf("LPN000001")).queryByText(L.cartons.phase.needsReprint)).toBeNull(),
    );
  });
});

describe("CartonCheckStation — loại thùng hư hỏng (docs 08 §4.2 bước 4)", () => {
  it("Loại thùng + ghi chú → POST removal {note}; thùng thành Removed, báo chờ cất vào khu cách ly", async () => {
    const user = userEvent.setup();
    const { post } = renderCartonCheckStation({
      session: startedSession(),
      post: (state) => ({
        [cartonPath("LPN000001", "removal")]: (_params, body) => {
          state.session = withFirst(state.session, {
            status: "REMOVED",
            removalReason: "DAMAGED",
            removalNote: (body as { note?: string }).note,
          });
          return state.session;
        },
      }),
    });
    await clickRowAction(user, L.action.remove, await waitForRow("LPN000001"));
    await user.type(screen.getByLabelText(L.remove.note), "Móp góc");
    await user.click(screen.getByRole("button", { name: L.remove.submit }));
    expect(await screen.findByText(L.notice.removedTitle)).toBeInTheDocument();
    expect(post).toHaveBeenCalledWith(cartonPath("LPN000001", "removal"), { note: "Móp góc" });
    expect(within(rowOf("LPN000001")).getByText("Đã loại")).toBeInTheDocument();
    expect(await rowActionNames(user, "LPN000001")).not.toContain(L.action.remove);
  });

  it("thùng đã vào shipment: BE từ chối (PACKAGE_SHIPPED) → UI không có thao tác Loại thùng; thùng chưa vào shipment thì có", async () => {
    const user = userEvent.setup();
    renderCartonCheckStation({
      session: startedSession({
        cartons: [
          labeledCarton({ shipmentId: "s-1" }),
          labeledCarton({ packageNo: 2, lpn: "LPN000002" }),
        ],
        shipments: [
          {
            shipmentId: "s-1",
            code: "SO-1-S1",
            status: "READY_TO_DISPATCH",
            packageCount: 1,
            partial: true,
          },
        ],
      }),
    });
    await screen.findByText("LPN000001");
    expect(await rowActionNames(user, "LPN000001")).not.toContain(L.action.remove);
    expect(await rowActionNames(user, "LPN000002")).toContain(L.action.remove);
    expect(within(rowOf("LPN000001")).getByText("SO-1-S1")).toBeInTheDocument();
  });
});

describe("CartonCheckStation — hoàn tất (docs 08 §4.4)", () => {
  it("đủ thùng: gửi requestId (nhớ theo task), partial = false; kết quả nêu shipment và cảnh báo thanh toán, hoàn tất vẫn thành công (BR-11)", async () => {
    const user = userEvent.setup();
    const issued = stubUuids();
    const { post } = renderCartonCheckStation({
      // Quản lý kho có thêm quyền lập kế hoạch xếp xe → hộp kết quả có nút đi tiếp
      identity: {
        permissions: [...IDENTITIES.warehouseStaff.permissions, LOAD_PLAN_PERMISSIONS.create],
      },
      session: allPrintedSession(),
      post: (state) => ({
        [COMPLETION]: () => {
          state.session = {
            ...state.session,
            status: "COMPLETED",
            shipments: [
              {
                shipmentId: "s-1",
                code: "SO-20261010-000431-S1",
                status: "READY_TO_DISPATCH",
                packageCount: 2,
                partial: false,
              },
            ],
            // Đã kiểm thùng: thùng To Check → Labeled, vào shipment
            cartons: state.session.cartons.map((c) => ({
              ...c,
              status: "LABELED" as const,
              shipmentId: "s-1",
            })),
          };
          return apiTask({
            pickStatus: "PICKED",
            packStatus: "COMPLETED",
            shipmentId: "s-1",
            paymentDue: { amountDueBeforeHandover: 2500000, currency: "VND" },
          });
        },
      }),
    });
    await user.click(await screen.findByRole("button", { name: L.action.complete }));
    expect(screen.getByRole("radio", { name: new RegExp(L.complete.modeFull) })).toBeChecked();
    await user.click(screen.getByRole("button", { name: L.complete.submitFull }));
    expect(await screen.findByText(L.complete.resultTitle)).toBeInTheDocument();
    expect(post).toHaveBeenCalledWith(COMPLETION, {
      requestId: issued()[0],
      partial: false,
      note: undefined,
    });
    expect((await screen.findAllByText(/SO-20261010-000431-S1/)).length).toBeGreaterThan(0);
    expect(screen.getByText(L.complete.resultFull, { exact: false })).toBeInTheDocument();
    // Cảnh báo BEFORE_DELIVERY chưa thu: số tiền, không chặn
    expect(screen.getByText(L.notice.paymentTitle)).toBeInTheDocument();
    expect(screen.getByText(/2\.500\.000/)).toBeInTheDocument();
    // Việc kế tiếp: lập kế hoạch xếp xe (S15-2) — quản lý kho có fulfillment-load-plans:CREATE
    // Cùng một chỗ đến: nút trong hộp kết quả và nút chính ở góc phải trên (đóng hộp vẫn còn, không "kẹt")
    const plans = screen.getAllByRole("link", { name: L.complete.planLoad });
    expect(plans.length).toBeGreaterThan(0);
    plans.forEach((link) =>
      expect(link).toHaveAttribute(
        "href",
        "/admin/load-plans/create?warehouse=wh-hcm-0001&shipment=s-1",
      ),
    );
  });

  it("BE vẫn 409 LABEL_REPRINT_NEEDED (người khác vừa in lại nhãn) → câu tiếng Việt trong hộp thoại, nút không gửi lại được cho tới khi phiên tải lại", async () => {
    const user = userEvent.setup();
    renderCartonCheckStation({
      session: allPrintedSession(),
      post: () => ({
        [COMPLETION]: () => {
          throw new ApiError(409, "LABEL_REPRINT_NEEDED", "A carton still needs its label printed");
        },
      }),
    });
    await user.click(await screen.findByRole("button", { name: L.action.complete }));
    await user.click(screen.getByRole("button", { name: L.complete.submitFull }));
    expect(
      await screen.findByText(CARTON_CHECK_ERROR_MESSAGES.LABEL_REPRINT_NEEDED),
    ).toBeInTheDocument();
  });

  it("BE 409 PACK_PRINT_SET_NOT_PRINTED (phiên đã in ở máy khác chưa kịp tải) → 'Chưa in bộ mẫu in.'", async () => {
    const user = userEvent.setup();
    renderCartonCheckStation({
      session: allPrintedSession(),
      post: () => ({
        [COMPLETION]: () => {
          throw new ApiError(409, "PACK_PRINT_SET_NOT_PRINTED", "The set has not been printed");
        },
      }),
    });
    await user.click(await screen.findByRole("button", { name: L.action.complete }));
    await user.click(screen.getByRole("button", { name: L.complete.submitFull }));
    expect(
      await screen.findByText(CARTON_CHECK_ERROR_MESSAGES.PACK_PRINT_SET_NOT_PRINTED),
    ).toBeInTheDocument();
  });

  it("chưa có thùng nào để giao → báo chưa có gì để giao (BE PACK_NOTHING_TO_SHIP)", async () => {
    const user = userEvent.setup();
    renderCartonCheckStation({ session: startedSession({ cartons: [], printSet: PRINT_SET }) });
    await user.click(await screen.findByRole("button", { name: L.action.complete }));
    expect(screen.getByText(L.complete.nothingTitle)).toBeInTheDocument();
  });

  it("thiếu thùng (đã loại): mặc định giao một phần, bắt buộc ghi chú; gửi partial + note", async () => {
    const user = userEvent.setup();
    const base = allPrintedSession();
    const issued = stubUuids();
    const { post } = renderCartonCheckStation({
      session: {
        ...base,
        lines: base.lines.map((line) =>
          line.orderLineId === LINE_A_ID ? { ...line, cartons: 0, removedCartons: 1 } : line,
        ),
        cartons: [
          apiCarton({ status: "REMOVED", removalReason: "DAMAGED" }),
          ...base.cartons.slice(1),
        ],
      },
      post: () => ({
        [COMPLETION]: () =>
          apiTask({ pickStatus: "PICKED", packStatus: "IN_PROGRESS", shipmentId: "s-2" }),
      }),
    });
    await user.click(await screen.findByRole("button", { name: L.action.complete }));
    expect(screen.getByRole("radio", { name: new RegExp(L.complete.modeFull) })).toBeDisabled();
    expect(screen.getByRole("radio", { name: new RegExp(L.complete.modePartial) })).toBeChecked();
    expect(screen.getByText(L.complete.missingLine("TEE-BLK-M", 0, 10))).toBeInTheDocument();
    // Thiếu ghi chú → báo tại ô, chưa gọi BE
    await user.click(screen.getByRole("button", { name: L.complete.submitPartial }));
    expect(await screen.findByText(UI_LABELS.cartonCheck.complete.note)).toBeInTheDocument();
    expect(await screen.findByRole("alert")).toHaveTextContent("Ghi lý do giao một phần");
    expect(post).not.toHaveBeenCalled();
    await user.type(screen.getByLabelText(L.complete.note), "Thùng hỏng đã loại");
    await user.click(screen.getByRole("button", { name: L.complete.submitPartial }));
    expect(await screen.findByText(L.complete.resultTitle)).toBeInTheDocument();
    expect(post).toHaveBeenCalledWith(COMPLETION, {
      requestId: issued()[0],
      partial: true,
      note: "Thùng hỏng đã loại",
    });
    expect(screen.getByText(L.complete.resultPartial, { exact: false })).toBeInTheDocument();
  });

  it("đơn chưa được Sale cho phép giao một phần → BE 409 PACK_PARTIAL_NOT_ALLOWED, hiện câu tiếng Việt trong hộp thoại", async () => {
    const user = userEvent.setup();
    const base = allPrintedSession();
    renderCartonCheckStation({
      session: {
        ...base,
        cartons: [
          apiCarton({ status: "REMOVED", removalReason: "DAMAGED" }),
          ...base.cartons.slice(1),
        ],
      },
      post: () => ({
        [COMPLETION]: () => {
          throw new ApiError(409, "PACK_PARTIAL_NOT_ALLOWED", "Order does not allow partial");
        },
      }),
    });
    await user.click(await screen.findByRole("button", { name: L.action.complete }));
    await user.type(screen.getByLabelText(L.complete.note), "Khách đồng ý nhận trước");
    await user.click(screen.getByRole("button", { name: L.complete.submitPartial }));
    expect(
      await screen.findByText(CARTON_CHECK_ERROR_MESSAGES.PACK_PARTIAL_NOT_ALLOWED),
    ).toBeInTheDocument();
  });

  it("BE 409 PACKING_INCOMPLETE khi hoàn tất đủ → câu tiếng Việt, hộp thoại giữ nguyên", async () => {
    const user = userEvent.setup();
    renderCartonCheckStation({
      session: allPrintedSession(),
      post: () => ({
        [COMPLETION]: () => {
          throw new ApiError(409, "PACKING_INCOMPLETE", "Cartons are missing");
        },
      }),
    });
    await user.click(await screen.findByRole("button", { name: L.action.complete }));
    await user.click(screen.getByRole("button", { name: L.complete.submitFull }));
    expect(
      await screen.findByText(CARTON_CHECK_ERROR_MESSAGES.PACKING_INCOMPLETE),
    ).toBeInTheDocument();
  });
});

describe("CartonCheckStation — action-gating theo quyền và người bắt đầu (BR-06)", () => {
  it("người khác bắt đầu phiên: NV kho không Đã kiểm thùng, không dán nhãn / loại thùng (vẫn thử quét và tạo mẫu in được)", async () => {
    renderCartonCheckStation({
      session: startedSession({
        cartons: [apiCarton(), apiCarton({ packageNo: 2, lpn: "LPN000002" })],
      }),
      userId: OTHER_STARTER_ID,
    });
    expect(await screen.findByText(L.notice.takenTitle("Hoàng Anh Tuấn"))).toBeInTheDocument();
    expect(screen.getByLabelText(L.tryScan.label)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: L.action.createSet })).toBeEnabled();
    expect(screen.queryByRole("button", { name: L.action.complete })).toBeNull();
    // Người khác đang làm: dòng thùng không có menu thao tác nào
    expect(screen.queryByRole("button", { name: /^Thao tác — thùng/ })).toBeNull();
    expect(screen.queryByRole("button", { name: L.action.start })).toBeNull();
  });

  it("quản lý kho (packing:APPROVE) làm thay được: có Thử quét + nút Đã kiểm thùng, kèm thông báo làm hộ", async () => {
    renderCartonCheckStation({
      identity: IDENTITIES.warehouseManager,
      session: startedSession(),
      userId: OTHER_STARTER_ID,
    });
    expect(await screen.findByLabelText(L.tryScan.label)).toBeInTheDocument();
    // Chưa kiểm xong: ô thử quét luôn mở, không có nút thu / mở
    expect(screen.queryByRole("button", { name: L.tryScan.title })).toBeNull();
    expect(screen.getByText(L.notice.managerTitle("Hoàng Anh Tuấn"))).toBeInTheDocument();
    expect(screen.getByRole("button", { name: L.action.complete })).toBeInTheDocument();
  });

  it("chỉ có quyền xem (packages:READ, không packing:UPDATE): không bắt đầu, không in; báo chỉ xem", async () => {
    renderCartonCheckStation({
      identity: {
        permissions: ["fulfillment-packages:VIEW_PAGE", "fulfillment-packages:READ"],
      },
      session: apiSession(),
    });
    expect(await screen.findByText(L.notice.viewOnly)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: L.action.start })).toBeNull();
    expect(screen.queryByRole("button", { name: L.action.print })).toBeNull();
    expect(screen.queryByRole("button", { name: L.action.printSet })).toBeNull();
  });

  it("phiên Completed: không còn nút Đã kiểm thùng (thay bằng chip giờ kiểm xong); ô thử quét thu thành một nút, vẫn in lại / in nhãn thùng đã kiểm", async () => {
    const user = userEvent.setup();
    renderCartonCheckStation({
      session: {
        ...allLabeledSession(),
        status: "COMPLETED",
        completedAt: "2026-10-10T05:00:00Z",
      },
    });
    expect(await screen.findByText(/^Đã kiểm thùng \d{2}:\d{2}$/)).toBeInTheDocument();
    // Bảng thùng rộng hết trang; bấm "Thử quét" mới mở ô quét, bấm lại thì thu
    expect(screen.queryByLabelText(L.tryScan.label)).toBeNull();
    await user.click(screen.getByRole("button", { name: L.tryScan.title }));
    expect(screen.getByLabelText(L.tryScan.label)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: L.tryScan.fold }));
    expect(screen.queryByLabelText(L.tryScan.label)).toBeNull();
    // In nhãn thùng vẫn có sau khi kiểm xong (anh chốt 05/12/2026)
    expect(screen.getByRole("button", { name: L.action.printSet })).toBeEnabled();
    expect(screen.queryByRole("button", { name: L.action.complete })).toBeNull();
    const names = await rowActionNames(user, "LPN000001");
    expect(names).toContain(L.action.print);
    expect(names).not.toContain(L.action.remove);
  });

  it("phiên Cancelled (đơn huỷ trước thùng đầu): báo đã đóng, thùng Removed không có thao tác", async () => {
    renderCartonCheckStation({
      session: startedSession({
        status: "CANCELLED",
        cartons: [apiCarton({ status: "REMOVED", removalReason: "ORDER_CANCELLED" })],
      }),
    });
    expect(await screen.findByText(L.notice.cancelled)).toBeInTheDocument();
    expect(within(rowOf("LPN000001")).getByText("Đã loại")).toBeInTheDocument();
    expect(within(rowOf("LPN000001")).queryByRole("button")).toBeNull();
  });

  it("còn đợt BEFORE_DELIVERY chưa thu: phiên nêu số tiền cần thu trước bàn giao — chỉ cảnh báo, vẫn thao tác được", async () => {
    renderCartonCheckStation({
      session: startedSession({ paymentDue: { amount: 1500000, currency: "VND" } }),
    });
    expect(await screen.findByText(L.notice.paymentTitle)).toBeInTheDocument();
    expect(screen.getByText(/1\.500\.000/)).toBeInTheDocument();
    expect(screen.getByLabelText(L.tryScan.label)).toBeInTheDocument();
  });

  it("dải 'phải thu trước khi giao' nói Kế toán lập phiếu thu và có link 'Xem đợt thanh toán' khi xem được đợt (S15-3)", async () => {
    renderCartonCheckStation({
      identity: {
        permissions: [
          ...IDENTITIES.warehouseStaff.permissions,
          PAYMENT_INSTALLMENT_PERMISSIONS.read,
        ],
      },
      session: startedSession({ paymentDue: { amount: 1500000, currency: "VND" } }),
    });
    expect(await screen.findByText(/Kế toán lập phiếu thu/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: L.notice.paymentLink })).toHaveAttribute(
      "href",
      expect.stringMatching(/^\/admin\/payment\/installments\/orders\//),
    );
  });

  it("không xem được đợt thanh toán → không link, vẫn có câu nói ai xử lý", async () => {
    renderCartonCheckStation({
      session: startedSession({ paymentDue: { amount: 1500000, currency: "VND" } }),
    });
    expect(await screen.findByText(/Kế toán lập phiếu thu/)).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: L.notice.paymentLink })).toBeNull();
  });

  it("điều phối đơn không có packages:VIEW_PAGE → bị chặn ở cổng route", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    renderCartonCheckStation({ identity: IDENTITIES.orderCoordinator });
    expect(await screen.findByText(UI_LABELS.loadError.forbiddenTitle)).toBeInTheDocument();
  });
});

describe("WF04 G8 — thùng bị loại vì Sale đóng phần còn lại (BE RemovalReason.REMAINDER_CLOSED)", () => {
  it("hiện lý do tiếng Việt 'Sale đã đóng phần còn lại', không có thao tác", async () => {
    renderCartonCheckStation({
      session: startedSession({
        cartons: [apiCarton({ status: "REMOVED", removalReason: "REMAINDER_CLOSED" })],
      }),
    });
    const row = await waitForRow("LPN000001");
    expect(within(row).getByText(L.cartons.removedRemainderClosed)).toBeInTheDocument();
    expect(within(row).queryByText("REMAINDER_CLOSED")).toBeNull();
    expect(within(row).queryByRole("button")).toBeNull();
  });
});

describe("WF04 G1 — In lại nhãn LPN ở trạm kiểm (docs 08 §6 'Nhãn LPN rách', 03 §4.1 bước 4)", () => {
  const lpnPrinter = {
    permissions: [...IDENTITIES.warehouseStaff.permissions, STOCK_PACKAGE_PERMISSIONS.create],
  };

  it("thùng chưa quét được vì nhãn LPN rách: bấm 'In lại nhãn LPN' → mở hộp thoại in nhãn thùng của đúng LPN", async () => {
    const user = userEvent.setup();
    const slot = vi.fn(({ lpn }: { lpn: string }) => <p>{`in nhãn ${lpn}`}</p>);
    renderCartonCheckStation({
      identity: lpnPrinter,
      session: startedSession(),
      lpnLabelSlot: slot,
    });
    const row = await waitForRow("LPN000001");

    await clickRowAction(user, L.action.reprintLpn, row);

    expect(await screen.findByText("in nhãn LPN000001")).toBeInTheDocument();
    expect(slot).toHaveBeenLastCalledWith(expect.objectContaining({ lpn: "LPN000001" }));
  });

  it("thiếu inventory-stock-packages:CREATE, hoặc màn không có hộp thoại in nhãn thùng: không có thao tác", async () => {
    const user = userEvent.setup();
    renderCartonCheckStation({ session: startedSession(), lpnLabelSlot: () => null });
    await waitForRow("LPN000001");
    expect(await rowActionNames(user, "LPN000001")).not.toContain(L.action.reprintLpn);
  });

  it("có quyền nhưng không có khe hộp thoại: không có thao tác", async () => {
    const user = userEvent.setup();
    renderCartonCheckStation({ identity: lpnPrinter, session: startedSession() });
    await waitForRow("LPN000001");
    expect(await rowActionNames(user, "LPN000001")).not.toContain(L.action.reprintLpn);
  });
});

/** Chờ thùng hiện trong bảng (phiên tải xong) rồi trả hàng của nó. */
async function waitForRow(lpn: string): Promise<HTMLElement> {
  await screen.findByText(lpn);
  return rowOf(lpn);
}

/** Tên các thao tác trong menu "⋯" của dòng thùng (rỗng khi dòng không có thao tác nào, tức không có nút "⋯"). */
async function rowActionNames(user: ReturnType<typeof userEvent.setup>, lpn: string) {
  const trigger = within(rowOf(lpn)).queryByRole("button", { name: /^Thao tác/ });
  if (!trigger) return [];
  const menu = await openRowMenu(user, rowOf(lpn));
  const names = within(menu)
    .getAllByRole("button")
    .map((item) => item.textContent ?? "");
  await user.keyboard("{Escape}");
  return names;
}

describe("CartonCheckStation — phiên của kho khác mở trong tab (spec §2)", () => {
  it("không hiện trạm dưới kho sai", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    renderCartonCheckStation({ session: { ...apiSession(), warehouseId: "wh-khac" } });
    await waitFor(() => expect(replaceSpy).toHaveBeenCalledWith("/admin/warehouse-map"));
    expect(screen.queryByRole("button", { name: L.action.start })).toBeNull();
  });
});

describe("CartonCheckStation — đơn đang treo (WF4-K2)", () => {
  const heldSession = (holdReason: string) =>
    startedSession({
      holdReason,
      printSet: PRINT_SET,
      cartons: [
        printedCarton(),
        apiCarton({ packageId: "p-2", packageNo: 2, lpn: "LPN000002", orderLineId: LINE_A_ID }),
      ],
    });

  it("banner 'Đơn treo – lý do – chờ Sale gỡ treo'; vẫn Thử quét được; Đã kiểm thùng bị tắt, nói lý do", async () => {
    renderCartonCheckStation({ session: heldSession("ADDRESS") });
    expect(
      await screen.findByText(L.hold.banner("Sai địa chỉ / bên vận chuyển không giao tới")),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(L.tryScan.label)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: L.action.complete })).toBeDisabled();
    expect(screen.getAllByText(/chờ Sale gỡ treo/).length).toBeGreaterThan(0);
  });

  it("đơn không treo: không có banner, Đã kiểm thùng bật (khi đã in đủ)", async () => {
    renderCartonCheckStation({ session: allPrintedSession() });
    expect(await screen.findByRole("button", { name: L.action.complete })).toBeEnabled();
    expect(screen.queryByText(/chờ Sale gỡ treo/)).toBeNull();
  });
});

describe("Bảng thùng của đơn — gọn, không cắt cột, một nút chính (S15-1)", () => {
  it("chưa có kích thước / khối lượng / lô giao → ẩn các cột đó; mã không bẻ dòng", async () => {
    renderCartonCheckStation({ session: startedSession() });
    const row = await waitForRow("LPN000001");
    expect(screen.queryByRole("columnheader", { name: L.cartons.colSize })).toBeNull();
    expect(screen.queryByRole("columnheader", { name: L.cartons.colWeight })).toBeNull();
    expect(screen.queryByRole("columnheader", { name: L.cartons.colShipment })).toBeNull();
    expect(screen.getByRole("columnheader", { name: L.cartons.colActions })).toBeInTheDocument();
    expect(within(row).getByText("LPN000001").closest("td")).toHaveClass("whitespace-nowrap");
  });

  it("đã dán nhãn (có kích thước, khối lượng) → hiện các cột; tiêu đề không xuống dòng", async () => {
    renderCartonCheckStation({ session: allLabeledSession() });
    await waitForRow("LPN000001");
    const size = screen.getByRole("columnheader", { name: L.cartons.colSize });
    expect(size).toHaveClass("whitespace-nowrap");
    expect(screen.getByRole("columnheader", { name: L.cartons.colWeight })).toBeInTheDocument();
  });

  it("thùng đã dán nhãn: mọi thao tác (In nhãn, In lại nhãn, Loại thùng) gom trong một menu '⋯'; Loại thùng chữ đỏ ở cuối", async () => {
    const user = userEvent.setup();
    renderCartonCheckStation({ session: allLabeledSession() });
    const row = await waitForRow("LPN000001");
    // Không còn nút rời trong ô (backoffice-erp-ui A6): chỉ có nút "⋯" của thùng
    expect(within(row).getAllByRole("button")).toHaveLength(1);
    expect(
      within(row).getByRole("button", { name: L.action.more("LPN000001") }),
    ).toBeInTheDocument();
    const names = await rowActionNames(user, "LPN000001");
    expect(names).toEqual([L.action.print, L.action.reprint, L.action.remove]);
    const menu = await openRowMenu(user, row);
    expect(within(menu).getByText(L.action.remove)).toHaveClass("text-danger");
  });

  it("cột Thao tác ghim mép phải khung cuộn, chỉ rộng bằng một nút nên không che cột Trạng thái", async () => {
    renderCartonCheckStation({ session: allLabeledSession() });
    const row = await waitForRow("LPN000001");
    expect(screen.getByRole("columnheader", { name: L.cartons.colActions })).toHaveClass(
      "sticky",
      "right-0",
    );
    expect(
      within(row)
        .getByRole("button", { name: L.action.more("LPN000001") })
        .closest("td"),
    ).toHaveClass("sticky", "right-0");
    // Còn đúng một nút ở cột ghim: không có cụm nút ngang che các cột phía trước
    expect(within(row).getAllByRole("button")).toHaveLength(1);
  });

  it("nút '⋯' của dòng 44px khi màn cảm ứng (máy tính bảng ở kho)", async () => {
    renderCartonCheckStation({ session: allLabeledSession() });
    const row = await waitForRow("LPN000001");
    expect(within(row).getByRole("button", { name: L.action.more("LPN000001") })).toHaveClass(
      "pointer-coarse:size-11",
    );
  });
});
