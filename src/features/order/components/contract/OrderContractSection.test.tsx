import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { focusManager } from "@tanstack/react-query";
import { afterEach, describe, expect, it, onTestFinished, vi } from "vitest";

import {
  CUSTOMER_CREDIT_PROFILE_PERMISSIONS,
  ORDER_PERMISSIONS,
  SALES_CONTRACT_PERMISSIONS,
} from "@/constants";
import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
import { toast } from "@/components/shared/Toast";

import {
  CONTRACT_LINE_ID,
  CONTRACT_ORDER_ID,
  contractCancelled,
  contractDraft,
  contractDraftOverdue,
  contractDraftPendingReview,
  contractDraftReviewRejected,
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
import { orderDtoSchema } from "../../schemas";

import { ContractSectionScreen } from "../../__fixtures__/contract-section";

import type { PermissionCode } from "@/lib/auth";
import type { Order } from "../../types";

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

/** Giả lập đơn được tải lại sau khi ký (mutation invalidate `orderKeys.all`). */
function Harness({ can, next }: { can: (code: PermissionCode) => boolean; next: Order }) {
  const [order, setOrder] = useState<Order>(draftOrder);
  return (
    <>
      <button type="button" onClick={() => setOrder(next)}>
        tải lại đơn
      </button>
      <ContractSectionScreen order={order} can={can} />
    </>
  );
}

function renderSection(contract: () => unknown, order: Order = draftOrder, permissions = SALES) {
  const get = mockOrderApiGet(permissions, { [PATH]: contract });
  const can = (code: PermissionCode) => permissions.includes(code);
  renderOrderScreen(<ContractSectionScreen order={order} can={can} />);
  return { get };
}

afterEach(() => vi.restoreAllMocks());

describe("Hợp đồng — đọc (B1)", () => {
  it("keeps finance visible without contract-read permission", () => {
    mockOrderApiGet([], {});
    renderOrderScreen(
      <ContractSectionScreen order={draftOrder} can={() => false}>
        <section aria-label="Tài chính">Tài chính đơn</section>
      </ContractSectionScreen>,
    );
    expect(screen.getByRole("region", { name: "Tài chính" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: /^Hợp đồng/ })).toBeNull();
  });

  it("reads like the paper: delivery, payment, terms, signers; then finance, then history", async () => {
    mockOrderApiGet(SALES, {
      [PATH]: () => contractSent,
      [`${PATH}/signatures`]: () => ({ customer: null, company: null }),
      [`${PATH}/history`]: () => [contractSent, contractCancelled],
    });
    renderOrderScreen(
      <ContractSectionScreen order={draftOrder} can={(code) => SALES.includes(code)}>
        <section aria-label="Tài chính">Tài chính đơn</section>
      </ContractSectionScreen>,
    );
    const history = await screen.findByRole("heading", { name: "Lịch sử hợp đồng" });
    const inOrder = [
      screen.getByRole("region", { name: "Các bên" }),
      ...["Lịch giao", "Lịch thanh toán", "Điều khoản", "Người ký"].map((name) =>
        screen.getByRole("heading", { level: 3, name }),
      ),
      screen.getByRole("region", { name: "Tài chính" }),
      history,
    ];
    for (const [index, next] of inOrder.slice(1).entries())
      expect(
        (inOrder[index] as HTMLElement).compareDocumentPosition(next) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
  });

  it("keeps one save/discard pair in the draft's fixed action bar", async () => {
    renderSection(() => contractDraft);
    await userEvent.click(await contractAction("Sửa"));
    const save = screen.getByRole("button", { name: "Lưu hợp đồng" });
    const bar = save.closest("[data-form-bottom-bar]");
    expect(bar).toHaveClass("fixed", "bottom-0");
    expect(bar).toContainElement(screen.getByRole("button", { name: "Bỏ thay đổi" }));
    expect(screen.getAllByRole("button", { name: "Lưu hợp đồng" })).toHaveLength(1);
  });

  it("kế hoạch 2: 404 SALES_CONTRACT_NOT_FOUND + đơn Nháp → 'Lập hợp đồng' gửi POST không body ngay, không hỏi lại", async () => {
    renderSection(() => {
      throw new ApiError(404, "SALES_CONTRACT_NOT_FOUND", "Đơn chưa có hợp đồng.");
    });
    const post = vi.spyOn(api, "post").mockResolvedValue({ data: contractDraft });
    expect(await screen.findByText("Đơn chưa có hợp đồng.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Lập hợp đồng" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    await waitFor(() => expect(post).toHaveBeenCalledWith(PATH, {}));
  });

  it("kế hoạch 2: vừa lập xong → form soạn mở thẳng, bốn phần theo thứ tự, giá trị mặc định gắn 'Gợi ý'", async () => {
    let created = false;
    renderSection(() => {
      if (!created) throw new ApiError(404, "SALES_CONTRACT_NOT_FOUND", "Đơn chưa có hợp đồng.");
      return contractDraft;
    });
    vi.spyOn(api, "post").mockImplementation(async () => {
      created = true;
      return { data: contractDraft };
    });
    await userEvent.click(await screen.findByRole("button", { name: "Lập hợp đồng" }));
    const form = await screen.findByRole("button", { name: "Lưu hợp đồng" });
    const headings = within(form.closest("form") as HTMLElement)
      .getAllByRole("heading", { level: 3 })
      .map((heading) => heading.textContent ?? "");
    // The parts of the paper, in the order Sales work.
    expect(headings[0]).toMatch(/^Lịch giao/);
    expect(headings[1]).toMatch(/^Lịch thanh toán/);
    expect(headings[2]).toMatch(/^Điều khoản/);
    expect(headings.filter((text) => text.includes("Gợi ý")).length).toBeGreaterThan(0);
    // The default mock answers ready: no part has anything missing, and none says so.
    expect(headings.join()).not.toMatch(/Còn thiếu|Xong/);
  });

  it("409 CUSTOMER_LEGAL_PROFILE_MISSING → link to the legal profile that comes back to the contract (BO-UX-30)", async () => {
    renderSection(() => {
      throw new ApiError(404, "SALES_CONTRACT_NOT_FOUND", "Đơn chưa có hợp đồng.");
    });
    const message = "Khách chưa có hồ sơ pháp lý: nhập địa chỉ và người đại diện trước.";
    vi.spyOn(api, "post").mockRejectedValue(
      new ApiError(409, "CUSTOMER_LEGAL_PROFILE_MISSING", message),
    );
    await userEvent.click(await screen.findByRole("button", { name: "Lập hợp đồng" }));
    expect(await screen.findByText(new RegExp(message))).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Nhập thông tin pháp lý" })).toHaveAttribute(
      "href",
      `/admin/customers/${draftOrder.customerId}?legalProfile=edit&returnTo=${encodeURIComponent(
        `/admin/orders/${draftOrder.orderId}#contract`,
      )}#legal-profile`,
    );
  });

  it("hiện số hợp đồng, lịch giao, lịch thanh toán của BE", async () => {
    renderSection(() => contractSent);
    expect(await screen.findByText("HD-20261120-900001-1")).toBeInTheDocument();
    expect(screen.getByText("Đã gửi")).toBeInTheDocument();
    // One row a product, one column a batch, and what the batches come to
    const goods = screen.getByRole("row", { name: /LY-GIAY-DEMO-12OZ-XANH/ });
    expect(within(goods).getAllByText("30 thùng")).toHaveLength(2);
    expect(within(goods).getAllByText("30.000 cái")).toHaveLength(2);
    expect(within(goods).getByText("60 thùng")).toBeInTheDocument();
    // A window of several days reads as its last day, the one the contract is held to; its first day stands under it
    const due = screen.getByRole("row", { name: /^Hạn giao/ });
    expect(
      within(due)
        .getAllByRole("cell")
        .map((cell) => cell.textContent),
    ).toEqual(["11/12/2099từ 09/12/2099", "25/12/2099từ 23/12/2099", ""]);
    expect(screen.getByText("Đặt cọc khi ký")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Ghi nhận đã ký/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Gửi hợp đồng/ })).not.toBeInTheDocument();
    expect(screen.queryByText(/Giá trị đợt là/)).not.toBeInTheDocument();
    // Giải thích nằm ở biểu tượng (i) cạnh tên hàng "Giá trị đợt", không còn nút chữ dưới bảng.
    const valueHeader = screen.getByRole("rowheader", { name: /Giá trị đợt/ });
    await userEvent.hover(
      within(valueHeader).getByRole("button", { name: "Giải thích giá trị đợt" }),
    );
    expect(await screen.findByRole("tooltip")).toHaveTextContent("Giá trị đợt là");
  });

  it("DS-02b: cảnh báo OVERDUE trên bản nháp → banner + 'Gửi Kế toán duyệt' mở hộp thoại nhắc lại (15 BR-11)", async () => {
    renderSection(() => contractDraftOverdue);
    expect(
      await screen.findByText("Khách đang có khoản quá hạn. Gửi lúc này sẽ chờ Kế toán duyệt."),
    ).toBeInTheDocument();
    // One answer at a time: a draft the accountant still has to approve is not also announced as ready to send
    expect(screen.queryByText("Đủ điều kiện gửi")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Gửi duyệt" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText(/cho tới khi Kế toán duyệt/)).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Gửi Kế toán duyệt" })).toBeInTheDocument();
  });
});

describe("15 BR-11 — hợp đồng chờ Kế toán duyệt tín dụng (BE PR #486)", () => {
  it("Gửi trả 200 creditReview PENDING → báo 'chưa được gửi', không báo đã gửi", async () => {
    renderSection(() => contractDraftOverdue);
    vi.spyOn(api, "post").mockResolvedValue({ data: contractDraftPendingReview });
    const warning = vi.spyOn(toast, "warning").mockImplementation(() => "");
    const success = vi.spyOn(toast, "success").mockImplementation(() => "");
    await userEvent.click(await screen.findByRole("button", { name: "Gửi duyệt" }));
    const dialog = await screen.findByRole("dialog");
    await userEvent.click(within(dialog).getByRole("button", { name: "Gửi Kế toán duyệt" }));
    await waitFor(() =>
      expect(warning).toHaveBeenCalledWith(
        "Hợp đồng chưa được gửi: đang chờ Kế toán duyệt tín dụng.",
      ),
    );
    expect(success).not.toHaveBeenCalledWith("Đã gửi hợp đồng cho khách.");
  });

  it("PENDING → banner chờ duyệt, khoá Sửa / Gửi, 'Rút đề nghị' gửi version hiện tại", async () => {
    renderSection(() => contractDraftPendingReview);
    expect(await screen.findByText(/Đang chờ Kế toán duyệt tín dụng/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Sửa$/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Gửi hợp đồng/ })).not.toBeInTheDocument();
    const post = vi.spyOn(api, "post").mockResolvedValue({ data: contractDraftReviewRejected });
    await userEvent.click(screen.getByRole("button", { name: "Rút đề nghị" }));
    const dialog = await screen.findByRole("dialog");
    await userEvent.click(within(dialog).getByRole("button", { name: "Rút đề nghị" }));
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(`${PATH}/credit-review/withdrawal`, { version: 1 }),
    );
  });

  it("PENDING + thiếu quyền sales-contracts:UPDATE → không có 'Rút đề nghị'", async () => {
    renderSection(() => contractDraftPendingReview, draftOrder, [
      ORDER_PERMISSIONS.viewPage,
      ORDER_PERMISSIONS.read,
      SALES_CONTRACT_PERMISSIONS.read,
    ]);
    expect(await screen.findByText(/Đang chờ Kế toán duyệt tín dụng/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Rút đề nghị" })).not.toBeInTheDocument();
  });

  it("lượt gần nhất REJECTED, không còn chờ → hiện lý do từ chối, Sửa / Gửi mở lại", async () => {
    renderSection(() => contractDraftReviewRejected);
    expect(await screen.findByText("Kế toán đã từ chối duyệt tín dụng.")).toBeInTheDocument();
    expect(
      screen.getByText("Lý do: Giảm phần trả sau giao xuống dưới 10 triệu."),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Gửi hợp đồng/ })).toBeInTheDocument();
  });

  it("Kế toán từ chối tín dụng rồi Quản lý từ chối điều khoản → còn đủ hai lý do", async () => {
    renderSection(() => ({
      ...contractDraftReviewRejected,
      termsReview: "REJECTED",
      termsReviewDetail: { note: "Phạt chậm giao vượt mức cho phép." },
    }));
    expect(await screen.findByText("Phạt chậm giao vượt mức cho phép.")).toBeInTheDocument();
    expect(
      screen.getByText("Lý do: Giảm phần trả sau giao xuống dưới 10 triệu."),
    ).toBeInTheDocument();
  });
});

describe("TC-F04-02 — editor lịch giao / lịch thanh toán", () => {
  it("lệch Σ thùng → 'Thiếu 5 thùng' ở cuối dòng hàng; fieldErrors BE gắn đúng ô và banner", async () => {
    renderSection(() => contractDraft);
    await userEvent.click(await contractAction("Sửa"));
    const cartons = screen.getByLabelText("Đợt 1 — LY-GIAY-DEMO-12OZ-XANH (thùng)");
    await userEvent.clear(cartons);
    await userEvent.type(cartons, "25");
    expect(screen.getByText("Thiếu 5 thùng")).toBeInTheDocument();

    const message =
      "Dòng LY-GIAY-DEMO-12OZ-XANH: tổng số thùng qua các đợt giao là 55, khác số thùng của dòng đơn là 60.";
    const put = vi.spyOn(api, "put").mockRejectedValue(
      new ApiError(
        409,
        "DELIVERY_SCHEDULE_INVALID",
        "Lịch giao không hợp lệ.",
        undefined,
        undefined,
        undefined,
        [
          { field: "deliverySchedule", message },
          {
            field: "deliverySchedule[1].windowStart",
            message: "Cửa sổ giao không được ở quá khứ.",
          },
        ],
      ),
    );
    await userEvent.click(screen.getByRole("button", { name: "Lưu hợp đồng" }));
    await waitFor(() => expect(put).toHaveBeenCalled());
    const body = put.mock.calls[0]?.[1] as {
      version: number;
      deliverySchedule: { lines: unknown[] }[];
    };
    expect(body.version).toBe(0);
    expect(body.deliverySchedule[0]?.lines).toEqual([
      { orderLineId: CONTRACT_LINE_ID, cartons: 25 },
    ]);
    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(screen.getByText("Cửa sổ giao không được ở quá khứ.")).toBeInTheDocument();
    expect(screen.getByText("Lịch giao không hợp lệ.")).toBeInTheDocument();
  });

  it("S06-4: sau khi lưu hợp đồng, trang cuộn về đầu khối Hợp đồng (thấy nút Gửi hợp đồng và trạng thái)", async () => {
    const scrollIntoView = vi.fn();
    const original = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = scrollIntoView;
    onTestFinished(() => {
      Element.prototype.scrollIntoView = original;
    });
    renderSection(() => contractDraft);
    // Opening the form starts at its top too: "Sửa" stands well down the order's page.
    await userEvent.click(await contractAction("Sửa"));
    await waitFor(() => expect(scrollIntoView).toHaveBeenCalledOnce());
    expect((scrollIntoView.mock.contexts[0] as HTMLElement).id).toBe("contract");
    scrollIntoView.mockClear();
    vi.spyOn(api, "put").mockResolvedValue({ data: contractDraft });
    await userEvent.click(screen.getByRole("button", { name: "Lưu hợp đồng" }));
    await waitFor(() => expect(scrollIntoView).toHaveBeenCalled());
    const target = scrollIntoView.mock.contexts[0] as HTMLElement;
    expect(target.id).toBe("contract");
    expect(scrollIntoView).toHaveBeenCalledWith(expect.objectContaining({ block: "start" }));
    // The editor is closed and the summary with its actions is what the user lands on.
    expect(await screen.findByRole("button", { name: /Gửi hợp đồng/ })).toBeInTheDocument();
  });

  it("đợt % → body percent; BEFORE_DELIVERY không gửi số ngày", async () => {
    renderSection(() => contractDraft);
    await userEvent.click(await contractAction("Sửa"));
    const put = vi.spyOn(api, "put").mockResolvedValue({ data: contractDraft });
    await userEvent.click(screen.getByRole("button", { name: "Lưu hợp đồng" }));
    await waitFor(() => expect(put).toHaveBeenCalled());
    const body = put.mock.calls[0]?.[1] as { paymentPlan: Record<string, unknown>[] };
    expect(body.paymentPlan[0]).toEqual({
      name: "Đặt cọc khi ký",
      milestone: "ON_SIGNING",
      percent: 30,
      dueDays: 3,
    });
    expect(body.paymentPlan[1]).toEqual({
      name: "Thanh toán trước giao đợt 1",
      milestone: "BEFORE_DELIVERY",
      amount: 27_142_500,
      deliveryBatchSeq: 1,
    });
  });
});

describe("WF-02 N10 — đổi mốc khỏi ON_SIGNING", () => {
  it("số ngày mặc định 3 bị xoá; số ngày do người dùng nhập khác 3 được giữ", async () => {
    renderSection(() => contractDraft);
    await userEvent.click(await contractAction("Sửa"));
    const days = screen.getByRole("textbox", { name: "Đợt 1 — số ngày" });
    expect(days).toHaveValue("3");
    await pickOrderSelectOption(userEvent, "Đợt 1 — mốc", "Sau giao");
    expect(days).toHaveValue("");
    await userEvent.type(days, "7");
    await pickOrderSelectOption(userEvent, "Đợt 1 — mốc", "Khi ký");
    expect(days).toHaveValue("7");
    await pickOrderSelectOption(userEvent, "Đợt 1 — mốc", "Sau giao");
    expect(days).toHaveValue("7");
  });
});

describe("WF-02 mục 7 — form cũ không ghi đè bản mới", () => {
  const newer = { ...contractDraft, version: 1, freeSampleRounds: 7, returnWindowDays: 21 };
  const refetchFocus = () => {
    focusManager.setFocused(false);
    focusManager.setFocused(true);
  };

  async function openWhileNewerArrives() {
    let current: unknown = contractDraft;
    renderSection(() => current);
    await userEvent.click(await contractAction("Sửa"));
    const samples = await screen.findByLabelText(/In mẫu miễn phí/);
    await userEvent.clear(samples);
    await userEvent.type(samples, "3");
    current = newer;
    refetchFocus();
    return samples;
  }

  it("bản mới về khi đang sửa → cảnh báo, nút Lưu khoá, không gọi PUT", async () => {
    await openWhileNewerArrives();
    expect(await screen.findByText(/vừa được người khác lưu/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Lưu hợp đồng" })).toBeDisabled();
    expect(screen.getByLabelText(/In mẫu miễn phí/)).toHaveValue("3");
  });

  it("bấm Tải lại → form mang giá trị bản mới, Lưu gửi version mới", async () => {
    await openWhileNewerArrives();
    await userEvent.click(await screen.findByRole("button", { name: "Tải lại theo bản mới" }));
    expect(screen.getByLabelText(/In mẫu miễn phí/)).toHaveValue("7");
    expect(screen.queryByText(/vừa được người khác lưu/)).not.toBeInTheDocument();
    const put = vi.spyOn(api, "put").mockResolvedValue({ data: newer });
    await userEvent.click(screen.getByRole("button", { name: "Lưu hợp đồng" }));
    await waitFor(() => expect(put).toHaveBeenCalledTimes(1));
    expect((put.mock.calls[0]?.[1] as { version: number }).version).toBe(1);
  });

  it("PUT 409 OPTIMISTIC_LOCK → không tự gửi lại, cảnh báo hiện", async () => {
    let current: unknown = contractDraft;
    renderSection(() => current);
    await userEvent.click(await contractAction("Sửa"));
    const put = vi.spyOn(api, "put").mockImplementation(async () => {
      current = newer; // BE đã có bản mới: lần tải lại sau 409 mang version mới
      throw new ApiError(409, "OPTIMISTIC_LOCK", "OPTIMISTIC_LOCK");
    });
    await userEvent.click(screen.getByRole("button", { name: "Lưu hợp đồng" }));
    expect(await screen.findByText(/vừa được người khác sửa/)).toBeInTheDocument();
    expect(await screen.findByText(/vừa được người khác lưu/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Lưu hợp đồng" })).toBeDisabled();
    expect(put).toHaveBeenCalledTimes(1);
  });
});

describe("TC-F04-03 — ghi nhận đã ký", () => {
  it("multipart file + version + signedOn; sau khi ký hiện đúng nhánh ON_HOLD tín dụng", async () => {
    mockOrderApiGet(SALES, { [PATH]: () => contractSent });
    const can = (code: PermissionCode) => SALES.includes(code);
    const held = { ...draftOrder, status: "On Hold" as const, holdReason: "CREDIT" as const };
    renderOrderScreen(<Harness can={can} next={held} />);
    const post = vi
      .spyOn(api, "post")
      .mockResolvedValue({ data: { ...contractSent, status: "SIGNED", version: 2 } });
    await userEvent.click(await screen.findByRole("button", { name: /Ghi nhận đã ký/ }));
    const dialog = await screen.findByRole("dialog");
    const file = new File(["%PDF-1.4"], "hd-da-ky.pdf", { type: "application/pdf" });
    await userEvent.upload(within(dialog).getByLabelText(/File đã ký/), file);
    await userEvent.click(within(dialog).getByRole("button", { name: "Ghi nhận đã ký" }));
    await waitFor(() => expect(post).toHaveBeenCalled());
    const [url, form] = post.mock.calls[0] ?? [];
    expect(url).toBe(`${PATH}/signature`);
    expect((form as FormData).get("version")).toBe("1");
    expect((form as FormData).get("signedOn")).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect((form as FormData).get("file")).toBeInstanceOf(File);

    await userEvent.click(screen.getByRole("button", { name: "tải lại đơn" }));
    expect(
      await screen.findByText("Đã ký. Đơn đang chờ Kế toán duyệt tín dụng."),
    ).toBeInTheDocument();
  });
});

describe("WF-02 audit — gợi ý số tiền, gửi, file ký", () => {
  const SUGGESTION = `${PATH}/payment-plan-suggestion`;

  it("mục 7: lịch thanh toán đã sửa → hỏi trước khi gợi ý thay, chưa gọi BE", async () => {
    const { get } = renderSection(() => contractDraft);
    await userEvent.click(await contractAction("Sửa"));
    const value = screen.getByLabelText("Đợt 1 — giá trị");
    await userEvent.clear(value);
    await userEvent.type(value, "40");
    await userEvent.click(screen.getByRole("button", { name: /Gợi ý số tiền theo đợt giao/ }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("Thay lịch thanh toán đang sửa?")).toBeInTheDocument();
    expect(get.mock.calls.some(([url]) => url === SUGGESTION)).toBe(false);
    // Huỷ: số đang sửa còn nguyên.
    await userEvent.click(within(dialog).getByRole("button", { name: "Quay lại" }));
    expect(screen.getByLabelText("Đợt 1 — giá trị")).toHaveValue("40");
  });

  it("mục 7: sửa số tiền sau một lần gợi ý → lần gợi ý sau vẫn hỏi trước khi thay", async () => {
    const suggestion = {
      contractId: contractDraft.id,
      version: 0,
      totalAmount: 77_550_000,
      paymentPlan: contractDraft.paymentPlan.map((entry) => ({ ...entry, percent: undefined })),
    };
    const get = mockOrderApiGet(SALES, {
      [PATH]: () => contractDraft,
      [SUGGESTION]: () => suggestion,
    });
    const can = (code: PermissionCode) => SALES.includes(code);
    renderOrderScreen(<ContractSectionScreen order={draftOrder} can={can} />);
    await userEvent.click(await contractAction("Sửa"));
    // Lần 1: chưa sửa gì → gợi ý điền ngay, không hỏi.
    await userEvent.click(screen.getByRole("button", { name: /Gợi ý số tiền theo đợt giao/ }));
    await waitFor(() => expect(screen.getByLabelText("Đợt 1 — giá trị")).toHaveValue("23.265.000"));
    expect(screen.queryByText("Thay lịch thanh toán đang sửa?")).not.toBeInTheDocument();
    // Sale sửa số tiền gợi ý.
    const value = screen.getByLabelText("Đợt 1 — giá trị");
    await userEvent.clear(value);
    await userEvent.type(value, "20000000");
    const calls = get.mock.calls.filter(([url]) => url === SUGGESTION).length;
    // Lần 2: phải hỏi, không gọi BE, không ghi đè.
    await userEvent.click(screen.getByRole("button", { name: /Gợi ý số tiền theo đợt giao/ }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("Thay lịch thanh toán đang sửa?")).toBeInTheDocument();
    expect(get.mock.calls.filter(([url]) => url === SUGGESTION)).toHaveLength(calls);
    await userEvent.click(within(dialog).getByRole("button", { name: "Quay lại" }));
    expect(screen.getByLabelText("Đợt 1 — giá trị")).toHaveValue("20.000.000");
  });

  it("mục 7: lịch giao đang sửa chưa lưu → nhắc lưu trước, không gợi ý", async () => {
    const { get } = renderSection(() => contractDraft);
    await userEvent.click(await contractAction("Sửa"));
    const cartons = screen.getByLabelText("Đợt 1 — LY-GIAY-DEMO-12OZ-XANH (thùng)");
    await userEvent.clear(cartons);
    await userEvent.type(cartons, "25");
    await userEvent.click(screen.getByRole("button", { name: /Gợi ý số tiền theo đợt giao/ }));
    expect(await screen.findByText(/Lịch giao đang sửa chưa lưu/)).toBeInTheDocument();
    expect(get.mock.calls.some(([url]) => url === SUGGESTION)).toBe(false);
  });

  it.each([
    [
      "CUSTOMER_NOT_ACTIVE",
      /Khách chưa ở trạng thái Hoạt động\. Kích hoạt hoặc gỡ chặn rồi gửi lại/,
    ],
    ["PAYMENT_SCHEDULE_NEEDS_CREDIT", /Khách chưa có hạn mức\. Nhờ Kế toán cấp.*Trước giao/],
  ])(
    "R7: gửi bị BE từ chối vì %s → câu nói vì sao và ai gỡ ngay trong hộp thoại, không phải câu BE trơ",
    async (code, expected) => {
      renderSection(() => contractDraft);
      vi.spyOn(api, "post").mockRejectedValue(new ApiError(409, code, "English BE sentence."));
      await userEvent.click(await screen.findByRole("button", { name: /Gửi hợp đồng/ }));
      const dialog = await screen.findByRole("dialog");
      await userEvent.click(within(dialog).getByRole("button", { name: "Gửi hợp đồng" }));
      expect(await within(dialog).findByText(expected)).toBeInTheDocument();
      expect(within(dialog).queryByText("English BE sentence.")).toBeNull();
      // The dialog stays open so Sale can read it, and no "edit and resend" tail that does not apply.
      expect(within(dialog).queryByText(/Huỷ hộp thoại, bấm Sửa/)).toBeNull();
    },
  );

  it("kế hoạch 2: gửi bị từ chối kèm fieldErrors → đóng hộp thoại, mở form, tô ô lỗi, con trỏ tới ô đầu tiên", async () => {
    renderSection(() => contractDraft);
    vi.spyOn(api, "post").mockRejectedValue(
      new ApiError(
        409,
        "DELIVERY_SCHEDULE_INVALID",
        "Lịch giao không hợp lệ.",
        undefined,
        undefined,
        undefined,
        [
          {
            field: "deliverySchedule[0].windowStart",
            message: "Cửa sổ giao không được ở quá khứ.",
          },
        ],
      ),
    );
    await userEvent.click(await screen.findByRole("button", { name: /Gửi hợp đồng/ }));
    const dialog = await screen.findByRole("dialog");
    await userEvent.click(within(dialog).getByRole("button", { name: "Gửi hợp đồng" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    const field = await screen.findByLabelText("Đợt 1 giao chậm nhất");
    expect(await screen.findByText("Cửa sổ giao không được ở quá khứ.")).toBeInTheDocument();
    await waitFor(() => expect(field).toHaveFocus());
    expect(field).toHaveAttribute("aria-invalid", "true");
  });

  it("lỗi 2: file scan trên 25 MB bị chặn ngay trên form, nói rõ giới hạn", async () => {
    renderSection(() => contractSent);
    const post = vi.spyOn(api, "post");
    await userEvent.click(await screen.findByRole("button", { name: /Ghi nhận đã ký/ }));
    const dialog = await screen.findByRole("dialog");
    const file = new File(["%PDF-1.4"], "scan.pdf", { type: "application/pdf" });
    Object.defineProperty(file, "size", { value: 26 * 1024 * 1024 });
    await userEvent.upload(within(dialog).getByLabelText(/File đã ký/), file);
    expect(within(dialog).getByText("File quá lớn (tối đa 25 MB).")).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Ghi nhận đã ký" })).toBeDisabled();
    expect(post).not.toHaveBeenCalled();
  });

  it("lỗi 2: 413 của BFF hiện 'File quá lớn (tối đa 25 MB).' thay cho câu chung", async () => {
    renderSection(() => contractSent);
    vi.spyOn(api, "post").mockRejectedValue(
      new ApiError(413, "PAYLOAD_TOO_LARGE", "Không thể hoàn tất yêu cầu."),
    );
    await userEvent.click(await screen.findByRole("button", { name: /Ghi nhận đã ký/ }));
    const dialog = await screen.findByRole("dialog");
    const file = new File(["%PDF-1.4"], "scan.pdf", { type: "application/pdf" });
    await userEvent.upload(within(dialog).getByLabelText(/File đã ký/), file);
    await userEvent.click(within(dialog).getByRole("button", { name: "Ghi nhận đã ký" }));
    expect(await within(dialog).findByText("File quá lớn (tối đa 25 MB).")).toBeInTheDocument();
  });
});

describe("WF-02 BO-7 — hợp đồng: đợt đã qua, huỷ bởi người khác, loại file, mặc định ngày", () => {
  const pastWindow = {
    ...contractSent,
    deliverySchedule: contractSent.deliverySchedule.map((batch, i) =>
      i === 0 ? { ...batch, windowEnd: "2000-01-02" } : batch,
    ),
  };
  const cancelledRow = {
    ...contractSent,
    status: "CANCELLED",
    cancelledAt: "2026-11-18T03:00:00Z",
    cancellationReason: "Khách đổi số lượng",
  };

  it("mục 10: đợt có windowEnd đã qua → cảnh báo, nút Ghi nhận đã ký vẫn dùng được", async () => {
    renderSection(() => pastWindow);
    await userEvent.click(await screen.findByRole("button", { name: /Ghi nhận đã ký/ }));
    const dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).getByText(/Đợt giao 1 đã qua. Sau khi ký dùng 'Dời cửa sổ giao'/),
    ).toBeInTheDocument();
    const file = new File(["%PDF-1.4"], "scan.pdf", { type: "application/pdf" });
    await userEvent.upload(within(dialog).getByLabelText(/File đã ký/), file);
    expect(within(dialog).getByRole("button", { name: "Ghi nhận đã ký" })).toBeEnabled();
  });

  it("mục 10: đợt còn hạn → không cảnh báo", async () => {
    renderSection(() => contractSent);
    await userEvent.click(await screen.findByRole("button", { name: /Ghi nhận đã ký/ }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).queryByText(/đã qua/)).not.toBeInTheDocument();
  });

  it("mục 29: file .webp bị từ chối ngay trên form, nút khoá, không gọi BE", async () => {
    renderSection(() => contractSent);
    const post = vi.spyOn(api, "post");
    await userEvent.click(await screen.findByRole("button", { name: /Ghi nhận đã ký/ }));
    const dialog = await screen.findByRole("dialog");
    const input = within(dialog).getByLabelText(/File đã ký/);
    expect(input.getAttribute("accept")).not.toMatch(/webp/);
    // applyAccept off: prove the check is ours, not the browser's.
    const user = userEvent.setup({ applyAccept: false });
    await user.upload(input, new File(["x"], "scan.webp", { type: "image/webp" }));
    expect(
      within(dialog).getByText("Chỉ nhận PDF, Word, Excel hoặc ảnh JPG/PNG."),
    ).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Ghi nhận đã ký" })).toBeDisabled();
    expect(post).not.toHaveBeenCalled();
  });

  it("mục 28 + N3-B: bấm ký khi hợp đồng đã bị huỷ → tải lại, hiện số hợp đồng và lý do huỷ", async () => {
    let cancelled = false;
    mockOrderApiGet(SALES, {
      [PATH]: () => {
        if (cancelled) throw new ApiError(404, "SALES_CONTRACT_NOT_FOUND", "Đơn chưa có hợp đồng.");
        return contractSent;
      },
      [`${PATH}/history`]: () => (cancelled ? [cancelledRow] : [contractSent]),
    });
    const can = (code: PermissionCode) => SALES.includes(code);
    renderOrderScreen(<ContractSectionScreen order={draftOrder} can={can} />);
    vi.spyOn(api, "post").mockRejectedValue(
      new ApiError(404, "SALES_CONTRACT_NOT_FOUND", "Đơn chưa có hợp đồng."),
    );
    await userEvent.click(await screen.findByRole("button", { name: /Ghi nhận đã ký/ }));
    const dialog = await screen.findByRole("dialog");
    await userEvent.upload(
      within(dialog).getByLabelText(/File đã ký/),
      new File(["%PDF-1.4"], "scan.pdf", { type: "application/pdf" }),
    );
    cancelled = true;
    await userEvent.click(within(dialog).getByRole("button", { name: "Ghi nhận đã ký" }));
    // The contract is gone after the reload, so the dialog unmounts with it.
    expect(await screen.findByText("Đơn chưa có hợp đồng.")).toBeInTheDocument();
    expect(
      await screen.findByText(
        new RegExp(`Hợp đồng ${contractSent.contractNumber} đã huỷ: Khách đổi số lượng`),
      ),
    ).toBeInTheDocument();
  });

  it("N3-B: không có hợp đồng và lịch sử chưa từng huỷ → không có dòng 'đã huỷ'", async () => {
    renderSection(() => {
      throw new ApiError(404, "SALES_CONTRACT_NOT_FOUND", "Đơn chưa có hợp đồng.");
    });
    expect(await screen.findByText("Đơn chưa có hợp đồng.")).toBeInTheDocument();
    expect(screen.queryByText(/đã huỷ/)).not.toBeInTheDocument();
  });

  it("N10: đổi mốc sang ON_SIGNING khi ô ngày trống → điền sẵn 3 và gửi dueDays 3", async () => {
    renderSection(() => contractDraft);
    await userEvent.click(await contractAction("Sửa"));
    await userEvent.click(screen.getByRole("button", { name: "Thêm đợt thanh toán" }));
    await pickOrderSelectOption(userEvent, "Đợt 4 — mốc", "Khi ký");
    expect(screen.getByLabelText("Đợt 4 — số ngày")).toHaveValue("3");
  });
});

describe("Giấy tờ sau ký — phụ lục, biên bản thanh lý (BE feat/business-documents #1, #2)", () => {
  const signed = {
    ...contractSent,
    status: "SIGNED",
    version: 2,
    signedOn: "2026-11-10",
    appendixAvailable: true,
  };
  const routes = (extra: Record<string, () => unknown> = {}) => ({
    [PATH]: () => signed,
    [`/installments/orders/${CONTRACT_ORDER_ID}`]: () => ({ installments: [] }),
    ...extra,
  });

  it("đơn đang thực hiện: tải phụ lục, chưa có biên bản thanh lý; lỗi 404 nói chưa có phụ lục", async () => {
    mockOrderApiGet(
      SALES,
      routes({
        [`${PATH}/appendix`]: () => {
          throw new ApiError(404, "NOT_FOUND", "Contract was not changed");
        },
      }),
    );
    const can = (code: PermissionCode) => SALES.includes(code);
    renderOrderScreen(
      <ContractSectionScreen order={{ ...draftOrder, status: "Shipped" }} can={can} />,
    );
    await userEvent.click(await contractAction("Tải phụ lục hợp đồng"));
    expect(await screen.findByRole("alert")).toHaveTextContent(/Chưa có phụ lục/);
    expect(
      screen.queryByRole("button", { name: "Tải biên bản thanh lý", hidden: true }),
    ).not.toBeInTheDocument();
  });

  it("appendixAvailable=false (chưa dời lịch giao) → không có nút phụ lục", async () => {
    mockOrderApiGet(SALES, {
      ...routes(),
      [PATH]: () => ({ ...signed, appendixAvailable: false }),
    });
    const can = (code: PermissionCode) => SALES.includes(code);
    renderOrderScreen(
      <ContractSectionScreen order={{ ...draftOrder, status: "Shipped" }} can={can} />,
    );
    const parties = await screen.findByRole("region", { name: "Các bên" });
    expect(within(parties).getByText("Bên mua")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Tải phụ lục hợp đồng", hidden: true }),
    ).not.toBeInTheDocument();
  });

  it("đơn đã kết thúc: có biên bản thanh lý; BE từ chối NOT_SETTLED → câu tiếng Việt có số tiền", async () => {
    mockOrderApiGet(
      SALES,
      routes({
        [`${PATH}/liquidation`]: () => {
          throw new ApiError(
            409,
            "SALES_CONTRACT_STATUS_INVALID",
            "Contract is not settled",
            undefined,
            undefined,
            undefined,
            undefined,
            { reason: "NOT_SETTLED", outstanding: 75600000, toRefund: 0 },
          );
        },
      }),
    );
    const can = (code: PermissionCode) => SALES.includes(code);
    renderOrderScreen(
      <ContractSectionScreen order={{ ...draftOrder, status: "Completed" }} can={can} />,
    );
    await userEvent.click(await contractAction("Tải biên bản thanh lý"));
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(/khách còn phải thanh toán 75\.600\.000/);
    expect(alert).toHaveTextContent(/“Còn lại” bằng 0/);
  });

  it("không có sales-contracts:READ thì không thấy nút giấy tờ", async () => {
    const noRead = SALES.filter((code) => code !== SALES_CONTRACT_PERMISSIONS.read);
    mockOrderApiGet(noRead, routes());
    const can = (code: PermissionCode) => noRead.includes(code);
    renderOrderScreen(
      <ContractSectionScreen order={{ ...draftOrder, status: "Completed" }} can={can} />,
    );
    await waitFor(() => expect(screen.queryByText(/loading/)).not.toBeInTheDocument());
    expect(
      screen.queryByRole("button", { name: "Tải phụ lục hợp đồng", hidden: true }),
    ).not.toBeInTheDocument();
  });
});

describe("Payment plan editor — bo-20", () => {
  const credit = (overrides: Record<string, unknown> = {}) => ({
    customerId: draftOrder.customerId,
    creditLimit: 50_000_000,
    creditTermDays: 30,
    exposure: 30_000_000,
    availableCredit: 20_000_000,
    currency: "VND",
    hasOverdue: false,
    overdueAmount: 0,
    ...overrides,
  });
  const withCredit = (position: unknown, contract: unknown = contractDraft) => {
    const permissions = [...SALES, CUSTOMER_CREDIT_PROFILE_PERMISSIONS.read];
    mockOrderApiGet(permissions, {
      [PATH]: () => contract,
      [`/orders/credit-position/${draftOrder.customerId}`]: () => position,
    });
    const can = (code: PermissionCode) => permissions.includes(code);
    renderOrderScreen(<ContractSectionScreen order={draftOrder} can={can} />);
  };

  it("a % installment shows what it comes to in the column of the amounts", async () => {
    renderSection(() => contractDraft);
    await userEvent.click(await contractAction("Sửa"));
    // 30 % of 77.550.000 (the total with tax), exact: no "≈"
    expect(await screen.findByText(/^23\.265\.000/)).toBeInTheDocument();
  });

  it("the customer's credit sits under the plan: limit, balance, what this contract defers, what is left", async () => {
    withCredit(credit());
    await userEvent.click(await contractAction("Sửa"));
    const panel = await screen.findByRole("region", { name: "Công nợ của khách" });
    expect(within(panel).getByText(/50\.000\.000/)).toBeInTheDocument();
    expect(within(panel).getByText(/30\.000\.000/)).toBeInTheDocument();
    // Only the AFTER_DELIVERY installment is deferred (BE creditCheck)
    expect(within(panel).getByText(/27\.142\.500/)).toBeInTheDocument();
    expect(within(panel).getByText(/-7\.142\.500|−7\.142\.500/)).toBeInTheDocument();
    expect(within(panel).getByText(/Vượt hạn mức 7\.142\.500/)).toBeInTheDocument();
  });

  it("overdue debt warns even within the limit; no credit permission → no panel", async () => {
    withCredit(credit({ creditLimit: 500_000_000, hasOverdue: true, overdueAmount: 1_000_000 }));
    await userEvent.click(await contractAction("Sửa"));
    const panel = await screen.findByRole("region", { name: "Công nợ của khách" });
    expect(
      within(panel).getByText(/Khách có 1\.000\.000.* quá hạn, gửi sẽ chờ Kế toán duyệt/),
    ).toBeInTheDocument();
    expect(within(panel).queryByText(/Vượt hạn mức/)).toBeNull();
  });

  it("a draft whose notice already says that sending waits for accounting: the block gives the amounts only", async () => {
    const position = credit({ hasOverdue: true, overdueAmount: 1_000_000 });
    withCredit(position, contractDraftOverdue);
    await userEvent.click(await contractAction("Sửa"));
    const panel = await screen.findByRole("region", { name: "Công nợ của khách" });
    expect(await within(panel).findByText(/^Vượt hạn mức 7\.142\.500/)).toBeInTheDocument();
    expect(within(panel).getByText(/^Quá hạn 1\.000\.000/)).toBeInTheDocument();
    expect(within(panel).queryByText(/gửi sẽ chờ/)).toBeNull();
  });

  it("without customer-credit-profiles:READ the editor shows no credit block", async () => {
    renderSection(() => contractDraft);
    await userEvent.click(await contractAction("Sửa"));
    await screen.findByText(/Tổng các đợt/);
    expect(screen.queryByRole("region", { name: "Công nợ của khách" })).toBeNull();
  });
});
