import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useForm } from "react-hook-form";
import { afterEach, describe, expect, it, vi } from "vitest";

import { SALES_CONTRACT_PERMISSIONS } from "@/constants";
import {
  CONTRACT_ESIGN_LABELS as L,
  CONTRACT_ESIGN_PERMISSIONS as P,
} from "@/constants/contract-esign";

import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
import { renderWithProviders } from "@/test/render";

import { contractDraft } from "../../__fixtures__/contract";
import { contractAction } from "../../__fixtures__/contract-action";
import { contractEsignActions, contractEsignBlocker } from "../../sales-contract-esign-rules";
import { toContractDraftBody, toContractForm } from "../../sales-contract-form";
import { salesContractDtoSchema } from "../../sales-contract-schemas";

import { ContractActions } from "./ContractActions";
import { ContractInspectionBadges } from "./ContractInspectionBadges";
import { ContractSignersFields } from "./ContractSignersFields";
import { ContractTermsFields } from "./ContractTermsFields";
import { ContractTermsSummary } from "./ContractTermsSummary";

import type { PermissionCode } from "@/lib/auth/me-permissions";
import type { ContractFormOutput, ContractFormValues } from "../../sales-contract-form";
import type { SalesContract } from "../../sales-contract-schemas";

const draft = salesContractDtoSchema.parse({
  ...contractDraft,
  termsReview: "NONE",
  standardTerms: { penaltyPercent: 8, quantityTolerancePercent: 5, warrantyMonths: 6 },
});
afterEach(() => vi.restoreAllMocks());

/** The contract's header with what the terms review and the e-signing offer, none of the lifecycle's own actions. */
function renderEsign(
  contract: SalesContract,
  can: (code: PermissionCode) => boolean,
  blocked: { owner?: string; amendment?: string } = {},
) {
  renderWithProviders(
    <ContractActions
      contract={contract}
      can={can}
      actions={[]}
      onEdit={vi.fn()}
      onSigned={vi.fn()}
      dialog={null}
      setDialog={vi.fn()}
      owner={{ blockedReason: blocked.owner ?? null, ownerName: null, refresh: vi.fn() }}
      amendmentBlocked={blocked.amendment ?? null}
    />,
  );
}

function Editor() {
  const form = useForm<ContractFormValues, unknown, ContractFormOutput>({
    defaultValues: toContractForm(draft, []),
  });
  return (
    <>
      <ContractTermsFields form={form} standardTerms={draft.standardTerms} />
      <ContractSignersFields form={form} parties={draft} />
    </>
  );
}

describe("Contract terms and signing controls", () => {
  it("compares numeric edits to configured defaults including zero", async () => {
    renderWithProviders(<Editor />);
    const input = screen.getByLabelText(L.penaltyPercent);
    expect(input).toHaveValue("8");
    expect(screen.queryByText(L.nonstandard)).not.toBeInTheDocument();
    await userEvent.clear(input);
    await userEvent.type(input, "0");
    expect(screen.getByText(L.nonstandard)).toBeInTheDocument();
    await userEvent.clear(input);
    expect(screen.queryByText(L.nonstandard)).not.toBeInTheDocument();
  });
  it("shows effective defaults while preserving a zero override", () => {
    renderWithProviders(<ContractTermsSummary contract={{ ...draft, penaltyPercent: 0 }} />);
    for (const value of ["0%", "5%", "6 tháng"])
      expect(screen.getByText(value)).toBeInTheDocument();
    expect(screen.queryByText(L.default)).not.toBeInTheDocument();
  });
  it.each(["UNREADABLE", "FUTURE_KIND", undefined])(
    "rejects unreadable and unknown inspections (%s)",
    (kind) => {
      renderWithProviders(
        <ContractInspectionBadges inspection={{ kind, valid: true, matchesSentDocument: true }} />,
      );
      expect(screen.getByText("Không đọc được chữ ký số")).toBeInTheDocument();
      expect(screen.queryByText(L.valid)).not.toBeInTheDocument();
      expect(screen.queryByText(L.matches)).not.toBeInTheDocument();
    },
  );
  it("shows the counter and marks special terms and shows the configured numeric defaults", async () => {
    renderWithProviders(<Editor />);
    await userEvent.type(screen.getByLabelText(L.specialTerms), "Riêng");
    expect(screen.getByText("5 / 4000")).toBeInTheDocument();
    expect(screen.getByText(L.nonstandard)).toBeInTheDocument();
    for (const value of ["8", "5", "6"])
      expect(screen.getByPlaceholderText(value)).toBeInTheDocument();
    expect(screen.getByLabelText(L.sellerSignerName)).toHaveAttribute("maxLength", "300");
  });
  it("gates independent approval and signature permissions for three permission sets", () => {
    const pending = { ...draft, termsReview: "PENDING" as const };
    expect(
      contractEsignActions(pending, (code) => code === SALES_CONTRACT_PERMISSIONS.read),
    ).toEqual([]);
    expect(
      contractEsignActions(pending, (code) => code === SALES_CONTRACT_PERMISSIONS.update),
    ).toEqual(["withdraw"]);
    expect(contractEsignActions(pending, (code) => code === P.terms)).toEqual([
      "approve",
      "reject",
    ]);
    expect(
      contractEsignActions({ ...draft, status: "CUSTOMER_SIGNED" }, (code) => code === P.signature),
    ).toEqual(["companySign", "upload"]);
    for (const status of ["SIGNED", "COMPLETED", "LIQUIDATED", "CANCELLED", "UNKNOWN"] as const)
      expect(contractEsignActions({ ...draft, status }, () => true)).toEqual([]);
  });
  it("requires a note before rejecting and sends it with the displayed version", async () => {
    const request = vi
      .spyOn(api, "request")
      .mockResolvedValue({ data: { ...draft, termsReview: "REJECTED" } });
    renderEsign({ ...draft, termsReview: "PENDING" }, (code) => code === P.terms);
    await userEvent.click(await contractAction(L.reject));
    const confirm = screen.getAllByRole("button", { name: L.reject }).at(-1);
    if (!confirm) throw new Error("Missing confirmation button");
    expect(confirm).toBeDisabled();
    await userEvent.type(screen.getByLabelText(/Lý do từ chối/), "Cần sửa điều khoản");
    await userEvent.click(confirm);
    await waitFor(() =>
      expect(request).toHaveBeenCalledWith(
        expect.objectContaining({
          method: "POST",
          url: `/orders/${draft.orderId}/contract/terms-review/rejection`,
          data: { version: draft.version, note: "Cần sửa điều khoản" },
        }),
      ),
    );
  });
  it("hides an unsupported write action without changing the contract", async () => {
    vi.spyOn(api, "request").mockRejectedValue(new ApiError(405, "HTTP", "English message"));
    renderEsign({ ...draft, specialTerms: "Điều khoản riêng" }, () => true);
    await userEvent.click(screen.getByRole("button", { name: L.review }));
    const confirm = screen.getAllByRole("button", { name: L.review }).at(-1);
    if (!confirm) throw new Error("Missing confirmation button");
    await userEvent.click(confirm);
    await waitFor(() =>
      expect(screen.queryByRole("button", { name: L.review })).not.toBeInTheDocument(),
    );
    expect(screen.queryByText("English message")).not.toBeInTheDocument();
  });
  it("disables 'Gửi duyệt điều khoản' with the reason while a supplementary quote blocks the contract", () => {
    const reason = "Báo giá bổ sung QT-0001-BS1 đang mở: chờ khách chấp nhận hoặc thu hồi.";
    renderEsign({ ...draft, specialTerms: "Điều khoản riêng" }, () => true, { amendment: reason });
    const review = screen.getByRole("button", { name: L.review });
    expect(review).toBeDisabled();
    expect(review).toHaveAttribute("title", reason);
    expect(review).toHaveAttribute("aria-describedby", "contract-send-blocked");
  });
  it("a supplement does not block the other e-sign actions; the owner gate still wins", () => {
    expect(contractEsignBlocker("extend", null, "BS")).toBeNull();
    expect(contractEsignBlocker("companySign", "Sale khác", "BS")).toBeNull();
    expect(contractEsignBlocker("review", "Sale khác", "BS")).toBe("Sale khác");
    expect(contractEsignBlocker("review", null, null)).toBeNull();
  });
  it("keeps company signing available when the sales-owner write gate blocks staff actions", async () => {
    vi.spyOn(api, "get").mockResolvedValue({
      data: { testCertificate: true, subject: draft.seller.name },
    });
    renderEsign(
      {
        ...draft,
        status: "CUSTOMER_SIGNED",
        sellerSigner: { name: "Người ký", title: "Giám đốc" },
      },
      (code) => code === P.signature,
      { owner: "Khách thuộc Sale khác" },
    );
    const button = screen.getByRole("button", { name: L.companySign });
    expect(button).toBeEnabled();
    await userEvent.click(button);
    expect(screen.getByLabelText(L.sellerSignerName)).toHaveValue("Người ký");
    expect(await screen.findByText(L.testWarning)).toBeInTheDocument();
    expect(screen.getByText(L.fourEyes)).toBeInTheDocument();
  });
  it("shows inspection limitations alongside valid signature evidence", () => {
    renderWithProviders(
      <ContractInspectionBadges
        inspection={{
          kind: "DIGITAL",
          valid: true,
          matchesSentDocument: true,
          chainChecked: false,
        }}
      />,
    );
    expect(screen.getByText(L.valid)).toBeInTheDocument();
    expect(screen.getByText(L.matches)).toBeInTheDocument();
    expect(screen.getByText(L.chain)).toBeInTheDocument();
  });
});

describe("Live round 2: effective contract terms", () => {
  it.each([
    [{ penaltyPercent: 0, quantityTolerancePercent: 2, warrantyMonths: 12 }, ["0", "2", "12"]],
    [
      { standardTerms: { penaltyPercent: 7, quantityTolerancePercent: 3, warrantyMonths: 9 } },
      ["7", "3", "9"],
    ],
    [{ standardTerms: undefined }, ["", "", ""]],
  ])("initializes values and preserves them in the BE body: %j", (overrides, expected) => {
    const contract = salesContractDtoSchema.parse({ ...draft, ...overrides });
    const values = toContractForm(contract, []);
    function Terms() {
      const form = useForm<ContractFormValues>({ defaultValues: values });
      return <ContractTermsFields form={form} standardTerms={contract.standardTerms} />;
    }
    renderWithProviders(<Terms />);
    const fields = ["penaltyPercent", "quantityTolerancePercent", "warrantyMonths"] as const;
    const body = toContractDraftBody(values, contract.standardTerms);
    fields.forEach((field, index) => {
      expect(screen.getByLabelText(L[field])).toHaveValue(expected[index]);
      expect(body[field]).toBe(expected[index] === "" ? null : Number(expected[index]));
    });
  });
});
