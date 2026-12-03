import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  CARTON_CHECK_ERROR_MESSAGES,
  CARTON_LABEL_SCAN_DETAIL_MESSAGES,
  CARTON_LABEL_SCAN_ERROR_MESSAGES,
  LOAD_PLAN_PERMISSIONS,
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
  allLabeledSession,
  apiCarton,
  apiSession,
  checkedCarton,
  labeledCarton,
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
const CHECKS = `${CARTON_CHECK_PATH}/carton-checks`;
const LABELS = `${CARTON_CHECK_PATH}/carton-labels`;
const LABEL_SCANS = `${CARTON_CHECK_PATH}/carton-label-scans`;
const PDF = `${CARTON_CHECK_PATH}/shipping-labels`;
const COMPLETION = `${CARTON_CHECK_PATH}/packing-completion`;
const cartonPath = (lpn: string, action: string) => `${CARTON_CHECK_PATH}/cartons/${lpn}/${action}`;

beforeEach(() => {
  // jsdom không có blob URL — hộp thoại PDF cần để xem trước / tải xuống
  URL.createObjectURL = vi.fn(() => "blob:carton-labels");
  URL.revokeObjectURL = vi.fn();
});

afterEach(() => {
  vi.restoreAllMocks();
  sessionStorage.clear();
});

const rowOf = (lpn: string) => screen.getByText(lpn).closest("tr") as HTMLElement;
const pdfBlob = () => new Blob(["%PDF-1.4"], { type: "application/pdf" });

/** Phiên với thùng đầu đổi sang `patch`; thùng thứ hai giữ nguyên. */
function withFirst(
  session: CartonCheckSessionDto,
  patch: Partial<CartonCheckSessionDto["cartons"][number]>,
): CartonCheckSessionDto {
  const [first, ...rest] = session.cartons;
  return { ...session, cartons: [{ ...(first ?? apiCarton()), ...patch }, ...rest] };
}

describe("CartonCheckStation — phiên chưa bắt đầu (Pending)", () => {
  it("hiện dòng hàng, thùng To Check, hướng dẫn bắt đầu; chưa có ô quét / hoàn tất", async () => {
    renderCartonCheckStation();
    expect(await screen.findByText(L.notice.pendingStart)).toBeInTheDocument();
    expect(screen.getByText("LPN000001")).toBeInTheDocument();
    expect(within(rowOf("LPN000001")).getByText(L.cartons.phase.toCheck)).toBeInTheDocument();
    expect(screen.queryByLabelText(L.pair.lpnLabel)).toBeNull();
    expect(screen.queryByRole("button", { name: L.action.complete })).toBeNull();
    expect(screen.getByRole("button", { name: L.action.start })).toBeEnabled();
  });

  it("số lô nằm dưới SKU trong cùng một ô (bảng không có cột Lô riêng)", async () => {
    renderCartonCheckStation({
      session: withFirst(apiSession(), { lotNumber: "PRD-20261126-0005" }),
    });
    expect(await screen.findByText(L.cartons.lotLine("PRD-20261126-0005"))).toBeInTheDocument();
    expect(screen.queryByRole("columnheader", { name: "Lô" })).toBeNull();
  });

  it("lối sang màn lấy hàng của task ở lại trong kho của tab", async () => {
    renderCartonCheckStation();
    expect(
      await screen.findByRole("link", {
        name: new RegExp(UI_LABELS.fulfillment.action.openPicking),
      }),
    ).toHaveAttribute("href", expect.stringMatching(/^\/admin\/warehouse-map\/HCM\/picking\//));
  });

  it("Bắt đầu kiểm thùng → packing-start, rồi carton-labels (không body), rồi PDF nhãn cả phiên; hiện hai ô quét và nút hoàn tất", async () => {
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
        [PDF]: pdfBlob,
      }),
    });
    await user.click(await screen.findByRole("button", { name: L.action.start }));
    expect(await screen.findByLabelText(L.pair.lpnLabel)).toBeInTheDocument();
    expect(screen.getByLabelText(L.pair.labelLabel)).toBeDisabled();
    expect(post).toHaveBeenCalledWith(START);
    expect(await screen.findByTitle(L.labels.preview)).toHaveAttribute("src", "blob:carton-labels");
    expect(post).toHaveBeenCalledWith(LABELS, undefined);
    expect(post).toHaveBeenCalledWith(PDF, undefined, {
      responseType: "blob",
      headers: { Accept: "application/pdf, application/json" },
    });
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

describe("CartonCheckStation — kiểm thùng một bước: quét LPN + quét nhãn (SPEC 02/12 §1.1)", () => {
  /** Phiên có hai thùng đã được phát nhãn v1 (mã `…-C1-V1`, `…-C2-V1`). */
  const labelled = () =>
    startedSession({
      cartons: [
        checkedCarton({ labelVersion: 1, labelBarcode: "SO-20261010-000431-C1-V1" }),
        apiCarton({
          packageNo: 2,
          lpn: "LPN000002",
          labelVersion: 1,
          labelCode: "SO-20261010-000431-C2",
          labelBarcode: "SO-20261010-000431-C2-V1",
        }),
      ],
    });
  const verify = (state: { session: CartonCheckSessionDto }, lpn: string) => {
    state.session = {
      ...state.session,
      cartons: state.session.cartons.map((c) =>
        c.lpn === lpn ? labeledCarton({ ...c, status: "LABELED", labelVerified: true }) : c,
      ),
    };
    return state.session;
  };

  it("bố cục giống màn lấy hàng: ô quét nằm cột phải (dính) phía trên thẻ trạng thái, không nằm cột trái", async () => {
    renderCartonCheckStation({ session: labelled() });
    const input = await screen.findByLabelText(L.pair.lpnLabel);
    const column = input.closest("div.xl\\:sticky");
    expect(column).not.toBeNull();
    expect(column).toHaveClass("order-first", "xl:top-0", "xl:self-start");
    const finish = await screen.findByRole("button", { name: /hoàn tất kiểm thùng/i });
    expect(column).toContainElement(finish);
    expect(input.compareDocumentPosition(finish) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("nút xác nhận cạnh ô: 'Xác nhận LPN' chỉ khi ô trên mở, 'Xác nhận nhãn' chỉ khi ô dưới mở; bấm nút gửi như Enter", async () => {
    const user = userEvent.setup();
    const { post } = renderCartonCheckStation({
      session: labelled(),
      post: (state) => ({
        [CHECKS]: () => state.session,
        [LABEL_SCANS]: () => verify(state, "LPN000001"),
      }),
    });
    const lpnInput = await screen.findByLabelText(L.pair.lpnLabel);
    expect(screen.getByRole("button", { name: L.pair.lpnConfirm })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: L.pair.labelConfirm })).not.toBeInTheDocument();
    await user.type(lpnInput, "LPN000001");
    await user.click(screen.getByRole("button", { name: L.pair.lpnConfirm }));
    expect(post).toHaveBeenCalledWith(CHECKS, { lpn: "LPN000001" });
    await waitFor(() => expect(screen.getByLabelText(L.pair.labelLabel)).toBeEnabled());
    expect(screen.queryByRole("button", { name: L.pair.lpnConfirm })).not.toBeInTheDocument();
    await user.type(screen.getByLabelText(L.pair.labelLabel), "SO-20261010-000431-C1-V1");
    await user.click(screen.getByRole("button", { name: L.pair.labelConfirm }));
    expect((await screen.findAllByText(L.pair.done("LPN000001"))).length).toBeGreaterThan(0);
    expect(post).toHaveBeenCalledWith(
      LABEL_SCANS,
      { lpn: "LPN000001", labelCode: "SO-20261010-000431-C1-V1" },
      expect.anything(),
    );
  });

  it("ô dưới khoá tới khi ô trên đạt; quét LPN → POST carton-checks {lpn}; quét nhãn → POST carton-label-scans {lpn, labelCode}, hai ô xoá, báo 'đã kiểm xong' dưới ô trên", async () => {
    const user = userEvent.setup();
    const { post } = renderCartonCheckStation({
      session: labelled(),
      post: (state) => ({
        [CHECKS]: () => state.session,
        [LABEL_SCANS]: () => verify(state, "LPN000001"),
      }),
    });
    const lower = await screen.findByLabelText(L.pair.labelLabel);
    expect(lower).toBeDisabled();
    await user.type(await screen.findByLabelText(L.pair.lpnLabel), "LPN000001{Enter}");
    expect(post).toHaveBeenCalledWith(CHECKS, { lpn: "LPN000001" });
    await waitFor(() => expect(screen.getByLabelText(L.pair.labelLabel)).toBeEnabled());
    await user.type(screen.getByLabelText(L.pair.labelLabel), "SO-20261010-000431-C1-V1{Enter}");
    expect((await screen.findAllByText(L.pair.done("LPN000001"))).length).toBeGreaterThan(0);
    expect(post).toHaveBeenCalledWith(
      LABEL_SCANS,
      { lpn: "LPN000001", labelCode: "SO-20261010-000431-C1-V1" },
      expect.objectContaining({
        headers: expect.objectContaining({ "Idempotency-Key": expect.any(String) }),
      }),
    );
    expect(within(rowOf("LPN000001")).getByText(L.cartons.phase.checked)).toBeInTheDocument();
    expect(screen.getByLabelText(L.pair.lpnLabel)).toBeEnabled();
    expect(screen.getByLabelText(L.pair.labelLabel)).toBeDisabled();
  });

  it("nhãn của thùng khác → câu 'Nhãn này của thùng …' ngay dưới ô dưới, không toast; ô dưới vẫn mở", async () => {
    const user = userEvent.setup();
    const toastError = vi.spyOn(toast, "error").mockImplementation(() => "");
    renderCartonCheckStation({
      session: labelled(),
      post: (state) => ({
        [CHECKS]: () => state.session,
        [LABEL_SCANS]: () => {
          throw new ApiError(
            409,
            "LABEL_NOT_FOR_CARTON",
            "x",
            undefined,
            undefined,
            undefined,
            undefined,
            {
              lpn: "LPN000002",
            },
          );
        },
      }),
    });
    await user.type(await screen.findByLabelText(L.pair.lpnLabel), "LPN000001{Enter}");
    await waitFor(() => expect(screen.getByLabelText(L.pair.labelLabel)).toBeEnabled());
    await user.type(screen.getByLabelText(L.pair.labelLabel), "SO-20261010-000431-C2-V1{Enter}");
    expect(
      (
        await screen.findAllByText(
          CARTON_LABEL_SCAN_DETAIL_MESSAGES.LABEL_NOT_FOR_CARTON.withLpn("LPN000002"),
        )
      ).length,
    ).toBeGreaterThan(0);
    expect(toastError).not.toHaveBeenCalled();
  });

  it("mã LPN ở ô dưới → 'Đây là mã LPN…'; mã nhãn ở ô trên → 'Đây là nhãn vận chuyển…'", async () => {
    const user = userEvent.setup();
    renderCartonCheckStation({
      session: labelled(),
      post: (state) => ({
        [CHECKS]: (_params, body) => {
          if ((body as { lpn: string }).lpn.includes("-C")) {
            throw new ApiError(409, "LABEL_SCANNED_AS_LPN", "x");
          }
          return state.session;
        },
        [LABEL_SCANS]: () => {
          throw new ApiError(409, "LPN_SCANNED_AS_LABEL", "x");
        },
      }),
    });
    await user.type(
      await screen.findByLabelText(L.pair.lpnLabel),
      "SO-20261010-000431-C1-V1{Enter}",
    );
    expect(
      (
        await screen.findAllByText(
          new RegExp(CARTON_LABEL_SCAN_ERROR_MESSAGES.LABEL_SCANNED_AS_LPN),
        )
      ).length,
    ).toBeGreaterThan(0);
    await user.type(screen.getByLabelText(L.pair.lpnLabel), "LPN000001{Enter}");
    await waitFor(() => expect(screen.getByLabelText(L.pair.labelLabel)).toBeEnabled());
    await user.type(screen.getByLabelText(L.pair.labelLabel), "LPN000001{Enter}");
    expect(
      (await screen.findAllByText(CARTON_LABEL_SCAN_ERROR_MESSAGES.LPN_SCANNED_AS_LABEL)).length,
    ).toBeGreaterThan(0);
  });

  it("nhãn cũ → 'Nhãn cũ (v1). Dùng nhãn mới v2, bóc nhãn cũ.'", async () => {
    const user = userEvent.setup();
    renderCartonCheckStation({
      session: labelled(),
      post: (state) => ({
        [CHECKS]: () => state.session,
        [LABEL_SCANS]: () => {
          throw new ApiError(409, "LABEL_VOIDED", "x", undefined, undefined, undefined, undefined, {
            currentVersion: 2,
          });
        },
      }),
    });
    await user.type(await screen.findByLabelText(L.pair.lpnLabel), "LPN000001{Enter}");
    await waitFor(() => expect(screen.getByLabelText(L.pair.labelLabel)).toBeEnabled());
    await user.type(screen.getByLabelText(L.pair.labelLabel), "SO-20261010-000431-C1-V1{Enter}");
    expect(
      (
        await screen.findAllByText(
          CARTON_LABEL_SCAN_DETAIL_MESSAGES.LABEL_VOIDED.withVersions("1", "2"),
        )
      ).length,
    ).toBeGreaterThan(0);
  });

  it("LPN lạ / của đơn khác → câu tiếng Việt từ mã CARTON_NOT_IN_TASK dưới ô trên; ô dưới vẫn khoá", async () => {
    const user = userEvent.setup();
    renderCartonCheckStation({
      session: labelled(),
      post: () => ({
        [CHECKS]: () => {
          throw new ApiError(409, "CARTON_NOT_IN_TASK", "was not picked");
        },
      }),
    });
    await user.type(await screen.findByLabelText(L.pair.lpnLabel), "LPN-LA{Enter}");
    expect(
      (await screen.findAllByText(`LPN-LA — ${CARTON_CHECK_ERROR_MESSAGES.CARTON_NOT_IN_TASK}`))
        .length,
    ).toBeGreaterThan(0);
    expect(screen.getByLabelText(L.pair.labelLabel)).toBeDisabled();
  });

  it("ô quét trống → nhắc nhập LPN, không gọi BE", async () => {
    const user = userEvent.setup();
    const { post } = renderCartonCheckStation({ session: startedSession() });
    await user.type(await screen.findByLabelText(L.pair.lpnLabel), "   {Enter}");
    expect(post).not.toHaveBeenCalled();
  });

  it("nút 'Quét lại LPN' mở lại ô trên để đổi thùng", async () => {
    const user = userEvent.setup();
    renderCartonCheckStation({
      session: labelled(),
      post: (state) => ({ [CHECKS]: () => state.session }),
    });
    await user.type(await screen.findByLabelText(L.pair.lpnLabel), "LPN000001{Enter}");
    await user.click(await screen.findByRole("button", { name: new RegExp(L.pair.rescanLpn) }));
    expect(screen.getByLabelText(L.pair.lpnLabel)).toBeEnabled();
    expect(screen.getByLabelText(L.pair.labelLabel)).toBeDisabled();
  });
});

describe("CartonCheckStation — in nhãn (SPEC 02/12 §1.1, §1.4)", () => {
  it("thùng nhận thêm sau lúc bắt đầu: nút 'In nhãn thùng mới (n)' → carton-labels rồi PDF của đúng thùng mới", async () => {
    const user = userEvent.setup();
    const { post } = renderCartonCheckStation({
      session: startedSession({
        labelsToPrint: 1,
        cartons: [labeledCarton(), apiCarton({ packageNo: 2, lpn: "LPN000002" })],
      }),
      post: (state) => ({
        [LABELS]: () => {
          state.session = { ...state.session, labelsToPrint: 0 };
          return state.session;
        },
        [PDF]: pdfBlob,
      }),
    });
    await user.click(await screen.findByRole("button", { name: L.action.printNew(1) }));
    expect(await screen.findByTitle(L.labels.preview)).toBeInTheDocument();
    expect(post).toHaveBeenCalledWith(LABELS, undefined);
    expect(post).toHaveBeenCalledWith(
      PDF,
      { lpns: ["LPN000002"] },
      { responseType: "blob", headers: { Accept: "application/pdf, application/json" } },
    );
  });

  it("đơn treo: chưa in được nhãn — nút 'In nhãn thùng mới' tắt, nói 'Đơn đang tạm giữ (…). Chờ Sale gỡ rồi in nhãn.', ô dưới khoá", async () => {
    renderCartonCheckStation({
      session: startedSession({
        holdReason: "ADDRESS",
        labelsToPrint: 2,
      }),
    });
    expect(await screen.findByRole("button", { name: L.action.printNew(2) })).toBeDisabled();
    const reason = "Sai địa chỉ / hãng vận chuyển không giao tới";
    expect((await screen.findAllByText(L.hold.printBlocked(reason))).length).toBeGreaterThan(0);
    expect(screen.getAllByText(L.pair.heldLocked(reason)).length).toBeGreaterThan(0);
    expect(screen.getByLabelText(L.pair.labelLabel)).toBeDisabled();
  });

  it("'In toàn bộ' tạo phiếu cả phiên (LPN | mã nhãn) — GET packing-sheet", async () => {
    const user = userEvent.setup();
    const { get } = renderCartonCheckStation({ session: allLabeledSession() });
    await user.click(await screen.findByRole("button", { name: L.sheet.action }));
    await waitFor(() =>
      expect(get).toHaveBeenCalledWith(
        expect.stringContaining("/packing-sheet"),
        expect.objectContaining({ responseType: "blob" }),
      ),
    );
  });

  it("thùng chưa quét nhãn mới sau khi in lại hiện 'Đã in lại — quét lại nhãn'", async () => {
    renderCartonCheckStation({
      session: startedSession({
        cartons: [labeledCarton({ labelVersion: 2, labelVerified: false })],
      }),
    });
    expect(
      within(await waitForRow("LPN000001")).getByText(L.cartons.phase.reprinted),
    ).toBeInTheDocument();
  });
});

describe("CartonCheckStation — PDF nhãn và in lại (docs 08 §4.3)", () => {
  it("In nhãn các thùng đã dán: PDF không chọn thùng; tạo file khi bấm 'Tạo file nhãn'", async () => {
    const user = userEvent.setup();
    const { post } = renderCartonCheckStation({
      session: allLabeledSession(),
      post: () => ({ [PDF]: pdfBlob }),
    });
    await user.click(await screen.findByRole("button", { name: new RegExp(L.action.printAll) }));
    expect(screen.getByText(L.labels.descriptionAll)).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: L.labels.generate }));
    expect(await screen.findByTitle(L.labels.preview)).toBeInTheDocument();
    expect(post.mock.calls[0]?.[1]).toBeUndefined();
  });

  it("PDF lỗi (409 LABEL_NOT_PRINTED) → báo trong hộp thoại, không có xem trước", async () => {
    const user = userEvent.setup();
    renderCartonCheckStation({
      session: allLabeledSession(),
      post: () => ({
        [PDF]: () => {
          throw new ApiError(409, "LABEL_NOT_PRINTED", "x");
        },
      }),
    });
    await user.click(await screen.findByRole("button", { name: new RegExp(L.action.printAll) }));
    await user.click(screen.getByRole("button", { name: L.labels.generate }));
    expect(
      await screen.findByText(CARTON_LABEL_SCAN_ERROR_MESSAGES.LABEL_NOT_PRINTED),
    ).toBeInTheDocument();
    expect(screen.queryByTitle(L.labels.preview)).toBeNull();
  });

  it("In lại nhãn: xác nhận → POST label-reprint?fromVersion=<đang dán>, rồi mở PDF; nhãn cũ vô hiệu", async () => {
    const user = userEvent.setup();
    const { post } = renderCartonCheckStation({
      session: allLabeledSession(),
      post: (state) => ({
        [cartonPath("LPN000001", "label-reprint")]: () => {
          state.session = withFirst(state.session, { labelVersion: 2 });
          return state.session;
        },
        [PDF]: pdfBlob,
      }),
    });
    // Mọi thao tác của thùng nằm trong menu "⋯" của dòng
    await clickRowAction(user, L.action.reprint, await waitForRow("LPN000001"));
    expect(screen.getByText(L.reprint.description(1))).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: L.reprint.submit }));
    expect(await screen.findByTitle(L.labels.preview)).toBeInTheDocument();
    expect(post).toHaveBeenCalledWith(cartonPath("LPN000001", "label-reprint"), undefined, {
      params: { fromVersion: 1, reason: undefined },
    });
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
      session: allLabeledSession(),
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
            cartons: state.session.cartons.map((c) => ({ ...c, shipmentId: "s-1" })),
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
    expect(screen.getByRole("link", { name: L.complete.planLoad })).toHaveAttribute(
      "href",
      "/admin/load-plans/create?warehouse=wh-hcm-0001&shipment=s-1",
    );
  });

  it("còn thùng chưa dán nhãn → hộp thoại báo rõ và khoá nút hoàn tất (BE PACKING_INCOMPLETE)", async () => {
    const user = userEvent.setup();
    renderCartonCheckStation({
      session: startedSession({
        cartons: [labeledCarton(), checkedCarton({ packageNo: 2, lpn: "LPN000002" })],
      }),
    });
    await user.click(await screen.findByRole("button", { name: L.action.complete }));
    expect(screen.getByText(L.complete.pendingTitle)).toBeInTheDocument();
    expect(screen.getByText(L.complete.pendingDescription("LPN000002"))).toBeInTheDocument();
    expect(screen.getByRole("button", { name: L.complete.submitPartial })).toBeDisabled();
  });

  it("chưa có thùng nào dán nhãn → báo chưa có gì để giao (BE PACK_NOTHING_TO_SHIP)", async () => {
    const user = userEvent.setup();
    renderCartonCheckStation({ session: startedSession({ cartons: [] }) });
    await user.click(await screen.findByRole("button", { name: L.action.complete }));
    expect(screen.getByText(L.complete.nothingTitle)).toBeInTheDocument();
  });

  it("thiếu thùng (đã loại): mặc định giao một phần, bắt buộc ghi chú; gửi partial + note", async () => {
    const user = userEvent.setup();
    const base = allLabeledSession();
    const issued = stubUuids();
    const { post } = renderCartonCheckStation({
      session: {
        ...base,
        lines: base.lines.map((line) =>
          line.orderLineId === LINE_A_ID
            ? { ...line, labeledCartons: 0, removedCartons: 1, labeledUnits: 0, missingUnits: 10 }
            : line,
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
    const base = allLabeledSession();
    renderCartonCheckStation({
      session: {
        ...base,
        lines: base.lines.map((line) => ({ ...line, labeledUnits: 0, missingUnits: 10 })),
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
      session: allLabeledSession(),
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
  it("người khác bắt đầu phiên: NV kho chỉ xem — không ô quét, không hoàn tất, không dán nhãn / loại thùng", async () => {
    renderCartonCheckStation({
      session: startedSession({
        cartons: [checkedCarton(), apiCarton({ packageNo: 2, lpn: "LPN000002" })],
      }),
      userId: OTHER_STARTER_ID,
    });
    expect(await screen.findByText(L.notice.takenTitle("Hoàng Anh Tuấn"))).toBeInTheDocument();
    expect(screen.queryByLabelText(L.pair.lpnLabel)).toBeNull();
    expect(screen.queryByRole("button", { name: L.action.complete })).toBeNull();
    // Người khác đang làm: dòng thùng không có menu thao tác nào
    expect(screen.queryByRole("button", { name: /^Thao tác — thùng/ })).toBeNull();
    expect(screen.queryByRole("button", { name: L.action.start })).toBeNull();
  });

  it("quản lý kho (packing:APPROVE) làm thay được: có ô quét + nút hoàn tất, kèm thông báo làm hộ", async () => {
    renderCartonCheckStation({
      identity: IDENTITIES.warehouseManager,
      session: startedSession(),
      userId: OTHER_STARTER_ID,
    });
    expect(await screen.findByLabelText(L.pair.lpnLabel)).toBeInTheDocument();
    expect(screen.getByText(L.notice.managerTitle("Hoàng Anh Tuấn"))).toBeInTheDocument();
    expect(screen.getByRole("button", { name: L.action.complete })).toBeInTheDocument();
  });

  it("chỉ có quyền xem (packages:READ, không packing:UPDATE): không bắt đầu, không quét; báo chỉ xem", async () => {
    renderCartonCheckStation({
      identity: {
        permissions: ["fulfillment-packages:VIEW_PAGE", "fulfillment-packages:READ"],
      },
      session: apiSession(),
    });
    expect(await screen.findByText(L.notice.viewOnly)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: L.action.start })).toBeNull();
    expect(screen.queryByRole("button", { name: L.action.print })).toBeNull();
  });

  it("phiên Completed: không còn thao tác kiểm; vẫn in lại / in nhãn thùng đã dán", async () => {
    const user = userEvent.setup();
    renderCartonCheckStation({
      session: {
        ...allLabeledSession(),
        status: "COMPLETED",
        completedAt: "2026-10-10T05:00:00Z",
      },
    });
    expect(await screen.findByText(L.notice.readOnlyDone)).toBeInTheDocument();
    expect(screen.queryByLabelText(L.pair.lpnLabel)).toBeNull();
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
    expect(screen.getByLabelText(L.pair.lpnLabel)).toBeInTheDocument();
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
      cartons: [
        checkedCarton(),
        apiCarton({ packageId: "p-2", packageNo: 2, lpn: "LPN000002", orderLineId: LINE_A_ID }),
      ],
    });

  it("banner 'Đơn treo – lý do – chờ Sale gỡ treo'; vẫn quét LPN được; ô quét nhãn và hoàn tất bị tắt, nói lý do", async () => {
    renderCartonCheckStation({ session: heldSession("ADDRESS") });
    expect(
      await screen.findByText(L.hold.banner("Sai địa chỉ / hãng vận chuyển không giao tới")),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(L.pair.lpnLabel)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: L.action.complete })).toBeDisabled();
    // Ô quét nhãn khoá (SPEC §1.4); câu nói rõ vì sao
    expect(screen.getByLabelText(L.pair.labelLabel)).toBeDisabled();
    expect(screen.getAllByText(/chờ Sale gỡ treo/).length).toBeGreaterThan(0);
  });

  it("đơn không treo: không có banner, hoàn tất bật", async () => {
    renderCartonCheckStation({ session: startedSession() });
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
