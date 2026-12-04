/** Flow audit 2026-12-03 §6: a supplementary quote on the list shows "Bổ sung" and links to its base quote. */
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { QUOTE_ROW } from "../__fixtures__/quote-ds02";
import { QuoteNumberCell } from "../components/quote-list-cells";
import { quoteRowDtoSchema } from "../schemas";

import type { QuoteRow } from "../types";

const row = (quoteNumber: string): QuoteRow =>
  quoteRowDtoSchema.parse({
    ...QUOTE_ROW,
    quoteNumber,
    kind: quoteNumber.endsWith("BS2") ? "SUPPLEMENT" : "STANDARD",
    baseQuoteId: "base-id",
  });

describe("QuoteNumberCell — báo giá bổ sung", () => {
  it("QT-…-BS2 → nhãn Bổ sung, link danh sách tìm theo số gốc", () => {
    render(<QuoteNumberCell row={row("QT-20261119-0001-BS2")} />);
    expect(screen.getByText(/Bổ sung/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "gốc QT-20261119-0001" })).toHaveAttribute(
      "href",
      "/admin/quotes/base-id",
    );
  });

  it("báo giá thường → không có nhãn", () => {
    render(<QuoteNumberCell row={row("QT-20261119-0001")} />);
    expect(screen.queryByText(/Bổ sung/)).toBeNull();
  });
});
