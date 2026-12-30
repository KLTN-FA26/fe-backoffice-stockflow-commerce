import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ADMIN_ROUTES, ORDER_PERMISSIONS, SALES_CONTRACT_PERMISSIONS } from "@/constants";
import { CONTRACT_ESIGN_PERMISSIONS } from "@/constants/contract-esign";

import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";

import { CONTRACT_ORDER_ID, contractDraft, contractOrderDto } from "../../__fixtures__/contract";
import { contractAction } from "../../__fixtures__/contract-action";
import { mockOrderApiGet, renderOrderScreen } from "../../__fixtures__/render";
import { toOrder } from "../../api";
import { orderDtoSchema } from "../../schemas";

import { ContractSectionScreen } from "../../__fixtures__/contract-section";

import type { PermissionCode } from "@/lib/auth";
import type { Order } from "../../types";

const READER: PermissionCode[] = [
  ORDER_PERMISSIONS.viewPage,
  ORDER_PERMISSIONS.read,
  SALES_CONTRACT_PERMISSIONS.read,
];
const SALES: PermissionCode[] = [
  ...READER,
  SALES_CONTRACT_PERMISSIONS.create,
  SALES_CONTRACT_PERMISSIONS.update,
  SALES_CONTRACT_PERMISSIONS.approve,
];
const MANAGER: PermissionCode[] = [
  ...SALES,
  CONTRACT_ESIGN_PERMISSIONS.terms,
  CONTRACT_ESIGN_PERMISSIONS.signature,
];
const PATH = `/orders/${CONTRACT_ORDER_ID}/contract`;
const NUMBER = contractDraft.contractNumber;
const order = toOrder(orderDtoSchema.parse(contractOrderDto));

const waiting = {
  ...contractDraft,
  nonStandardTerms: true,
  penaltyPercent: 3,
  specialTerms: "Giao buổi sáng.",
  standardTerms: { penaltyPercent: 8, quantityTolerancePercent: 5, warrantyMonths: 6 },
  termsReview: "PENDING",
  termsReviewDetail: { requestedBy: "u-sale", requestedAt: "2026-12-20T02:00:00Z" },
};
const decided = (outcome: "APPROVED" | "REJECTED", note?: string) => ({
  ...waiting,
  version: 1,
  termsReview: outcome,
  termsReviewDetail: { ...waiting.termsReviewDetail, note, decidedAt: "2026-12-21T03:30:00Z" },
});
const queueOf = (...rows: { orderId: string; contractNumber: string }[]) => ({
  items: rows.slice(0, 1),
  page: 0,
  size: 1,
  totalElements: rows.length,
  totalPages: rows.length,
});
const NEXT = { orderId: "o-next", contractNumber: "HD-20261222-000007-1" };

/** The section over a contract that a decision (POST) replaces with `after`. */
function renderSection(
  permissions: PermissionCode[],
  contract: unknown,
  {
    after,
    queue = queueOf(),
    agents = [],
    on = order,
  }: { after?: unknown; queue?: unknown; agents?: unknown[]; on?: Order } = {},
) {
  let current = contract;
  const get = mockOrderApiGet(permissions, {
    [PATH]: () => current,
    "/sales-contracts": () => queue,
    "/customers/sales-agents": () => agents,
    [`${PATH}/company-signature/identity`]: () => ({ subject: "CÔNG TY DEMO" }),
  });
  const request = vi.spyOn(api, "request").mockImplementation(async () => {
    current = after;
    return { data: after };
  });
  renderOrderScreen(
    <ContractSectionScreen order={on} can={(code) => permissions.includes(code)} />,
  );
  const queueReads = () => get.mock.calls.filter(([url]) => url === "/sales-contracts").length;
  return { request, queueReads };
}

/** Opens the terms panel's cell of that label. */
async function term(label: string) {
  const panel = await screen.findByRole("region", { name: "Điều khoản" });
  return within(panel).getByText(label).parentElement as HTMLElement;
}

afterEach(() => vi.restoreAllMocks());

describe("Contract terms review — what is decided, and on what", () => {
  it("the terms that depart from the standard say what the standard is; the others do not", async () => {
    renderSection(MANAGER, waiting);
    expect(await term("Phạt vi phạm (%)")).toHaveTextContent("3Chuẩn: 8");
    expect(await term("Thoả thuận riêng")).toHaveTextContent("Giao buổi sáng.Chuẩn: không có");
    expect(await term("Bảo hành (tháng)")).not.toHaveTextContent("Chuẩn");
  });

  it("says when it was sent for approval and by whom; a sender who is no longer listed is left out", async () => {
    renderSection(MANAGER, waiting, { agents: [{ userId: "u-sale", name: "Nguyễn Thị An" }] });
    expect(await screen.findByText("Nguyễn Thị An")).toBeInTheDocument();
    expect(screen.getByText("Gửi duyệt lúc")).toBeInTheDocument();
    expect(screen.queryByText("u-sale")).not.toBeInTheDocument();
  });

  it("never shows the sender's id when the name cannot be found", async () => {
    renderSection(MANAGER, waiting);
    expect(await screen.findByText("Gửi duyệt lúc")).toBeInTheDocument();
    expect(screen.queryByText("Người gửi duyệt")).not.toBeInTheDocument();
    expect(screen.queryByText("u-sale")).not.toBeInTheDocument();
  });

  it("the approval dialog names the contract, the customer, the total and the terms it lets through", async () => {
    renderSection(MANAGER, waiting, { after: decided("APPROVED") });
    await userEvent.click(await screen.findByRole("button", { name: "Duyệt điều khoản" }));
    const dialog = await screen.findByRole("dialog", {
      name: `Duyệt điều khoản ${NUMBER}?`,
    });
    expect(dialog).toHaveTextContent("Khách hàng demo");
    expect(dialog).toHaveTextContent(/77\.550\.000/);
    const rows = within(
      within(dialog).getByRole("region", { name: "Điều khoản khác chuẩn" }),
    ).getAllByRole("listitem");
    expect(rows.map((row) => row.textContent)).toEqual([
      "Phạt vi phạm (%)3Chuẩn: 8",
      "Thoả thuận riêngGiao buổi sáng.",
    ]);
  });
});

describe("Contract terms review — after the decision", () => {
  it("the manager who has just approved goes straight to the next contract waiting", async () => {
    const { request, queueReads } = renderSection(MANAGER, waiting, {
      after: decided("APPROVED"),
      queue: queueOf(NEXT, { orderId: "o-3", contractNumber: "HD-3" }),
    });
    await userEvent.click(await screen.findByRole("button", { name: "Duyệt điều khoản" }));
    expect(queueReads()).toBe(0);
    const dialog = await screen.findByRole("dialog");
    await userEvent.click(within(dialog).getByRole("button", { name: "Duyệt điều khoản" }));
    const next = await screen.findByRole("link", { name: /Kế tiếp: HD-20261222-000007-1/ });
    expect(next).toHaveAttribute("href", ADMIN_ROUTES.orders.contract(NEXT.orderId));
    expect(next).toHaveTextContent("(còn 2)");
    // Said once by the strip and once, for good, at the head of the terms
    expect(screen.getAllByText(/Đã duyệt điều khoản lúc/)).toHaveLength(2);
    expect(request).toHaveBeenCalledWith(
      expect.objectContaining({ url: `${PATH}/terms-review/approval`, data: { version: 0 } }),
    );
  });

  it("the last one of the queue: says that none is left", async () => {
    renderSection(MANAGER, waiting, { after: decided("APPROVED") });
    await userEvent.click(await screen.findByRole("button", { name: "Duyệt điều khoản" }));
    const dialog = await screen.findByRole("dialog");
    await userEvent.click(within(dialog).getByRole("button", { name: "Duyệt điều khoản" }));
    expect(await screen.findByText("Hết hợp đồng chờ duyệt điều khoản.")).toBeInTheDocument();
  });

  it("a contract approved long ago has no such strip and reads no queue", async () => {
    const { queueReads } = renderSection(MANAGER, decided("APPROVED", "Đồng ý mức phạt 3%"));
    expect(await screen.findByText(/Đã duyệt điều khoản lúc/)).toHaveTextContent(
      "Ghi chú: Đồng ý mức phạt 3%",
    );
    expect(screen.queryByText(/Hết hợp đồng chờ/)).not.toBeInTheDocument();
    expect(queueReads()).toBe(0);
  });

  it("rejected: Sales reads the reason and edits from the same strip", async () => {
    renderSection(SALES, decided("REJECTED", "Phạt 3% quá thấp"));
    expect(await screen.findByText(/Điều khoản bị từ chối lúc/)).toBeInTheDocument();
    expect(screen.getByText("Phạt 3% quá thấp")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Sửa hợp đồng" }));
    expect(await screen.findByRole("button", { name: "Lưu hợp đồng" })).toBeInTheDocument();
  });

  it("whoever drew the contract up may not approve it: the BE's refusal says who can", async () => {
    renderSection(MANAGER, waiting);
    vi.spyOn(api, "request").mockRejectedValue(
      new ApiError(409, "CONTRACT_TERMS_REVIEW_SELF", "English message"),
    );
    await userEvent.click(await screen.findByRole("button", { name: "Duyệt điều khoản" }));
    const dialog = await screen.findByRole("dialog");
    await userEvent.click(within(dialog).getByRole("button", { name: "Duyệt điều khoản" }));
    expect(await within(dialog).findByText(/Cần Quản lý kinh doanh khác\./)).toBeInTheDocument();
  });

  it("taking the request back asks about nothing but the contract itself", async () => {
    renderSection(SALES, waiting);
    await userEvent.click(await contractAction("Rút lại yêu cầu duyệt"));
    const dialog = await screen.findByRole("dialog", {
      name: `Rút lại yêu cầu duyệt ${NUMBER}?`,
    });
    expect(within(dialog).queryByRole("region")).not.toBeInTheDocument();
  });
});

describe("Company signature — on to the next contract", () => {
  const customerSigned = {
    ...contractDraft,
    status: "CUSTOMER_SIGNED",
    customerSignedAt: "2026-12-20T02:00:00Z",
    sellerSigner: { name: "Người ký", title: "Giám đốc" },
  };
  it("signed here: the result and the next contract waiting for the company", async () => {
    renderSection(MANAGER, customerSigned, {
      after: { ...customerSigned, status: "SIGNED", version: 1, signedOn: "2026-12-21" },
      queue: queueOf(NEXT),
      on: { ...order, status: "Confirmed" },
    });
    await userEvent.click(await screen.findByRole("button", { name: "Ký phía công ty" }));
    const dialog = await screen.findByRole("dialog", { name: `Ký ${NUMBER} phía công ty?` });
    const confirm = within(dialog).getByRole("button", { name: "Ký phía công ty" });
    await waitFor(() => expect(confirm).toBeEnabled());
    await userEvent.click(confirm);
    expect(await screen.findByRole("link", { name: /Kế tiếp: HD-20261222/ })).toBeInTheDocument();
    expect(screen.getByText("Đã ký. Đơn đã xác nhận.")).toBeInTheDocument();
  });
});
