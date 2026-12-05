import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { CONTRACT_DRAFTING_LABELS } from "@/constants/labels-contract-drafting";
import { api } from "@/lib/api/client";
import { renderWithProviders } from "@/test/render";

import { contractDraft } from "../../__fixtures__/contract";
import { salesContractDtoSchema } from "../../sales-contract-schemas";

import { ContractDownloads } from "./ContractDownloads";

const signed = salesContractDtoSchema.parse({
  ...contractDraft,
  status: "SIGNED",
  signedFileName: "HD-1-signed.pdf",
});
afterEach(() => vi.restoreAllMocks());

/** BE #648: "Tải bản đã ký" = bản có ô "ĐÃ KÝ"; "Bản gốc ký số" = bản PAdES (`copy=original`). */
describe("ContractDownloads — signed copy and signed original", () => {
  it("downloads the stamped copy by default and the PAdES original from the secondary link", async () => {
    const get = vi.spyOn(api, "get").mockResolvedValue({
      data: { url: "https://files.example/x.pdf", expiresAt: new Date().toISOString() },
    });
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    renderWithProviders(
      <ContractDownloads contract={signed} canPreview={false} onError={vi.fn()} />,
    );

    await userEvent.click(screen.getByRole("button", { name: /Tải bản đã ký/ }));
    await waitFor(() => expect(open).toHaveBeenCalledTimes(1));
    expect(get).toHaveBeenLastCalledWith(expect.stringMatching(/\/signed-file$/), undefined);

    await userEvent.click(
      screen.getByRole("button", { name: CONTRACT_DRAFTING_LABELS.signedOriginal }),
    );
    await waitFor(() => expect(open).toHaveBeenCalledTimes(2));
    expect(get).toHaveBeenLastCalledWith(expect.stringMatching(/\/signed-file$/), {
      params: { copy: "original" },
    });
  });

  it("offers no original before the contract is signed", () => {
    renderWithProviders(
      <ContractDownloads
        contract={salesContractDtoSchema.parse(contractDraft)}
        canPreview={false}
        onError={vi.fn()}
      />,
    );
    expect(
      screen.queryByRole("button", { name: CONTRACT_DRAFTING_LABELS.signedOriginal }),
    ).not.toBeInTheDocument();
  });
});
