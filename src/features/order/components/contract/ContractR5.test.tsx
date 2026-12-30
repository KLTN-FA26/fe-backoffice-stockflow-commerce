import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { CHAT_PERMISSIONS, ORDER_PERMISSIONS, SALES_CONTRACT_PERMISSIONS } from "@/constants";
import { PAYMENT_INSTALLMENT_PERMISSIONS } from "@/constants/payment";
import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";

import {
  CONTRACT_ORDER_ID,
  contractCancelled,
  contractDraft,
  contractDraftOverdue,
  contractOrderDto,
  contractSent,
} from "../../__fixtures__/contract";
import { contractAction } from "../../__fixtures__/contract-action";
import {
  mockOrderApiGet,
  pickOrderSelectOption,
  renderOrderScreen,
} from "../../__fixtures__/render";
import { toOrder } from "../../api";
import { dueRuleText } from "../../sales-contract-rules";
import { orderDtoSchema } from "../../schemas";

import { ContractSectionScreen } from "../../__fixtures__/contract-section";

import type { PermissionCode } from "@/lib/auth";

const SALES: PermissionCode[] = [
  ORDER_PERMISSIONS.viewPage,
  ORDER_PERMISSIONS.read,
  SALES_CONTRACT_PERMISSIONS.read,
  SALES_CONTRACT_PERMISSIONS.create,
  SALES_CONTRACT_PERMISSIONS.update,
  SALES_CONTRACT_PERMISSIONS.approve,
];
const PATH = `/orders/${CONTRACT_ORDER_ID}/contract`;
const draftOrder = toOrder(orderDtoSchema.parse(contractOrderDto));
/** The same order once the contract is signed and the signing instalment is in: its instalments exist. */
const confirmedOrder = { ...draftOrder, status: "Confirmed" as const };

function renderSection(
  contract: () => unknown,
  permissions = SALES,
  extra: Record<string, () => unknown> = {},
  order = draftOrder,
) {
  const get = mockOrderApiGet(permissions, { [PATH]: contract, ...extra });
  const can = (code: PermissionCode) => permissions.includes(code);
  renderOrderScreen(<ContractSectionScreen order={order} can={can} />);
  return { get };
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("dueRuleText", () => {
  it("writes the due rule as days after the milestone", () => {
    expect(dueRuleText({ milestone: "ON_SIGNING", dueDays: "" })).toBe("Sau ký · 3 ngày");
    expect(dueRuleText({ milestone: "ON_SIGNING", dueDays: 5 })).toBe("Sau ký · 5 ngày");
    expect(dueRuleText({ milestone: "BEFORE_DELIVERY", deliveryBatchSeq: "1" })).toBe(
      "Trước xuất · đợt 1",
    );
    expect(dueRuleText({ milestone: "AFTER_DELIVERY", dueDays: "30", deliveryBatchSeq: "2" })).toBe(
      "Sau giao · đợt 2 · 30 ngày",
    );
    expect(dueRuleText({ milestone: "AFTER_DELIVERY", dueDays: "" })).toBe(
      "Sau giao · Hạn tín dụng",
    );
  });
});

describe("Contract editor — round 5", () => {
  it("B3 / BO-UX-26 / S06-2: each installment is a card with visible field labels and a due rule", async () => {
    renderSection(() => contractDraft);
    await userEvent.click(await contractAction("Sửa"));
    // One card per installment, no table to scroll sideways.
    const plan = screen.getByRole("group", { name: "Lịch thanh toán" });
    expect(within(plan).queryByRole("table")).toBeNull();
    const cards = within(plan).getAllByRole("listitem");
    expect(cards).toHaveLength(contractDraft.paymentPlan.length);
    for (const label of ["Tên đợt", "Mốc", "Giá trị", "Hạn (ngày)", "Gắn đợt giao"])
      expect(within(cards[0] as HTMLElement).getByText(label)).toBeVisible();
    expect(screen.getByText("Sau ký · 3 ngày")).toBeInTheDocument();
    expect(screen.getByText("Trước xuất · đợt 1")).toBeInTheDocument();
    expect(screen.getByText("Sau giao · đợt 2 · 30 ngày")).toBeInTheDocument();
    // The days field points at its rule.
    expect(screen.getByLabelText("Đợt 1 — số ngày")).toHaveAttribute(
      "aria-describedby",
      "plan-0-days-hint",
    );
  });

  it("BO-UX-26: an error is tied to its field (aria-invalid + aria-describedby)", async () => {
    renderSection(() => contractDraft);
    await userEvent.click(await contractAction("Sửa"));
    await userEvent.clear(screen.getByLabelText("Đợt 2 — tên"));
    await userEvent.click(screen.getByRole("button", { name: /Lưu hợp đồng/ }));
    const name = screen.getByLabelText("Đợt 2 — tên");
    await waitFor(() => expect(name).toHaveAttribute("aria-invalid", "true"));
    expect(name).toHaveAttribute("aria-describedby", "plan-1-name-error");
    expect(document.getElementById("plan-1-name-error")).toHaveTextContent("Nhập tên đợt");
  });

  it("S06-2: 'tính theo' is a ₫ | % button group beside the value, not a small select", async () => {
    renderSection(() => contractDraft);
    const user = userEvent.setup();
    await user.click(await contractAction("Sửa"));
    const group = screen.getByRole("radiogroup", { name: "Đợt 2 — tính theo" });
    expect(within(group).getByRole("radio", { name: "Số tiền (₫)" })).toBeChecked();
    expect(within(group).getByRole("radio", { name: "% tổng đơn" })).not.toBeChecked();
    await user.click(within(group).getByRole("radio", { name: "% tổng đơn" }));
    expect(within(group).getByRole("radio", { name: "% tổng đơn" })).toBeChecked();
    expect(within(group).getByRole("radio", { name: "Số tiền (₫)" })).not.toBeChecked();
  });

  it("S06-2: switching ₫ | % clears the value (30 is not 30 ₫) and asks again once the form was submitted", async () => {
    renderSection(() => contractDraft);
    const user = userEvent.setup();
    await user.click(await contractAction("Sửa"));
    expect(screen.getByLabelText("Đợt 1 — giá trị")).toHaveValue("30");
    const group = screen.getByRole("radiogroup", { name: "Đợt 1 — tính theo" });
    await user.click(within(group).getByRole("radio", { name: "Số tiền (₫)" }));
    expect(screen.getByLabelText("Đợt 1 — giá trị")).toHaveValue("");
    // Not submitted yet: no error shouted at once.
    expect(screen.queryByText("Số tiền nguyên VND > 0")).toBeNull();
    await user.click(screen.getByRole("button", { name: "Lưu hợp đồng" }));
    expect(await screen.findByText("Số tiền nguyên VND > 0")).toBeInTheDocument();
    // After a submit, switching back clears and revalidates right away.
    await user.click(within(group).getByRole("radio", { name: "% tổng đơn" }));
    expect(screen.getByLabelText("Đợt 1 — giá trị")).toHaveValue("");
    expect(await screen.findByText("% từ 0,01 đến 100 (2 số lẻ)")).toBeInTheDocument();
  });

  it("S06-2: the ₫ | % group is one Tab stop and the arrows move the choice", async () => {
    renderSection(() => contractDraft);
    const user = userEvent.setup();
    await user.click(await contractAction("Sửa"));
    const group = screen.getByRole("radiogroup", { name: "Đợt 1 — tính theo" });
    const [amount, percent] = within(group).getAllByRole("radio");
    expect(percent).toHaveAttribute("tabindex", "0");
    expect(amount).toHaveAttribute("tabindex", "-1");
    (percent as HTMLElement).focus();
    await user.keyboard("{ArrowLeft}");
    expect(amount).toBeChecked();
    expect(amount).toHaveFocus();
  });

  it("S01-18: milestone and delivery batch are the one Select (Radix); the batch box is off for ON_SIGNING", async () => {
    renderSection(() => contractDraft);
    const user = userEvent.setup();
    await user.click(await contractAction("Sửa"));
    // (Radix keeps an aria-hidden native <select> for form posts; a visible native one would not be hidden.)
    expect(document.querySelector("form select:not([aria-hidden])")).toBeNull();
    // Row 1 is ON_SIGNING: nothing to tie to a delivery batch.
    expect(screen.getByRole("combobox", { name: "Đợt 1 — đợt giao" })).toBeDisabled();
    await pickOrderSelectOption(user, "Đợt 1 — mốc", "Sau giao");
    expect(screen.getByRole("combobox", { name: "Đợt 1 — đợt giao" })).toBeEnabled();
    await pickOrderSelectOption(user, "Đợt 1 — đợt giao", "Đợt giao 2");
    expect(screen.getByText("Sau giao · đợt 2 · Hạn tín dụng")).toBeInTheDocument();
    // Back to "no batch": the dash item stands for the empty value.
    await pickOrderSelectOption(user, "Đợt 1 — đợt giao", "—");
    expect(screen.getByText("Sau giao · Hạn tín dụng")).toBeInTheDocument();
  });

  it("S06-8: the two terms at the end are required (red star) with their unit inside the box; the view says 'lần' too", async () => {
    renderSection(() => contractDraft);
    expect(await screen.findByText("2 lần")).toBeInTheDocument();
    await userEvent.click(await contractAction("Sửa"));
    for (const [label, unit] of [
      [/Số lần in mẫu miễn phí/, "lần"],
      [/Thời hạn khiếu nại/, "ngày"],
    ] as const) {
      const box = screen.getByLabelText(label);
      expect(box).toHaveValue(unit === "lần" ? "2" : "7");
      const field = box.closest("div")?.parentElement as HTMLElement;
      expect(field).toHaveTextContent("*");
      expect(within(field).getByText(unit)).toBeInTheDocument();
    }
  });

  it("BO-UX-4: an amount is grouped as it is typed; a % row keeps a plain percent field", async () => {
    renderSection(() => contractDraft);
    await userEvent.click(await contractAction("Sửa"));
    expect(screen.getByLabelText("Đợt 2 — giá trị")).toHaveValue("27.142.500");
    expect(screen.getByLabelText("Đợt 1 — giá trị")).toHaveValue("30");
  });

  it("B1 / BO-UX-29: delivery windows are date pickers; each line shows the ordered cartons", async () => {
    renderSection(() => contractDraft);
    await userEvent.click(await contractAction("Sửa"));
    const start = screen.getByLabelText("Đợt 1 giao chậm nhất");
    expect(start.tagName).toBe("INPUT");
    expect(start).toHaveAttribute("placeholder", "dd/mm/yyyy");
    expect(document.querySelector('input[type="date"]')).toBeNull();
    for (const id of ["batch-0-line-0-hint", "batch-1-line-0-hint"]) {
      expect(document.getElementById(id)).toHaveTextContent("/ 60 thùng");
    }
    expect(screen.getByLabelText("Đợt 1 — LY-GIAY-DEMO-12OZ-XANH (thùng)")).toHaveAttribute(
      "aria-describedby",
      "batch-0-line-0-hint",
    );
  });

  it("BO-UX-5: 'Bỏ thay đổi' asks before throwing away edits", async () => {
    renderSection(() => contractDraft);
    await userEvent.click(await contractAction("Sửa"));
    expect(screen.queryByRole("button", { name: "Đóng" })).not.toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Đợt 1 — tên"), " mới");
    await userEvent.click(screen.getByRole("button", { name: "Bỏ thay đổi" }));
    const dialog = await screen.findByRole("dialog");
    await userEvent.click(within(dialog).getByRole("button", { name: "Bỏ thay đổi" }));
    await waitFor(() => expect(screen.queryByLabelText("Đợt 1 — tên")).not.toBeInTheDocument());
  });
});

describe("Contract send — what is missing is said before the click (S06-3, R7)", () => {
  const withWindows = (windows: ([string, string] | null)[]) => ({
    ...contractDraft,
    deliverySchedule: contractDraft.deliverySchedule.map((batch, index) => {
      const window = windows[index];
      const { windowStart: _s, windowEnd: _e, ...rest } = batch;
      return window ? { ...rest, windowStart: window[0], windowEnd: window[1] } : rest;
    }),
  });

  const READINESS = `${PATH}/send-readiness`;
  const missingWindow = {
    ready: false,
    reasons: [
      {
        code: "WINDOW_MISSING",
        field: "deliverySchedule[0].windowStart",
        message: "Đợt giao 1 chưa có ngày giao.",
        params: { batch: 1 },
      },
      {
        code: "MERGE_ASK_PENDING",
        message: "Khách đang xin gộp hàng vào QT-1.",
        params: { count: 1, quoteNumber: "QT-1" },
      },
    ],
  };

  it("kế hoạch 2: only the BE locks Gửi — 'còn N mục', and the reasons sit in 'Còn thiếu để gửi'", async () => {
    renderSection(() => withWindows([null, ["2099-12-23", "2099-12-25"]]), SALES, {
      [READINESS]: () => missingWindow,
    });
    const send = await screen.findByRole("button", { name: /Gửi hợp đồng \(còn 2 mục\)/ });
    expect(send).toBeDisabled();
    expect(send).toHaveAttribute("aria-describedby", "contract-send-readiness");
    const panel = screen.getByRole("region", { name: /Còn thiếu để gửi/ });
    expect(within(panel).getByText("Khách đang xin gộp hàng")).toBeVisible();
    // The FE's own hint is not shown beside the BE's answer.
    expect(screen.queryByText("Còn thiếu: cửa sổ giao đợt 1.")).toBeNull();
  });

  it("kế hoạch 2: a reason tied to a field opens the editor and puts the cursor in that field", async () => {
    renderSection(() => withWindows([null, ["2099-12-23", "2099-12-25"]]), SALES, {
      [READINESS]: () => missingWindow,
    });
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Đợt 1: chưa có hạn giao" }));
    const field = await screen.findByLabelText("Đợt 1 giao chậm nhất");
    await waitFor(() => expect(field).toHaveFocus());
    // The same answer marks the field and counts it on its section card.
    expect(field).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("heading", { level: 3, name: /Lịch giao/ })).toHaveTextContent(
      "Còn thiếu 1",
    );
  });

  it("kế hoạch 2: readiness failing never locks Gửi; the FE hint stays a hint", async () => {
    renderSection(() => withWindows([null, ["2099-12-23", "2099-12-25"]]), SALES, {
      [READINESS]: () => {
        throw new Error("down");
      },
    });
    expect(await screen.findByText("Chưa kiểm được")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Gửi hợp đồng" })).toBeEnabled();
    expect(screen.getByText("Còn thiếu: cửa sổ giao đợt 1.")).toBeInTheDocument();
  });

  it("kế hoạch 2: a past window (WINDOW_PAST) locks Gửi and the credit warning cannot bypass it", async () => {
    renderSection(
      () => ({
        ...withWindows([
          ["2020-01-01", "2020-01-02"],
          ["2099-12-23", "2099-12-25"],
        ]),
        creditWarning: contractDraftOverdue.creditWarning,
      }),
      SALES,
      {
        [READINESS]: () => ({
          ready: false,
          reasons: [
            {
              code: "WINDOW_PAST",
              field: "deliverySchedule[0].windowStart",
              message: "Hạn giao đợt 1 đã qua.",
              params: { batch: 1 },
            },
          ],
        }),
      },
    );
    expect(
      await screen.findByRole("button", { name: /Gửi hợp đồng \(còn 1 mục\)/ }),
    ).toBeDisabled();
    expect(screen.getByRole("button", { name: "Đợt 1: hạn giao đã qua" })).toBeInTheDocument();
    // "Vẫn gửi" would open the same send dialog: it is not offered while the BE says not ready.
    expect(screen.queryByRole("button", { name: "Vẫn gửi" })).toBeNull();
  });

  it("every window known and the BE says ready: nothing blocks", async () => {
    renderSection(() => contractDraft);
    expect(await screen.findByText(/Đủ điều kiện gửi/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Gửi hợp đồng" })).toBeEnabled();
    expect(screen.queryByText(/^Còn thiếu:/)).toBeNull();
  });

  it("in the editor the window fields are marked required, and a new batch starts with the cartons still unscheduled", async () => {
    // 60 cartons ordered, only batch 1 (30) scheduled: the new batch gets the other 30.
    renderSection(() => ({
      ...contractDraft,
      deliverySchedule: [contractDraft.deliverySchedule[0]],
    }));
    const user = userEvent.setup();
    await user.click(await contractAction("Sửa"));
    // The date field is the typable picker of #303 (input + calendar button in their own box): climb to the field
    // that carries the visible "Giao chậm nhất" label (kế hoạch 2 §B: one date per batch).
    let batch = screen.getByLabelText("Đợt 1 giao chậm nhất").parentElement as HTMLElement;
    while (!within(batch).queryByText("Giao chậm nhất") && batch.parentElement)
      batch = batch.parentElement;
    expect(within(batch).getByText("Giao chậm nhất").textContent).toContain("*");
    await user.click(screen.getByRole("button", { name: /Thêm đợt giao/ }));
    expect(screen.getByLabelText("Đợt 2 — LY-GIAY-DEMO-12OZ-XANH (thùng)")).toHaveValue("30");
    // Nothing is left to schedule any more: a further batch starts at 0.
    await user.click(screen.getByRole("button", { name: /Thêm đợt giao/ }));
    expect(screen.getByLabelText("Đợt 3 — LY-GIAY-DEMO-12OZ-XANH (thùng)")).toHaveValue("0");
  });
});

describe("Contract summary and actions — round 5", () => {
  it("one main button 'Gửi hợp đồng'; Sửa, 'Xem bản hợp đồng' and 'Huỷ hợp đồng' (last) open from its arrow", async () => {
    renderSection(() => contractDraft);
    await screen.findByRole("button", { name: /Gửi hợp đồng/ });
    const names = () =>
      screen
        .getAllByRole("button")
        .map((button) => button.textContent?.trim())
        .filter((name) =>
          ["Gửi hợp đồng", "Sửa", "Xem bản hợp đồng", "Huỷ hợp đồng"].includes(name ?? ""),
        );
    expect(names()).toEqual(["Gửi hợp đồng"]);
    await contractAction("Sửa");
    expect(names()).toEqual(["Gửi hợp đồng", "Sửa", "Xem bản hợp đồng", "Huỷ hợp đồng"]);
  });

  it("BO-UX-28: before signing the plan states the rule; the default complaint days are named", async () => {
    renderSection(() => ({ ...contractSent, returnWindowDays: undefined }));
    expect(await screen.findByText("Sau ký · 3 ngày")).toBeInTheDocument();
    expect(screen.getByText("7 ngày (mặc định)")).toBeInTheDocument();
  });

  describe("a signed contract's payment plan next to the order's installments", () => {
    const signed = { ...contractSent, status: "SIGNED", signedOn: "2026-11-17", version: 2 };
    const READS = [...SALES, PAYMENT_INSTALLMENT_PERMISSIONS.read];
    const PLAN_PATH = `/installments/orders/${CONTRACT_ORDER_ID}`;
    const plan = (installments: unknown[]) => ({
      total: 77_550_000,
      paid: 10_000_000,
      currency: "VND",
      installments,
    });
    const first = {
      installmentId: "i1",
      seq: 1,
      name: "Đợt 1",
      amount: 23_265_000,
      paidAmount: 10_000_000,
      status: "PARTIALLY_PAID",
      dueDate: "2026-11-20",
      daysOverdue: 3,
    };

    it("gives way to them: what is owed is listed once on the page (the slot below)", async () => {
      renderSection(() => signed, READS, { [PLAN_PATH]: () => plan([first]) }, confirmedOrder);
      expect(await screen.findByRole("region", { name: "Lịch giao" })).toBeInTheDocument();
      await waitFor(() =>
        expect(vi.mocked(api.get).mock.calls.some(([url]) => url === PLAN_PATH)).toBe(true),
      );
      expect(screen.queryByRole("region", { name: "Lịch thanh toán" })).not.toBeInTheDocument();
    });

    it("says nothing while every installment still is what was signed", async () => {
      const asSigned = contractSent.paymentPlan.map((line) => ({
        ...first,
        installmentId: `i${line.seq}`,
        seq: line.seq,
        name: line.name,
        amount: line.amount,
      }));
      renderSection(() => signed, READS, { [PLAN_PATH]: () => plan(asSigned) }, confirmedOrder);
      expect(await screen.findByRole("region", { name: "Lịch giao" })).toBeInTheDocument();
      await waitFor(() =>
        expect(vi.mocked(api.get).mock.calls.some(([url]) => url === PLAN_PATH)).toBe(true),
      );
      expect(
        screen.queryByRole("button", { name: /Lịch thanh toán đã ký/ }),
      ).not.toBeInTheDocument();
    });

    it("stays one press away once the installments have moved from what was signed", async () => {
      const split = { ...first, amount: 20_000_000 };
      renderSection(() => signed, READS, { [PLAN_PATH]: () => plan([split]) }, confirmedOrder);
      const opener = await screen.findByRole("button", { name: /Lịch thanh toán đã ký/ });
      expect(opener).toHaveAttribute("aria-expanded", "false");
      await userEvent.click(opener);
      expect(await screen.findByRole("region", { name: "Lịch thanh toán" })).toBeInTheDocument();
    });

    it.each([
      [
        "they could not be read",
        () => {
          throw new ApiError(500, "INTERNAL_ERROR", "down");
        },
      ],
      ["the order has none", () => plan([])],
    ])("stays when %s", async (_, read) => {
      renderSection(() => signed, READS, { [PLAN_PATH]: read }, confirmedOrder);
      expect(await screen.findByRole("region", { name: "Lịch thanh toán" })).toBeInTheDocument();
    });

    it("stays for a reader without payment-installments:READ, who is asked for nothing", async () => {
      renderSection(() => signed, SALES, {}, confirmedOrder);
      expect(await screen.findByRole("region", { name: "Lịch thanh toán" })).toBeInTheDocument();
      expect(vi.mocked(api.get).mock.calls.some(([url]) => url === PLAN_PATH)).toBe(false);
    });
  });

  it("R5-12: a signed contract's own plan row carries dueDate (not dueOn) and daysOverdue", async () => {
    const signed = {
      ...contractSent,
      status: "SIGNED",
      signedOn: "2026-11-17",
      version: 2,
      paymentPlan: contractSent.paymentPlan.map((entry, index) =>
        index === 0 ? { ...entry, dueDate: "2026-11-20", daysOverdue: 4 } : entry,
      ),
    };
    // No installment permission: only the contract's plan says when the row falls due.
    renderSection(() => signed);
    expect(await screen.findByText("20/11/2026")).toBeInTheDocument();
    expect(screen.getByText("quá hạn 4 ngày")).toBeInTheDocument();
  });

  it("GIAO-DIEN §3.2: the contract history is a section at the end of the block, never toggled", async () => {
    renderSection(() => contractDraft, SALES, {
      [`${PATH}/history`]: () => [contractDraft, contractCancelled],
    });
    const history = await screen.findByRole("region", { name: "Lịch sử hợp đồng" });
    expect(within(history).getByText(contractCancelled.contractNumber)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /lịch sử hợp đồng/ })).toBeNull();
  });

  it("a history that cannot be loaded says so once: it is not asked for again and again", async () => {
    const down = () => {
      throw new ApiError(500, "INTERNAL_ERROR", "down");
    };
    const { get } = renderSection(() => contractSent, SALES, {
      [`${PATH}/history`]: down,
      [`${PATH}/revisions`]: down,
    });
    const history = await screen.findByRole("region", { name: "Lịch sử hợp đồng" });
    expect(within(history).getAllByRole("button", { name: "Thử lại" })).toHaveLength(2);
    await new Promise((resolve) => setTimeout(resolve, 200));
    for (const path of ["history", "revisions"])
      expect(get.mock.calls.filter(([url]) => url === `${PATH}/${path}`)).toHaveLength(1);
  });

  it("a contract that was never sent nor replaced has no history: no empty frame", async () => {
    renderSection(() => contractDraft, SALES, { [`${PATH}/history`]: () => [contractDraft] });
    await screen.findByRole("heading", { name: /^Hợp đồng/ });
    await waitFor(() =>
      expect(screen.queryByRole("region", { name: "Lịch sử hợp đồng" })).toBeNull(),
    );
  });
});

describe("Record signed — round 5", () => {
  const CONVERSATION = "c4a70000-0000-4000-8000-000000000101";
  const chat = {
    "/chat/conversations": () => ({ items: [{ id: CONVERSATION }] }),
    [`/chat/conversations/${CONVERSATION}/messages`]: () => ({
      items: [
        {
          visibility: "CUSTOMER",
          senderType: "CUSTOMER",
          sentAt: "2026-11-18T03:00:00Z",
          attachments: [
            { id: "a1", fileName: "hd-da-ky.pdf", contentType: "application/pdf", sizeBytes: 900 },
            { id: "a2", fileName: "ghi-chu.txt", contentType: "text/plain", sizeBytes: 10 },
          ],
        },
        {
          visibility: "STAFF",
          senderType: "STAFF",
          sentAt: "2026-11-18T04:00:00Z",
          attachments: [
            { id: "a3", fileName: "noi-bo.pdf", contentType: "application/pdf", sizeBytes: 9 },
          ],
        },
      ],
    }),
    [`/chat/conversations/${CONVERSATION}/attachments/a1/link`]: () => ({
      url: "https://files.example.test/hd-da-ky.pdf",
    }),
  };

  it("B1: the signing date is a date picker", async () => {
    renderSection(() => contractSent);
    await userEvent.click(await screen.findByRole("button", { name: /Ghi nhận đã ký/ }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByLabelText(/^Ngày ký/).tagName).toBe("INPUT");
  });

  it("L-11: a file the customer sent in the chat can be used as the signed copy", async () => {
    const fetchMock = vi.fn(
      async () => new Response("%PDF-1.4", { headers: { "content-type": "application/pdf" } }),
    );
    vi.stubGlobal("fetch", fetchMock);
    renderSection(() => contractSent, [...SALES, CHAT_PERMISSIONS.read], chat);
    await userEvent.click(await screen.findByRole("button", { name: /Ghi nhận đã ký/ }));
    const dialog = await screen.findByRole("dialog");
    // Only the customer-visible PDF is offered: not the text file, not the internal note's file.
    const use = await within(dialog).findByRole("button", { name: "Dùng file hd-da-ky.pdf" });
    expect(within(dialog).queryByText("ghi-chu.txt")).not.toBeInTheDocument();
    expect(within(dialog).queryByText("noi-bo.pdf")).not.toBeInTheDocument();
    await userEvent.click(use);
    await waitFor(() =>
      expect(
        within(dialog).getByRole("button", { name: "Dùng file hd-da-ky.pdf" }),
      ).toHaveAttribute("aria-pressed", "true"),
    );
    expect(fetchMock).toHaveBeenCalledWith("https://files.example.test/hd-da-ky.pdf");
    expect(within(dialog).getAllByText("hd-da-ky.pdf").length).toBeGreaterThan(1);
  });

  describe("S06-5 — files for the signed copy (a thread can carry several contracts)", () => {
    const THIS_CONTEXT = "ctx-this";
    const OTHER_CONTEXT = "ctx-other";
    const file = (id: string, name: string) => ({
      id,
      fileName: name,
      contentType: "application/pdf",
      sizeBytes: 9,
    });
    const message = (
      sentAt: string,
      attachment: ReturnType<typeof file>,
      extra: Record<string, unknown> = {},
    ) => ({
      visibility: "CUSTOMER",
      senderType: "CUSTOMER",
      sentAt,
      attachments: [attachment],
      ...extra,
    });
    const thread = (items: unknown[]) => ({
      "/chat/conversations": () => ({
        items: [
          {
            id: CONVERSATION,
            contexts: [
              { id: THIS_CONTEXT, kind: "CONTRACT", refId: contractSent.id },
              { id: OTHER_CONTEXT, kind: "CONTRACT", refId: "another-contract" },
            ],
          },
        ],
      }),
      [`/chat/conversations/${CONVERSATION}/messages`]: () => ({ items }),
      [`/chat/conversations/${CONVERSATION}/attachments/a2/link`]: () => ({
        url: "https://files.example.test/ban-ky-lan-2.pdf",
      }),
      [`/chat/conversations/${CONVERSATION}/attachments/a1/link`]: () => ({
        url: "https://files.example.test/ban-ky-lan-1.pdf",
      }),
    });
    const fetchPdf = () =>
      vi.stubGlobal(
        "fetch",
        vi.fn(
          async () => new Response("%PDF-1.4", { headers: { "content-type": "application/pdf" } }),
        ),
      );
    async function openSign(items: unknown[]) {
      fetchPdf();
      renderSection(() => contractSent, [...SALES, CHAT_PERMISSIONS.read], thread(items));
      await userEvent.click(await screen.findByRole("button", { name: /Ghi nhận đã ký/ }));
      const dialog = await screen.findByRole("dialog");
      const buttons = await within(dialog).findAllByRole("button", { name: /^Dùng file / });
      return { dialog, buttons };
    }

    it("lists only files sent after this contract was sent and not tied to another contract, newest first, two lines each; nothing is chosen when the BE ties no file to this contract", async () => {
      const { dialog, buttons } = await openSign([
        // Before the contract was sent (2026-11-16T03:00): a copy of another contract.
        message("2026-11-15T03:00:00Z", file("old", "hop-dong-cu.pdf")),
        message("2026-11-17T03:00:00Z", file("a1", "ban-ky-lan-1.pdf")),
        message("2026-11-18T03:00:00Z", file("a2", "ban-ky-lan-2.pdf")),
        // The BE ties this one to ANOTHER contract of the thread.
        message("2026-11-19T03:00:00Z", file("x", "hop-dong-khac.pdf"), {
          contextId: OTHER_CONTEXT,
        }),
      ]);
      expect(within(dialog).queryByText("hop-dong-cu.pdf")).not.toBeInTheDocument();
      expect(within(dialog).queryByText("hop-dong-khac.pdf")).not.toBeInTheDocument();
      expect(buttons.map((button) => button.getAttribute("aria-label"))).toEqual([
        "Dùng file ban-ky-lan-2.pdf",
        "Dùng file ban-ky-lan-1.pdf",
      ]);
      // No message says which contract these belong to: Sale chooses, nothing is used already.
      for (const button of buttons) expect(button).toHaveAttribute("aria-pressed", "false");
      expect(within(dialog).getByText("Chưa chọn tệp")).toBeInTheDocument();
      const row = (buttons[0] as HTMLElement).closest("li") as HTMLElement;
      expect(row).toHaveTextContent(/Khách gửi · .*· mới nhất/);
      expect(within(row).getByText("ban-ky-lan-2.pdf").className).toContain("block");
    });

    it("a customer file the BE ties to this contract is chosen already", async () => {
      const { dialog, buttons } = await openSign([
        message("2026-11-17T03:00:00Z", file("a1", "ban-ky-lan-1.pdf")),
        message("2026-11-18T03:00:00Z", file("a2", "ban-ky-lan-2.pdf"), {
          contextId: THIS_CONTEXT,
        }),
      ]);
      await waitFor(() =>
        expect(
          within(dialog).getByRole("button", { name: "Dùng file ban-ky-lan-2.pdf" }),
        ).toHaveAttribute("aria-pressed", "true"),
      );
      expect(buttons[1]).toHaveAttribute("aria-pressed", "false");
    });

    it("a file staff sent is never chosen already, even tied to this contract", async () => {
      const { dialog, buttons } = await openSign([
        message("2026-11-18T03:00:00Z", file("a2", "ban-ky-lan-2.pdf"), {
          senderType: "STAFF",
          contextId: THIS_CONTEXT,
        }),
      ]);
      expect(buttons[0]).toHaveAttribute("aria-pressed", "false");
      expect(within(dialog).getByText("Chưa chọn tệp")).toBeInTheDocument();
      expect(within(dialog).getByText(/Nhân viên gửi/)).toBeInTheDocument();
    });

    it("a file Sale chose while the chosen-already one was still downloading is not replaced", async () => {
      let release: (response: Response) => void = () => undefined;
      vi.stubGlobal(
        "fetch",
        vi.fn(
          () =>
            new Promise<Response>((resolve) => {
              release = resolve;
            }),
        ),
      );
      renderSection(
        () => contractSent,
        [...SALES, CHAT_PERMISSIONS.read],
        thread([
          message("2026-11-18T03:00:00Z", file("a2", "ban-ky-lan-2.pdf"), {
            contextId: THIS_CONTEXT,
          }),
        ]),
      );
      await userEvent.click(await screen.findByRole("button", { name: /Ghi nhận đã ký/ }));
      const dialog = await screen.findByRole("dialog");
      await within(dialog).findByRole("button", { name: "Dùng file ban-ky-lan-2.pdf" });
      // Sale picks a file from the computer before the download ends.
      const own = new File(["x"], "scan-cua-toi.pdf", { type: "application/pdf" });
      await userEvent.upload(dialog.querySelector('input[type="file"]') as HTMLInputElement, own);
      expect(within(dialog).getByText("scan-cua-toi.pdf")).toBeInTheDocument();
      release(new Response("%PDF-1.4", { headers: { "content-type": "application/pdf" } }));
      await waitFor(() => expect(fetch).toHaveBeenCalled());
      await new Promise((resolve) => setTimeout(resolve, 50));
      expect(within(dialog).getByText("scan-cua-toi.pdf")).toBeInTheDocument();
      expect(
        within(dialog).getByRole("button", { name: "Dùng file ban-ky-lan-2.pdf" }),
      ).toHaveAttribute("aria-pressed", "false");
    });
  });

  it("L-11: without chat access nothing is offered", async () => {
    renderSection(() => contractSent, SALES, chat);
    await userEvent.click(await screen.findByRole("button", { name: /Ghi nhận đã ký/ }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).queryByText("Hoặc dùng file đã gửi trong chat")).not.toBeInTheDocument();
  });
});
