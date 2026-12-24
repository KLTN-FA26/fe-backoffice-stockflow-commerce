/**
 * "Tiến độ đơn của khách" — ngăn "Xem mẫu in" (KE-HOACH §2.4: Sale thấy ảnh mẫu và ghi chú của khách): dữ liệu vòng mẫu
 * đi kèm dòng của `GET /production-progress` (`latestSampleRound`); ảnh lấy qua link `view-url` của vòng mẫu, chỉ cho
 * người có `production-orders:READ`; trạng thái tải / rỗng / lỗi.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { PRODUCTION_SCHEDULE_PERMISSIONS } from "@/constants";
import { apiError, mockApi, renderScreen } from "@/test/api-screen";

import { OrderProgressPage } from "../components/OrderProgressPage";
import { productionProgressDto } from "../schemas";
import {
  latestSampleRound,
  progressResponse,
  progressRow,
  sampleMediaPath,
} from "../__fixtures__/progress";

import type { TestRole } from "@/test/api-screen";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/admin/order-progress",
}));

const PATH = "/production-progress";
const SCHEDULE = [PRODUCTION_SCHEDULE_PERMISSIONS.viewPage, PRODUCTION_SCHEDULE_PERMISSIONS.read];
const PHOTO_URL = "https://files.example.test/mau-vong-3.jpg?sig=1";

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

function setup(
  role: TestRole,
  row: Record<string, unknown>,
  photo: () => unknown = () => ({ url: PHOTO_URL, expiresAt: "2099-01-01T00:00:00Z" }),
) {
  const api = mockApi(
    role,
    {
      get: {
        [PATH]: () => progressResponse([row]),
        [sampleMediaPath("m-photo")]: photo,
        [sampleMediaPath("m-video")]: () => ({ url: "https://files.example.test/v.mp4" }),
      },
    },
    { extra: SCHEDULE },
  );
  renderScreen(<OrderProgressPage />, role);
  const linkCalls = () =>
    api.get.mock.calls.filter(([url]) => String(url).endsWith("/view-url")).map(([url]) => url);
  return { ...api, linkCalls };
}

async function openDrawer() {
  await userEvent.click(await screen.findByRole("button", { name: "Xem mẫu in" }));
  return screen.findByRole("dialog");
}

describe("Tiến độ đơn của khách — ngăn 'Xem mẫu in'", () => {
  it("Sale (có production-orders:READ): kết quả vòng, ghi chú của khách, ảnh qua view-url; video chỉ xin link khi bấm", async () => {
    const { linkCalls } = setup("SALES_STAFF", progressRow({ latestSampleRound }));
    const dialog = await openDrawer();
    expect(within(dialog).getByText("SO-2026-0042 · đợt 2")).toBeInTheDocument();
    // Đơn sản xuất của đợt: bảng chỉ có mã và trạng thái, ngày và số thùng đã nhận ở đây
    expect(within(dialog).getByText("40/100 thùng")).toBeInTheDocument();
    expect(within(dialog).getByText("05/12/2026")).toBeInTheDocument();
    expect(within(dialog).getByText("08/12/2026")).toBeInTheDocument();
    expect(within(dialog).getByText("Khách yêu cầu in lại")).toBeInTheDocument();
    expect(within(dialog).getByText("Logo lệch trái 2 mm, in lại giúp")).toBeInTheDocument();
    // Vòng đang chờ của dòng: số vòng đã tính / miễn phí và cảnh báo vượt
    expect(
      within(dialog).getByText(/Đã tính 3\/2 vòng miễn phí · Vượt số vòng miễn phí/),
    ).toBeVisible();
    const photo = await within(dialog).findByRole("img", { name: "mau-vong-3.jpg" });
    expect(photo).toHaveAttribute("src", PHOTO_URL);
    expect(linkCalls()).toEqual([sampleMediaPath("m-photo")]);

    const open = vi.spyOn(window, "open").mockImplementation(() => null);
    await userEvent.click(within(dialog).getByRole("button", { name: "Mở video mau-vong-3.mp4" }));
    await waitFor(() =>
      expect(open).toHaveBeenCalledWith(
        "https://files.example.test/v.mp4",
        "_blank",
        "noopener,noreferrer",
      ),
    );
    expect(linkCalls()).toContain(sampleMediaPath("m-video"));
  });

  it("không có production-orders:READ: chỉ tên tệp và lời giải thích, không xin link nào", async () => {
    const { linkCalls } = setup("ACCOUNTANT", progressRow({ latestSampleRound }));
    const dialog = await openDrawer();
    expect(
      within(dialog).getByText(/Cần quyền xem Đơn sản xuất để mở ảnh mẫu/),
    ).toBeInTheDocument();
    expect(within(dialog).getByText("mau-vong-3.jpg")).toBeInTheDocument();
    expect(within(dialog).queryByRole("img")).toBeNull();
    expect(within(dialog).queryByRole("button", { name: /Mở video/ })).toBeNull();
    expect(linkCalls()).toEqual([]);
  });

  it("đang lấy link → khung chờ có tên ảnh; lấy lỗi → câu lỗi và Thử lại gọi lại", async () => {
    let fail = true;
    const { linkCalls } = setup("SALES_STAFF", progressRow({ latestSampleRound }), () => {
      if (fail) throw apiError(500, "INTERNAL_ERROR");
      return { url: PHOTO_URL };
    });
    const dialog = await openDrawer();
    expect(
      within(dialog).getByRole("status", { name: "Đang tải ảnh mau-vong-3.jpg" }),
    ).toBeVisible();
    expect(
      await within(dialog).findByText("Không lấy được link xem ảnh.", {}, { timeout: 4000 }),
    ).toBeVisible();
    fail = false;
    await userEvent.click(within(dialog).getByRole("button", { name: "Thử lại" }));
    expect(await within(dialog).findByRole("img", { name: "mau-vong-3.jpg" })).toBeVisible();
    expect(linkCalls().length).toBeGreaterThan(1);
  });

  it("vòng chưa có ảnh / video, khách chưa trả lời → nói rõ, không có ghi chú", async () => {
    setup(
      "SALES_STAFF",
      progressRow({
        latestSampleRound: {
          ...latestSampleRound,
          state: "WAITING",
          answeredAt: undefined,
          customerNote: undefined,
          media: [],
        },
      }),
    );
    const dialog = await openDrawer();
    expect(within(dialog).getByText("Chờ khách duyệt")).toBeInTheDocument();
    expect(within(dialog).getByText("Khách chưa trả lời")).toBeInTheDocument();
    expect(within(dialog).getByText("Vòng này chưa có ảnh hay video.")).toBeInTheDocument();
    expect(within(dialog).queryByText("Ghi chú của khách")).toBeNull();
  });

  it("đợt chưa mở vòng mẫu nào → không có 'Xem mẫu in'; vòng đã duyệt hiện kết quả ở cột", async () => {
    setup("SALES_STAFF", progressRow({ sampleRound: undefined }));
    expect(await screen.findByText("SO-2026-0042")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Xem mẫu in" })).toBeNull();
  });

  it("vòng mới nhất đã duyệt (không còn vòng chờ) → cột ghi 'Vòng 2 · Khách đã duyệt'", async () => {
    setup(
      "SALES_STAFF",
      progressRow({
        sampleRound: undefined,
        latestSampleRound: { ...latestSampleRound, roundNo: 2, state: "APPROVED" },
      }),
    );
    expect(await screen.findByText("Vòng 2 · Khách đã duyệt")).toBeInTheDocument();
  });
});

describe("Tiến độ đơn của khách — schema khớp ProgressRow của BE", () => {
  it.each(["late", "lines", "alerts", "batchState"])("dòng thiếu %s → parse lỗi", (field) => {
    const row = Object.fromEntries(Object.entries(progressRow()).filter(([k]) => k !== field));
    expect(productionProgressDto.safeParse(progressResponse([row])).success).toBe(false);
  });

  it("latestSampleRound vắng (BE cũ / đợt chưa có vòng) vẫn đọc được; state lạ → UNKNOWN", () => {
    expect(productionProgressDto.safeParse(progressResponse([progressRow()])).success).toBe(true);
    const parsed = productionProgressDto.parse(
      progressResponse([
        progressRow({ latestSampleRound: { ...latestSampleRound, state: "LATER" } }),
      ]),
    );
    expect(parsed.rows.items[0]?.latestSampleRound?.state).toBe("UNKNOWN");
  });
});
