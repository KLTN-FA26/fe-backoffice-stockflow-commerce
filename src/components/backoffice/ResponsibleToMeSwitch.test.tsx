import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { mockApi, renderScreen } from "@/test/api-screen";

import { ResponsibleToMeSwitch } from "./ResponsibleToMeSwitch";

import type { TestRole } from "@/test/api-screen";

afterEach(() => vi.restoreAllMocks());

const mine = () => screen.queryByRole("switch", { name: "Khách của tôi" });

function open(role: TestRole, checked = false) {
  const api = mockApi(role, {});
  const onCheckedChange = vi.fn();
  renderScreen(<ResponsibleToMeSwitch checked={checked} onCheckedChange={onCheckedChange} />, role);
  return { api, onCheckedChange };
}

/** Which roles look after customers is told by their grants, so wait until those have been read. */
const grantsRead = (api: ReturnType<typeof mockApi>) =>
  waitFor(() =>
    expect(api.get.mock.calls.map(([url]) => url)).toContain("/identity/me/permissions"),
  );

describe("ResponsibleToMeSwitch", () => {
  // The coordinator matches no work profile: nothing says they look after no customer
  it.each(["SALES_STAFF", "ORDER_COORDINATOR"] as const)("%s can turn it on", async (role) => {
    const { onCheckedChange } = open(role);
    await userEvent.setup().click(await screen.findByRole("switch", { name: "Khách của tôi" }));
    expect(onCheckedChange).toHaveBeenCalledWith(true);
  });

  it.each(["SALES_MANAGER", "ACCOUNTANT"] as const)(
    "%s looks after no customer: no switch",
    async (role) => {
      const { api } = open(role);
      await grantsRead(api);
      expect(mine()).toBeNull();
    },
  );

  it("stays while a link has it on, so it can be turned off", async () => {
    const { onCheckedChange } = open("ACCOUNTANT", true);
    const shown = await screen.findByRole("switch", { name: "Khách của tôi" });
    expect(shown).toBeChecked();
    await userEvent.setup().click(shown);
    expect(onCheckedChange).toHaveBeenCalledWith(false);
  });
});
