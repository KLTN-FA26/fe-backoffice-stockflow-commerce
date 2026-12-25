import { describe, expect, it } from "vitest";

import { einvoiceHeaderActions, isIrreversible } from "../header-actions";

describe("einvoiceHeaderActions — one button in front, the rest under its arrow (backoffice-erp-ui mục 24)", () => {
  it("a draft: issue in front, the draft's own work next, giving it up last", () => {
    expect(
      einvoiceHeaderActions("DRAFT", ["void", "refreshBuyer", "issue", "revise"], false),
    ).toEqual({
      main: { action: "issue", quiet: false },
      others: ["revise", "refreshBuyer", "void"],
    });
  });

  it("at the provider: look it up in front; sending again and withdrawing stay under the arrow", () => {
    const { main, others } = einvoiceHeaderActions(
      "SUBMITTING",
      ["withdraw", "resubmit", "reconcile", "recordPortalResult"],
      false,
    );
    expect(main).toEqual({ action: "reconcile", quiet: false });
    expect(others).toEqual(["recordPortalResult", "resubmit", "withdraw"]);
  });

  it("issued: the PDF in front, outlined since no work is left, each file an action of its own", () => {
    expect(
      einvoiceHeaderActions(
        "ISSUED",
        ["replace", "adjust", "resendEmail", "downloadFiles", "notifyError"],
        false,
      ),
    ).toEqual({
      main: { action: "downloadPdf", quiet: true },
      others: ["downloadXml", "resendEmail", "adjust", "replace", "notifyError"],
    });
  });

  it("the state's button is not the viewer's: the first they may do stands in, never one that cannot be taken back", () => {
    expect(einvoiceHeaderActions("DRAFT", ["void", "attachAgreement"], true)).toEqual({
      main: { action: "agreementDraft", quiet: true },
      others: ["attachAgreement", "void"],
    });
    expect(einvoiceHeaderActions("DRAFT", ["voidUnsendable"], false)).toEqual({
      main: null,
      others: ["voidUnsendable"],
    });
  });

  it("nothing allowed: no button at all", () => {
    expect(einvoiceHeaderActions("VOIDED_DRAFT", [], false)).toEqual({ main: null, others: [] });
  });

  it("only what sends twice or gives the invoice up is red", () => {
    expect(
      (["resubmit", "withdraw", "void", "voidUnsendable"] as const).every(isIrreversible),
    ).toBe(true);
    expect((["issue", "adjust", "replace", "reopen"] as const).some(isIrreversible)).toBe(false);
  });
});
