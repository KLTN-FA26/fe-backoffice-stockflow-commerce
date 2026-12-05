import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  PRICING_LABELS as L,
  PRICING_MESSAGES as M,
  PRICING_ERRORS,
} from "@/constants/labels-pricing-settings";
import { PRICING_API as A } from "@/constants/pricing-settings";

import { ApiError } from "@/lib/api/error";
import { pricingMock } from "@/lib/api/mock-pricing-store";

import { DistanceEstimatePanel } from "../components/DistanceEstimatePanel";
import { DistancePolicyPanel } from "../components/DistancePolicyPanel";
import { DistanceVersions } from "../components/DistanceVersions";
import { EstimateResult } from "../components/EstimateResult";
import { OriginsPanel } from "../components/OriginsPanel";
import { policyInput } from "../distance-schemas";
import { bePage, mockApi, renderScreen } from "@/test/api-screen";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/admin/freight-settings",
  useSearchParams: () => new URLSearchParams(),
}));
afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});
const policy = pricingMock.policies[0];
if (!policy) throw new Error("policy seed missing");
const origin = {
  warehouseId: "w1",
  warehouseCode: "HCM",
  warehouseName: "Kho HCM",
  address: null,
  latitude: null,
  longitude: null,
  geoSource: null,
  version: null,
  updatedAt: null,
  updatedByName: null,
};
const get = {
  [A.policy]: () => policy,
  [A.versions]: () => bePage([{ ...policy, note: "Điều chỉnh phí", savedByName: "QLKD" }]),
  [A.origins]: () => [origin],
};
describe("biểu phí khoảng cách", () => {
  it("Sale chỉ đọc: mốc mở, minimum và rounding; không sửa", async () => {
    mockApi("SALES_STAFF", { get });
    renderScreen(<DistancePolicyPanel canEdit={false} />, "SALES_STAFF");
    expect(await screen.findByText(L.open)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: L.edit })).not.toBeInTheDocument();
    expect(screen.getAllByText(L.minimumFee).length).toBeGreaterThan(0);
  });
  it("QLKD sửa thành phiên bản mới, lý do bắt buộc; lỗi BE giữ form", async () => {
    const user = userEvent.setup();
    const { put } = mockApi("SALES_MANAGER", {
      get,
      put: {
        [A.policy]: () => {
          throw new ApiError(409, "OPTIMISTIC_LOCK", "Biểu phí đã đổi");
        },
      },
    });
    renderScreen(<DistancePolicyPanel canEdit />, "SALES_MANAGER");
    await user.click(await screen.findByRole("button", { name: L.edit }));
    const dialog = within(screen.getByRole("dialog"));
    expect(dialog.getByRole("button", { name: L.save })).toBeDisabled();
    await user.type(dialog.getByLabelText(L.note, { exact: false }), "Giá nhiên liệu");
    await user.click(dialog.getByRole("button", { name: L.save }));
    await waitFor(() => expect(put).toHaveBeenCalled());
    expect(await screen.findByText(PRICING_ERRORS.OPTIMISTIC_LOCK)).toBeInTheDocument();
  });
  it("nhật ký hiển thị người/lý do; chọn phiên bản xem toàn bộ mốc", async () => {
    const user = userEvent.setup();
    mockApi("SALES_STAFF", { get });
    renderScreen(<DistanceVersions />, "SALES_STAFF");
    expect(await screen.findByText("Điều chỉnh phí")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "1" }));
    expect(await screen.findByText(L.open)).toBeInTheDocument();
  });
  it("điểm kho chưa đặt, chỉ đọc; quyền sửa mở bộ chọn địa chỉ", async () => {
    const user = userEvent.setup();
    mockApi("SALES_MANAGER", { get });
    renderScreen(<OriginsPanel canEdit />, "SALES_MANAGER");
    await user.click(await screen.findByRole("button", { name: L.setOriginOf("HCM") }));
    expect(await screen.findByRole("combobox", { name: L.address })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: L.save }));
    expect(await screen.findByRole("combobox", { name: L.address })).toHaveFocus();
  });
  it("thử tính gửi m³ và hiện trạng thái BE", async () => {
    const user = userEvent.setup();
    const { post } = mockApi("SALES_STAFF", {
      get,
      post: {
        [A.estimate]: () => ({
          policyId: policy.id,
          distanceStatus: "NO_ORIGIN",
          batches: [],
          bandChosenByHand: false,
        }),
      },
    });
    renderScreen(<DistanceEstimatePanel />, "SALES_STAFF");
    await user.type(screen.getByLabelText(L.volume), "1.5");
    // BE refuses an estimate with neither a warehouse nor a band: the form asks for one first.
    expect(screen.getByRole("button", { name: L.estimate })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: `Mở danh sách ${L.warehouse}` }));
    await user.click(await screen.findByRole("option", { name: "Kho HCM" }));
    await user.click(screen.getByRole("button", { name: L.estimate }));
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(
        A.estimate,
        expect.objectContaining({ batches: [{ volumeM3: 1.5, cartons: null }] }),
      ),
    );
    expect(await screen.findByText(L.statuses.NO_ORIGIN)).toBeInTheDocument();
  });
  it("chọn rồi bỏ kho, không mốc → câu tiếng Việt ở ô kho; ô mốc chỉ có mốc chọn tay được", async () => {
    const user = userEvent.setup();
    mockApi("SALES_STAFF", { get });
    renderScreen(<DistanceEstimatePanel />, "SALES_STAFF");
    await user.click(screen.getByRole("button", { name: `Mở danh sách ${L.band}` }));
    const offered = (await screen.findAllByRole("option")).map((o) => o.textContent);
    const open = policy.bands.filter((b) => (b.pricePerExtraKm ?? 0) > 0).map((b) => b.code);
    expect(open.length).toBeGreaterThan(0);
    for (const code of open) expect(offered).not.toContain(code);
    await user.keyboard("{Escape}");
    await user.click(screen.getByRole("button", { name: `Mở danh sách ${L.warehouse}` }));
    await user.click(await screen.findByRole("option", { name: "Kho HCM" }));
    await user.click(screen.getByRole("button", { name: `Bỏ chọn ${L.warehouse}` }));
    expect(await screen.findByText(M.warehouseOrBand)).toBeVisible();
  });
  it.each(["ROAD", "NO_ORIGIN", "NO_DESTINATION", "UNAVAILABLE"] as const)(
    "giải thích %s bằng tiếng Việt",
    (distanceStatus) => {
      mockApi("SALES_STAFF", {});
      renderScreen(
        <EstimateResult
          estimate={{
            policyId: "p1",
            distanceStatus,
            distanceKm: null,
            policyVersionNo: null,
            bandCode: null,
            bandChosenByHand: false,
            minimumFee: null,
            roundingStep: null,
            batches: [],
            total: null,
          }}
        />,
        "SALES_STAFF",
      );
      expect(screen.getByText(L.statuses[distanceStatus])).toBeInTheDocument();
    },
  );
});
it("bands: bắt đầu 0 do dựng nối tiếp; tăng dần, chỉ mốc cuối mở, mã duy nhất, phụ phí chỉ cuối", () => {
  const body = {
    versionNo: policy.versionNo,
    minimumFee: policy.minimumFee,
    roundingStep: policy.roundingStep,
    note: "Đổi phí",
    bands: policy.bands.map(({ code, toKm, dropFee, pricePerM3, pricePerExtraKm }) => ({
      code,
      toKm,
      dropFee,
      pricePerM3,
      pricePerExtraKm,
    })),
  };
  expect(policyInput.safeParse(body).success).toBe(true);
  for (const bands of [
    [{ ...body.bands[0], toKm: 5 }, { ...body.bands[1], toKm: 4 }, body.bands[2]],
    [{ ...body.bands[0], toKm: null }, ...body.bands.slice(1)],
    [...body.bands.slice(0, 2), { ...body.bands[2], toKm: 30 }],
    [{ ...body.bands[0], pricePerExtraKm: 1 }, ...body.bands.slice(1)],
    [{ ...body.bands[0], code: "B" }, ...body.bands.slice(1)],
  ])
    expect(policyInput.safeParse({ ...body, bands }).success).toBe(false);
  expect(policyInput.safeParse({ ...body, note: " " }).success).toBe(false);
  expect(policyInput.safeParse({ ...body, roundingStep: 0 }).success).toBe(false);
  expect(M.bands).toContain("2000");
});
