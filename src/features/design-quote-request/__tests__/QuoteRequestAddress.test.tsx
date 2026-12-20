/**
 * Quote requests per project and delivery address (flow audit 2026-12-03 §3): the address on the list and the page,
 * where else a design is already quoted (`lines[].alreadyOn`), the project filter (`projectId`), and a lenient read of
 * the new fields.
 */
import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { bePage, mockApi, renderScreen } from "@/test/api-screen";
import "@/test/jsdom-popover";

import { ProjectQuoteRequestDetail, ProjectQuoteRequestList } from "..";
import { projectQuoteRequestDtoSchema } from "../schemas";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/admin/design-project-quote-requests",
}));

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

const REQUEST_ID = "0q000000-0000-7000-8000-000000000013";
const CUSTOMER_ID = "0c000000-0000-7000-8000-000000000019";
const PROJECT_ID = "0p000000-0000-7000-8000-000000000013";
const QUOTE_ID = "0e000000-0000-7000-8000-000000000013";
const DESIGN_ID = "0d000000-0000-7000-8000-000000000014";
const ADDRESS = "12 Nguyễn Huệ, Phường Bến Nghé, Thành phố Hồ Chí Minh";

const request = (overrides: Record<string, unknown> = {}) => ({
  id: REQUEST_ID,
  projectId: PROJECT_ID,
  projectName: "Bộ ly Tết",
  customerId: CUSTOMER_ID,
  customerName: "Cửa hàng Trà Sen",
  requestedBy: CUSTOMER_ID,
  requestedAt: "2026-11-21T22:00:00Z",
  status: "OPEN",
  approvedCount: 1,
  lineCount: 1,
  version: 2,
  deliveryAddressId: "0a000000-0000-7000-8000-000000000001",
  deliveryAddressLabel: ADDRESS,
  lines: [
    {
      designId: DESIGN_ID,
      designName: "Ly A",
      designStatus: "APPROVED",
      customerSku: "TRASEN-CUP-01",
      cartons: 10,
      alreadyOn: [
        { where: "QUOTE", quoteId: QUOTE_ID, number: "QT-20261201-0001", cartons: 40 },
        { where: "SIGNED_CONTRACT", number: "SO-20261120-0001", cartons: 60 },
        { where: "SOMETHING_NEW", cartons: 1 },
      ],
    },
  ],
  ...overrides,
});

function renderDetail(row: unknown) {
  mockApi("SALES_STAFF", {
    get: {
      "/design-project-quote-requests": () => bePage([row]),
      [`/designs/${DESIGN_ID}`]: () => ({ id: DESIGN_ID, name: "Ly A" }),
    },
  });
  renderScreen(
    <ProjectQuoteRequestDetail requestId={REQUEST_ID} />,
    "SALES_STAFF",
    `?customer=${CUSTOMER_ID}`,
  );
}

describe("Yêu cầu báo giá — địa chỉ giao (flow audit §3)", () => {
  it("trang yêu cầu: địa chỉ giao, báo giá lập từ đây giao tới đó, một yêu cầu mở mỗi địa chỉ", async () => {
    renderDetail(request());
    expect(await screen.findByText(ADDRESS)).toBeInTheDocument();
    expect(
      screen.getByText("Báo giá lập từ yêu cầu này sẽ giao tới địa chỉ trên."),
    ).toBeInTheDocument();
    // The one-open-request-per-address rule is the address's tooltip, not a sentence on the screen
    expect(screen.queryByText(/Mỗi dự án chỉ có một yêu cầu mở/)).not.toBeInTheDocument();
    expect(screen.getByText(ADDRESS)).toHaveAttribute(
      "title",
      expect.stringMatching(/^Mỗi dự án chỉ có một yêu cầu mở cho mỗi địa chỉ giao/),
    );
    const link = screen.getByRole("link", { name: "Xem mọi yêu cầu của dự án này" });
    expect(link.getAttribute("href")).toContain(`projectId=${PROJECT_ID}`);
  });

  it("chưa chọn địa chỉ: ghi rõ theo địa chỉ giao mặc định", async () => {
    renderDetail(request({ deliveryAddressId: undefined, deliveryAddressLabel: undefined }));
    expect(
      await screen.findByText("Chưa chọn địa chỉ (theo địa chỉ giao mặc định)"),
    ).toBeInTheDocument();
  });

  it("thiết kế đã có ở báo giá / hợp đồng khác: liệt kê nơi, số và số thùng; nơi lạ bỏ qua", async () => {
    renderDetail(request());
    const label = await screen.findByText("Đã có ở");
    const list = within(label.parentElement as HTMLElement);
    expect(list.getByText(/Báo giá đang làm/)).toBeInTheDocument();
    expect(list.getByRole("link", { name: "QT-20261201-0001" }).getAttribute("href")).toContain(
      QUOTE_ID,
    );
    expect(list.getByText(/Hợp đồng đã ký \(đặt lại\)/)).toBeInTheDocument();
    expect(list.getByText("SO-20261120-0001", { exact: false })).toBeInTheDocument();
    expect(list.getByText("40 thùng")).toBeInTheDocument();
    expect(list.getAllByRole("listitem")).toHaveLength(2);
  });

  it("danh sách: địa chỉ giao dưới tên dự án", async () => {
    mockApi("SALES_STAFF", {
      get: { "/design-project-quote-requests": () => bePage([request()]) },
    });
    renderScreen(<ProjectQuoteRequestList />, "SALES_STAFF");
    expect(await screen.findByText(`Địa chỉ giao: ${ADDRESS}`)).toBeInTheDocument();
  });

  it("danh sách lọc theo dự án: gửi projectId, viên lọc ghi tên dự án", async () => {
    const api = mockApi("SALES_STAFF", {
      get: { "/design-project-quote-requests": () => bePage([request()]) },
    });
    renderScreen(<ProjectQuoteRequestList />, "SALES_STAFF", `?projectId=${PROJECT_ID}`);
    await screen.findByText(`Địa chỉ giao: ${ADDRESS}`);
    await waitFor(() =>
      expect(api.get).toHaveBeenCalledWith(
        "/design-project-quote-requests",
        expect.objectContaining({ params: expect.objectContaining({ projectId: PROJECT_ID }) }),
      ),
    );
    expect(screen.getAllByText("Bộ ly Tết").length).toBeGreaterThan(1);
  });
});

describe("projectQuoteRequestDtoSchema — trường mới đọc lỏng", () => {
  it("BE cũ không có địa chỉ / alreadyOn → null và danh sách rỗng", () => {
    const parsed = projectQuoteRequestDtoSchema.parse({
      ...request({ deliveryAddressId: undefined, deliveryAddressLabel: undefined }),
      lines: [{ designId: DESIGN_ID, designName: "Ly A", designStatus: "APPROVED", cartons: 1 }],
    });
    expect(parsed.deliveryAddressLabel).toBeNull();
    expect(parsed.lines[0]?.alreadyOn).toEqual([]);
  });
});
