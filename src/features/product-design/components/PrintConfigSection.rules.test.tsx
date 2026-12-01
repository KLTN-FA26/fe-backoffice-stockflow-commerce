/**
 * BE `PrintConfigRules` on the screen: a value the BE would refuse shows its sentence on its input, before anything is
 * sent. The seeded variant is the sample cup (90 / 60 / 110 mm, band at 6 and 8 mm: a band 97.018 mm high).
 */
import { configure, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { activateMockAdapter } from "@/lib/api/mock-adapter";
import { resetProductMockStore } from "@/lib/api/mock-product-store";
import { resetPrintConfigMockStore } from "@/lib/api/mock-routes-print-configs";
import { resetVariantMockStore } from "@/lib/api/mock-routes-variants";

import { DEFAULTS_SECTION, editStored, renderSection } from "./print-config-test-utils";

vi.setConfig({ testTimeout: 60_000 });
configure({ asyncUtilTimeout: 45_000 });

const SAVE = { name: "Lưu cấu hình in" };

beforeAll(() => activateMockAdapter());
beforeEach(() => {
  vi.spyOn(Math, "random").mockReturnValue(0.05);
  vi.spyOn(console, "info").mockImplementation(() => {});
  resetProductMockStore();
  resetVariantMockStore();
  resetPrintConfigMockStore();
});
afterEach(() => vi.restoreAllMocks());

async function typeInto(user: ReturnType<typeof userEvent.setup>, label: string, text: string) {
  const field = screen.getByLabelText(label);
  await user.clear(field);
  await user.type(field, text);
  return field;
}

describe("PrintConfigSection: BE PrintConfigRules before the save", () => {
  it("requireNonNegative: a rim over 2000 mm is refused on its field (the defaults card is always open)", async () => {
    const put = vi.spyOn(api, "put");
    const user = userEvent.setup();
    renderSection();
    await editStored(user);
    const defaults = await screen.findByRole("region", DEFAULTS_SECTION);
    await typeInto(user, "Vành miệng ly (mm)", "2000.01");

    await user.click(screen.getByRole("button", SAVE));
    expect(await screen.findByText("Tối đa 2000 mm.")).toBeInTheDocument();
    expect(screen.getByLabelText("Vành miệng ly (mm)")).toHaveAttribute("aria-invalid", "true");
    expect(within(defaults).getByLabelText("Vành miệng ly (mm)")).toBeVisible();
    expect(put).not.toHaveBeenCalled();
  });
});
