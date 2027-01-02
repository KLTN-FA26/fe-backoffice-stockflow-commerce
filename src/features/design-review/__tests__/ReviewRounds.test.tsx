import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { toast } from "@/components/shared/Toast";
import { apiError, bePage, mockApi, renderScreen } from "@/test/api-screen";

import { ReviewRoundDetail, ReviewRoundList } from "..";
import { roundProgress } from "../round-view";
import { pendingInRound } from "../selectors";
import { noDialog } from "./artwork-slot";
import {
  CUSTOMER,
  CUSTOMER_ID,
  PENDING_DESIGN,
  PLATE_OPTIONS_REVISION,
  plateOptionsRoute,
  skuCheckRoute,
} from "./fixtures";

import type { AxiosRequestConfig } from "axios";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

afterEach(() => vi.restoreAllMocks());

const ROUND_ID = "0r000000-0000-7000-8000-000000000001";
const roundUrl = `/design-review-rounds/${ROUND_ID}`;
const approvalsUrl = `${roundUrl}/approvals`;
const D1 = "0d000000-0000-7000-8000-000000000001";
const D2 = "0d000000-0000-7000-8000-000000000002";
const D3 = "0d000000-0000-7000-8000-000000000003";
const D4 = "0d000000-0000-7000-8000-000000000004";

const design = (id: string, name: string, extra: Record<string, unknown> = {}) => ({
  ...PENDING_DESIGN,
  id,
  name,
  ...extra,
});

/** D1, D2 chờ (version 7 / 9); D3 đã duyệt; D4 bị trả lại (BE bỏ `design`). */
function round(overrides: Record<string, unknown> = {}) {
  return {
    id: ROUND_ID,
    projectId: "0p000000-0000-7000-8000-000000000002",
    projectName: "Bộ ly Tết",
    customerId: CUSTOMER_ID,
    customerName: "Cửa hàng Trà Sen",
    submittedBy: CUSTOMER_ID,
    submittedAt: "2026-11-18T03:00:00Z",
    designs: [
      { designId: D1, design: design(D1, "Ly A") },
      { designId: D2, design: design(D2, "Ly B", { version: 9 }) },
      {
        designId: D3,
        design: design(D3, "Ly C", { status: "APPROVED" }),
        outcome: "APPROVED",
        decidedAt: "2026-11-19T03:00:00Z",
      },
      { designId: D4, outcome: "RETURNED", decidedAt: "2026-11-19T04:00:00Z" },
    ],
    ...overrides,
  };
}

/** Một bản mỗi kết quả: Điều phối trả lại, khách rút, còn chờ duyệt, còn ở bước Sale. */
const ONE_OF_EACH = [
  { designId: D1, outcome: "RETURNED", roundState: "RETURNED" },
  { designId: D2, roundState: "WITHDRAWN" },
  { designId: D3, design: design(D3, "Ly C"), roundState: "PENDING_REVIEW" },
  {
    designId: D4,
    design: design(D4, "Ly D", { status: "SALES_REVIEW" }),
    roundState: "SALES_REVIEW",
  },
];

function open(
  post: Record<string, () => unknown> = {},
  data: unknown = round(),
  plateOptions: Record<string, unknown> = {},
) {
  const ids = (data as { designs?: { designId: string }[] }).designs?.map((d) => d.designId) ?? [];
  const api = mockApi("PRODUCTION_COORDINATOR", {
    get: {
      [roundUrl]: () => data,
      [`/customers/${CUSTOMER_ID}`]: () => CUSTOMER,
      ...Object.assign({}, ...ids.map((id) => skuCheckRoute(id))),
      ...Object.assign({}, ...ids.map((id) => plateOptionsRoute(id, plateOptions[id]))),
    },
    post,
  });
  renderScreen(
    <ReviewRoundDetail roundId={ROUND_ID} artworkOf={noDialog} />,
    "PRODUCTION_COORDINATOR",
  );
  return api;
}

const NEW_PLATES = { kind: "NEW" };

const approveAllButton = () => screen.findByRole("button", { name: /Duyệt tất cả/ });
/** Bảng "Thiết kế trong vòng" (dữ liệu chính của trang, hiện thẳng). */
const designsPanel = () => screen.findByRole("region", { name: "Thiết kế trong vòng" });
/** Dòng của bảng `scope` chứa chữ `text`. */
const rowWith = (scope: HTMLElement, text: string) =>
  within(scope).getByText(text).closest("tr") as HTMLElement;

/** BE `customer-sku-check` trả 409 `CUSTOMER_SKU_TAKEN` cho `taken` (mọi thiết kế), mã khác thì dùng được. */
function mockTaken(api: ReturnType<typeof mockApi>, taken: string) {
  const original = api.get.getMockImplementation();
  api.get.mockImplementation(async (url: string, config?: AxiosRequestConfig) => {
    const sku = (config?.params as { sku?: string } | undefined)?.sku;
    if (url.endsWith("/customer-sku-check") && sku === taken)
      throw apiError(409, "CUSTOMER_SKU_TAKEN", undefined, `SKU ${taken} đã được dùng.`);
    if (!original) throw new Error("no mock");
    return original(url, config);
  });
}

/**
 * Gõ đuôi `T<i>` vào ô SKU riêng của từng thiết kế (đã điền sẵn `CUP-12OZ-WHT-`; khuôn: NEW là lựa chọn duy nhất, đã chọn
 * sẵn) rồi chờ BE kiểm xong (nút bật).
 */
async function fillAllSkus(user: ReturnType<typeof userEvent.setup>, dialog: HTMLElement) {
  const inputs = within(dialog).getAllByRole("textbox", { name: /^SKU riêng của khách — / });
  for (const [i, input] of inputs.entries()) await user.type(input, `T${i}`);
  await waitFor(
    () => expect(within(dialog).getByRole("button", { name: "Duyệt tất cả" })).toBeEnabled(),
    { timeout: 3000 },
  );
}

async function runApproveAll(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await approveAllButton());
  const dialog = await screen.findByRole("dialog");
  await fillAllSkus(user, dialog);
  await user.click(within(dialog).getByRole("button", { name: "Duyệt tất cả" }));
}

describe("selector vòng duyệt", () => {
  const r = round() as unknown as Parameters<typeof pendingInRound>[0];

  it("pendingInRound: chỉ thiết kế chưa có outcome và đang chờ duyệt, kèm version", () => {
    expect(pendingInRound(r)).toEqual([
      { id: D1, version: 7 },
      { id: D2, version: 9 },
    ]);
  });

  it("pendingInRound: thiết kế đã bị rút khỏi hàng chờ nhưng chưa có outcome không được gửi", () => {
    const moved = {
      designs: [{ designId: D1, design: design(D1, "Ly A", { status: "DRAFT" }) }],
    } as unknown as Parameters<typeof pendingInRound>[0];
    expect(pendingInRound(moved)).toEqual([]);
  });

  it("roundProgress: đếm đã duyệt / đã trả lại / còn chờ", () => {
    expect(roundProgress(r)).toEqual({
      approved: 1,
      returned: 1,
      withdrawn: 0,
      waiting: 2,
      atSales: 0,
      decided: 2,
    });
  });

  it("roundProgress: bản khách đã rút là bản không còn chờ", () => {
    const withdrawn = round({ designs: ONE_OF_EACH }) as unknown as typeof r;
    expect(roundProgress(withdrawn)).toEqual({
      approved: 0,
      returned: 1,
      withdrawn: 1,
      waiting: 1,
      atSales: 1,
      decided: 2,
    });
  });
});

describe("Danh sách vòng duyệt", () => {
  it("hiện dự án, khách, số thiết kế, còn chờ / đã quyết", async () => {
    const api = mockApi("PRODUCTION_COORDINATOR", {
      get: { "/design-review-rounds": () => bePage([round()]) },
    });
    renderScreen(<ReviewRoundList />, "PRODUCTION_COORDINATOR");
    expect(await screen.findByRole("link", { name: "Bộ ly Tết" })).toHaveAttribute(
      "href",
      `/admin/design-review-rounds/${ROUND_ID}`,
    );
    expect(screen.getByText("Cửa hàng Trà Sen")).toBeInTheDocument();
    expect(screen.getByText("2 / 2")).toBeInTheDocument();
    expect(screen.queryByRole("tab", { name: /Gửi lẻ/ })).toBeNull();
    const call = api.get.mock.calls.find((c) => c[0] === "/design-review-rounds")?.[1] as {
      params: { page: number };
    };
    expect(call.params.page).toBe(0);
  });

  it("bản khách đã rút được đếm ở 'đã quyết'", async () => {
    mockApi("PRODUCTION_COORDINATOR", {
      get: { "/design-review-rounds": () => bePage([round({ designs: ONE_OF_EACH })]) },
    });
    renderScreen(<ReviewRoundList />, "PRODUCTION_COORDINATOR");
    expect(await screen.findByText("1 / 2")).toBeInTheDocument();
  });

  it("trống: 'Chưa có bản Sale chuyển'", async () => {
    mockApi("PRODUCTION_COORDINATOR", { get: { "/design-review-rounds": () => bePage([]) } });
    renderScreen(<ReviewRoundList />, "PRODUCTION_COORDINATOR");
    expect(await screen.findByText("Chưa có bản Sale chuyển")).toBeInTheDocument();
  });

  const roundParams = (api: ReturnType<typeof mockApi>) =>
    (
      api.get.mock.calls.filter((c) => c[0] === "/design-review-rounds").at(-1)?.[1] as {
        params: Record<string, unknown>;
      }
    ).params;

  it("mặc định: không gửi status, không hiện viên lọc nào, nút Đặt lại tắt", async () => {
    const api = mockApi("PRODUCTION_COORDINATOR", {
      get: { "/design-review-rounds": () => bePage([round()]) },
    });
    renderScreen(<ReviewRoundList />, "PRODUCTION_COORDINATOR");
    await screen.findByRole("link", { name: "Bộ ly Tết" });
    expect(roundParams(api)).toEqual({ page: 0, size: expect.any(Number) });
    expect(screen.queryByText("Tất cả")).toBeNull();
    expect(screen.getByRole("button", { name: "Đặt lại" })).toBeDisabled();
  });

  it("?status=WAITING / DECIDED gửi đúng status cho BE", async () => {
    const waiting = mockApi("PRODUCTION_COORDINATOR", {
      get: { "/design-review-rounds": () => bePage([round()]) },
    });
    const first = renderScreen(<ReviewRoundList />, "PRODUCTION_COORDINATOR", "?status=WAITING");
    await screen.findByRole("link", { name: "Bộ ly Tết" });
    expect(roundParams(waiting)).toMatchObject({ page: 0, status: "WAITING" });
    first.unmount();
    const decided = mockApi("PRODUCTION_COORDINATOR", {
      get: { "/design-review-rounds": () => bePage([round()]) },
    });
    renderScreen(<ReviewRoundList />, "PRODUCTION_COORDINATOR", "?status=DECIDED");
    await screen.findByRole("link", { name: "Bộ ly Tết" });
    expect(roundParams(decided)).toMatchObject({ page: 0, status: "DECIDED" });
  });

  it("chọn 'Đã quyết' trong bảng Bộ lọc gửi status=DECIDED và về trang đầu", async () => {
    const api = mockApi("PRODUCTION_COORDINATOR", {
      get: { "/design-review-rounds": () => bePage([round()]) },
    });
    renderScreen(<ReviewRoundList />, "PRODUCTION_COORDINATOR", "?page=3");
    await screen.findByRole("link", { name: "Bộ ly Tết" });
    Element.prototype.hasPointerCapture = () => false;
    Element.prototype.releasePointerCapture = () => undefined;
    Element.prototype.scrollIntoView = () => undefined;
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Bộ lọc" }));
    const column = await screen.findByRole("region", { name: "Trạng thái" });
    await user.click(within(column).getByRole("option", { name: "Đã quyết" }));
    await waitFor(() => expect(roundParams(api)).toMatchObject({ page: 0, status: "DECIDED" }));
  });

  it("vòng đã quyết: cột 'Chờ bao lâu' hiện 'Đã quyết', vòng còn chờ hiện thời gian chờ", async () => {
    mockApi("PRODUCTION_COORDINATOR", {
      get: {
        "/design-review-rounds": () =>
          bePage([
            round({ closedAt: "2026-11-20T01:00:00Z" }),
            round({ id: "0r000000-0000-7000-8000-000000000002", projectName: "Bộ túi giấy" }),
          ]),
      },
    });
    renderScreen(<ReviewRoundList />, "PRODUCTION_COORDINATOR");
    const decided = (await screen.findByRole("link", { name: "Bộ ly Tết" })).closest("tr");
    const waiting = screen.getByRole("link", { name: "Bộ túi giấy" }).closest("tr");
    expect(within(decided as HTMLElement).getByText("Đã quyết")).toBeInTheDocument();
    expect(within(waiting as HTMLElement).queryByText("Đã quyết")).toBeNull();
    expect(within(waiting as HTMLElement).getByText(/^chờ \d+ ngày$/)).toBeInTheDocument();
  });
});

describe("Chi tiết vòng duyệt", () => {
  it("Duyệt tất cả gửi đúng {designs:[{id,version,customerSku}]} chỉ của thiết kế còn chờ", async () => {
    const api = open({
      [approvalsUrl]: () => ({
        outcomes: [
          { designId: D1, outcome: "APPROVED" },
          { designId: D2, outcome: "APPROVED" },
        ],
        round: round({
          closedAt: "2026-11-20T01:00:00Z",
          designs: [
            {
              designId: D1,
              design: design(D1, "Ly A", { status: "APPROVED", customerSku: "KH-LY-A" }),
              outcome: "APPROVED",
            },
            {
              designId: D2,
              design: design(D2, "Ly B", { status: "APPROVED" }),
              outcome: "APPROVED",
            },
            { designId: D4, outcome: "RETURNED" },
          ],
        }),
      }),
    });
    const user = userEvent.setup();
    expect(await approveAllButton()).toHaveTextContent("Duyệt tất cả (2)");
    await runApproveAll(user);
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith(approvalsUrl, {
        designs: [
          { id: D1, version: 7, customerSku: "CUP-12OZ-WHT-T0", plateChoice: NEW_PLATES },
          { id: D2, version: 9, customerSku: "CUP-12OZ-WHT-T1", plateChoice: NEW_PLATES },
        ],
      }),
    );
    // Cache ghi bằng `round` trong response: vòng đã đóng, không có nút, không tải lại.
    await waitFor(() =>
      expect(screen.queryByRole("button", { name: /Duyệt tất cả/ })).not.toBeInTheDocument(),
    );
    expect(api.get.mock.calls.filter((c) => c[0] === roundUrl)).toHaveLength(1);
    const result = screen.getByRole("region", { name: "Kết quả duyệt tất cả" });
    expect(rowWith(result, "Ly A")).toHaveTextContent("Đã duyệt — SKU riêng KH-LY-A");
    // Số của cả dự án đã đổi: tổng hợp in được đọc lại.
    expect(api.get.mock.calls.filter((c) => c[0].endsWith("/print-summary"))).toHaveLength(2);
  });

  it("một thiết kế NOT_APPROVED → dòng đó hiện message, thẻ vẫn 'Đang chờ', nút vẫn bật với 1 thiết kế", async () => {
    const api = open({
      [approvalsUrl]: () => ({
        outcomes: [
          { designId: D1, outcome: "APPROVED" },
          {
            designId: D2,
            outcome: "NOT_APPROVED",
            errorCode: "DESIGN_PRINT_FILE_INVALID",
            message: "File in không đạt kiểm tra",
          },
        ],
        round: round({
          designs: [
            {
              designId: D1,
              design: design(D1, "Ly A", { status: "APPROVED" }),
              outcome: "APPROVED",
            },
            { designId: D2, design: design(D2, "Ly B", { version: 9 }) },
          ],
        }),
      }),
    });
    const user = userEvent.setup();
    await runApproveAll(user);
    const result = await screen.findByRole("region", { name: "Kết quả duyệt tất cả" });
    expect(within(result).getByText("File in không đạt kiểm tra")).toBeInTheDocument();
    expect(within(result).getByText("Không duyệt được")).toBeInTheDocument();
    expect(await approveAllButton()).toHaveTextContent("Duyệt tất cả (1)");
    expect(await approveAllButton()).toBeEnabled();
    const rowB = rowWith(await designsPanel(), "Ly B");
    expect(rowB).not.toBeNull();
    expect(within(rowB).getByText("Đang chờ")).toBeInTheDocument();
    expect(api.post).toHaveBeenCalledTimes(1);
  });

  it("BE trả câu tiếng Anh cho CUSTOMER_SKU_SOURCE_UNAVAILABLE → dòng hiện câu tiếng Việt chữ đỏ, kèm toast lỗi", async () => {
    const error = vi.spyOn(toast, "error").mockImplementation(() => "");
    open({
      [approvalsUrl]: () => ({
        outcomes: [
          { designId: D1, outcome: "APPROVED" },
          {
            designId: D2,
            outcome: "NOT_APPROVED",
            errorCode: "CUSTOMER_SKU_SOURCE_UNAVAILABLE",
            message: "Variant CUP-12OZ-WHT of product CUP-12OZ cannot have customer SKUs now",
          },
        ],
        round: round({
          designs: [
            {
              designId: D1,
              design: design(D1, "Ly A", { status: "APPROVED" }),
              outcome: "APPROVED",
            },
            { designId: D2, design: design(D2, "Ly B", { version: 9 }) },
          ],
        }),
      }),
    });
    const user = userEvent.setup();
    await runApproveAll(user);
    const result = await screen.findByRole("region", { name: "Kết quả duyệt tất cả" });
    const reason = within(rowWith(result, "Ly B")).getByText(/đang ngừng xuất bản/);
    expect(reason).toHaveClass("text-danger");
    expect(within(result).queryByText(/cannot have customer SKUs/)).not.toBeInTheDocument();
    expect(error).toHaveBeenCalledWith(
      "1 thiết kế không duyệt được",
      expect.stringContaining("đang ngừng xuất bản"),
    );
  });

  it("nhiều thiết kế không duyệt được → một toast lỗi đếm số bản, chỉ sang bảng kết quả", async () => {
    const error = vi.spyOn(toast, "error").mockImplementation(() => "");
    open({
      [approvalsUrl]: () => ({
        outcomes: [
          { designId: D1, outcome: "NOT_APPROVED", errorCode: "X", message: "File lỗi" },
          { designId: D2, outcome: "NOT_APPROVED", errorCode: "Y", message: "File lỗi khác" },
        ],
        round: round(),
      }),
    });
    const user = userEvent.setup();
    await runApproveAll(user);
    await screen.findByRole("region", { name: "Kết quả duyệt tất cả" });
    expect(error).toHaveBeenCalledTimes(1);
    expect(error).toHaveBeenCalledWith(
      "2 thiết kế không duyệt được",
      "Xem lý do từng thiết kế ở bảng “Kết quả duyệt tất cả”.",
    );
  });

  it("BO-UX-6: kết quả cho thiết kế BE không gửi kèm → nhãn trung tính, không mảnh UUID", async () => {
    open({
      [approvalsUrl]: () => ({
        outcomes: [
          { designId: D1, outcome: "APPROVED" },
          { designId: D2, outcome: "SKIPPED" },
        ],
        round: round({
          designs: [
            {
              designId: D1,
              design: design(D1, "Ly A", { status: "APPROVED" }),
              outcome: "APPROVED",
            },
            { designId: D2, outcome: "RETURNED" },
          ],
        }),
      }),
    });
    const user = userEvent.setup();
    await runApproveAll(user);
    const result = await screen.findByRole("region", { name: "Kết quả duyệt tất cả" });
    expect(within(result).getByText("Thiết kế chưa đặt tên")).toBeInTheDocument();
    expect(result).not.toHaveTextContent(D2.slice(0, 8));
  });

  it("hơn 20 thiết kế chờ → chỉ gửi 20 đầu và nói phải duyệt tiếp", async () => {
    const ids = Array.from({ length: 22 }, (_, i) => `0d0000${String(i).padStart(2, "0")}`);
    const api = open(
      { [approvalsUrl]: () => ({ outcomes: [], round: round() }) },
      round({ designs: ids.map((id) => ({ designId: id, design: design(id, `Ly ${id}`) })) }),
    );
    const user = userEvent.setup();
    expect(await approveAllButton()).toHaveTextContent("Duyệt tất cả (22)");
    await user.click(await approveAllButton());
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText(/Còn 2 thiết kế nữa/)).toBeInTheDocument();
    await fillAllSkus(user, dialog);
    await user.click(within(dialog).getByRole("button", { name: "Duyệt tất cả" }));
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    const body = api.post.mock.calls[0]?.[1] as { designs: { id: string }[] };
    expect(body.designs.map((d) => d.id)).toEqual(ids.slice(0, 20));
    // 20 rows, each with its SKU and plate fields: typing them takes longer than the default 5 s.
  }, 15_000);

  it("kết quả lần duyệt trước biến mất khi lần sau hết giờ (vòng đã được tải lại)", async () => {
    vi.spyOn(toast, "warning").mockImplementation(() => undefined);
    let calls = 0;
    open({
      [approvalsUrl]: () => {
        calls += 1;
        if (calls > 1) throw apiError(0, "NETWORK_ERROR");
        return {
          outcomes: [
            { designId: D1, outcome: "NOT_APPROVED", errorCode: "X", message: "File lỗi" },
          ],
          round: round(),
        };
      },
    });
    const user = userEvent.setup();
    await runApproveAll(user);
    expect(await screen.findByRole("region", { name: "Kết quả duyệt tất cả" })).toBeInTheDocument();
    await runApproveAll(user);
    await waitFor(() =>
      expect(
        screen.queryByRole("region", { name: "Kết quả duyệt tất cả" }),
      ).not.toBeInTheDocument(),
    );
  });

  it("12 §4.5: ô SKU điền sẵn SKU quy cách; thiếu đuôi / trùng nhau / BE báo đã dùng → không bấm được Duyệt tất cả", async () => {
    const api = open();
    mockTaken(api, "CUP-12OZ-WHT-DUNG");
    const user = userEvent.setup();
    await user.click(await approveAllButton());
    const dialog = await screen.findByRole("dialog");
    const [a, b] = within(dialog).getAllByRole("textbox", { name: /^SKU riêng của khách — / });
    expect(a).toHaveValue("CUP-12OZ-WHT-");
    const confirm = within(dialog).getByRole("button", { name: "Duyệt tất cả" });
    expect(confirm).toBeDisabled();
    expect(
      within(dialog).getAllByText(/phải bắt đầu bằng CUP-12OZ-WHT- và có thêm phần đuôi/),
    ).toHaveLength(2);
    // Trùng nhau trong cùng lần duyệt (so theo mã BE lưu: in hoa).
    await user.type(a as HTMLElement, "x1");
    await user.type(b as HTMLElement, "X1");
    expect(
      await within(dialog).findAllByText("Trùng SKU với một thiết kế khác trong lần duyệt này"),
    ).toHaveLength(2);
    expect(confirm).toBeDisabled();
    // BE báo đã có người dùng mã → hiện câu của BE ở đúng ô.
    await user.clear(b as HTMLElement);
    await user.type(b as HTMLElement, "CUP-12OZ-WHT-DUNG");
    expect(
      await within(dialog).findByText("SKU CUP-12OZ-WHT-DUNG đã được dùng."),
    ).toBeInTheDocument();
    expect(confirm).toBeDisabled();
    expect(api.post).not.toHaveBeenCalled();
  });

  it("KE-HOACH 3.11.4: mỗi thiết kế chọn khuôn riêng; chưa chọn thì không bấm được, gửi plateChoice của từng bản", async () => {
    const api = open({ [approvalsUrl]: () => ({ outcomes: [], round: round() }) }, round(), {
      [D2]: PLATE_OPTIONS_REVISION,
    });
    const user = userEvent.setup();
    await user.click(await approveAllButton());
    const dialog = await screen.findByRole("dialog");
    const [a, b] = within(dialog).getAllByRole("textbox", { name: /^SKU riêng của khách — / });
    await user.type(a as HTMLElement, "T0");
    await user.type(b as HTMLElement, "T1");
    // Ly A: only NEW offered, chosen already; Ly B (a revision): three kinds, nothing chosen.
    const groupB = await within(dialog).findByRole("radiogroup", { name: "Khuôn — Ly B" });
    expect(within(groupB).getByRole("radio", { name: "Dùng lại khuôn cũ" })).not.toBeChecked();
    expect(
      within(dialog).getByText(/Mã cũ CUP-12OZ-WHT-OLD · Đang dùng · Xưởng Bình Dương/),
    ).toBeInTheDocument();
    // Ly A: the price of one plate to read, no money to type.
    expect(within(dialog).getByText("400.000 ₫ / bản")).toBeInTheDocument();
    expect(within(dialog).queryByRole("textbox", { name: /Giá khuôn|Tiền khuôn/ })).toBeNull();
    const confirm = within(dialog).getByRole("button", { name: "Duyệt tất cả" });
    await waitFor(() => expect(within(dialog).queryByText("Đang kiểm tra SKU…")).toBeNull(), {
      timeout: 2000,
    });
    expect(confirm).toBeDisabled();
    await user.click(within(groupB).getByRole("radio", { name: "Dùng lại khuôn cũ" }));
    await waitFor(() => expect(confirm).toBeEnabled(), { timeout: 3000 });
    await user.click(confirm);
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith(approvalsUrl, {
        designs: [
          {
            id: D1,
            version: 7,
            customerSku: "CUP-12OZ-WHT-T0",
            plateChoice: { kind: "NEW" },
          },
          {
            id: D2,
            version: 9,
            customerSku: "CUP-12OZ-WHT-T1",
            plateChoice: { kind: "REUSE_PARENT" },
          },
        ],
      }),
    );
  });

  it("PLATE_CHOICE_NOT_ALLOWED của một thiết kế → dòng kết quả nói bằng tiếng Việt, không câu tiếng Anh của BE", async () => {
    vi.spyOn(toast, "error").mockImplementation(() => "");
    open({
      [approvalsUrl]: () => ({
        outcomes: [
          { designId: D1, outcome: "APPROVED" },
          {
            designId: D2,
            outcome: "NOT_APPROVED",
            errorCode: "PLATE_CHOICE_NOT_ALLOWED",
            message: "Plate choice REUSE_PARENT is not available: PARENT_SET_EXPIRED",
          },
        ],
        round: round({
          designs: [
            {
              designId: D1,
              design: design(D1, "Ly A", { status: "APPROVED" }),
              outcome: "APPROVED",
            },
            { designId: D2, design: design(D2, "Ly B", { version: 9 }) },
          ],
        }),
      }),
    });
    const user = userEvent.setup();
    await runApproveAll(user);
    const result = await screen.findByRole("region", { name: "Kết quả duyệt tất cả" });
    expect(
      within(rowWith(result, "Ly B")).getByText(
        "Lựa chọn khuôn này không còn dùng được — chọn lại.",
      ),
    ).toBeInTheDocument();
    expect(within(result).queryByText(/Plate choice/)).not.toBeInTheDocument();
  });

  it("hồ sơ vòng đếm đủ mọi thiết kế: có ô cho bản khách rút và bản còn ở Sale", async () => {
    open({}, round({ designs: ONE_OF_EACH }));
    await screen.findByText("Số thiết kế");
    const fact = (label: string) =>
      screen.getAllByText(label).find((el) => el.tagName === "DT")?.nextElementSibling;
    expect(fact("Số thiết kế")).toHaveTextContent("4");
    expect(fact("Đã duyệt")).toHaveTextContent("0");
    expect(fact("Đã trả lại")).toHaveTextContent("1");
    expect(fact("Khách đã rút")).toHaveTextContent("1");
    expect(fact("Chờ Sale xem")).toHaveTextContent("1");
    expect(fact("Còn chờ")).toHaveTextContent("1");
  });

  it("không có bản nào bị rút hay còn ở Sale → không hiện hai ô đó", async () => {
    open();
    await screen.findByText("Số thiết kế");
    expect(screen.queryByText("Khách đã rút")).not.toBeInTheDocument();
    expect(screen.queryByText("Chờ Sale xem")).not.toBeInTheDocument();
  });

  it("vòng đã đóng → không có nút Duyệt tất cả", async () => {
    open({}, round({ closedAt: "2026-11-20T01:00:00Z" }));
    // Hồ sơ vòng: "Đóng lúc" có giờ đóng (vòng mở thì là "—")
    const closedAt = await screen.findByText("Đóng lúc");
    expect(closedAt.nextElementSibling).toHaveTextContent(/\d/);
    expect(screen.queryByRole("button", { name: /Duyệt tất cả/ })).not.toBeInTheDocument();
  });

  it("design bị trả lại (design vắng) → dòng chỉ hiện 'Đã trả lại', không ảnh, không thao tác", async () => {
    open();
    const panel = await designsPanel();
    const returned = rowWith(panel, "Đã trả lại");
    expect(within(returned).queryByRole("img")).not.toBeInTheDocument();
    expect(within(returned).queryByRole("link")).not.toBeInTheDocument();
    expect(within(returned).queryByRole("button")).not.toBeInTheDocument();
    // Không có tên / sản phẩm / SKU của thiết kế: chỉ nhãn trung tính và "—"
    expect(within(returned).getByText("Thiết kế chưa đặt tên")).toBeInTheDocument();
    expect(returned.textContent?.replace(/—/g, "")).toBe("Thiết kế chưa đặt tênĐã trả lại");
  });

  it("thẻ còn chờ dẫn tới chi tiết thiết kế kèm ?round=", async () => {
    open();
    // Hai thiết kế còn chờ có "Xem & quyết định"; bản đã duyệt có "Xem chi tiết" (12 BR-03); bản trả lại không có menu
    const menus = await within(await designsPanel()).findAllByRole("button", {
      name: /^Thao tác — /,
    });
    expect(menus.map((menu) => menu.getAttribute("aria-label"))).toEqual([
      "Thao tác — Ly A",
      "Thao tác — Ly B",
      "Thao tác — Ly C",
    ]);
    const user = userEvent.setup();
    for (const [index, id] of [D1, D2].entries()) {
      await user.click(menus[index] as HTMLElement);
      expect(await screen.findByRole("link", { name: "Xem & quyết định" })).toHaveAttribute(
        "href",
        `/admin/designs/review-queue/${id}?round=${ROUND_ID}`,
      );
      await user.keyboard("{Escape}");
    }
    await user.click(menus[2] as HTMLElement);
    expect(await screen.findByRole("link", { name: "Xem chi tiết" })).toHaveAttribute(
      "href",
      `/admin/designs/review-queue/${D3}?round=${ROUND_ID}`,
    );
    expect(screen.queryByRole("link", { name: "Xem & quyết định" })).not.toBeInTheDocument();
  });

  it("hết giờ / mất kết nối: không gửi lại, tải lại vòng", async () => {
    vi.spyOn(toast, "warning").mockImplementation(() => undefined);
    const api = open({
      [approvalsUrl]: () => {
        throw apiError(0, "NETWORK_ERROR");
      },
    });
    const user = userEvent.setup();
    await runApproveAll(user);
    await waitFor(() =>
      expect(api.get.mock.calls.filter((c) => c[0] === roundUrl).length).toBeGreaterThan(1),
    );
    expect(api.post).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });
});
