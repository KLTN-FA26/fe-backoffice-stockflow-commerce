import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { toast } from "@/components/shared/Toast";
import { apiError, bePage, mockApi, renderScreen } from "@/test/api-screen";

import { DesignReviewDetail } from "..";
import { designKeys } from "../queries";
import { pictureOnly } from "./artwork-slot";
import {
  ARTIFACTS,
  CUSTOMER,
  CUSTOMER_ID,
  DESIGN_ID,
  fillCustomerSku,
  PENDING_DESIGN,
  plateOptionsRoute,
  platesShown,
  skuCheckRoute,
  TYPED_SKU,
} from "./fixtures";

import type { RouteTable, TestRole } from "@/test/api-screen";

const push = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

afterEach(() => {
  vi.restoreAllMocks();
  push.mockReset();
});

const detailUrl = `/designs/${DESIGN_ID}`;
const reviewUrl = `${detailUrl}/reviews`;

function detailRoutes(design: unknown = PENDING_DESIGN): RouteTable {
  return {
    [detailUrl]: () => {
      if (design instanceof Error) throw design;
      return design;
    },
    [`${detailUrl}/artifacts`]: () => ARTIFACTS,
    [`${detailUrl}/history`]: () =>
      bePage([
        {
          actorId: CUSTOMER_ID,
          decision: "SUBMITTED_FOR_REVIEW",
          version: 7,
          at: "2026-11-18T03:00:00Z",
        },
      ]),
    [`/customers/${CUSTOMER_ID}`]: () => CUSTOMER,
    ...skuCheckRoute(DESIGN_ID),
    ...plateOptionsRoute(DESIGN_ID),
  };
}

function openDetail(role: TestRole, post: RouteTable = {}, design?: unknown, search = "") {
  const api = mockApi(role, { get: detailRoutes(design), post });
  const view = renderScreen(
    <DesignReviewDetail id={DESIGN_ID} artworkOf={pictureOnly} />,
    role,
    search,
  );
  return Object.assign(api, { view });
}

const detailGets = (api: ReturnType<typeof mockApi>) =>
  api.get.mock.calls.filter((call) => call[0] === detailUrl).length;

/** Khối "File đã gửi" (bộ file đang chờ duyệt) — tên file in còn hiện ở khối kiểm tra file in. */
const filesPanel = () => screen.findByRole("region", { name: "File đã gửi" });
/** Danh sách bộ file đang chờ duyệt (bản mới nhất mỗi loại) — danh sách đầu của "File đã gửi". */
const currentFiles = async () => {
  const panel = await filesPanel();
  await within(panel).findAllByRole("list");
  return within(panel).getAllByRole("list")[0] as HTMLElement;
};

async function confirmApprove(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole("button", { name: "Duyệt" }));
  const dialog = await screen.findByRole("dialog");
  await fillCustomerSku(user, dialog);
  await platesShown(dialog);
  // Lúc gõ chỉ kiểm mã; quy cách có cấp được SKU không thì BE kiểm lúc duyệt → không báo "dùng được" gây hiểu nhầm.
  expect(within(dialog).queryByText("SKU dùng được")).not.toBeInTheDocument();
  await user.click(within(dialog).getByRole("button", { name: "Duyệt" }));
  return dialog;
}

describe("Màn quyết định", () => {
  it("duyệt gửi {version, approved:true} rồi về danh sách vòng duyệt, không gọi lại GET /designs/{id}", async () => {
    const success = vi.spyOn(toast, "success").mockImplementation(() => undefined);
    const api = openDetail("PRODUCTION_COORDINATOR", {
      [reviewUrl]: () => ({
        ...PENDING_DESIGN,
        status: "APPROVED",
        version: 8,
        customerSku: "KH-LY-0001",
      }),
    });
    const user = userEvent.setup();
    expect(await screen.findByText("Màu in thật có thể khác màn hình.")).toBeInTheDocument();
    await confirmApprove(user);
    await waitFor(() => expect(push).toHaveBeenCalledWith("/admin/design-review-rounds"));
    expect(api.post).toHaveBeenCalledWith(reviewUrl, {
      version: 7,
      approved: true,
      customerSku: TYPED_SKU,
      plateChoice: { kind: "NEW" },
    });
    expect(success).toHaveBeenCalledWith("Đã duyệt — SKU riêng KH-LY-0001");
    expect(detailGets(api)).toBe(1);
  });

  it("duyệt kèm ghi chú: gửi ghi chú đã bỏ khoảng trắng; đóng hộp rồi mở lại thì ô ghi chú trống", async () => {
    const api = openDetail("PRODUCTION_COORDINATOR", {
      [reviewUrl]: () => ({ ...PENDING_DESIGN, status: "APPROVED", version: 8 }),
    });
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Duyệt" }));
    let dialog = await screen.findByRole("dialog");
    await user.type(within(dialog).getByLabelText("Ghi chú (tuỳ chọn)"), "Đã kiểm màu");
    await user.click(within(dialog).getByRole("button", { name: "Quay lại" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

    await user.click(screen.getByRole("button", { name: "Duyệt" }));
    dialog = await screen.findByRole("dialog");
    const notes = within(dialog).getByLabelText("Ghi chú (tuỳ chọn)");
    expect(notes).toHaveValue("");
    await user.type(notes, "  In đúng màu  ");
    await fillCustomerSku(user, dialog);
    await platesShown(dialog);
    await user.click(within(dialog).getByRole("button", { name: "Duyệt" }));
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith(reviewUrl, {
        version: 7,
        approved: true,
        notes: "In đúng màu",
        customerSku: TYPED_SKU,
        plateChoice: { kind: "NEW" },
      }),
    );
  });

  it("đến từ vòng duyệt (?round=) → về vòng duyệt sau khi trả lại", async () => {
    vi.spyOn(toast, "success").mockImplementation(() => undefined);
    const api = openDetail(
      "PRODUCTION_COORDINATOR",
      { [reviewUrl]: () => ({ ...PENDING_DESIGN, status: "DRAFT", version: 8 }) },
      undefined,
      "?round=R-1",
    );
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Trả lại" }));
    const dialog = await screen.findByRole("dialog");
    await user.type(within(dialog).getByLabelText(/Lý do trả lại/), "  Logo bị mờ  ");
    expect(within(dialog).getByText("14/2000")).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Trả lại" }));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/admin/design-review-rounds/R-1"));
    expect(api.post).toHaveBeenCalledWith(reviewUrl, {
      version: 7,
      approved: false,
      notes: "Logo bị mờ",
    });
    expect(detailGets(api)).toBe(1);
  });

  it("trả lại thiếu lý do không gọi API", async () => {
    const api = openDetail("PRODUCTION_COORDINATOR", { [reviewUrl]: () => PENDING_DESIGN });
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Trả lại" }));
    const dialog = await screen.findByRole("dialog");
    await user.type(within(dialog).getByLabelText(/Lý do trả lại/), "    ");
    await user.click(within(dialog).getByRole("button", { name: "Trả lại" }));
    expect(await within(dialog).findByText(/Nhập lý do trả lại/)).toBeInTheDocument();
    expect(api.post).not.toHaveBeenCalled();
  });

  it("409 CONFLICT → tải lại chi tiết", async () => {
    const callsTo = (url: string) => api.get.mock.calls.filter((call) => call[0] === url).length;
    const api = openDetail("PRODUCTION_COORDINATOR", {
      [reviewUrl]: () => {
        throw apiError(
          409,
          "CONFLICT",
          undefined,
          "Thiết kế vừa được thay đổi: tải lại rồi thử lại.",
        );
      },
    });
    const user = userEvent.setup();
    expect(within(await currentFiles()).getByText("print_ready.pdf")).toBeInTheDocument();
    await confirmApprove(user);
    // Hộp thoại đóng, nhắc xem lại; tải lại MỌI dữ liệu của thiết kế (file, lịch sử), không chỉ chi tiết.
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(await screen.findByText(/xem lại bộ file rồi quyết định lại/)).toBeInTheDocument();
    await waitFor(() => expect(detailGets(api)).toBe(2));
    await waitFor(() => expect(callsTo(`${detailUrl}/artifacts`)).toBe(2));
    expect(callsTo(`${detailUrl}/history`)).toBe(2);
    expect(push).not.toHaveBeenCalled();
  });

  it("12 BR-11: tải lại nền ra bản 8 khi hộp Duyệt đang mở → vẫn gửi version 7 đã xem", async () => {
    let current: Record<string, unknown> = PENDING_DESIGN;
    const api = mockApi("PRODUCTION_COORDINATOR", {
      get: { ...detailRoutes(), [detailUrl]: () => current },
      post: {
        [reviewUrl]: () => {
          throw apiError(
            409,
            "CONFLICT",
            undefined,
            "Thiết kế vừa được thay đổi: tải lại rồi thử lại.",
          );
        },
      },
    });
    const { client } = renderScreen(
      <DesignReviewDetail id={DESIGN_ID} artworkOf={pictureOnly} />,
      "PRODUCTION_COORDINATOR",
    );
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Duyệt" }));
    const dialog = await screen.findByRole("dialog");
    current = { ...PENDING_DESIGN, version: 8 };
    await act(() => client.invalidateQueries({ queryKey: designKeys.detail(DESIGN_ID) }));
    await waitFor(() => expect(detailGets(api)).toBe(2));
    await fillCustomerSku(user, dialog);
    await platesShown(dialog);
    await user.click(within(dialog).getByRole("button", { name: "Duyệt" }));
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    expect(api.post).toHaveBeenCalledWith(reviewUrl, {
      version: 7,
      approved: true,
      customerSku: TYPED_SKU,
      plateChoice: { kind: "NEW" },
    });
    expect(await screen.findByText(/xem lại bộ file rồi quyết định lại/)).toBeInTheDocument();
  });

  it("đã rời trang khi lệnh duyệt xong → không bị kéo về hàng đợi", async () => {
    const success = vi.spyOn(toast, "success").mockImplementation(() => undefined);
    let finish: (value: unknown) => void = () => undefined;
    const api = openDetail("PRODUCTION_COORDINATOR", {
      [reviewUrl]: () => new Promise((resolve) => (finish = resolve)),
    });
    const user = userEvent.setup();
    await confirmApprove(user);
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    api.view.unmount();
    await act(async () => finish({ ...PENDING_DESIGN, status: "APPROVED", version: 8 }));
    await waitFor(() => expect(success).toHaveBeenCalledWith("Đã duyệt — đã sinh SKU riêng"));
    expect(push).not.toHaveBeenCalled();
  });

  it("409 DESIGN_FILES_OUTDATED → hiện message của BE và mở hộp trả lại", async () => {
    openDetail("PRODUCTION_COORDINATOR", {
      [reviewUrl]: () => {
        throw apiError(
          409,
          "DESIGN_FILES_OUTDATED",
          undefined,
          "Bộ file in của thiết kế này được xuất theo cấu hình in cũ.",
        );
      },
    });
    const user = userEvent.setup();
    await confirmApprove(user);
    const dialog = await screen.findByRole("dialog", { name: "Trả lại thiết kế cho khách" });
    expect(
      within(dialog).getByText("Bộ file in của thiết kế này được xuất theo cấu hình in cũ."),
    ).toBeInTheDocument();
    expect(within(dialog).getByLabelText(/Lý do trả lại/)).toBeInTheDocument();
  });

  it("hết giờ (không rõ kết quả) → không gửi lại, tải lại và về danh sách vòng duyệt", async () => {
    const warning = vi.spyOn(toast, "warning").mockImplementation(() => undefined);
    const api = openDetail("PRODUCTION_COORDINATOR", {
      [reviewUrl]: () => {
        throw apiError(0, "NETWORK_ERROR");
      },
    });
    const user = userEvent.setup();
    await confirmApprove(user);
    await waitFor(() => expect(push).toHaveBeenCalledWith("/admin/design-review-rounds"));
    expect(warning).toHaveBeenCalledWith("Đang xử lý lâu — đã tải lại danh sách");
    expect(api.post).toHaveBeenCalledTimes(1);
    expect(detailGets(api)).toBe(1);
  });

  it("404 khi mở chi tiết → 'không còn chờ duyệt'", async () => {
    openDetail("PRODUCTION_COORDINATOR", {}, apiError(404, "NOT_FOUND"));
    expect(await screen.findByText("Thiết kế không còn chờ duyệt")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Về danh sách vòng duyệt" })).toHaveAttribute(
      "href",
      "/admin/design-review-rounds",
    );
  });

  it("Lịch sử: chỉ hiện chữ người gõ (lý do trả lại, ghi chú khi duyệt), không hiện ghi chú máy tiếng Anh của BE", async () => {
    // Ghi chú BE (DesignReviewService.java:321, DesignSubmissionService.java:339, :369): APPROVED = "Snapshot …, SKU …,
    // checksum …[. <ghi chú>]", RETURNED = lý do; QUOTE_REQUESTED / SUBMITTED / PREFLIGHT_FAILED là chuỗi máy.
    const routes = detailRoutes();
    routes[`${detailUrl}/history`] = () =>
      bePage([
        {
          actorId: CUSTOMER_ID,
          decision: "APPROVED",
          version: 9,
          at: "2026-11-18T05:00:00Z",
          notes: "Snapshot s-1, SKU LY-TSM-01, checksum ab12cd. In đúng màu Pantone",
        },
        {
          actorId: CUSTOMER_ID,
          decision: "RETURNED",
          version: 8,
          at: "2026-11-18T04:00:00Z",
          notes: "Logo bị mờ",
        },
        {
          actorId: CUSTOMER_ID,
          decision: "QUOTE_REQUESTED",
          version: 7,
          at: "2026-11-18T03:30:00Z",
          notes: "10 carton(s)",
        },
        {
          actorId: CUSTOMER_ID,
          decision: "SUBMITTED_FOR_REVIEW",
          version: 7,
          at: "2026-11-18T03:00:00Z",
          notes: "Layout f51c870fe49d",
        },
        {
          actorId: CUSTOMER_ID,
          decision: "PREFLIGHT_FAILED",
          version: 6,
          at: "2026-11-18T02:00:00Z",
          notes: "OUTSIDE_PRINT_AREA BODY/e1",
        },
      ]);
    const api = mockApi("PRODUCTION_COORDINATOR", { get: routes });
    renderScreen(
      <DesignReviewDetail id={DESIGN_ID} artworkOf={pictureOnly} />,
      "PRODUCTION_COORDINATOR",
    );

    // Lịch sử là mục (bảng) hiện thẳng dưới phần đang duyệt — không còn tab "Yêu cầu báo giá" (BE PR #560)
    const history = await screen.findByRole("region", { name: "Lịch sử" });
    expect(screen.queryByRole("tab", { name: /Yêu cầu báo giá/ })).not.toBeInTheDocument();
    const panel = within(history);
    expect(await panel.findByText("In đúng màu Pantone")).toBeInTheDocument();
    expect(panel.getByText("Logo bị mờ")).toBeInTheDocument();
    for (const machine of [
      "10 carton(s)",
      "Layout f51c870fe49d",
      "OUTSIDE_PRINT_AREA",
      "Snapshot",
      "checksum",
    ]) {
      expect(history).not.toHaveTextContent(machine);
    }
    // Endpoint yêu cầu báo giá từng bản đã bỏ (404) — màn duyệt không gọi nữa.
    expect(api.get.mock.calls.map((call) => call[0])).not.toContain(`${detailUrl}/quote-requests`);
  });

  it("12 BR-03: bản đã duyệt Điều phối sản xuất vẫn mở được, chỉ xem — không có nút Duyệt/Trả lại", async () => {
    openDetail(
      "PRODUCTION_COORDINATOR",
      {},
      {
        ...PENDING_DESIGN,
        status: "APPROVED",
        version: 8,
        customerSku: "KH-LY-0001",
      },
    );
    expect(await screen.findByText("Ly giấy Tết 2027")).toBeInTheDocument();
    expect(screen.queryByText("Thiết kế không còn chờ duyệt")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Duyệt" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Trả lại" })).not.toBeInTheDocument();
  });

  it("SALES_STAFF không thấy nút Duyệt/Trả lại", async () => {
    openDetail("SALES_STAFF");
    expect(await screen.findByText("Ly giấy Tết 2027")).toBeInTheDocument();
    expect(screen.getByText("Chờ duyệt kỹ thuật")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Duyệt" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Trả lại" })).not.toBeInTheDocument();
  });

  it("file đã gửi: bản mới nhất mỗi loại, không hiện các lần gửi trước; kiểm tra file chỉ chạy khi bấm", async () => {
    const api = mockApi("PRODUCTION_COORDINATOR", {
      get: {
        ...detailRoutes(),
        [`${detailUrl}/artifacts/0a000000-0000-7000-8000-000000000004/preflight`]: () => ({
          passed: false,
          findings: [{ code: "FONT_NOT_EMBEDDED", detail: "Font Roboto", blocking: true }],
        }),
      },
    });
    renderScreen(
      <DesignReviewDetail id={DESIGN_ID} artworkOf={pictureOnly} />,
      "PRODUCTION_COORDINATOR",
    );
    const user = userEvent.setup();
    // Bản mới nhất mỗi loại, trừ ảnh xem trước (đã hiện ở khối "Xem trước"): file mô tả thiết kế và file đặc tả thiết kế
    const current = within(await currentFiles());
    expect(current.getAllByRole("listitem")).toHaveLength(2);
    expect(current.getByText("print_ready.pdf")).toBeInTheDocument();
    // Tên loại file theo docs 12 §3 (chốt lại 2026-12-01)
    expect(current.getByText("File mô tả thiết kế")).toBeInTheDocument();
    expect(current.getByText("File đặc tả thiết kế")).toBeInTheDocument();
    expect(current.queryByText("customer_preview.png")).not.toBeInTheDocument();
    // File của lần gửi trước không hiện (chốt 2026-12-06): chỉ một danh sách, không có mục "Các lần gửi trước"
    const panel = within(await filesPanel());
    expect(panel.queryByText(/Các lần gửi trước/)).not.toBeInTheDocument();
    expect(panel.getAllByRole("list")).toHaveLength(1);
    const preflightCalls = () =>
      api.get.mock.calls.filter((c) => String(c[0]).endsWith("/preflight"));
    expect(preflightCalls()).toHaveLength(0);
    await user.click(screen.getByRole("button", { name: "Chạy kiểm tra" }));
    expect(
      await screen.findByText("File mô tả thiết kế có lỗi chặn — nên trả lại"),
    ).toBeInTheDocument();
    expect(screen.getByText(/Font chưa nhúng/)).toBeInTheDocument();
    expect(preflightCalls()).toHaveLength(1);
    // Không đạt chỉ cảnh báo — nút Duyệt vẫn bấm được.
    expect(screen.getByRole("button", { name: "Duyệt" })).toBeEnabled();
  });

  it("Xem mở file ở tab mới bằng link xem (inline); Tải về dùng link tải (attachment)", async () => {
    const printFile = `${detailUrl}/artifacts/0a000000-0000-7000-8000-000000000004`;
    const api = mockApi("PRODUCTION_COORDINATOR", {
      get: {
        ...detailRoutes(),
        [`${printFile}/view-url`]: () => ({
          url: "https://files.example/print.pdf?response-content-disposition=inline",
          expiresAt: "2026-12-05T06:00:00Z",
        }),
        [`${printFile}/download-url`]: () => ({
          url: "https://files.example/print.pdf?response-content-disposition=attachment",
          expiresAt: "2026-12-05T06:00:00Z",
        }),
      },
    });
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    renderScreen(
      <DesignReviewDetail id={DESIGN_ID} artworkOf={pictureOnly} />,
      "PRODUCTION_COORDINATOR",
    );
    const user = userEvent.setup();
    const printRow = within(await currentFiles())
      .getByText("print_ready.pdf")
      .closest("li") as HTMLElement;

    await user.click(within(printRow).getByRole("button", { name: "Xem" }));
    await waitFor(() =>
      expect(open).toHaveBeenCalledWith(
        "https://files.example/print.pdf?response-content-disposition=inline",
        "_blank",
        "noopener,noreferrer",
      ),
    );
    // Không còn trình xem nhúng trong trang: nút không bật/tắt
    expect(within(printRow).queryByRole("button", { name: "Ẩn" })).not.toBeInTheDocument();

    await user.click(within(printRow).getByRole("button", { name: "Tải về" }));
    await waitFor(() =>
      expect(open).toHaveBeenLastCalledWith(
        "https://files.example/print.pdf?response-content-disposition=attachment",
        "_blank",
        "noopener,noreferrer",
      ),
    );
    expect(api.get).toHaveBeenCalledWith(`${printFile}/view-url`, expect.anything());
  });
});

describe("File đã gửi — bản đã duyệt", () => {
  it("tách file khách gửi với phiếu hướng dẫn sản xuất hệ thống tạo lúc duyệt", async () => {
    const instruction = {
      ...ARTIFACTS[1],
      artifactId: "0a000000-0000-7000-8000-000000000009",
      role: "PRODUCTION_INSTRUCTION",
      originalName: "production_instruction.pdf",
      storedAt: "2026-11-19T03:00:00Z",
    };
    mockApi("PRODUCTION_COORDINATOR", {
      get: {
        ...detailRoutes({ ...PENDING_DESIGN, status: "APPROVED", customerSku: "KH-LY-0001" }),
        [`${detailUrl}/artifacts`]: () => [instruction, ...ARTIFACTS],
      },
    });
    renderScreen(
      <DesignReviewDetail id={DESIGN_ID} artworkOf={pictureOnly} />,
      "PRODUCTION_COORDINATOR",
    );
    const panel = await filesPanel();
    const fromCustomer = within(await within(panel).findByRole("region", { name: "Khách gửi" }));
    expect(fromCustomer.getByText("print_ready.pdf")).toBeInTheDocument();
    expect(fromCustomer.queryByText("production_instruction.pdf")).not.toBeInTheDocument();
    const generated = within(within(panel).getByRole("region", { name: "Hệ thống tạo khi duyệt" }));
    expect(generated.getByText("Hướng dẫn sản xuất")).toBeInTheDocument();
    expect(generated.getByText("production_instruction.pdf")).toBeInTheDocument();
    expect(generated.getByRole("button", { name: /Tải về/ })).toBeInTheDocument();
  });
});
