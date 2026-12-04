/** Project-bound quote form behavior. */
import { configure, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { QuoteCreate, QuoteEdit } from "..";
import {
  CUSTOMER,
  CUSTOMER_ID,
  QUOTE_ACCEPTED,
  QUOTE_DRAFT_PLATE_UNPRICED,
  QUOTE_ID,
  SKU,
} from "../__fixtures__/quote-ds02";
import { pickProject, PROJECT_ID, PROJECT_NAME, projectRoutes } from "./project-picker";
import { pickSku } from "./sku-picker";
import { apiError, mockApi, renderScreen } from "@/test/api-screen";

vi.setConfig({ testTimeout: 20_000 });
configure({ asyncUtilTimeout: 3_000 });

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(`customerId=${CUSTOMER_ID}`),
}));

afterEach(() => vi.restoreAllMocks());

const OTHER = "LY-GIAY-DEMO-16OZ-DO";
const skuRow = (sku: string, name: string) => ({
  id: sku,
  productId: "p1",
  sku,
  name,
  ownerCustomerId: CUSTOMER_ID,
  status: "ACTIVE",
  unitsPerCarton: 1000,
});
const SKUS = [skuRow(SKU, "Ly 12oz xanh"), skuRow(OTHER, "Ly 16oz đỏ")];
const PRICE = {
  customerId: CUSTOMER_ID,
  sku: SKU,
  measure: "CARTON",
  moq: 20,
  tiers: QUOTE_ACCEPTED.lines[0]?.tiers ?? [],
  version: 1,
};
const PROJECT_BOX = { name: "Dự án thiết kế" } as const;
const SKU_BOX = { name: /Sản phẩm \(SKU riêng\)/ } as const;

function renderCreate(projectSkus: readonly string[], save?: () => unknown) {
  const api = mockApi("SALES_STAFF", {
    get: {
      ...projectRoutes(projectSkus),
      [`/customers/${CUSTOMER_ID}`]: () => CUSTOMER,
      "/customer-skus": () => SKUS,
      [`/catalog/customer-prices/${CUSTOMER_ID}/${SKU}`]: () => PRICE,
      [`/catalog/customer-prices/${CUSTOMER_ID}/${OTHER}`]: () => ({ ...PRICE, sku: OTHER }),
    },
    post: { "/quotes": save ?? (() => QUOTE_DRAFT_PLATE_UNPRICED) },
  });
  renderScreen(<QuoteCreate />, "SALES_STAFF");
  return api;
}

const quoteSaves = (api: ReturnType<typeof mockApi>) =>
  api.post.mock.calls.filter(([url]) => url === "/quotes");

async function fillLine(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByRole("textbox", { name: "Số thùng dòng 1" }), "60");
  await user.type(screen.getByRole("textbox", { name: "Giá / thùng dòng 1" }), "1150000");
}

describe("Quote form — design project (flow audit 2026-12-03 §2)", () => {
  it("a new quote needs a project: saving without one is stopped at the project box", async () => {
    const api = renderCreate([SKU]);
    const user = userEvent.setup();
    await screen.findAllByRole("combobox", SKU_BOX);
    await pickSku(user, "Ly 12oz xanh");
    await fillLine(user);
    await user.click(screen.getByRole("button", { name: "Lưu nháp" }));
    expect(await screen.findByText("Chọn dự án thiết kế cho báo giá")).toBeInTheDocument();
    expect(quoteSaves(api)).toHaveLength(0);
  });

  it("the project lists the customer's projects; choosing it limits the SKUs and the body carries projectId", async () => {
    const api = renderCreate([SKU]);
    const user = userEvent.setup();
    // Two SKUs before a project: the line has a search box.
    expect(await screen.findByRole("combobox", SKU_BOX)).toBeInTheDocument();
    expect(
      screen.getByText("Chỉ SKU thuộc bản thiết kế của dự án này được đưa vào báo giá."),
    ).toBeVisible();
    await pickProject(user);
    expect(screen.getByRole("combobox", PROJECT_BOX)).toHaveValue(PROJECT_NAME);
    // Only the project's SKU is left: the line shows it as text (R6).
    await waitFor(() => expect(screen.queryByRole("combobox", SKU_BOX)).toBeNull());
    expect(screen.getByText("Ly 12oz xanh")).toBeInTheDocument();
    await fillLine(user);
    await user.click(screen.getByRole("button", { name: "Lưu nháp" }));
    await waitFor(() => expect(quoteSaves(api)).toHaveLength(1));
    expect(quoteSaves(api)[0]?.[1]).toMatchObject({ projectId: PROJECT_ID });
  });

  it("choosing a project drops a SKU outside it from the lines and says so", async () => {
    renderCreate([SKU]);
    const user = userEvent.setup();
    await pickSku(user, "Ly 16oz đỏ");
    await pickProject(user);
    expect(
      await screen.findByText("Đã bỏ SKU không thuộc dự án vừa chọn ở các dòng hàng."),
    ).toBeInTheDocument();
    expect(screen.queryByText("Ly 16oz đỏ")).toBeNull();
  });

  it("server rejects a stale project SKU; 409 QUOTE_LINE_OUTSIDE_PROJECT marks that line and the project", async () => {
    const message =
      "Các SKU này không thuộc bản thiết kế của dự án trong báo giá: LY-GIAY-DEMO-16OZ-DO";
    renderCreate([SKU, OTHER], () => {
      throw apiError(409, "QUOTE_LINE_OUTSIDE_PROJECT", undefined, message, {
        skus: [OTHER],
        projectId: PROJECT_ID,
      });
    });
    const user = userEvent.setup();
    await pickProject(user);
    await pickSku(user, "Ly 16oz đỏ");
    await fillLine(user);
    await user.click(screen.getByRole("button", { name: "Lưu nháp" }));
    await waitFor(() => expect(screen.getAllByText(message)).toHaveLength(2));
    expect(screen.getByRole("combobox", PROJECT_BOX)).toHaveAttribute("aria-invalid", "true");
  });

  it("400 QUOTE_PROJECT_REQUIRED lands on the project box", async () => {
    renderCreate([SKU], () => {
      throw apiError(
        400,
        "QUOTE_PROJECT_REQUIRED",
        undefined,
        "Báo giá phải thuộc một dự án thiết kế",
      );
    });
    const user = userEvent.setup();
    await pickProject(user);
    await fillLine(user);
    await user.click(screen.getByRole("button", { name: "Lưu nháp" }));
    expect(await screen.findByText("Báo giá phải thuộc một dự án thiết kế")).toBeInTheDocument();
    expect(screen.getByRole("combobox", PROJECT_BOX)).toHaveAttribute("aria-invalid", "true");
  });
});

describe("Quote form — project of a saved draft", () => {
  function renderEdit(quote: unknown) {
    mockApi("SALES_STAFF", {
      get: {
        ...projectRoutes([SKU]),
        [`/quotes/${QUOTE_ID}`]: () => quote,
        [`/customers/${CUSTOMER_ID}`]: () => CUSTOMER,
        "/customer-skus": () => SKUS,
      },
    });
    renderScreen(<QuoteEdit id={QUOTE_ID} />, "SALES_STAFF");
  }

  it("a quote with a project keeps it: the box is locked and says why", async () => {
    renderEdit({ ...QUOTE_DRAFT_PLATE_UNPRICED, projectId: PROJECT_ID, projectName: PROJECT_NAME });
    const box = await screen.findByRole("combobox", PROJECT_BOX);
    expect(box).toHaveValue(PROJECT_NAME);
    expect(box).toBeDisabled();
    expect(screen.getByText("Dự án của báo giá đã cố định, không đổi được.")).toBeInTheDocument();
  });

  it("a legacy draft (no project) may be bound once; the box is optional", async () => {
    renderEdit({ ...QUOTE_DRAFT_PLATE_UNPRICED, noProject: true });
    const box = await screen.findByRole("combobox", PROJECT_BOX);
    expect(box).toBeEnabled();
    expect(box).toHaveValue("");
    expect(
      screen.getByText(
        "Báo giá cũ chưa có dự án: có thể gắn một dự án cho bản nháp này (gắn rồi không đổi được).",
      ),
    ).toBeInTheDocument();
  });

  it("a draft Sales took back shows their reason, not an older customer request", async () => {
    renderEdit({
      ...QUOTE_DRAFT_PLATE_UNPRICED,
      projectId: PROJECT_ID,
      projectName: PROJECT_NAME,
      revision: 2,
      revising: true,
      revisionCause: "SALES_WITHDRAWN",
      revisionNote: "Sai đơn giá dòng 1",
    });
    expect(await screen.findByText("Sale đã thu hồi báo giá để sửa (bản 2):")).toBeInTheDocument();
    expect(screen.getByText("Sai đơn giá dòng 1")).toBeInTheDocument();
  });
});
