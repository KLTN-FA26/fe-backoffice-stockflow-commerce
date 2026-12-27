/** Màn soạn mẫu ghép: mở, sửa, chọn hình, lưu, hiện, nhân bản, lỗi máy chủ và hỏi khi rời trang. */

import "@/test/jsdom-popover";

import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api/error";
import { bePage, mockApi, renderScreen } from "@/test/api-screen";

import { SampleTemplatePage } from "..";
import { FONTS, item, textRow } from "./fixtures";
import { SAMPLE_DRAWINGS } from "./open-library.test-support";
import { SAMPLE_ID as ID, sampleRow } from "./samples-fixtures";

import type { RouteTable, TestRole } from "@/test/api-screen";
import type { SampleRow } from "./samples-fixtures";

const SAMPLES = "/design-library-samples";
const DETAIL = `${SAMPLES}/${ID}`;

afterEach(() => {
  vi.restoreAllMocks();
  window.history.replaceState(null, "", "/");
});

function openComposer(
  { row = sampleRow(), id = ID, from }: { row?: SampleRow; id?: string | null; from?: string } = {},
  routes: { get?: RouteTable; post?: RouteTable; put?: RouteTable } = {},
  role: TestRole = "SALES_MANAGER",
) {
  const api = mockApi(role, {
    ...routes,
    get: {
      [DETAIL]: () => row,
      [SAMPLES]: () => bePage([row, sampleRow({ id: ID.replace(/1$/, "2"), name: "Vải thô" })]),
      "/design-library-items": (params) =>
        bePage([
          item({
            kind:
              (params as { kind?: string } | undefined)?.kind === "ELEMENT"
                ? "ELEMENT"
                : "BACKGROUND",
            status: "INACTIVE",
            colours: ["#C9A227", "#4A2A1A"],
          }),
        ]),
      "/design-library-texts": () => bePage([textRow()]),
      ...SAMPLE_DRAWINGS,
      ...routes.get,
    },
  });
  renderScreen(<SampleTemplatePage id={id} from={from} storefront={null} fonts={FONTS} />, role);
  return api;
}

const body = (call: unknown[] | undefined) => call?.[1] as Record<string, unknown>;
const section = (name: string) => within(screen.getByRole("region", { name }));
const nameField = () => screen.findByRole("textbox", { name: /Tên mẫu/ });

describe("Màn soạn mẫu ghép", () => {
  it("mẫu đang hiện: chưa đổi gì thì khoá Lưu; đổi tên rồi lưu thì hình và màu gửi lại y nguyên", async () => {
    const user = userEvent.setup();
    const api = openComposer(
      {},
      { put: { [DETAIL]: () => sampleRow({ name: "Giấy", version: 4 }) } },
    );
    const name = await nameField();
    expect(screen.getByRole("button", { name: "Lưu" })).toBeDisabled();
    expect(screen.queryByRole("button", { name: "Hiện trong studio" })).not.toBeInTheDocument();
    expect(screen.getByText(/Chưa khai địa chỉ trang khách/)).toBeInTheDocument();
    await user.clear(name);
    expect(screen.getByText("Nhập tên mẫu.")).toBeInTheDocument();
    await user.type(name, "Giấy");
    await user.click(screen.getByRole("button", { name: "Lưu" }));
    await waitFor(() => expect(api.put).toHaveBeenCalledTimes(1));
    const { id: _id, status: _status, lastModifiedAt: _at, pieces, ...rest } = sampleRow();
    expect(body(api.put.mock.calls[0])).toEqual({
      ...rest,
      name: "Giấy",
      pieces: pieces.map((piece) =>
        Object.fromEntries(
          Object.entries(piece).filter(([key]) => key !== "width" && key !== "height"),
        ),
      ),
    });
    await waitFor(() => expect(screen.getByRole("button", { name: "Lưu" })).toBeDisabled());
  });

  it("ghép mẫu mới từ nền trong kho rồi hiện luôn; địa chỉ đổi sang mẫu vừa tạo", async () => {
    const user = userEvent.setup();
    const made = sampleRow({
      status: "INACTIVE",
      version: 0,
      pieces: sampleRow().pieces.slice(0, 1),
    });
    const api = openComposer(
      { id: null },
      {
        post: {
          [SAMPLES]: () => made,
          [`${DETAIL}/activation`]: () => ({ ...made, status: "ACTIVE", version: 1 }),
        },
      },
    );
    await user.type(await nameField(), "Hạt cà phê");
    expect(screen.getByRole("button", { name: "Lưu nháp" })).toBeDisabled();
    await user.click(screen.getByRole("checkbox", { name: "Ly" }));
    const place = screen.getByRole("textbox", { name: "Thứ tự ở Ly" });
    await user.clear(place);
    await user.type(place, "1,5");
    expect(screen.getByText("Số nguyên từ 0 đến 9999")).toBeInTheDocument();
    await user.clear(place);
    await user.type(place, "15");
    expect(screen.getByText("Chọn nền.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Chọn nền" }));
    const dialog = await screen.findByRole("dialog", { name: "Chọn nền" });
    // Hình đang ẩn trong kho vẫn dùng được, chỉ nói rõ
    expect(await within(dialog).findByText("(đang ẩn)")).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: /Hạt cà phê/ }));
    await user.click(section("Nền và hình").getByRole("button", { name: "Lấy màu gốc của hình" }));
    await user.click(screen.getByRole("button", { name: "Hiện trong studio" }));
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith(`${DETAIL}/activation`, { version: 0 }),
    );
    expect(body(api.post.mock.calls[0])).toMatchObject({
      name: "Hạt cà phê",
      layout: "LABEL",
      placements: { CUP: 15 },
      colours: { A: "#C9A227", B: "#4A2A1A", C: "#E7A33A", D: "#1F5B49" },
      pieces: [{ role: "GROUND", name: "Hạt cà phê", inks: ["A", "B"], itemId: item().id }],
    });
    expect(window.location.pathname).toBe(`/admin/design-library/samples/${ID}`);
    expect(await screen.findByRole("button", { name: "Lưu" })).toBeDisabled();
  });

  it("lấy cả bộ khung của mẫu khác: thay khung cũ, kèm chỗ chữ; nền nhãn về để trống", async () => {
    const user = userEvent.setup();
    const [ground] = sampleRow().pieces;
    if (!ground) throw new Error("thiếu nền");
    const row = sampleRow({ pieces: [ground], labelFill: "C" });
    const api = openComposer({ row }, { put: { [DETAIL]: () => sampleRow() } });
    await nameField();
    const fill = () => within(screen.getByRole("group", { name: "Nền nhãn" }));
    expect(fill().getByRole("radio", { name: "Màu sáng" })).toBeChecked();
    await user.click(screen.getByRole("button", { name: "Chọn khung quanh chữ" }));
    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("radio", { name: "Mẫu khác" }));
    await user.click(
      await within(dialog).findByRole("button", { name: /Bộ khung của Vải thô \(2\)/ }),
    );
    expect(fill().getByRole("radio", { name: "Để trống" })).toBeChecked();
    expect(screen.getByRole("group", { name: "Nền nhãn" })).toBeDisabled();
    // Bản xem trước của chỗ chữ và số nhập đi cùng nhau: đổi bề rộng khung đầu
    const [width] = screen.getAllByRole("textbox", { name: "Rộng" });
    if (!width) throw new Error("thiếu ô Rộng");
    expect(width).toHaveValue("71");
    await user.clear(width);
    await user.type(width, "80");
    await user.click(screen.getByRole("button", { name: "Đưa Khung cắt giấy rộng lên trước" }));
    await user.click(screen.getByRole("button", { name: "Lưu" }));
    await waitFor(() => expect(api.put).toHaveBeenCalledTimes(1));
    expect(body(api.put.mock.calls[0])).toMatchObject({
      labelFill: "PAPER",
      pieces: [
        { role: "GROUND" },
        { name: "Khung cắt giấy rộng", room: { width: 0.54 } },
        { name: "Khung cắt giấy", room: { width: 0.8, height: 0.56, bulge: 2.6 } },
      ],
    });
  });

  it("câu trang trí lấy được từ mẫu chữ; bỏ hình thì về như cũ", async () => {
    const user = userEvent.setup();
    openComposer();
    await nameField();
    await user.click(screen.getByRole("button", { name: "Chọn câu trang trí" }));
    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("radio", { name: "Chữ" }));
    await user.click(await within(dialog).findByRole("button", { name: /Hello bạn/ }));
    expect(screen.getByRole("button", { name: "Lưu" })).toBeEnabled();
    // Câu bằng chữ thì không có lựa chọn "hình nhỏ"
    expect(screen.queryByRole("checkbox", { name: /Câu trang trí là hình nhỏ/ })).toBeNull();
    await user.click(screen.getByRole("button", { name: "Bỏ Hello bạn" }));
    expect(screen.getByRole("button", { name: "Lưu" })).toBeDisabled();
  });

  it("màu chữ quá nhạt: báo ngay tại chỗ và chưa cho lưu", async () => {
    openComposer();
    await nameField();
    fireEvent.change(screen.getByLabelText("Màu chữ", { selector: "input[type=color]" }), {
      target: { value: "#e7a33a" },
    });
    expect(section("Bốn màu").getByRole("alert")).toHaveTextContent("quá nhạt trên nền trắng");
    expect(section("Chữ và nhãn").getByRole("alert")).toHaveTextContent("quá nhạt");
    expect(screen.getByRole("button", { name: "Lưu" })).toBeDisabled();
  });

  it("rời trang: chỉ hỏi khi đã đổi gì đó, kể cả ở bản nhân bản", async () => {
    const user = userEvent.setup();
    const asked = () => {
      const event = new Event("beforeunload", { cancelable: true });
      window.dispatchEvent(event);
      return event.defaultPrevented;
    };
    openComposer({ id: null, from: ID });
    const name = await nameField();
    expect(asked()).toBe(false);
    await user.type(name, "x");
    expect(asked()).toBe(true);
  });

  it("nhân bản: tên thêm (bản sao), lưu thành mẫu mới", async () => {
    const user = userEvent.setup();
    const api = openComposer(
      { id: null, from: ID },
      { post: { [SAMPLES]: () => sampleRow({ status: "INACTIVE", version: 0 }) } },
    );
    expect(await nameField()).toHaveValue("Cắt giấy (bản sao)");
    await user.click(screen.getByRole("button", { name: "Lưu nháp" }));
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    expect(api.post.mock.calls[0]?.[0]).toBe(SAMPLES);
    expect(body(api.post.mock.calls[0])).toMatchObject({
      name: "Cắt giấy (bản sao)",
      placements: { CUP: 20, BAG: 30 },
    });
  });

  it("tên đã có: báo ở ô tên; lỗi của một hình: nói tên hình", async () => {
    const user = userEvent.setup();
    const taken = "Tên này đã có.";
    const put = vi
      .fn()
      .mockRejectedValueOnce(new ApiError(409, "DESIGN_LIBRARY_NAME_TAKEN", taken, { name: taken }))
      .mockRejectedValueOnce(
        new ApiError(400, "VALIDATION_FAILED", "Dữ liệu chưa đúng", {
          "pieces[1].room": "Khai chỗ cho chữ.",
        }),
      );
    openComposer({}, { put: { [DETAIL]: put } });
    await user.type(await nameField(), "x");
    await user.click(screen.getByRole("button", { name: "Lưu" }));
    expect(await screen.findByText(taken)).toBeInTheDocument();
    expect(await nameField()).toHaveAttribute("aria-invalid", "true");
    await user.type(await nameField(), "y");
    expect(screen.queryByText(taken)).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Lưu" }));
    expect(await screen.findByText("Khung cắt giấy: Khai chỗ cho chữ.")).toBeInTheDocument();
  });

  it("người khác vừa sửa: khoá lưu, tải bản mới thì hiện bản đó", async () => {
    const user = userEvent.setup();
    let row = sampleRow();
    openComposer(
      {},
      {
        get: { [DETAIL]: () => row },
        put: {
          [DETAIL]: () => {
            row = sampleRow({ name: "Bản của người khác", version: 9 });
            throw new ApiError(409, "OPTIMISTIC_LOCK", "Dữ liệu đã đổi");
          },
        },
      },
    );
    await user.type(await nameField(), "x");
    await user.click(screen.getByRole("button", { name: "Lưu" }));
    await user.click(await screen.findByRole("button", { name: "Tải bản mới" }));
    await waitFor(async () => expect(await nameField()).toHaveValue("Bản của người khác"));
    expect(screen.getByRole("button", { name: "Lưu" })).toBeDisabled();
  });

  it("không có quyền Kho mẫu thì không thấy màn soạn", async () => {
    const api = openComposer({ id: null }, {}, "SALES_STAFF");
    await waitFor(() => expect(screen.getByRole("heading")).toBeInTheDocument());
    expect(screen.queryByRole("textbox", { name: /Tên mẫu/ })).not.toBeInTheDocument();
    expect(api.get).not.toHaveBeenCalledWith(DETAIL, expect.anything());
  });

  it("mẫu không còn thì nói rõ", async () => {
    openComposer(
      {},
      {
        get: {
          [DETAIL]: () => {
            throw new ApiError(404, "DESIGN_LIBRARY_ITEM_NOT_FOUND", "Không tìm thấy mẫu.");
          },
        },
      },
    );
    expect(await screen.findByText("Không tìm thấy mẫu")).toBeInTheDocument();
  });
});
