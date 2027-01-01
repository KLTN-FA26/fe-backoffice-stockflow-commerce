/**
 * The 3D / 2D / picture view of a customer's design (kltn-docs 12 §4.4 step 13): which view, which file, and the reason
 * when there is none. The drawing itself (pdf.js, three.js) stands aside here.
 */
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { apiError, mockApi, renderScreen } from "@/test/api-screen";

import { ArtworkError, freeArtwork, readArtwork } from "../artwork/read-artwork";
import { cup12oz } from "../model3d/test-support/fixtures";
import { DesignArtwork } from "./DesignArtwork";

import type { DesignArtworkProps } from "./DesignArtwork";

vi.mock("../artwork/read-artwork", async (original) => ({
  ...(await original<typeof import("../artwork/read-artwork")>()),
  readArtwork: vi.fn(),
  freeArtwork: vi.fn(),
}));
vi.mock("./LazyArtworkView", () => ({
  LazyArtworkView: ({
    mode,
    modelUrl,
    printLayout,
  }: {
    mode: string;
    modelUrl: string | null;
    printLayout?: string;
  }) => (
    <p>{`Khung ${mode} ${modelUrl ?? "không model"}${printLayout ? ` ${printLayout}` : ""}`}</p>
  ),
}));

const TEMPLATE_URL = "/designs/d1/template";
const FILE_URL = "/designs/d1/artifacts/a1/view-url";
const template = (over: Record<string, unknown> = {}) => ({
  model: cup12oz.model,
  printAreas: cup12oz.printAreas,
  model3d: { url: "https://files.example/cup.glb" },
  ...over,
});
const ARTWORK = { source: cup12oz, pictures: new Map() };
const fetchFile = vi.fn();

function open(
  props: Partial<DesignArtworkProps> = {},
  { answer = () => template() as unknown, search = "" } = {},
) {
  const api = mockApi("PRODUCTION_COORDINATOR", {
    get: { [TEMPLATE_URL]: answer, [FILE_URL]: () => ({ url: "https://files.example/print.pdf" }) },
  });
  const view = renderScreen(
    <DesignArtwork
      designId="d1"
      file={{ artifactId: "a1", outdated: false }}
      artworkForm="RECT_MEDIAN"
      underReview
      picture={(size) => <p>{`Ảnh ${size}`}</p>}
      {...props}
    />,
    "PRODUCTION_COORDINATOR",
    search,
  );
  const asked = (url: string) => api.get.mock.calls.filter(([at]) => at === url).length;
  return { asked, view, user: userEvent.setup() };
}

beforeEach(() => {
  vi.mocked(readArtwork).mockResolvedValue(ARTWORK);
  fetchFile.mockResolvedValue({ ok: true, arrayBuffer: async () => new ArrayBuffer(4) });
  vi.stubGlobal("fetch", fetchFile);
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.mocked(readArtwork).mockReset();
  vi.mocked(freeArtwork).mockReset();
  fetchFile.mockReset();
});

describe("DesignArtwork", () => {
  it("opens on 3D; 2D and the customer's picture are one click away, from one reading of the file", async () => {
    const { user } = open();
    expect(await screen.findByText("Khung model https://files.example/cup.glb")).toBeVisible();
    expect(screen.getByText(/không phải màu in thật/)).toBeVisible();

    await user.click(screen.getByRole("tab", { name: "2D" }));
    expect(screen.getByText(/^Khung sheets/)).toBeVisible();
    await user.click(screen.getByRole("tab", { name: "Ảnh khách gửi" }));
    expect(screen.getByText("Ảnh stage")).toBeVisible();

    expect(readArtwork).toHaveBeenCalledOnce();
    expect(vi.mocked(readArtwork).mock.calls[0]?.[2]).toMatchObject({ hint: "RECT_MEDIAN" });
    expect(fetchFile).toHaveBeenCalledOnce();
  });

  it("tells the 3D where the print stands, so it opens on a printed side", async () => {
    open({ printLayout: "TWO_SIDES" });
    expect(await screen.findByText(/^Khung model .* TWO_SIDES$/)).toBeVisible();
  });

  it("the view is in the link", async () => {
    open({}, { search: "?view=sheets" });
    expect(await screen.findByText(/^Khung sheets/)).toBeVisible();
  });

  it("the picture can be looked at while the file is still being drawn", async () => {
    vi.mocked(readArtwork).mockReturnValue(new Promise(() => undefined));
    const { user } = open();
    expect(await screen.findByRole("status", { name: /Đang dựng/ })).toBeVisible();
    await user.click(screen.getByRole("tab", { name: "Ảnh khách gửi" }));
    expect(screen.getByText("Ảnh stage")).toBeVisible();
  });

  it("frees the pictures when it closes", async () => {
    const { view } = open();
    await screen.findByText(/^Khung model/);
    expect(freeArtwork).not.toHaveBeenCalled();
    view.unmount();
    expect(freeArtwork).toHaveBeenCalledWith(ARTWORK);
  });

  it.each([
    ["no file", { file: null }, /chưa có file mô tả thiết kế/],
    ["an outdated file", { file: { artifactId: "a1", outdated: true } }, /File khách gửi đã cũ/],
  ])("%s: the picture with the reason, and nothing is downloaded", async (_, props, reason) => {
    const { asked } = open(props);
    expect(await screen.findByText(reason)).toBeVisible();
    expect(screen.getByText("Ảnh stage")).toBeVisible();
    expect(screen.queryByRole("tablist")).toBeNull();
    expect(asked(TEMPLATE_URL)).toBe(0);
    expect(fetchFile).not.toHaveBeenCalled();
  });

  it("an approved design needs the template kept with it", async () => {
    const { view } = open({ underReview: false }, { answer: () => template({ frozen: false }) });
    expect(await screen.findByText(/duyệt trước khi hệ thống lưu kèm khuôn in/)).toBeVisible();
    expect(fetchFile).not.toHaveBeenCalled();
    view.unmount();

    open({ underReview: false }, { answer: () => template({ frozen: true }) });
    expect(await screen.findByText(/^Khung model/)).toBeVisible();
  });

  it("a template without figures cannot be drawn on", async () => {
    open({}, { answer: () => template({ model: undefined }) });
    expect(await screen.findByText(/chưa có số đo/)).toBeVisible();
  });

  it("a product without a 3D file still has its 2D view", async () => {
    open({}, { answer: () => template({ model3d: undefined }), search: "?view=sheets" });
    expect(await screen.findByText("Khung sheets không model")).toBeVisible();
  });

  it.each([
    ["mismatch", /không khớp khuôn in/],
    ["unreadable", /Không đọc được file/],
  ] as const)("a file that is %s: the picture with the reason", async (reason, text) => {
    vi.mocked(readArtwork).mockRejectedValue(new ArtworkError(reason));
    open();
    expect(await screen.findByText(text)).toBeVisible();
    expect(screen.getByText("Ảnh stage")).toBeVisible();
  });

  it("a failed load can be tried again", async () => {
    let calls = 0;
    const { user } = open(
      {},
      {
        answer: () => {
          calls += 1;
          if (calls === 1) throw apiError(404, "DESIGN_NOT_FOUND");
          return template();
        },
      },
    );
    expect(await screen.findByText(/Không tải được dữ liệu/)).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Thử lại" }));
    expect(await screen.findByText(/^Khung model/)).toBeVisible();
  });

  it("the list of files not loading is said, with its own retry", async () => {
    const retryFile = vi.fn();
    const { user } = open({ file: undefined, retryFile });
    await user.click(await screen.findByRole("button", { name: "Thử lại" }));
    await waitFor(() => expect(retryFile).toHaveBeenCalledOnce());
  });
});
