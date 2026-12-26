/** A refused action says why; the invoice often reloads right after, and the words must outlive the last button. */
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api/error";

import {
  ACCOUNTANT_GRANTS,
  detailJson,
  mockEInvoiceApi,
  renderEInvoiceScreen,
} from "../__fixtures__/screen";
import { getEInvoice } from "../api";
import { EInvoiceActions } from "../components/EInvoiceActions";

import type { EInvoice } from "../types";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => "/admin/invoicing/einvoices/einv-1",
  useSearchParams: () => new URLSearchParams(),
}));
afterEach(() => vi.restoreAllMocks());

function Reloading({ before, after }: { before: EInvoice; after: EInvoice }) {
  const [reloaded, setReloaded] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setReloaded(true)}>
        tải lại
      </button>
      <EInvoiceActions invoice={reloaded ? after : before} />
    </>
  );
}

describe("EInvoiceActions", () => {
  it("keeps the reason of a refusal when the reloaded invoice has nothing left to do", async () => {
    let status = "SUBMITTING";
    mockEInvoiceApi(ACCOUNTANT_GRANTS, {
      get: { "/einvoices/einv-1": () => detailJson({ status }) },
      post: {
        "/einvoices/einv-1/reconciliation": () => {
          throw new ApiError(409, "EINVOICE_STATE_INVALID", "changed");
        },
      },
    });
    const before = await getEInvoice("einv-1");
    status = "VOIDED_DRAFT";
    const after = await getEInvoice("einv-1");
    renderEInvoiceScreen(<Reloading before={before} after={after} />);

    await userEvent.click(await screen.findByRole("button", { name: "Kiểm tra lại" }));
    const reason = (await screen.findByRole("alert")).textContent;
    await userEvent.click(screen.getByRole("button", { name: "tải lại" }));
    expect(screen.queryByRole("button", { name: "Kiểm tra lại" })).not.toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent(reason ?? "");
  });
});
