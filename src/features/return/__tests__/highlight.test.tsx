/**
 * WF05 layer 3: the list a toast button lands on tints the row it names (`?highlight=<id>`, the WF03 mechanism) once, and
 * leaves every other row alone.
 */
import { screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { bePage } from "@/test/api-screen";

import { ReturnList } from "..";
import {
  SALES_GRANTS,
  mockReturnApi,
  renderReturnScreen,
  returnRowJson,
} from "../__fixtures__/screen";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

afterEach(() => vi.restoreAllMocks());

describe("ReturnList — ?highlight= from the receipt confirmation toast", () => {
  it("tints only the named return", async () => {
    mockReturnApi(SALES_GRANTS, {
      get: {
        "/returns": () =>
          bePage([returnRowJson(), returnRowJson({ id: "ret-2", rmaNumber: "RMA-20261110-0002" })]),
      },
    });
    renderReturnScreen(<ReturnList />, "?highlight=ret-2");
    const named = (await screen.findByRole("link", { name: "RMA-20261110-0002" })).closest("tr");
    const other = screen.getByRole("link", { name: "RMA-20261110-0001" }).closest("tr");
    expect(named).toHaveAttribute("data-row-highlight", "on");
    expect(other).not.toHaveAttribute("data-row-highlight");
  });
});
