import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast as sonnerToast } from "sonner";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { TOAST_DURATION_MS as REAL_DURATION } from "@/constants/numbers";

import { ToastProvider, toast } from "./Toast";

const push = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: vi.fn(), prefetch: vi.fn() }),
}));

// Giờ thật nhưng rút ngắn (giữ tỉ lệ thường : có nút ≈ 1 : 3) để test chạy nhanh; giá trị thật được kiểm riêng ở dưới.
const SHORT = vi.hoisted(() => ({ default: 500, attention: 1500 }));
vi.mock("@/constants", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/constants")>()),
  TOAST_DURATION_MS: SHORT,
}));

const ACTION = {
  label: "Cất hàng theo phiếu →",
  href: "/admin/warehouse-map/HCM/putaway?receipt=r-1",
};
const sleep = (ms: number) => act(() => new Promise<void>((resolve) => setTimeout(resolve, ms)));
const gone = (text: string) =>
  waitFor(() => expect(screen.queryByText(text)).not.toBeInTheDocument(), { timeout: 4000 });

beforeEach(() => {
  push.mockClear();
  render(<ToastProvider />);
});

afterEach(() => {
  act(() => void sonnerToast.dismiss());
});

describe("toast có nút việc kế tiếp", () => {
  it("giá trị thật: toast có nút nằm lâu hơn toast thường (dùng mức attention 8 giây)", () => {
    expect(REAL_DURATION).toEqual({ default: 4000, attention: 8000 });
    expect(REAL_DURATION.attention).toBeGreaterThan(REAL_DURATION.default);
  });

  it("hiện nút, bấm thì chuyển tới href đã dựng sẵn và đóng toast", async () => {
    const user = userEvent.setup();
    act(() => toast.success("Đã xác nhận nhập kho", undefined, { id: "r:1", action: ACTION }));
    await user.click(await screen.findByRole("button", { name: ACTION.label }));
    expect(push).toHaveBeenCalledTimes(1);
    expect(push).toHaveBeenCalledWith(ACTION.href);
    await gone("Đã xác nhận nhập kho");
  });

  it("bàn phím: nút Tab tới được; Enter và Space đều kích hoạt", async () => {
    const user = userEvent.setup();
    act(() => toast.success("Xong", undefined, { id: "k:1", action: ACTION }));
    const button = await screen.findByRole("button", { name: ACTION.label });
    for (let i = 0; i < 4 && document.activeElement !== button; i += 1) await user.tab();
    expect(button).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(push).toHaveBeenCalledTimes(1);

    act(() => toast.success("Xong lần hai", undefined, { id: "k:2", action: ACTION }));
    const second = await screen.findByRole("button", { name: ACTION.label });
    act(() => second.focus());
    await user.keyboard(" ");
    expect(push).toHaveBeenCalledTimes(2);
  });

  it("tắt toast (hết giờ hay đóng tay) KHÔNG chuyển trang", async () => {
    act(() => toast.success("Không bấm gì", undefined, { id: "c:1", action: ACTION }));
    await screen.findByText("Không bấm gì");
    await gone("Không bấm gì");

    act(() => toast.success("Đóng tay", undefined, { id: "c:2", action: ACTION }));
    await screen.findByText("Đóng tay");
    act(() => void sonnerToast.dismiss("c:2"));
    await gone("Đóng tay");
    expect(push).not.toHaveBeenCalled();
  });

  it("nằm lâu hơn toast thường, và không có nút thì không đổi: thường hết trước, có nút còn", async () => {
    act(() => {
      toast.success("Toast thường");
      toast.success("Toast có nút", undefined, { id: "d:1", action: ACTION });
    });
    await screen.findByText("Toast thường");
    expect(screen.getAllByRole("button")).toHaveLength(1);
    await gone("Toast thường");
    expect(screen.getByText("Toast có nút")).toBeInTheDocument();
    await gone("Toast có nút");
  });

  it("rê chuột dừng đếm giờ; rời ra thì đếm tiếp rồi đóng", async () => {
    const user = userEvent.setup();
    act(() => toast.success("Đang rê", undefined, { id: "h:1", action: ACTION }));
    const button = await screen.findByRole("button", { name: ACTION.label });
    await user.hover(button);
    await sleep(SHORT.attention + 800);
    expect(screen.getByText("Đang rê")).toBeInTheDocument();
    await user.unhover(button);
    await gone("Đang rê");
  });

  it("focus trong toast dừng đếm giờ; blur ra ngoài thì đếm tiếp rồi đóng", async () => {
    act(() => toast.success("Đang focus", undefined, { id: "f:1", action: ACTION }));
    const button = await screen.findByRole("button", { name: ACTION.label });
    act(() => button.focus());
    await sleep(SHORT.attention + 800);
    expect(screen.getByText("Đang focus")).toBeInTheDocument();
    act(() => button.blur());
    await gone("Đang focus");
  });

  it("cùng id thì toast mới thay toast cũ (chỉ một toast cho mỗi đối tượng) và đếm giờ lại từ đầu", async () => {
    act(() => toast.success("Lần một", undefined, { id: "receipt:7", action: ACTION }));
    await screen.findByText("Lần một");
    await sleep(SHORT.attention * 0.6);
    act(() =>
      toast.success("Lần hai", undefined, {
        id: "receipt:7",
        action: { label: "Xem phiếu nhận →", href: "/admin/receipts/7" },
      }),
    );
    await screen.findByText("Lần hai");
    expect(screen.queryByText("Lần một")).not.toBeInTheDocument();
    expect(screen.getAllByText("Lần hai")).toHaveLength(1);
    expect(screen.queryByRole("button", { name: ACTION.label })).not.toBeInTheDocument();
    // Giờ đếm lại từ đầu: đã quá hạn của toast cũ mà toast mới vẫn còn
    await sleep(SHORT.attention * 0.6);
    expect(screen.getByText("Lần hai")).toBeInTheDocument();
    await gone("Lần hai");
  });

  it("nút vẫn chuyển trang khi trang tạo toast đã bị gỡ (href dựng sẵn, không đọc hook của trang)", async () => {
    const user = userEvent.setup();
    function Page() {
      return (
        <button
          onClick={() => toast.success("Từ trang cũ", undefined, { id: "p:1", action: ACTION })}
        >
          tạo
        </button>
      );
    }
    const { unmount } = render(<Page />);
    await user.click(screen.getByRole("button", { name: "tạo" }));
    unmount();
    await user.click(await screen.findByRole("button", { name: ACTION.label }));
    expect(push).toHaveBeenCalledWith(ACTION.href);
  });
});
