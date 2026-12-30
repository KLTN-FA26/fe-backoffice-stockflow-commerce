/**
 * Panel "Lịch giao" trên chi tiết đơn (docs 17 §4.5, §5.5, BR-28): hiển thị đợt giao + cửa sổ hiệu lực + thùng theo SKU +
 * lịch sử dời; action-gating "Dời hạn giao" theo trạng thái đợt + mã quyền BE (`sales-order-delivery-batches:READ` / `sales-contracts:UPDATE`);
 * form dời kiểm BR-28 trước khi gửi; lý do BE từ chối bằng tiếng Việt.
 */
import { cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ORDER_PERMISSIONS, SALES_CONTRACT_PERMISSIONS } from "@/constants";
import { PAYMENT_INSTALLMENT_PERMISSIONS } from "@/constants/payment";
import { api } from "@/lib/api/client";
import { storageClient } from "@/lib/api/direct-upload";
import { ApiError } from "@/lib/api/error";
import { toast } from "@/components/shared/Toast";
import { openDatePicker, pickDate } from "@/test/date-picker";

import { formatWindowRange } from "../../delivery-window-rules";
import { apiOrder } from "../../__fixtures__/order";
import { pickOrderSelectOption } from "../../__fixtures__/render";
import {
  BATCH_1,
  BATCH_2,
  CONSENT_MESSAGE,
  SCHEDULE_PATH,
  WF4_PERMISSION_SETS,
  apiBatch,
  apiSchedule,
  callsTo,
  inDays,
  renderWf4Detail,
} from "../../__fixtures__/wf4";

import type { PermissionCode } from "@/lib/auth";
import { openOrderDetailTabInFile } from "../../__fixtures__/render";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

afterEach(() => vi.restoreAllMocks());

const WINDOW_PATH = (batchId: string) => `${SCHEDULE_PATH}/${batchId}/window-change`;
const UPLOAD_ID = "u-1";
/** `api.post` answers the evidence upload slot as the BE does, and everything else with `result` (or throws it). */
function mockPost(result: unknown) {
  vi.spyOn(storageClient, "request").mockResolvedValue({ status: 200 });
  return vi.spyOn(api, "post").mockImplementation(async (url: string) => {
    if (url.endsWith("/evidence/uploads"))
      return {
        data: {
          uploadId: UPLOAD_ID,
          method: "PUT",
          url: `https://bucket.s3.amazonaws.com/incoming/${UPLOAD_ID}`,
          headers: { "Content-Type": "application/pdf" },
          expiresAt: "2026-11-12T10:15:00Z",
        },
      };
    if (result instanceof Error) throw result;
    return { data: result };
  });
}
/** Evidence as a file (the default kind): pick one and wait until it is uploaded. */
async function attachEvidence(user: ReturnType<typeof userEvent.setup>, dialog: HTMLElement) {
  await user.upload(
    within(dialog).getByLabelText("Tệp bằng chứng"),
    new File(["abc"], "xac-nhan.pdf", { type: "application/pdf" }),
  );
  await within(dialog).findByText(/Đã tải lên: xac-nhan\.pdf/);
}
const KEY = { headers: { "Idempotency-Key": expect.stringMatching(/^[0-9a-f-]{36}$/) } };
const apiError = (status: number, code: string) =>
  new ApiError(status, code, "English server message", undefined, "trace-1");

const TWO_BATCHES = () =>
  apiSchedule([
    apiBatch(),
    apiBatch({
      batchId: BATCH_2,
      seq: 2,
      contractWindowStart: inDays(30),
      contractWindowEnd: inDays(34),
      windowStart: inDays(30),
      windowEnd: inDays(34),
      state: "AWAITING_STOCK",
      releasedAt: undefined,
      lines: [{ orderLineId: "l-2", sku: "MUG-RED", cartons: 6, heldCartons: 2 }],
    }),
  ]);

async function renderSchedule(
  permissions: readonly PermissionCode[] = WF4_PERMISSION_SETS.sales,
  schedule: () => unknown = TWO_BATCHES,
) {
  const spy = await renderWf4Detail(permissions, { [SCHEDULE_PATH]: schedule });
  return { spy, user: userEvent.setup() };
}

const panel = async () => await screen.findByRole("region", { name: "Lịch giao" });

// Các khối được kiểm nằm ở tab "delivery" của trang chi tiết đơn (`OrderDetailTabs`)
openOrderDetailTabInFile("delivery");

describe("Lịch giao — hiển thị (docs 17 §5.5)", () => {
  it("đợt giao: cửa sổ hiệu lực, trạng thái hiển thị, đã release hay chưa, thùng theo SKU (đã giữ / cần)", async () => {
    await renderSchedule(WF4_PERMISSION_SETS.salesReadOnly);
    const card = await panel();
    expect(within(card).getByText(/^Hợp đồng/)).toHaveTextContent("Hợp đồng HD-0001");
    expect(within(card).getByText("Đợt 1")).toBeInTheDocument();
    expect(within(card).getByText("Đợt 2")).toBeInTheDocument();
    expect(within(card).getByText("Sẵn sàng")).toBeInTheDocument(); // Ready
    expect(within(card).getByText("Chờ hàng")).toBeInTheDocument(); // Awaiting Stock
    expect(within(card).getByText(formatWindowRange(inDays(10), inDays(14)))).toBeInTheDocument();
    expect(within(card).getByText(/^Lệnh xuất kho /)).toBeInTheDocument();
    expect(within(card).getByText("Chưa có lệnh xuất kho")).toBeInTheDocument();
    expect(within(card).getByText("TSHIRT-WHT-M")).toBeInTheDocument();
    expect(within(card).getByText("4/4 thùng đã giữ")).toBeInTheDocument();
    expect(within(card).getByText("MUG-RED")).toBeInTheDocument();
    expect(within(card).getByText("2/6 thùng đã giữ")).toBeInTheDocument();
  });

  it("đủ năm trạng thái hiển thị của docs §5.5 có nhãn Việt, không tooltip tiếng Anh", async () => {
    const states = [
      ["AWAITING_STOCK", "Chờ hàng"],
      ["READY", "Sẵn sàng"],
      ["IN_DELIVERY", "Đang giao"],
      ["DELIVERED", "Đã giao"],
      ["CLOSED", "Đã đóng"],
    ] as const;
    await renderSchedule(WF4_PERMISSION_SETS.salesReadOnly, () =>
      apiSchedule(
        states.map(([state], index) => apiBatch({ batchId: `b-${index}`, seq: index + 1, state })),
      ),
    );
    const card = await panel();
    for (const [, label] of states) {
      expect(within(card).getByText(label).closest("[title]")).toBeNull();
    }
  });

  it("đợt đã dời: chip 'Đã dời', cửa sổ hợp đồng, lịch sử (cũ → mới, lý do, ghi chú, bằng chứng tin nhắn, thời điểm)", async () => {
    await renderSchedule(WF4_PERMISSION_SETS.salesReadOnly, () =>
      apiSchedule([
        apiBatch({
          contractWindowStart: inDays(10),
          contractWindowEnd: inDays(14),
          windowStart: inDays(20),
          windowEnd: inDays(23),
          windowChanges: [
            {
              id: "w-1",
              oldStart: inDays(10),
              oldEnd: inDays(14),
              newStart: inDays(20),
              newEnd: inDays(23),
              reason: "SELLER_DELAY",
              note: "Xưởng in trễ một tuần",
              evidenceMessageId: CONSENT_MESSAGE,
              evidenceMessage: {
                kind: "TEXT",
                text: "Bên em đồng ý nhận đợt 2 muộn một tuần",
                sentAt: "2026-11-11T07:30:00Z",
                deleted: false,
              },
              changedBy: "5b1c0a52-9d3e-4a54-8f1f-0d6f7b8a9c01",
              changedByName: "Nguyễn Hải Yến",
              changedAt: "2026-11-11T08:00:00Z",
            },
            {
              id: "w-2",
              oldStart: inDays(5),
              oldEnd: inDays(6),
              newStart: inDays(10),
              newEnd: inDays(14),
              reason: "CUSTOMER_REQUEST",
              evidenceFileName: "xac-nhan.pdf",
              // BE chỉ có id (không có tên): không hiện gì thêm, tuyệt đối không hiện id thô
              changedBy: "7c2d1b63-0e4f-4b65-9a20-1e7a8c9b0d12",
            },
          ],
        }),
      ]),
    );
    const card = await panel();
    expect(within(card).getByText("Đã dời")).toBeInTheDocument();
    expect(within(card).getByText(formatWindowRange(inDays(20), inDays(23)))).toBeInTheDocument();
    expect(
      within(card).getByText(`Theo hợp đồng: ${formatWindowRange(inDays(10), inDays(14))}`),
    ).toBeInTheDocument();
    expect(within(card).getByText("Lịch sử dời hạn giao")).toBeInTheDocument();
    expect(
      within(card).getByText(
        `${formatWindowRange(inDays(10), inDays(14))} → ${formatWindowRange(inDays(20), inDays(23))}`,
      ),
    ).toBeInTheDocument();
    expect(within(card).getByText(/Bên bán giao trễ/)).toBeInTheDocument();
    expect(within(card).getByText("Xưởng in trễ một tuần")).toBeInTheDocument();
    // Bằng chứng tin nhắn: giờ gửi + nội dung khách viết, không bao giờ hiện mã tin nhắn
    expect(within(card).getByText(/^Tin nhắn chat của khách lúc /)).toBeInTheDocument();
    expect(within(card).getByText("“Bên em đồng ý nhận đợt 2 muộn một tuần”")).toBeInTheDocument();
    expect(card.textContent).not.toContain(CONSENT_MESSAGE);
    expect(within(card).getByText(/Khách xin dời/)).toBeInTheDocument();
    expect(within(card).getByText("Tệp: xac-nhan.pdf")).toBeInTheDocument();
    // Người dời (docs 17 BR-28): có tên thì hiện "· bởi <tên>"; thiếu tên thì không hiện, không lộ id
    expect(within(card).getByText(/· bởi Nguyễn Hải Yến/)).toBeInTheDocument();
    expect(within(card).getAllByText(/bởi /)).toHaveLength(1);
    expect(card.textContent).not.toContain("5b1c0a52");
    expect(card.textContent).not.toContain("7c2d1b63");
  });

  it("đợt chưa dời không có chip 'Đã dời' / lịch sử; đợt trễ có cờ 'Trễ'", async () => {
    await renderSchedule(WF4_PERMISSION_SETS.salesReadOnly, () =>
      apiSchedule([apiBatch({ late: true }), apiBatch({ batchId: BATCH_2, seq: 2 })]),
    );
    const card = await panel();
    expect(within(card).queryByText("Đã dời")).not.toBeInTheDocument();
    expect(within(card).queryByText("Lịch sử dời hạn giao")).not.toBeInTheDocument();
    expect(within(card).getAllByText("Trễ")).toHaveLength(1);
  });

  it("đơn không có lịch giao (batches rỗng) → không chiếm chỗ; lỗi tải → báo nhẹ trong panel", async () => {
    await renderSchedule(WF4_PERMISSION_SETS.sales, () => apiSchedule([]));
    await screen.findByRole("heading", { name: apiOrder.orderNumber });
    await waitFor(() => expect(api.get).toHaveBeenCalledWith(SCHEDULE_PATH, expect.anything()));
    expect(screen.queryByRole("region", { name: "Lịch giao" })).not.toBeInTheDocument();
    vi.restoreAllMocks();
    // Gỡ trang đầu đúng cách (không xoá DOM tay — portal của menu "⋯" trên header còn đang dựng)
    cleanup();
    await renderSchedule(WF4_PERMISSION_SETS.sales, () => {
      throw apiError(500, "INTERNAL_ERROR");
    });
    expect(
      await screen.findByText("Không tải được lịch giao của đơn.", undefined, { timeout: 4000 }),
    ).toBeInTheDocument();
  });
});

describe("Thanh toán của đợt — HOP-DONG-API-2 §C6 BS1 (E-BO7)", () => {
  const blockingPayment = {
    dueBeforeHandover: 5_000_000,
    currency: "VND",
    blocksHandover: true,
    installments: [
      {
        installmentId: "i-2",
        seq: 2,
        milestone: "BEFORE_DELIVERY",
        deliveryBatchId: BATCH_1,
        outstanding: 5_000_000,
        dueDate: "2026-12-12",
        status: "DUE",
      },
    ],
  };
  const paymentGroup = (card: HTMLElement) =>
    within(card).queryByRole("group", { name: "Thanh toán của đợt" });

  it("đợt đang bị chặn: chấm đỏ 'Đang chặn bàn giao: còn …' + đợt thanh toán đang chặn (#, mốc, hạn), không lặp lại số tiền", async () => {
    await renderSchedule(WF4_PERMISSION_SETS.salesReadOnly, () =>
      apiSchedule([apiBatch({ payment: blockingPayment })]),
    );
    const group = paymentGroup(await panel());
    expect(group).not.toBeNull();
    const column = group as HTMLElement;
    expect(within(column).getByText(/^Đang chặn bàn giao: còn 5\.000\.000/)).toBeInTheDocument();
    const list = within(column).getByRole("list", { name: "Các đợt thanh toán đang chặn" });
    expect(within(list).getByText("#2")).toBeInTheDocument();
    expect(within(list).getByText("Trước khi giao")).toBeInTheDocument();
    expect(within(list).getByText("hạn 12/12/2026")).toBeInTheDocument();
    expect(list).not.toHaveTextContent("5.000.000");
  });

  it("nhiều đợt thanh toán cùng chặn: mỗi đợt nói phần của mình, cộng lại bằng số ở trên", async () => {
    const [first] = blockingPayment.installments;
    await renderSchedule(WF4_PERMISSION_SETS.salesReadOnly, () =>
      apiSchedule([
        apiBatch({
          payment: {
            ...blockingPayment,
            dueBeforeHandover: 8_000_000,
            installments: [
              { ...first, installmentId: "i-1", seq: 1, milestone: "ON_SIGNING", outstanding: 3e6 },
              ...blockingPayment.installments,
            ],
          },
        }),
      ]),
    );
    const column = paymentGroup(await panel()) as HTMLElement;
    expect(within(column).getByText(/còn 8\.000\.000/)).toBeInTheDocument();
    expect(within(column).getByText(/^còn nợ 3\.000\.000/)).toBeInTheDocument();
    expect(within(column).getByText(/^còn nợ 5\.000\.000/)).toBeInTheDocument();
  });

  it("không còn gì phải trả trước khi giao → 'Đủ điều kiện bàn giao'", async () => {
    await renderSchedule(WF4_PERMISSION_SETS.salesReadOnly, () =>
      apiSchedule([
        apiBatch({
          payment: {
            dueBeforeHandover: 0,
            currency: "VND",
            blocksHandover: false,
            installments: [],
          },
        }),
      ]),
    );
    const column = paymentGroup(await panel()) as HTMLElement;
    expect(within(column).getByText("Đủ điều kiện bàn giao")).toBeInTheDocument();
    expect(within(column).queryByText(/Đang chặn bàn giao/)).not.toBeInTheDocument();
  });

  it("đợt đã giao → 'Đã giao ngày …' (giờ Việt Nam)", async () => {
    await renderSchedule(WF4_PERMISSION_SETS.salesReadOnly, () =>
      apiSchedule([
        apiBatch({
          state: "DELIVERED",
          deliveredAt: "2026-11-20T18:30:00Z",
          payment: {
            dueBeforeHandover: 0,
            currency: "VND",
            blocksHandover: false,
            installments: [],
          },
        }),
      ]),
    );
    const column = paymentGroup(await panel()) as HTMLElement;
    expect(within(column).getByText("Đã giao ngày 21/11/2026")).toBeInTheDocument();
    expect(within(column).queryByText("Đủ điều kiện bàn giao")).not.toBeInTheDocument();
  });

  it("installments null (người xem không có payment-installments:READ, BE-2 review S2-4) → chỉ ghi 'chưa thu đủ', không có số tiền, không liệt kê đợt thanh toán, không báo lỗi", async () => {
    await renderSchedule(WF4_PERMISSION_SETS.salesReadOnly, () =>
      apiSchedule([apiBatch({ payment: { ...blockingPayment, installments: null } })]),
    );
    const column = paymentGroup(await panel()) as HTMLElement;
    expect(within(column).getByText("Đang chặn bàn giao: chưa thu đủ")).toBeInTheDocument();
    expect(column).not.toHaveTextContent("5.000.000");
    expect(within(column).queryByRole("list")).toBeNull();
    expect(screen.queryByText(/Không tải được/)).toBeNull();
  });

  it("payment null (đơn không trả theo hợp đồng / BE cũ) → ẩn cột", async () => {
    await renderSchedule(WF4_PERMISSION_SETS.salesReadOnly, () =>
      apiSchedule([apiBatch({ payment: null }), apiBatch({ batchId: BATCH_2, seq: 2 })]),
    );
    const card = await panel();
    expect(within(card).getByText("Đợt 2")).toBeInTheDocument();
    expect(paymentGroup(card)).toBeNull();
    expect(within(card).queryByText(/bàn giao/)).not.toBeInTheDocument();
  });
});

describe("Dời cửa sổ giao — action-gating theo mã quyền BE (≥ 3 vai) và trạng thái đợt", () => {
  it("Sale (sales-contracts:UPDATE): nút 'Dời hạn giao' ở mỗi đợt chưa bàn giao (Sẵn sàng / Chờ hàng)", async () => {
    await renderSchedule();
    const card = await panel();
    expect(within(card).getAllByRole("button", { name: "Dời hạn giao" })).toHaveLength(2);
    expect(within(card).queryByText(/Chỉ Sale dời được/)).not.toBeInTheDocument();
  });

  it("chỉ đọc hợp đồng (sales-contracts:READ — Kế toán / Sale chỉ xem) → thấy lịch nhưng KHÔNG có nút, có giải thích", async () => {
    for (const permissions of [WF4_PERMISSION_SETS.salesReadOnly, WF4_PERMISSION_SETS.accountant]) {
      await renderSchedule(permissions);
      const card = await panel();
      expect(within(card).queryByRole("button", { name: "Dời hạn giao" })).not.toBeInTheDocument();
      expect(within(card).getByText("Chỉ Sale dời được hạn giao")).toBeInTheDocument();
      vi.restoreAllMocks();
      document.body.innerHTML = "";
    }
  });

  it("quản lý kho (sales-order-delivery-batches:READ, BE PR #317; không có sales-contracts:READ / :UPDATE) → thấy lịch nhưng KHÔNG có nút dời", async () => {
    await renderSchedule(WF4_PERMISSION_SETS.warehouseManager);
    const card = await panel();
    expect(within(card).queryByRole("button", { name: "Dời hạn giao" })).not.toBeInTheDocument();
    expect(within(card).getByText("Chỉ Sale dời được hạn giao")).toBeInTheDocument();
  });

  it("không có sales-order-delivery-batches:READ (kể cả khi đọc được hợp đồng) → không hiện panel và KHÔNG gọi API lịch giao", async () => {
    const { spy } = await renderSchedule([
      ORDER_PERMISSIONS.viewPage,
      ORDER_PERMISSIONS.read,
      SALES_CONTRACT_PERMISSIONS.read,
    ]);
    await screen.findByRole("heading", { name: apiOrder.orderNumber });
    expect(screen.queryByRole("region", { name: "Lịch giao" })).not.toBeInTheDocument();
    expect(callsTo(spy, SCHEDULE_PATH)).toBe(0);
  });

  it("đợt đã bàn giao / đã giao / đã đóng / trạng thái lạ → không có nút (BR-28), không để cột trống", async () => {
    await renderSchedule(WF4_PERMISSION_SETS.sales, () =>
      apiSchedule(
        ["IN_DELIVERY", "DELIVERED", "CLOSED", "SOMETHING_NEW"].map((state, index) =>
          apiBatch({ batchId: `b-${index}`, seq: index + 1, state }),
        ),
      ),
    );
    const card = await panel();
    expect(within(card).queryByRole("button", { name: "Dời hạn giao" })).not.toBeInTheDocument();
    expect(within(card).queryByRole("columnheader", { name: "Thao tác" })).not.toBeInTheDocument();
    expect(within(card).getByText("Không rõ")).toBeInTheDocument();
  });

  it("còn đợt dời được: đợt đã bàn giao nói không dời được, đợt kia có nút", async () => {
    await renderSchedule(WF4_PERMISSION_SETS.sales, () =>
      apiSchedule(
        ["DELIVERED", "AWAITING_STOCK"].map((state, index) =>
          apiBatch({ batchId: `b-${index}`, seq: index + 1, state }),
        ),
      ),
    );
    const card = await panel();
    expect(within(card).getAllByText("Không dời được")).toHaveLength(1);
    expect(within(card).getAllByRole("button", { name: "Dời hạn giao" })).toHaveLength(1);
  });
});

describe("Dời cửa sổ giao — form kiểm BR-28 rồi gửi đúng WindowChangeRequest", () => {
  async function openDialog(batchIndex = 1) {
    const { spy, user } = await renderSchedule();
    const card = await panel();
    await user.click(
      within(card).getAllByRole("button", { name: "Dời hạn giao" })[batchIndex] as HTMLElement,
    );
    return { spy, user, dialog: await screen.findByRole("dialog") };
  }

  async function fillValid(
    user: ReturnType<typeof userEvent.setup>,
    dialog: HTMLElement,
    deadline = inDays(43),
  ) {
    await pickDate(user, within(dialog).getByLabelText(/^Hạn giao mới/), deadline);
    await pickOrderSelectOption(user, /Lý do/, /Bên bán giao trễ/);
    await user.type(within(dialog).getByRole("textbox", { name: /Ghi chú/ }), "  Xưởng in trễ  ");
    await attachEvidence(user, dialog);
  }

  it("mô tả nói rõ đợt + đơn, gợi ý cửa sổ hiện hành; nút gửi khoá tới khi form hợp lệ", async () => {
    const { dialog } = await openDialog();
    expect(dialog).toHaveTextContent(`Đợt 2 · đơn ${apiOrder.orderNumber}`);
    expect(dialog).toHaveTextContent(
      `Hạn giao hiện hành: ${formatWindowRange(inDays(30), inDays(34))}`,
    );
    expect(within(dialog).getByRole("button", { name: "Dời hạn giao" })).toBeDisabled();
  });

  it("form hợp lệ → POST đúng path + body (chỉ evidenceUploadId, ghi chú đã trim) + Idempotency-Key; đóng hộp thoại", async () => {
    const post = mockPost(TWO_BATCHES());
    const { user, dialog } = await openDialog();
    await fillValid(user, dialog);
    const submit = within(dialog).getByRole("button", { name: "Dời hạn giao" });
    await waitFor(() => expect(submit).toBeEnabled());
    await user.click(submit);
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(
        WINDOW_PATH(BATCH_2),
        {
          windowStart: inDays(43),
          windowEnd: inDays(43),
          reasonCode: "SELLER_DELAY",
          note: "Xưởng in trễ",
          evidenceUploadId: UPLOAD_ID,
        },
        KEY,
      ),
    );
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("BR-28 giữ thứ tự: dời đợt 1 qua ngày bắt đầu đợt 2 → báo đợt 2, chặn gửi, KHÔNG gọi API", async () => {
    const post = mockPost(TWO_BATCHES());
    const { user, dialog } = await openDialog(0);
    await fillValid(user, dialog, inDays(36));
    expect(await within(dialog).findByText("Đợt 2 có hạn sớm hơn đợt trước.")).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Dời hạn giao" })).toBeDisabled();
    expect(post).not.toHaveBeenCalledWith(
      WINDOW_PATH(BATCH_1),
      expect.anything(),
      expect.anything(),
    );
  });

  it("lịch khoá các ngày trong quá khứ (BR-28: cửa sổ mới không ở quá khứ)", async () => {
    const { user, dialog } = await openDialog();
    await openDatePicker(user, within(dialog).getByLabelText(/^Hạn giao mới/));
    const grid = await screen.findByRole("grid");
    const disabled = within(grid)
      .getAllByRole("gridcell")
      .filter((cell) => cell.querySelector("button")?.hasAttribute("disabled"));
    expect(disabled.length).toBeGreaterThan(0);
  });

  it("kế hoạch 2: một ô 'Hạn giao mới' — không còn 'Từ ngày' / 'Đến ngày'", async () => {
    const { dialog } = await openDialog();
    expect(within(dialog).getByLabelText(/^Hạn giao mới/)).toBeInTheDocument();
    expect(within(dialog).queryByLabelText(/^Từ ngày/)).toBeNull();
    expect(within(dialog).queryByLabelText(/^Đến ngày/)).toBeNull();
  });

  it("bằng chứng: chọn tệp hoặc tin nhắn của khách (không bắt dán mã); mặc định là tệp, chưa có bằng chứng thì chưa gửi được", async () => {
    const { dialog } = await openDialog();
    expect(within(dialog).getAllByRole("radio")).toHaveLength(2);
    expect(within(dialog).getByRole("radio", { name: /Tệp đính kèm/ })).toBeChecked();
    expect(within(dialog).queryByLabelText(/Mã tin nhắn/)).not.toBeInTheDocument();
    expect(within(dialog).getByLabelText("Tệp bằng chứng")).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Dời hạn giao" })).toBeDisabled();
  });

  it("ghi chú chỉ khoảng trắng bị coi là trống", async () => {
    const { user, dialog } = await openDialog();
    await user.type(within(dialog).getByRole("textbox", { name: /Ghi chú/ }), "   ");
    expect(await within(dialog).findByText("Ghi chú là bắt buộc")).toBeInTheDocument();
  });
});

describe("Dời cửa sổ giao — lý do BE từ chối bằng tiếng Việt", () => {
  async function submitRefusedWith(code: string, status = 409) {
    mockPost(apiError(status, code));
    const { user } = await renderSchedule();
    const card = await panel();
    await user.click(
      within(card).getAllByRole("button", { name: "Dời hạn giao" })[1] as HTMLElement,
    );
    const dialog = await screen.findByRole("dialog");
    await pickDate(user, within(dialog).getByLabelText(/^Hạn giao mới/), inDays(43));
    await pickOrderSelectOption(user, /Lý do/, /Khách xin dời/);
    await user.type(within(dialog).getByRole("textbox", { name: /Ghi chú/ }), "Khách xin dời");
    await attachEvidence(user, dialog);
    const submit = within(dialog).getByRole("button", { name: "Dời hạn giao" });
    await waitFor(() => expect(submit).toBeEnabled());
    await user.click(submit);
    return { dialog };
  }

  it("DELIVERY_BATCH_WINDOW_LOCKED (kho vừa bàn giao): đóng hộp thoại, toast tiếng Việt, tải lại lịch", async () => {
    const toastError = vi.spyOn(toast, "error");
    const get = vi.spyOn(api, "get");
    await submitRefusedWith("DELIVERY_BATCH_WINDOW_LOCKED");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await waitFor(() => expect(toastError).toHaveBeenCalled());
    expect(toastError.mock.calls[0]?.[0]).toBe("Không dời được hạn giao");
    expect(toastError.mock.calls[0]?.[1]).toMatch(/đã có thùng bàn giao/);
    await waitFor(() => expect(callsTo(get, SCHEDULE_PATH)).toBeGreaterThanOrEqual(2));
  });

  it("CONFLICT (đơn vừa huỷ / đóng): đóng hộp thoại + toast 'Đơn đã huỷ, đã đóng hoặc đã hoàn tất'", async () => {
    const toastError = vi.spyOn(toast, "error");
    await submitRefusedWith("CONFLICT");
    await waitFor(() => expect(toastError).toHaveBeenCalled());
    expect(toastError.mock.calls[0]?.[1]).toMatch(/đã huỷ, đã đóng hoặc đã hoàn tất/);
  });

  it("VALIDATION_FAILED (bằng chứng không phải tin nhắn của khách…): GIỮ hộp thoại + dữ liệu, liệt kê điều kiện BR-28", async () => {
    const { dialog } = await submitRefusedWith("VALIDATION_FAILED", 400);
    expect(await within(dialog).findByText(/tin nhắn do chính khách gửi/)).toBeInTheDocument();
    expect(within(dialog).getByText(/trace-1/)).toBeInTheDocument();
    expect(within(dialog).getByText(/Đã tải lên: xac-nhan\.pdf/)).toBeInTheDocument();
    expect(within(dialog).queryByText(/English/)).not.toBeInTheDocument();
  });

  it("OPTIMISTIC_LOCK: giữ hộp thoại, báo đơn vừa được cập nhật, không đóng", async () => {
    const { dialog } = await submitRefusedWith("OPTIMISTIC_LOCK");
    expect(await within(dialog).findByText(/vừa được người khác cập nhật/)).toBeInTheDocument();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });
});

describe("K5 — Cho giao trước (đợt bị chặn vì tiền trước giao)", () => {
  const GRANTS_PATH = `/orders/${apiOrder.orderId}/handover-grants`;
  const GRANT_PATH = `${SCHEDULE_PATH}/${BATCH_1}/handover-grants`;
  const SALES_WITH_LOG = [...WF4_PERMISSION_SETS.sales, PAYMENT_INSTALLMENT_PERMISSIONS.read];
  const unpaid = {
    installmentId: "i-2",
    seq: 2,
    milestone: "BEFORE_DELIVERY",
    deliveryBatchId: BATCH_1,
    outstanding: 5_000_000,
    dueDate: "2026-12-12",
    status: "DUE",
  };
  const blocked = () =>
    apiSchedule([
      apiBatch({
        payment: {
          dueBeforeHandover: 5_000_000,
          currency: "VND",
          blocksHandover: true,
          installments: [unpaid],
          handoverGrantable: true,
        },
      }),
    ]);
  /** Tiền khi ký còn nợ: lần cho phép không mở được đợt (BE #646 `handoverGrantable` false). */
  const signingUnpaid = {
    installmentId: "i-1",
    seq: 1,
    milestone: "ON_SIGNING",
    deliveryBatchId: null,
    outstanding: 3_000_000,
    dueDate: "2026-12-01",
    status: "DUE",
  };
  const blockedBySigning = () =>
    apiSchedule([
      apiBatch({
        payment: {
          dueBeforeHandover: 8_000_000,
          currency: "VND",
          blocksHandover: true,
          installments: [signingUnpaid, unpaid],
          handoverGrantable: false,
        },
      }),
    ]);
  /** Đã cho mà tiền khi ký bị huỷ phiếu sau đó: vẫn chặn bằng tiền khi ký, lần cho phép còn hiệu lực. */
  const grantedButSigningUnpaid = () =>
    apiSchedule([
      apiBatch({
        payment: {
          dueBeforeHandover: 3_000_000,
          currency: "VND",
          blocksHandover: true,
          installments: [signingUnpaid, unpaid],
          handoverGranted: true,
          handoverGrantId: "g-1",
          handoverGrantable: false,
        },
      }),
    ]);
  const granted = () =>
    apiSchedule([
      apiBatch({
        payment: {
          dueBeforeHandover: 0,
          currency: "VND",
          blocksHandover: false,
          installments: [unpaid],
          handoverGranted: true,
          handoverGrantId: "g-1",
          handoverGrantable: false,
        },
      }),
    ]);
  /** BE `HandoverGrantService.GrantView`. */
  const grant = {
    id: "g-1",
    orderId: apiOrder.orderId,
    orderNumber: "SO-1",
    batchId: BATCH_1,
    batchSeq: 1,
    batchWindowStart: "2026-12-10",
    batchWindowEnd: "2026-12-14",
    reason: "Khách quen, trả trong tuần",
    grantedBy: "someone-else",
    grantedByName: "Nguyễn Sale",
    grantedAt: "2026-12-01T03:00:00Z",
    revokedBy: null,
    revokedByName: null,
    revokedAt: null,
    live: true,
  };
  const grantPage = (items: unknown[]) => ({
    items,
    page: 0,
    size: 200,
    totalElements: items.length,
    totalPages: items.length ? 1 : 0,
    hasNext: false,
    hasPrevious: false,
  });

  async function renderWith(schedule: () => unknown, grants: unknown[] = []) {
    await renderWf4Detail(SALES_WITH_LOG, {
      [SCHEDULE_PATH]: schedule,
      [GRANTS_PATH]: () => grantPage(grants),
    });
    return { user: userEvent.setup(), card: await panel() };
  }

  it("Sale thấy 'Cho giao trước' trên đợt bị chặn; lý do bắt buộc; gửi POST với lý do đã trim", async () => {
    const post = vi
      .spyOn(api, "post")
      .mockResolvedValue({ data: { ...grant, grantedBy: "u-test" } });
    const { user, card } = await renderWith(blocked);
    await user.click(within(card).getByRole("button", { name: /Cho giao trước/ }));
    const dialog = await screen.findByRole("dialog");
    const submit = within(dialog).getByRole("button", { name: /Cho giao trước/ });
    await user.click(submit);
    expect(await within(dialog).findByText("Nhập lý do")).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
    await user.type(within(dialog).getByLabelText(/Lý do/), "  Khách quen  ");
    await user.click(submit);
    await waitFor(() => expect(post).toHaveBeenCalledWith(GRANT_PATH, { reason: "Khách quen" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("đợt đã được cho: chip 'Giao trước · chưa thu', đợt thanh toán vẫn hiện chưa thu, có 'Huỷ cho phép', không còn nút cho", async () => {
    const { card } = await renderWith(granted, [grant]);
    expect(await within(card).findByText("Giao trước · chưa thu")).toBeInTheDocument();
    expect(within(card).getByText(/Cho giao trước, chưa thu/)).toBeInTheDocument();
    expect(within(card).getByText(/còn nợ 5\.000\.000/)).toBeInTheDocument();
    expect(within(card).getByRole("button", { name: /Huỷ cho phép/ })).toBeInTheDocument();
    expect(
      within(card).queryByRole("button", { name: /^Cho giao trước$/ }),
    ).not.toBeInTheDocument();
    expect(within(card).queryByText(/someone-else/)).not.toBeInTheDocument();
  });

  it("còn tiền khi ký (handoverGrantable false): không có nút 'Cho giao trước', vẫn chặn bằng số BE tính", async () => {
    const { card } = await renderWith(blockedBySigning);
    expect(
      await within(card).findByText(/Đang chặn bàn giao: còn 8\.000\.000/),
    ).toBeInTheDocument();
    expect(within(card).queryByRole("button", { name: /Cho giao trước/ })).not.toBeInTheDocument();
  });

  it("đã cho mà tiền khi ký còn nợ: chip vẫn hiện, đợt vẫn chặn bằng tiền khi ký, không có nút cho lần nữa", async () => {
    const { card } = await renderWith(grantedButSigningUnpaid, [grant]);
    expect(await within(card).findByText("Giao trước · chưa thu")).toBeInTheDocument();
    expect(within(card).getByText(/Đang chặn bàn giao: còn 3\.000\.000/)).toBeInTheDocument();
    expect(within(card).queryByText(/Cho giao trước, chưa thu/)).not.toBeInTheDocument();
    // Two debts, one of them outside the figure of the red line: each says its own
    expect(within(card).getByText(/^còn nợ 3\.000\.000/)).toBeInTheDocument();
    expect(within(card).getByText(/^còn nợ 5\.000\.000/)).toBeInTheDocument();
    expect(
      within(card).queryByRole("button", { name: /^Cho giao trước$/ }),
    ).not.toBeInTheDocument();
    expect(within(card).getByRole("button", { name: /Huỷ cho phép/ })).toBeInTheDocument();
  });

  it("rê chip: tên người cho do BE gửi, không phải id", async () => {
    const { user, card } = await renderWith(granted, [grant]);
    await user.hover(await within(card).findByText("Giao trước · chưa thu"));
    expect((await screen.findAllByText(/Nguyễn Sale/)).length).toBeGreaterThan(0);
  });

  it("không đọc được nhật ký cho phép: vẫn thấy chip theo handoverGranted của đợt, không gọi nhật ký", async () => {
    const spy = await renderWf4Detail(WF4_PERMISSION_SETS.sales, { [SCHEDULE_PATH]: granted });
    const card = await panel();
    expect(await within(card).findByText("Giao trước · chưa thu")).toBeInTheDocument();
    expect(callsTo(spy, GRANTS_PATH)).toBe(0);
  });

  it("HANDOVER_GRANT_CONFLICT: giữ hộp thoại và hiện nguyên câu của BE", async () => {
    vi.spyOn(api, "post").mockRejectedValue(
      new ApiError(
        409,
        "HANDOVER_GRANT_CONFLICT",
        "Đợt giao này đã được cho giao trước",
        undefined,
        "t-9",
      ),
    );
    const { user, card } = await renderWith(blocked);
    await user.click(within(card).getByRole("button", { name: /Cho giao trước/ }));
    const dialog = await screen.findByRole("dialog");
    await user.type(within(dialog).getByLabelText(/Lý do/), "Khách quen");
    await user.click(within(dialog).getByRole("button", { name: /Cho giao trước/ }));
    expect(
      await within(dialog).findByText(/Đợt giao này đã được cho giao trước/),
    ).toBeInTheDocument();
  });

  it("Huỷ cho phép: POST revocation của đúng đợt", async () => {
    const post = vi
      .spyOn(api, "post")
      .mockResolvedValue({ data: { ...grant, revokedAt: "2026-12-02T00:00:00Z" } });
    const { user, card } = await renderWith(granted, [grant]);
    await user.click(await within(card).findByRole("button", { name: /Huỷ cho phép/ }));
    await waitFor(() => expect(post.mock.calls[0]?.[0]).toBe(`${GRANT_PATH}/revocation`));
  });
});
