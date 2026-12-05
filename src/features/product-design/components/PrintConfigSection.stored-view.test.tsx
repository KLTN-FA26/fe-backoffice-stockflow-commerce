/**
 * The view mode on the mock adapter shows the stored file's model and print sheets beside the saved card: on opening a
 * saved configuration, again once a save went through, and with a way back when the stored file cannot be loaded. The
 * WebGL canvas is replaced as the other 3D tests do (fiber and drei mocked: jsdom has no WebGL).
 */
import { configure, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useEffect } from "react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { activateMockAdapter } from "@/lib/api/mock-adapter";
import { resetProductMockStore } from "@/lib/api/mock-product-store";
import { resetPrintConfigMockStore } from "@/lib/api/mock-routes-print-configs";
import { resetVariantMockStore } from "@/lib/api/mock-routes-variants";

import {
  cupTree,
  editStored,
  renderSection,
  RULES_SECTION,
  saveStored,
} from "./print-config-test-utils";

import type { Object3D } from "three";
import type { StoredGlbLoader } from "./use-stored-model";

vi.mock("./model-view/webgl", () => ({ hasWebGl: () => true }));
vi.mock("@react-three/fiber", () => ({
  Canvas: ({ onCreated }: { onCreated?: (state: { gl: { domElement: HTMLElement } }) => void }) => {
    useEffect(
      () => onCreated?.({ gl: { domElement: document.createElement("canvas") } }),
      [onCreated],
    );
    return <div data-testid="canvas" />;
  },
  useThree: () => ({}),
}));
vi.mock("@react-three/drei", () => ({ OrbitControls: () => null }));

vi.setConfig({ testTimeout: 60_000 });
// The mock adapter answers after 200-500 ms.
configure({ asyncUtilTimeout: 45_000 });

const VIEW = { name: "Model 3D và khuôn in" };
const STORED_INTRO = /dựng từ file \.glb đang lưu/;

beforeAll(() => {
  activateMockAdapter();
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
});
beforeEach(() => {
  // The mock adapter fails 5% of requests at random and logs each one.
  vi.spyOn(Math, "random").mockReturnValue(0.05);
  vi.spyOn(console, "info").mockImplementation(() => {});
  resetProductMockStore();
  resetVariantMockStore();
  resetPrintConfigMockStore();
});
afterEach(() => vi.restoreAllMocks());

/** A stored-file loader that answers with a fresh cup tree (or fails the first `failures` calls). */
function storedLoader(failures = 0) {
  const urls: string[] = [];
  const load: StoredGlbLoader = async (url) => {
    urls.push(url);
    if (urls.length <= failures) throw new Error("download failed");
    return cupTree() as Object3D;
  };
  return Object.assign(load, { urls });
}

describe("PrintConfigSection: the stored model in the view mode", () => {
  it("shows the stored file's model and print sheets beside the saved card, loaded from the file's link", async () => {
    const loader = storedLoader();
    renderSection({ loadStoredModel: loader });
    const view = within(await screen.findByRole("region", VIEW));
    expect(await view.findByText(STORED_INTRO)).toBeInTheDocument();
    expect(await view.findByTestId("canvas")).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Cấu hình đang lưu" })).toBeInTheDocument();
    expect(loader.urls).toHaveLength(1);
    expect(loader.urls[0]).toMatch(/\.glb$/);
  });

  it("says the stored file could not be loaded, and loads it again on Thử lại", async () => {
    const user = userEvent.setup();
    const loader = storedLoader(1);
    renderSection({ loadStoredModel: loader });
    const view = within(await screen.findByRole("region", VIEW));
    expect(await view.findByText(/Không tải được file \.glb đã lưu/)).toBeInTheDocument();
    await user.click(view.getByRole("button", { name: "Thử lại" }));
    expect(await view.findByTestId("canvas")).toBeInTheDocument();
    expect(loader.urls).toHaveLength(2);
  });

  it("keeps the model and print sheets on screen once a save went through", async () => {
    const user = userEvent.setup();
    const loader = storedLoader();
    renderSection({ loadStoredModel: loader });
    await screen.findByRole("region", VIEW);
    await editStored(user);
    await screen.findByRole("region", RULES_SECTION);
    const field = screen.getByLabelText("Dung lượng ảnh tối đa (MB)");
    await user.clear(field);
    await user.type(field, "12");
    await saveStored(user);
    await waitFor(() =>
      expect(screen.queryByRole("region", RULES_SECTION)).not.toBeInTheDocument(),
    );
    const view = within(await screen.findByRole("region", VIEW));
    expect(await view.findByText(STORED_INTRO)).toBeInTheDocument();
    expect(await view.findByTestId("canvas")).toBeInTheDocument();
    expect(screen.getByText("12 MB")).toBeInTheDocument();
    expect(loader.urls.at(-1)).toMatch(/\.glb$/);
  });
});
