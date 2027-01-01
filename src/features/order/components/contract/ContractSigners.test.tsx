import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ORDER_PERMISSIONS, SALES_CONTRACT_PERMISSIONS } from "@/constants";

import { CONTRACT_ORDER_ID, contractDraft, contractOrderDto } from "../../__fixtures__/contract";
import { contractAction } from "../../__fixtures__/contract-action";
import { mockOrderApiGet, renderOrderScreen } from "../../__fixtures__/render";
import { toOrder } from "../../api";
import { contractFormSchema, toContractForm } from "../../sales-contract-form";
import { salesContractDtoSchema } from "../../sales-contract-schemas";
import { signingPending, titleLooksLikeName } from "../../sales-contract-signers";
import { orderDtoSchema } from "../../schemas";

import { ContractSectionScreen } from "../../__fixtures__/contract-section";

import type { PermissionCode } from "@/lib/auth";

const SALES: PermissionCode[] = [
  ORDER_PERMISSIONS.viewPage,
  ORDER_PERMISSIONS.read,
  SALES_CONTRACT_PERMISSIONS.read,
  SALES_CONTRACT_PERMISSIONS.create,
  SALES_CONTRACT_PERMISSIONS.update,
];
const PATH = `/orders/${CONTRACT_ORDER_ID}/contract`;
const order = toOrder(orderDtoSchema.parse(contractOrderDto));

/** A draft whose terms are editable (BE ships `termsReview` with the signers), representatives on both sides. */
const draft = {
  ...contractDraft,
  termsReview: "NONE",
  seller: {
    ...contractDraft.seller,
    representative: "Trần Quốc An",
    representativeTitle: "Giám đốc",
  },
  buyer: {
    ...contractDraft.buyer,
    representative: "Lê Văn Minh",
    representativeTitle: "Tổng giám đốc",
  },
};

function renderSection(contract: () => unknown, extra: Record<string, () => unknown> = {}) {
  mockOrderApiGet(SALES, { [PATH]: contract, ...extra });
  const can = (code: PermissionCode) => SALES.includes(code);
  return renderOrderScreen(<ContractSectionScreen order={order} can={can} />);
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("người ký hợp đồng (F7 / L14)", () => {
  it("chức vụ trông như tên người: không có từ chức vụ, hoặc trùng một họ tên trên hợp đồng", () => {
    expect(titleLooksLikeName("Giám đốc", ["Trần Quốc An"])).toBe(false);
    expect(titleLooksLikeName("Phó Giám đốc kinh doanh", [])).toBe(false);
    expect(titleLooksLikeName("Sales Manager", [])).toBe(false);
    expect(titleLooksLikeName("Hoàng Minh", [])).toBe(true);
    expect(titleLooksLikeName("Lê Văn Minh", ["Lê Văn Minh"])).toBe(true);
  });

  it("form điền sẵn người đại diện khi hợp đồng chưa có người ký; trống một trong hai ô là lỗi", () => {
    const values = toContractForm(salesContractDtoSchema.parse(draft), [
      order.lines[0]?.lineId ?? "",
    ]);
    expect(values).toMatchObject({
      sellerSignerName: "Trần Quốc An",
      sellerSignerTitle: "Giám đốc",
      buyerSignerName: "Lê Văn Minh",
      buyerSignerTitle: "Tổng giám đốc",
    });
    const issues = contractFormSchema.safeParse({ ...values, buyerSignerTitle: "" }).error?.issues;
    expect(issues?.map((issue) => issue.path.join("."))).toContain("buyerSignerTitle");
    // Cả hai trống = quay về người đại diện (BE), không phải lỗi.
    const reset = contractFormSchema.safeParse({
      ...values,
      buyerSignerName: "",
      buyerSignerTitle: "",
    });
    expect(reset.error?.issues.map((issue) => issue.path.join(".")) ?? []).not.toContain(
      "buyerSignerName",
    );
  });

  it("trong editor: chức vụ gõ như tên người → cảnh báo mềm dưới ô, vẫn lưu được", async () => {
    const user = userEvent.setup();
    renderSection(() => draft);
    await user.click(await contractAction("Sửa"));
    const title = await screen.findByLabelText("Chức danh bên mua");
    expect(title).toHaveValue("Tổng giám đốc");
    expect(screen.getByLabelText("Họ tên người ký bên mua")).toHaveValue("Lê Văn Minh");
    await user.clear(title);
    await user.type(title, "Hoàng Minh");
    expect(title).toHaveAccessibleDescription("Chức vụ trông giống tên người, kiểm lại");
  });

  it("bản đã lưu: cảnh báo của BE hiện dưới người ký, không chặn", async () => {
    renderSection(() => ({
      ...draft,
      sellerSigner: { name: "Trần Quốc An", title: "Giám đốc" },
      buyerSigner: { name: "Văn Minh", title: "Hoàng Minh" },
      signerWarnings: [{ field: "buyerSigner.title", code: "TITLE_LOOKS_LIKE_NAME" }],
    }));
    const buyer = await screen.findByRole("region", { name: "Người ký Bên mua" });
    expect(within(buyer).getByText("Chức vụ trông giống tên người, kiểm lại")).toBeInTheDocument();
    expect(
      within(screen.getByRole("region", { name: "Người ký Bên bán" })).queryByText(/kiểm lại/),
    ).toBeNull();
  });
});

describe("the signers of a draft, beside the representatives its head already names", () => {
  const signers = {
    sellerSigner: { name: "Trần Quốc An", title: "Giám đốc" },
    buyerSigner: { name: "Lê Văn Minh", title: "Tổng giám đốc" },
  };
  const parts = () => screen.queryAllByRole("region", { name: /^Người ký/ });

  it("are left out while both sides sign through their representative", async () => {
    renderSection(() => ({ ...draft, ...signers }));
    expect(await screen.findByRole("heading", { name: "Hợp đồng" })).toBeInTheDocument();
    expect(parts()).toHaveLength(0);
  });

  it.each([
    ["somebody else signs", { name: "Phạm Thu Hà", title: "Phó Giám đốc" }],
    [
      "the same person signs on an authorization",
      { ...signers.sellerSigner, authorizationRef: "UQ-01" },
    ],
  ])("are said when %s", async (_case, sellerSigner) => {
    renderSection(() => ({ ...draft, ...signers, sellerSigner }));
    const seller = await screen.findByRole("region", { name: "Người ký Bên bán" });
    expect(within(seller).getByText(sellerSigner.name)).toBeInTheDocument();
  });

  it.each([
    ["under another title", { signerName: "Lê Văn Minh", signerTitle: "Phó Tổng giám đốc" }],
    ["by somebody else", { signerName: "Phạm Thu Hà", signerTitle: "Tổng giám đốc" }],
  ])("a signature given %s says who signed, and as what", async (_case, signature) => {
    renderSection(() => ({ ...draft, ...signers, status: "CUSTOMER_SIGNED" }), {
      [`${PATH}/signatures`]: () => ({
        customer: { ...signature, signedAt: "2099-11-20T03:00:00Z" },
        company: null,
      }),
    });
    const buyer = await screen.findByRole("region", { name: "Người ký Bên mua" });
    expect(await within(buyer).findByText("Người đã ký")).toBeInTheDocument();
    expect(
      within(buyer).getByText(`${signature.signerName} · ${signature.signerTitle}`),
    ).toBeInTheDocument();
  });

  it("a signature that says what the contract says is not told twice", async () => {
    renderSection(() => ({ ...draft, ...signers, status: "CUSTOMER_SIGNED" }), {
      [`${PATH}/signatures`]: () => ({
        customer: {
          signerName: "Lê Văn Minh",
          signerTitle: "Tổng giám đốc",
          signedAt: "2099-11-20T03:00:00Z",
        },
        company: null,
      }),
    });
    const buyer = await screen.findByRole("region", { name: "Người ký Bên mua" });
    expect(await within(buyer).findByText(/^Đã ký /)).toBeInTheDocument();
    expect(within(buyer).queryByText("Người đã ký")).toBeNull();
  });

  it("are said once the contract is out: that is where the signatures go", async () => {
    renderSection(() => ({ ...draft, ...signers, status: "SENT", signingPending: true }));
    expect(await screen.findByRole("region", { name: "Người ký Bên bán" })).toBeInTheDocument();
  });
});

describe("khối hợp đồng (GIAO-DIEN §3.2, L16, L17)", () => {
  it("tổng của hợp đồng chỉ nói khi khác tổng của đơn: bằng nhau thì con số đã ở đầu trang", async () => {
    const agreed = (totalAmount: number) => ({
      ...draft,
      totals: { ...draft.totals, totalAmount },
    });
    const orderTotal = contractOrderDto.totalAmount ?? 0;
    const { unmount } = renderSection(() => agreed(orderTotal));
    expect(await screen.findByRole("heading", { name: "Hợp đồng" })).toBeInTheDocument();
    expect(screen.queryByText("Tổng có thuế lúc ký")).not.toBeInTheDocument();
    unmount();
    renderSection(() => agreed(orderTotal + 1000));
    expect(await screen.findByText("Tổng có thuế lúc ký")).toBeInTheDocument();
  });

  it("L16: 'Hạn ký' chỉ khi còn chờ ký", async () => {
    const signed = { ...draft, status: "SIGNED", signBy: "2099-12-01", signedOn: "2099-11-20" };
    expect(signingPending(salesContractDtoSchema.parse(signed))).toBe(false);
    expect(signingPending(salesContractDtoSchema.parse({ ...signed, status: "SENT" }))).toBe(true);
    expect(
      signingPending(
        salesContractDtoSchema.parse({ ...signed, status: "SENT", signingPending: false }),
      ),
    ).toBe(false);
    renderSection(() => ({ ...draft, status: "SENT", signBy: "2099-12-01", signingPending: true }));
    expect(await screen.findByText(/Hạn ký/)).toBeInTheDocument();
  });

  it("một dải thông báo: (readiness lỗi) thiếu cửa sổ giao đứng trước cảnh báo lệch số đợt, không xếp chồng", async () => {
    const noWindow = {
      ...draft,
      plannedDeliveryBatches: 3,
      deliverySchedule: draft.deliverySchedule.map(
        ({ windowStart: _s, windowEnd: _e, ...batch }) => batch,
      ),
    };
    // Kế hoạch 2: the FE's own hint shows only while the BE's readiness cannot answer.
    renderSection(() => noWindow, {
      [`${PATH}/send-readiness`]: () => {
        throw new Error("down");
      },
    });
    expect(await screen.findByText(/Còn thiếu: hạn giao/)).toBeInTheDocument();
    expect(screen.queryByText(/Báo giá dự kiến 3 đợt/)).toBeNull();
  });
});
