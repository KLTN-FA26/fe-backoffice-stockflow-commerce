/** Hình xem thử của màn soạn: nhờ trang khách vẽ trong một khung ẩn; không có trang khách thì màn soạn vẫn dùng được. */

import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { SAMPLE_PREVIEW_READY_MS } from "@/constants";
import { mockApi, renderScreen } from "@/test/api-screen";

import { SampleTemplatePage } from "..";
import { FONTS } from "./fixtures";
import { SAMPLE_DRAWINGS } from "./open-library.test-support";
import { KEY, SAMPLE_ID as ID, sampleRow } from "./samples-fixtures";

const SHOP = "https://shop.test";

beforeEach(() => {
  let n = 0;
  URL.createObjectURL = vi.fn(() => `blob:${++n}`);
  URL.revokeObjectURL = vi.fn();
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

async function openPreview() {
  mockApi("SALES_MANAGER", {
    get: { [`/design-library-samples/${ID}`]: () => sampleRow(), ...SAMPLE_DRAWINGS },
  });
  renderScreen(<SampleTemplatePage id={ID} storefront={SHOP} fonts={FONTS} />, "SALES_MANAGER");
  const frame = await screen.findByTitle<HTMLIFrameElement>("Trang vẽ thử mẫu");
  const { contentWindow } = frame;
  if (!contentWindow) throw new Error("khung chưa có trang");
  const post = vi.spyOn(contentWindow, "postMessage").mockImplementation(() => undefined);
  const say = (data: unknown, origin = SHOP, source: Window = contentWindow) =>
    act(() => window.dispatchEvent(new MessageEvent("message", { data, origin, source })));
  const asked = () => post.mock.calls.map(([message]) => message as Record<string, unknown>);
  return { frame, post, say, asked };
}
const READY = { type: "sample-preview:ready", protocol: 1 };
const drawn = (requestId: unknown) => ({
  type: "sample-preview:drawn",
  requestId,
  pictures: [
    { product: "CUP", image: new Blob(["x"], { type: "image/png" }) },
    { product: "BOWL", reason: "FAMILY" },
    { product: "BOX", reason: "FAMILY" },
    { product: "BAG", reason: "NO_ROOM" },
  ],
});

describe("Xem thử mẫu", () => {
  it("chỉ gửi mẫu khi khung báo sẵn sàng; hiện hình trả về, sản phẩm không vẽ được thì nói vì sao", async () => {
    const { frame, say, asked, post } = await openPreview();
    expect(frame).toHaveAttribute("src", `${SHOP}/xem-thu-mau`);
    say(READY, "https://ke-gian.test");
    say(READY, SHOP, window);
    say({ ...READY, protocol: 2 });
    await new Promise((done) => setTimeout(done, 500));
    expect(post).not.toHaveBeenCalled();

    say(READY);
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post.mock.calls[0]?.[1]).toBe(SHOP);
    const [request] = asked();
    expect(request).toMatchObject({
      type: "sample-preview:draw",
      oneInk: false,
      sample: { name: "Cắt giấy", layout: "LABEL", placements: { CUP: 20, BAG: 30 } },
    });
    expect(Object.keys(request?.drawings ?? {}).sort()).toEqual(Object.values(KEY).sort());
    say(drawn(request?.requestId));
    expect(await screen.findByRole("img", { name: "Mẫu trên Ly" })).toBeInTheDocument();
    expect(screen.getAllByText("Không dùng")).toHaveLength(2);
    expect(screen.getByText("Không vừa sản phẩm này")).toBeInTheDocument();
  });

  it("chỉnh rồi thì vẽ lại, câu trả lời cũ bị bỏ, hình cũ được trả bộ nhớ", async () => {
    const user = userEvent.setup();
    const { say, asked, post } = await openPreview();
    say(READY);
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    say(drawn(asked()[0]?.requestId));
    await user.click(screen.getByRole("checkbox", { name: "In một màu" }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    expect(asked()[1]).toMatchObject({ oneInk: true });
    say(drawn(asked()[0]?.requestId));
    expect(URL.createObjectURL).toHaveBeenCalledTimes(1);
    say(drawn(asked()[1]?.requestId));
    expect(URL.createObjectURL).toHaveBeenCalledTimes(2);
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:1");
    // Đổi tên không đổi hình: không vẽ lại
    await user.type(screen.getByRole("textbox", { name: /Tên mẫu/ }), "x");
    await new Promise((done) => setTimeout(done, 500));
    expect(post).toHaveBeenCalledTimes(2);
  });

  it("trang khách không trả lời: báo và cho thử lại, mẫu vẫn lưu được", async () => {
    const { frame } = await openPreview();
    vi.useFakeTimers();
    // Dựng lại đồng hồ chờ trong giờ giả: đổi một màu thì bắt đầu chờ lại
    fireEvent.change(screen.getByLabelText("Màu chính", { selector: "input[type=color]" }), {
      target: { value: "#aa0000" },
    });
    act(() => void vi.advanceTimersByTime(SAMPLE_PREVIEW_READY_MS + 1));
    expect(screen.getByText(/Chưa kết nối được trang khách/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Lưu" })).toBeEnabled();
    fireEvent.click(screen.getByRole("button", { name: "Thử lại" }));
    expect(screen.getByTitle("Trang vẽ thử mẫu")).not.toBe(frame);
    expect(screen.queryByText(/Chưa kết nối được trang khách/)).not.toBeInTheDocument();
  });

  it("vẽ hỏng thì nói, không để chờ mãi", async () => {
    const { say, asked, post } = await openPreview();
    say(READY);
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    say({ type: "sample-preview:failed", requestId: asked()[0]?.requestId });
    expect(screen.getByText(/Chưa vẽ được mẫu này/)).toBeInTheDocument();
  });
});
