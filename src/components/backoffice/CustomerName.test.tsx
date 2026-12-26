import { screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { CELL } from "@/components/shared/column-helpers";
import { mockApi, renderScreen } from "@/test/api-screen";

import { CustomerName } from "./CustomerName";

const NAME = <CustomerName id="c-1" name="Trà Sữa Mây" className={CELL.name} />;

afterEach(() => vi.restoreAllMocks());

describe("CustomerName", () => {
  it("a name that opens the customer's page is blue whatever colour the place gives it", async () => {
    mockApi("SALES_STAFF");
    renderScreen(NAME, "SALES_STAFF");
    const link = await screen.findByRole("link", { name: "Trà Sữa Mây" });
    expect(link).toHaveAttribute("href", "/admin/customers/c-1");
    expect(link).toHaveClass("text-accent-text");
    expect(link).not.toHaveClass("text-ink-primary");
  });

  it("a name that opens nothing for this viewer keeps the colour of its place", async () => {
    mockApi("WAREHOUSE_STAFF");
    renderScreen(NAME, "WAREHOUSE_STAFF");
    expect(await screen.findByText("Trà Sữa Mây")).toHaveClass("text-ink-primary");
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });
});
