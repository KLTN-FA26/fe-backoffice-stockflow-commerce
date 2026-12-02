/**
 * BE `PrintConfigRules` on the screen: a value the BE would refuse shows its sentence on its input, before anything is
 * sent. The seeded variant is the sample cup (90 / 60 / 110 mm, band at 6 and 8 mm: a band 97.018 mm high).
 */
import { configure, screen } from "@testing-library/react";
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
  it("a file size over 50 MB is refused on its field", async () => {
    const put = vi.spyOn(api, "put");
    const user = userEvent.setup();
    renderSection();
    await editStored(user);
    await screen.findByRole("region", DEFAULTS_SECTION);
    await typeInto(user, "Dung lượng tối đa mỗi ảnh (MB)", "51");

    await user.click(screen.getByRole("button", SAVE));
    expect(await screen.findByText("Từ 1 đến 50.")).toBeInTheDocument();
    expect(screen.getByLabelText("Dung lượng tối đa mỗi ảnh (MB)")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    expect(put).not.toHaveBeenCalled();
  });
});
