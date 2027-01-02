/**
 * Bản 3D / 2D của thiết kế khách ở trang duyệt, trang vòng duyệt và SKU khách (docs 12 §4.4 bước 13; 01 §4.8): mở đúng
 * bản, đi giữa các bản trong vòng, và ai không đọc được thiết kế thì thấy gì. Phần dựng hình là của `DesignArtwork`.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { apiError, bePage, mockApi, renderScreen } from "@/test/api-screen";
import { SKU_ID, skuItem, SNAPSHOT_ID } from "@/features/customer-sku/__tests__/fixtures";
import {
  ARTIFACTS,
  CUSTOMER,
  CUSTOMER_ID,
  DESIGN_ID,
  originalsRoutes,
  PENDING_DESIGN,
  plateOptionsRoute,
  skuCheckRoute,
} from "@/features/design-review/__tests__/fixtures";

import { CustomerSkuDetailWithTabs } from "../CustomerSkuDetailWithTabs";
import { DesignReviewWithArtwork } from "./DesignReviewWithArtwork";
import { ReviewRoundWithArtwork } from "./ReviewRoundWithArtwork";

import type { RouteTable, TestRole } from "@/test/api-screen";

vi.mock("next/navigation", async (original) => ({
  ...(await original<typeof import("next/navigation")>()),
  useRouter: () => ({ push: vi.fn() }),
}));
vi.mock("@/features/product-design", async () => ({
  DesignArtworkDialog: (
    await vi.importActual<
      typeof import("@/features/product-design/components/DesignArtworkDialog")
    >("@/features/product-design/components/DesignArtworkDialog")
  ).DesignArtworkDialog,
  DesignArtwork: ({
    designId,
    file,
    underReview,
    printLayout,
    onEnlarge,
  }: {
    designId: string;
    file: { artifactId: string; outdated: boolean } | null | undefined;
    underReview: boolean;
    printLayout?: string | null;
    onEnlarge?: () => void;
  }) => (
    <div data-testid="artwork">
      {[
        designId,
        file?.artifactId,
        file?.outdated && "cũ",
        underReview && "đang duyệt",
        printLayout,
      ]
        .filter(Boolean)
        .join(" | ")}
      {onEnlarge && <button onClick={onEnlarge}>Xem lớn</button>}
    </div>
  ),
}));

afterEach(() => vi.restoreAllMocks());

const ofDesign = (id: string, design: unknown): RouteTable => ({
  [`/designs/${id}`]: () => design,
  [`/designs/${id}/artifacts`]: () => ARTIFACTS,
  [`/designs/${id}/history`]: () => bePage([]),
  ...originalsRoutes(id),
  ...skuCheckRoute(id),
  ...plateOptionsRoute(id),
});

describe("trang duyệt một thiết kế", () => {
  it("dựng từ file mới nhất khách gửi; xem lớn chỉ còn một khung, đóng thì trả về trang", async () => {
    mockApi("PRODUCTION_COORDINATOR", {
      get: {
        ...ofDesign(DESIGN_ID, PENDING_DESIGN),
        [`/customers/${CUSTOMER_ID}`]: () => CUSTOMER,
      },
    });
    renderScreen(<DesignReviewWithArtwork id={DESIGN_ID} />, "PRODUCTION_COORDINATOR");
    const user = userEvent.setup();
    await waitFor(() =>
      expect(screen.getByTestId("artwork")).toHaveTextContent(
        `${DESIGN_ID} | 0a000000-0000-7000-8000-000000000004 | đang duyệt`,
      ),
    );
    await user.click(screen.getByRole("button", { name: "Xem lớn" }));
    const dialog = await screen.findByRole("dialog", { name: "Ly giấy Tết 2027" });
    expect(within(dialog).getByTestId("artwork")).toBeInTheDocument();
    expect(screen.getAllByTestId("artwork")).toHaveLength(1);
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(screen.getByTestId("artwork")).toBeInTheDocument();
  });

  it("nói cho khung 3D biết kiểu vùng in, để mở đúng mặt có in", async () => {
    const print = { methodCode: "SCREEN", methodName: "In lụa", layout: "TWO_SIDES" };
    mockApi("PRODUCTION_COORDINATOR", {
      get: {
        ...ofDesign(DESIGN_ID, { ...PENDING_DESIGN, print }),
        [`/customers/${CUSTOMER_ID}`]: () => CUSTOMER,
      },
    });
    renderScreen(<DesignReviewWithArtwork id={DESIGN_ID} />, "PRODUCTION_COORDINATOR");
    await waitFor(() => expect(screen.getByTestId("artwork")).toHaveTextContent(/TWO_SIDES/));
  });
});

describe("trang vòng duyệt", () => {
  const ROUND = "0r000000-0000-7000-8000-000000000001";
  const ids = ["d-cho-1", "d-tra", "d-duyet", "d-sale"] as const;
  const names = ["Ly Tết", "Ly trả lại", "Ly đã duyệt", "Ly chờ Sale"];
  const states = ["PENDING_REVIEW", "RETURNED", "APPROVED", "SALES_REVIEW"];
  const statuses = ["PENDING_REVIEW", "DRAFT", "APPROVED", "SALES_REVIEW"];
  const designs = ids.map((id, at) => ({
    ...PENDING_DESIGN,
    id,
    name: names[at],
    status: statuses[at],
  }));

  function open() {
    mockApi("PRODUCTION_COORDINATOR", {
      get: {
        [`/design-review-rounds/${ROUND}`]: () => ({
          id: ROUND,
          projectId: "0p000000-0000-7000-8000-000000000002",
          projectName: "Bộ ly Tết",
          customerId: CUSTOMER_ID,
          customerName: "Cửa hàng Trà Sen",
          submittedBy: CUSTOMER_ID,
          submittedAt: "2026-11-18T03:00:00Z",
          designs: ids.map((designId, at) => ({
            designId,
            design: designs[at],
            roundState: states[at],
          })),
        }),
        [`/customers/${CUSTOMER_ID}`]: () => CUSTOMER,
        ...Object.assign({}, ...ids.map((id, at) => ofDesign(id, designs[at]))),
      },
    });
    renderScreen(<ReviewRoundWithArtwork roundId={ROUND} />, "PRODUCTION_COORDINATOR");
    return userEvent.setup();
  }

  it("bấm ảnh mở hộp ngay trên trang; đi trước / sau chỉ qua bản người duyệt đọc được", async () => {
    const user = open();
    await user.click(await screen.findByRole("button", { name: "Xem 2D / 3D thiết kế Ly Tết" }));
    const dialog = await screen.findByRole("dialog", { name: "Ly Tết" });
    expect(within(dialog).getByText(/Bản 1 \/ 2/)).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Bản trước" })).toBeDisabled();
    await user.click(within(dialog).getByRole("button", { name: "Bản sau" }));
    expect(await screen.findByRole("dialog", { name: "Ly đã duyệt" })).toBeInTheDocument();
    expect(screen.getByTestId("artwork")).toHaveTextContent("d-duyet");
    expect(screen.getByRole("button", { name: "Bản sau" })).toBeDisabled();
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Xem 2D / 3D thiết kế Ly Tết" })).toHaveFocus(),
    );
  });

  it("bản đã trả lại hoặc còn ở bước Sale: ảnh không mở được", async () => {
    open();
    await screen.findByRole("button", { name: "Xem 2D / 3D thiết kế Ly Tết" });
    for (const name of ["Ly trả lại", "Ly chờ Sale"]) {
      expect(screen.getByRole("img", { name: `Ảnh xem trước ${name}` })).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: `Xem 2D / 3D thiết kế ${name}` })).toBeNull();
    }
  });
});

describe("trang SKU khách", () => {
  const item = skuItem({ designSnapshotId: SNAPSHOT_ID });
  const preview = (over: Record<string, unknown> = {}) => ({
    snapshotId: SNAPSHOT_ID,
    designId: DESIGN_ID,
    artifactId: "p1",
    originalName: "preview.png",
    contentType: "image/png",
    sizeBytes: 10,
    checksum: "c",
    url: "https://files.example/preview.png",
    expiresAt: "2026-12-30T10:00:00Z",
    ...over,
  });

  function open(role: TestRole, routes: RouteTable) {
    const api = mockApi(role, {
      get: { [`/customer-skus/${SKU_ID}`]: () => item, ...routes },
    });
    renderScreen(<CustomerSkuDetailWithTabs id={SKU_ID} />, role);
    const asked = () => api.get.mock.calls.map(([url]) => String(url));
    return { user: userEvent.setup(), asked };
  }
  const snapshotUrl = `/design-snapshots/${SNAPSHOT_ID}/preview`;
  const APPROVED = { ...PENDING_DESIGN, status: "APPROVED" };

  it("file thiết kế hiện sẵn; 2D / 3D chỉ dựng khi bấm", async () => {
    const { user } = open("SALES_MANAGER", {
      [snapshotUrl]: () => preview(),
      ...ofDesign(DESIGN_ID, APPROVED),
    });
    const files = within(await screen.findByRole("region", { name: /File thiết kế/ }));
    expect(files.getByText("File mô tả thiết kế")).toBeInTheDocument();
    expect(files.getByText("File đặc tả thiết kế")).toBeInTheDocument();
    expect(screen.queryByTestId("artwork")).toBeNull();
    await user.click(screen.getByRole("button", { name: "Xem 2D / 3D" }));
    const dialog = await screen.findByRole("dialog", { name: "Ly 12 oz logo xanh" });
    await waitFor(() =>
      expect(within(dialog).getByTestId("artwork")).toHaveTextContent(
        `${DESIGN_ID} | 0a000000-0000-7000-8000-000000000004`,
      ),
    );
    expect(within(dialog).getByTestId("artwork")).not.toHaveTextContent("đang duyệt");
  });

  it.each([403, 404])(
    "khách của người khác (%s): ảnh nhỏ và một câu, không có nút / file",
    async (status) => {
      const { asked } = open("SALES_STAFF", {
        [snapshotUrl]: () => preview(),
        [`/designs/${DESIGN_ID}`]: () => {
          throw apiError(status, "DESIGN_NOT_FOUND");
        },
      });
      expect(await screen.findByText(/chỉ mở cho người phụ trách khách này/)).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Xem 2D / 3D" })).toBeNull();
      expect(screen.queryByRole("region", { name: /File thiết kế/ })).toBeNull();
      expect(asked()).not.toContain(`/designs/${DESIGN_ID}/artifacts`);
    },
  );

  it("bản chốt không nói thuộc thiết kế nào → chỉ có ảnh nhỏ như trước", async () => {
    const { asked } = open("SALES_MANAGER", {
      [snapshotUrl]: () => preview({ designId: undefined }),
    });
    expect(await screen.findByRole("img", { name: /Ly 12 oz logo xanh/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Xem 2D / 3D" })).toBeNull();
    expect(asked().some((url) => url.startsWith("/designs/"))).toBe(false);
  });
});
