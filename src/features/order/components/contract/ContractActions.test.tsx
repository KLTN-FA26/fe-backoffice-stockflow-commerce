import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { SALES_CONTRACT_PERMISSIONS } from "@/constants";
import { CONTRACT_ESIGN_PERMISSIONS } from "@/constants/contract-esign";
import { CONTRACT_ACTION_LABELS } from "@/constants/labels-contract-actions";
import { CONTRACT_DRAFTING_LABELS } from "@/constants/labels-contract-drafting";

import { api } from "@/lib/api/client";
import { renderWithProviders } from "@/test/render";

import { contractDraft } from "../../__fixtures__/contract";
import { contractAction } from "../../__fixtures__/contract-action";
import { allowedContractActions } from "../../sales-contract-rules";
import { salesContractDtoSchema } from "../../sales-contract-schemas";

import { mainContractAction } from "./contract-main-action";
import { ContractActions } from "./ContractActions";

import type { PermissionCode } from "@/lib/auth/me-permissions";

const SALES: readonly PermissionCode[] = [
  SALES_CONTRACT_PERMISSIONS.read,
  SALES_CONTRACT_PERMISSIONS.update,
  SALES_CONTRACT_PERMISSIONS.approve,
];
const MANAGER: readonly PermissionCode[] = [
  ...SALES,
  CONTRACT_ESIGN_PERMISSIONS.terms,
  CONTRACT_ESIGN_PERMISSIONS.signature,
];

function renderActions(overrides: Record<string, unknown>, permissions = SALES) {
  const contract = salesContractDtoSchema.parse({ ...contractDraft, ...overrides });
  const can = (code: PermissionCode) => permissions.includes(code);
  renderWithProviders(
    <ContractActions
      contract={contract}
      can={can}
      actions={allowedContractActions(contract, "Pending Contract", can)}
      onEdit={vi.fn()}
      onSigned={vi.fn()}
      dialog={null}
      setDialog={vi.fn()}
    />,
  );
}

/** What the header shows: the button in front, then the arrow's list from top to bottom. */
async function header() {
  const more = screen.getByRole("button", { name: CONTRACT_ACTION_LABELS.more });
  const front = screen.getAllByRole("button").filter((button) => button !== more);
  await userEvent.click(more);
  const menu = screen.getByRole("dialog", { name: CONTRACT_ACTION_LABELS.more });
  return {
    front: front.map((button) => button.textContent),
    menu: within(menu)
      .getAllByRole("button")
      .map((button) => button.textContent),
  };
}

afterEach(() => vi.restoreAllMocks());

/** Mục 24: one button and its arrow in every state, not only while the contract is a draft. */
describe("ContractActions — one button in front, whatever the state", () => {
  it("sent: records the paper signature; the sent copy and cancelling (last) are in the list", async () => {
    renderActions({ status: "SENT", signBy: "2099-01-01" });
    expect(await header()).toEqual({
      front: ["Ghi nhận đã ký"],
      menu: ["Gia hạn ký", "Tải hợp đồng đã gửi", "Huỷ hợp đồng"],
    });
  });

  it("past the signing deadline: extending it leads, for the customer can no longer sign", async () => {
    renderActions({ status: "SENT", signBy: "2026-01-01", overdueToSign: true });
    expect(await header()).toEqual({
      front: ["Gia hạn ký"],
      menu: ["Ghi nhận đã ký", "Tải hợp đồng đã gửi", "Huỷ hợp đồng"],
    });
  });

  it("terms waiting for approval: the manager answers, Sales can only read or take it back", async () => {
    renderActions({ termsReview: "PENDING" }, MANAGER);
    expect(await header()).toEqual({
      front: ["Duyệt điều khoản"],
      menu: ["Xem bản hợp đồng", "Rút lại yêu cầu duyệt", "Từ chối điều khoản", "Huỷ hợp đồng"],
    });
  });

  it("the same contract for Sales: no step to take, so the paper leads", async () => {
    renderActions({ termsReview: "PENDING" });
    expect(await header()).toEqual({
      front: ["Xem bản hợp đồng"],
      menu: ["Rút lại yêu cầu duyệt", "Huỷ hợp đồng"],
    });
  });

  it("terms that depart from the standard: asking for their approval leads, sending waits in the list", async () => {
    renderActions({ termsReview: "NONE", specialTerms: "Điều khoản riêng" });
    expect(await header()).toEqual({
      front: ["Gửi duyệt điều khoản"],
      menu: ["Gửi hợp đồng", "Sửa", "Xem bản hợp đồng", "Huỷ hợp đồng"],
    });
  });

  it("signed by the customer: the company signs, here or with a file signed outside", async () => {
    renderActions({ status: "CUSTOMER_SIGNED" }, MANAGER);
    expect(await header()).toEqual({
      front: ["Ký phía công ty"],
      menu: ["Tải lên bản đã ký số", "Tải bản để ký ngoài", "Tải hợp đồng đã gửi", "Huỷ hợp đồng"],
    });
  });

  it("while the customer has yet to answer a merge ask, only recording the signature waits", async () => {
    renderActions({ status: "SENT", signBy: "2099-01-01", mergeAskPending: true });
    expect(screen.getByRole("button", { name: "Ghi nhận đã ký" })).toBeDisabled();
  });

  it("the merge ask does not hold the terms back from their approval", async () => {
    renderActions({ termsReview: "NONE", specialTerms: "Điều khoản riêng", mergeAskPending: true });
    expect(screen.getByRole("button", { name: "Gửi duyệt điều khoản" })).toBeEnabled();
  });

  it("a paper alone in front is outlined: a filled button says something is left to do", () => {
    expect(mainContractAction(["document", "original", "signed"], {})).toEqual({
      action: "signed",
      quiet: true,
    });
    expect(mainContractAction(["document", "sign"], {})).toEqual({ action: "sign", quiet: false });
    expect(mainContractAction(["withdraw"], {})).toBeNull();
  });
});

/** BE #648: "Tải bản đã ký" = bản có ô "ĐÃ KÝ"; "Tải bản gốc ký số" = bản PAdES (`copy=original`). */
describe("ContractActions — signed copy and signed original", () => {
  it("downloads the stamped copy by default and the PAdES original from the list", async () => {
    const get = vi.spyOn(api, "get").mockResolvedValue({
      data: { url: "https://files.example/x.pdf", expiresAt: new Date().toISOString() },
    });
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    renderActions({ status: "SIGNED", signedFileName: "HD-1-signed.pdf" });

    await userEvent.click(screen.getByRole("button", { name: /Tải bản đã ký/ }));
    await waitFor(() => expect(open).toHaveBeenCalledTimes(1));
    expect(get).toHaveBeenLastCalledWith(expect.stringMatching(/\/signed-file$/), undefined);

    await userEvent.click(await contractAction(CONTRACT_DRAFTING_LABELS.signedOriginal));
    await waitFor(() => expect(open).toHaveBeenCalledTimes(2));
    expect(get).toHaveBeenLastCalledWith(expect.stringMatching(/\/signed-file$/), {
      params: { copy: "original" },
    });
  });

  it("offers no original before the contract is signed", () => {
    renderActions({});
    expect(
      screen.queryByRole("button", { name: CONTRACT_DRAFTING_LABELS.signedOriginal, hidden: true }),
    ).not.toBeInTheDocument();
  });

  it("while a paper from the list is drawn, the arrow says so and no other can be asked for", async () => {
    vi.spyOn(api, "get").mockReturnValue(new Promise(() => undefined));
    renderActions({ status: "SIGNED", signedFileName: "HD-1-signed.pdf" });
    await userEvent.click(await contractAction(CONTRACT_DRAFTING_LABELS.signedOriginal));
    expect(screen.getByRole("button", { name: CONTRACT_ACTION_LABELS.more })).toHaveAttribute(
      "aria-busy",
      "true",
    );
    expect(screen.getByRole("button", { name: /Tải bản đã ký/ })).toBeDisabled();
  });
});
