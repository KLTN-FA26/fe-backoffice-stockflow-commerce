/** "Ảnh gốc và file nguồn" trong khối file của bản thiết kế (docs 12 §4.4 bước 13; 01 §4.8). */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { saveFile } from "@/lib/api/file-download";
import { apiError, mockApi, renderScreen } from "@/test/api-screen";

import { DesignFiles } from "../components/DesignFiles";
import { originalFiles } from "../selectors";
import { ARTIFACTS, DESIGN_ID, originalsRoutes } from "./fixtures";

import type { DesignAsset, DesignSourceFile } from "../types";

vi.mock("@/lib/api/file-download", () => ({ saveFile: vi.fn() }));

const STORED = { sizeBytes: 2_097_152, storedAt: "2026-11-18T01:00:00Z" };
const asset = (assetId: string, inLayout: boolean | null = null): DesignAsset => ({
  assetId,
  originalName: `${assetId}.png`,
  contentType: "image/png",
  ...STORED,
  inLayout,
});
const source = (sourceFileId: string, assetId: string | null = null): DesignSourceFile => ({
  sourceFileId,
  format: "AI",
  originalName: `${sourceFileId}.ai`,
  ...STORED,
  assetId,
});

describe("originalFiles", () => {
  it("bỏ ảnh tải lên mà không đặt vào bản vẽ, và file nguồn của ảnh đó", () => {
    const files = originalFiles(
      [asset("logo", true), asset("thu", false), asset("cu")],
      [source("logo-goc", "logo"), source("thu-goc", "thu"), source("rieng")],
    );
    expect(files.map((file) => file.name)).toEqual([
      "logo.png",
      "cu.png",
      "logo-goc.ai",
      "rieng.ai",
    ]);
  });
});

const url = `/designs/${DESIGN_ID}`;
const LINK = { expiresAt: "2026-12-30T10:00:00Z" };

function open(routes: Record<string, () => unknown>) {
  mockApi("PRODUCTION_COORDINATOR", {
    get: { [`${url}/artifacts`]: () => ARTIFACTS, ...routes },
  });
  renderScreen(
    <DesignFiles designId={DESIGN_ID} title="File thiết kế" />,
    "PRODUCTION_COORDINATOR",
  );
  return userEvent.setup();
}

const originals = async () =>
  within(await screen.findByRole("region", { name: "Ảnh gốc và file nguồn" }));

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.mocked(saveFile).mockReset();
});

describe("khối file của một bản thiết kế", () => {
  const FILES = originalsRoutes(DESIGN_ID, {
    assets: [asset("logo", true)],
    sources: [source("goc")],
  });

  it("ảnh gốc xem và tải được; file nguồn chỉ tải; không có nút sửa / thay file", async () => {
    const user = open({
      ...FILES,
      [`${url}/assets/logo/download-url`]: () => ({
        url: "https://files.example/logo.png",
        ...LINK,
      }),
      [`${url}/source-files/goc/download-url`]: () => ({
        url: "https://files.example/goc.ai",
        ...LINK,
      }),
    });
    const tab = vi.spyOn(window, "open").mockReturnValue(null);
    const blob = new Blob(["x"]);
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, blob: async () => blob }));

    const list = await originals();
    const image = within(list.getByText("logo.png").closest("li") as HTMLElement);
    const file = within(list.getByText("goc.ai").closest("li") as HTMLElement);
    expect(file.getByText("File nguồn (AI)")).toBeInTheDocument();
    expect(file.getAllByRole("button").map((button) => button.textContent?.trim())).toEqual([
      "Tải về",
    ]);

    await user.click(image.getByRole("button", { name: "Xem" }));
    await waitFor(() =>
      expect(tab).toHaveBeenCalledWith(
        "https://files.example/logo.png",
        "_blank",
        "noopener,noreferrer",
      ),
    );
    // Link ảnh gốc là link để xem, nên "Tải về" tự lưu nội dung với tên gốc
    await user.click(image.getByRole("button", { name: "Tải về" }));
    await waitFor(() => expect(saveFile).toHaveBeenCalledWith({ blob, fileName: "logo.png" }));
    await user.click(file.getByRole("button", { name: "Tải về" }));
    await waitFor(() => expect(tab).toHaveBeenCalledTimes(2));
  });

  it("khách không tải ảnh nào → không có nhóm ảnh gốc", async () => {
    open(originalsRoutes(DESIGN_ID));
    expect(await screen.findByText("print_ready.pdf")).toBeInTheDocument();
    expect(screen.queryByText("Ảnh gốc và file nguồn")).toBeNull();
  });

  it("không đọc được danh sách ảnh gốc → các file khác vẫn còn, có nút thử lại", async () => {
    let failing = true;
    const user = open({
      ...FILES,
      [`${url}/assets`]: () => {
        if (failing) throw apiError(403, "FORBIDDEN");
        return [asset("logo", true)];
      },
    });
    expect(await screen.findByText(/Chưa tải được danh sách ảnh gốc/)).toBeInTheDocument();
    expect(screen.getByText("print_ready.pdf")).toBeInTheDocument();
    failing = false;
    await user.click(screen.getByRole("button", { name: "Thử lại" }));
    expect(await screen.findByText("logo.png")).toBeInTheDocument();
  });
});
