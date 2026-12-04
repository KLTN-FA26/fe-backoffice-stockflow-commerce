import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { ADDRESS_SUGGESTION_PERMISSIONS } from "@/constants";
import {
  PRICING_ERRORS,
  PRICING_LABELS as L,
  PRICING_MESSAGES as M,
} from "@/constants/labels-pricing-settings";
import { PRICING_API as A } from "@/constants/pricing-settings";

import { ApiError } from "@/lib/api/error";
import { GoongMapKeyProvider } from "@/providers/goong-map-key";

import { toast } from "@/components/shared/Toast";

import { OriginDialog } from "../components/OriginDialog";
import { OriginsPanel } from "../components/OriginsPanel";
import { mockApi, renderScreen } from "@/test/api-screen";
import { fake } from "@/test/goong-js-fake";

vi.mock("@goongmaps/goong-js", () => import("@/test/goong-js-fake"));
vi.mock("@goongmaps/goong-js/dist/goong-js.css", () => ({}));

const NO_POINT = {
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

/** Điểm kho đặt một lần → hộp "Lưu điểm kho?" phải xác nhận. */
async function confirmSave(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole("button", { name: L.originConfirm }));
}

beforeEach(() => fake.reset());
afterEach(() => vi.restoreAllMocks());
it("chọn gợi ý Goong mới lưu được điểm kho; sửa chữ bỏ toạ độ", async () => {
  const user = userEvent.setup();
  const close = vi.fn();
  const row = {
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
  const { put } = mockApi(
    "SALES_MANAGER",
    {
      get: {
        "/geo/address-suggestions": () => [
          { placeId: "goong-1", description: "Điểm xuất kho HCM" },
        ],
        "/geo/address-suggestions/place": () => ({ lat: 10.8, lng: 106.7 }),
      },
      put: {
        [A.origin("w1")]: () => ({
          ...row,
          address: "Điểm xuất kho HCM",
          latitude: 10.8,
          longitude: 106.7,
          geoSource: "GOONG",
          version: 0,
        }),
      },
    },
    { extra: [ADDRESS_SUGGESTION_PERMISSIONS.read] },
  );
  renderScreen(<OriginDialog row={row} close={close} />, "SALES_MANAGER");
  const address = screen.getByRole("combobox", { name: L.address });
  await user.type(address, "Điểm");
  await user.click(await screen.findByRole("option", { name: /Điểm xuất kho HCM/ }));
  await waitFor(() => expect(screen.getByRole("button", { name: L.save })).toBeEnabled());
  await user.click(screen.getByRole("button", { name: L.save }));
  expect(await screen.findByText(L.originConfirmDescription)).toBeVisible();
  const confirmation = screen.getByRole("dialog", { name: L.originConfirmTitle });
  expect(within(confirmation).getByText(row.warehouseName)).toBeVisible();
  expect(within(confirmation).getByText("Điểm xuất kho HCM")).toBeVisible();
  expect(within(confirmation).getByText("10.8, 106.7")).toBeVisible();
  expect(put).not.toHaveBeenCalled();
  await confirmSave(user);
  await waitFor(() =>
    expect(put).toHaveBeenCalledWith(A.origin("w1"), {
      version: null,
      address: "Điểm xuất kho HCM",
      latitude: 10.8,
      longitude: 106.7,
      geoSource: "GOONG",
    }),
  );
  expect(close).toHaveBeenCalled();
  await user.type(address, " mới");
  await user.click(screen.getByRole("button", { name: L.save }));
  expect(await screen.findByText(M.point)).toBeVisible();
  expect(address).toHaveFocus();
  expect(put).toHaveBeenCalledTimes(1);
});

it("bấm Lưu khi chưa chọn điểm → lỗi tiếng Việt ở ô địa chỉ, con trỏ về ô đó", async () => {
  const user = userEvent.setup();
  const { put } = mockApi("SALES_MANAGER");
  renderScreen(<OriginDialog row={NO_POINT} close={vi.fn()} />, "SALES_MANAGER");
  expect(screen.getByRole("dialog", { name: L.setOriginOf("HCM") })).toBeVisible();
  await user.click(screen.getByRole("button", { name: L.save }));
  const address = screen.getByRole("combobox", { name: new RegExp(L.address) });
  expect(await screen.findByText(M.point)).toBeVisible();
  expect(address).toHaveFocus();
  expect(screen.queryByText(/Invalid input/)).toBeNull();
  expect(put).not.toHaveBeenCalled();
});

it("M2: kho chưa có điểm xuất phát có nút 'Đặt điểm kho' ngay cạnh cảnh báo, mở hộp sửa", async () => {
  const user = userEvent.setup();
  const row = {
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
  mockApi("SALES_MANAGER", { get: { [A.origins]: () => [row] } });
  renderScreen(<OriginsPanel canEdit />, "SALES_MANAGER");
  expect(await screen.findByText(L.noOrigin)).toBeVisible();
  await user.click(screen.getByRole("button", { name: L.setOriginOf("HCM") }));
  expect(await screen.findByRole("dialog")).toBeVisible();
});

it("pricing round 2 item 9: lịch sử đổi điểm xuất phát — kho, trước → sau, người đổi; lần đầu 'Chưa có'", async () => {
  const row = {
    warehouseId: "w1",
    warehouseCode: "HCM",
    warehouseName: "Kho HCM",
    address: "Điểm B",
    latitude: 10.9,
    longitude: 106.7,
    geoSource: "GOONG",
    version: 1,
    updatedAt: "2026-12-03T03:00:00Z",
    updatedByName: "Quản lý Sale",
  };
  mockApi("SALES_MANAGER", {
    get: {
      [A.origins]: () => [row],
      [A.originChanges]: () => [
        {
          warehouseId: "w1",
          addressBefore: "Điểm A",
          latitudeBefore: 10.8,
          longitudeBefore: 106.7,
          addressAfter: "Điểm B",
          latitudeAfter: 10.9,
          longitudeAfter: 106.7,
          changedBy: "u1",
          changedByName: "Quản lý Sale",
          changedAt: "2026-12-03T03:00:00Z",
        },
        {
          warehouseId: "w1",
          addressAfter: "Điểm A",
          latitudeAfter: 10.8,
          longitudeAfter: 106.7,
          changedByName: "Quản lý Sale",
          changedAt: "2026-12-02T03:00:00Z",
        },
      ],
    },
  });
  renderScreen(<OriginsPanel canEdit={false} />, "SALES_MANAGER");
  // The history is the second table, below the origins list.
  await screen.findAllByText("Điểm A");
  const table = screen.getAllByRole("table").at(-1);
  if (!table) throw new Error("history table");
  const rows = within(table).getAllByRole("row").slice(1);
  expect(rows).toHaveLength(2);
  expect(rows[0]).toHaveTextContent("HCM · Kho HCM");
  expect(rows[0]).toHaveTextContent("Điểm A");
  expect(rows[0]).toHaveTextContent("Điểm B");
  expect(rows[0]).toHaveTextContent("Quản lý Sale");
  expect(rows[1]).toHaveTextContent(L.originNone);
});

it("pricing round 2 item 9: chưa đổi lần nào → câu trống", async () => {
  mockApi("SALES_MANAGER", { get: { [A.origins]: () => [], [A.originChanges]: () => [] } });
  renderScreen(<OriginsPanel canEdit={false} />, "SALES_MANAGER");
  expect(await screen.findByText(L.originHistoryEmpty)).toBeVisible();
});

it("Goong 04/12: kho đã có điểm chỉ xem — không có 'Đặt điểm kho', không có menu sửa", async () => {
  const set = {
    ...NO_POINT,
    warehouseId: "w2",
    warehouseCode: "DNI",
    address: "KCN Nhơn Trạch",
    latitude: 10.765,
    longitude: 106.917,
    geoSource: "GOONG",
    version: 0,
  };
  mockApi("SALES_MANAGER", {
    get: { [A.origins]: () => [NO_POINT, set], [A.originChanges]: () => [] },
  });
  renderScreen(<OriginsPanel canEdit />, "SALES_MANAGER");
  expect(await screen.findByText("10.765, 106.917")).toBeVisible();
  expect(screen.getByRole("button", { name: L.setOriginOf("HCM") })).toBeVisible();
  expect(screen.queryByRole("button", { name: L.setOriginOf("DNI") })).toBeNull();
  expect(screen.queryByRole("button", { name: L.action })).toBeNull();
  expect(screen.queryByText(L.edit)).toBeNull();
});

it("Goong 04/12: 409 FREIGHT_ORIGIN_LOCKED → báo ngắn, đóng hộp, tải lại danh sách điểm", async () => {
  const user = userEvent.setup();
  const warning = vi.spyOn(toast, "warning").mockImplementation(() => "");
  const origins = vi.fn(() => [NO_POINT]);
  mockApi(
    "SALES_MANAGER",
    {
      get: {
        [A.origins]: origins,
        [A.originChanges]: () => [],
        "/geo/address-suggestions": () => [{ placeId: "goong-1", description: "Điểm kho HCM" }],
        "/geo/address-suggestions/place": () => ({ lat: 10.8, lng: 106.7 }),
      },
      put: {
        [A.origin("w1")]: () => {
          throw new ApiError(
            409,
            "FREIGHT_ORIGIN_LOCKED",
            "Warehouse departure point is already set",
          );
        },
      },
    },
    { extra: [ADDRESS_SUGGESTION_PERMISSIONS.read] },
  );
  renderScreen(<OriginsPanel canEdit />, "SALES_MANAGER");
  await user.click(await screen.findByRole("button", { name: L.setOriginOf("HCM") }));
  await user.type(screen.getByRole("combobox", { name: L.address }), "Điểm");
  await user.click(await screen.findByRole("option", { name: /Điểm kho HCM/ }));
  await waitFor(() => expect(screen.getByRole("button", { name: L.save })).toBeEnabled());
  await user.click(screen.getByRole("button", { name: L.save }));
  await confirmSave(user);
  await waitFor(() => expect(warning).toHaveBeenCalledWith(PRICING_ERRORS.FREIGHT_ORIGIN_LOCKED));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  await waitFor(() => expect(origins.mock.calls.length).toBeGreaterThan(1));
});

it("Goong 04/12: kéo / đặt ghim trên bản đồ → lưu với nguồn PIN", async () => {
  const user = userEvent.setup();
  const { put } = mockApi("SALES_MANAGER", {
    put: { [A.origin("w1")]: () => ({ ...NO_POINT, latitude: 10.9, longitude: 106.8 }) },
  });
  renderScreen(
    <GoongMapKeyProvider value="test-maptiles-key">
      <OriginDialog row={NO_POINT} close={vi.fn()} />
    </GoongMapKeyProvider>,
    "SALES_MANAGER",
  );
  await user.type(screen.getByRole("combobox", { name: L.address }), "Kho HCM");
  await waitFor(() => expect(fake.maps).toHaveLength(1));
  act(() => fake.maps[0]?.click(10.85, 106.75));
  await waitFor(() => expect(fake.markers).toHaveLength(1));
  act(() => fake.markers[0]?.drag(10.9, 106.8));
  await waitFor(() => expect(screen.getByRole("button", { name: L.save })).toBeEnabled());
  await user.click(screen.getByRole("button", { name: L.save }));
  const confirmation = await screen.findByRole("dialog", { name: L.originConfirmTitle });
  expect(within(confirmation).getByText("10.9, 106.8")).toBeVisible();
  await confirmSave(user);
  await waitFor(() =>
    expect(put).toHaveBeenCalledWith(A.origin("w1"), {
      version: null,
      address: "Kho HCM",
      latitude: 10.9,
      longitude: 106.8,
      geoSource: "PIN",
    }),
  );
});

it("không có key bản đồ → không có bản đồ, ô gợi ý vẫn dùng được", () => {
  mockApi("SALES_MANAGER");
  renderScreen(<OriginDialog row={NO_POINT} close={vi.fn()} />, "SALES_MANAGER");
  expect(screen.getByRole("combobox", { name: L.address })).toBeEnabled();
  expect(screen.queryByRole("region", { name: "Bản đồ" })).toBeNull();
});

it("Goong 04/12: hint 'Đặt một lần, không sửa'; Quay lại ở hộp xác nhận → không lưu", async () => {
  const user = userEvent.setup();
  const { put } = mockApi("SALES_MANAGER", {
    put: { [A.origin("w1")]: () => ({ ...NO_POINT, latitude: 10.9, longitude: 106.8 }) },
  });
  renderScreen(
    <GoongMapKeyProvider value="test-maptiles-key">
      <OriginDialog row={NO_POINT} close={vi.fn()} />
    </GoongMapKeyProvider>,
    "SALES_MANAGER",
  );
  expect(screen.getByText(L.originDescription)).toBeVisible();
  await user.type(screen.getByRole("combobox", { name: L.address }), "Kho HCM");
  await waitFor(() => expect(fake.maps).toHaveLength(1));
  act(() => fake.maps[0]?.click(10.85, 106.75));
  await user.click(screen.getByRole("button", { name: L.save }));
  expect(await screen.findByText(L.originConfirmTitle)).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Quay lại" }));
  await waitFor(() => expect(screen.queryByText(L.originConfirmTitle)).toBeNull());
  expect(put).not.toHaveBeenCalled();
});

it("Goong 04/12: ghim ngoài khung Việt Nam → lỗi tại ô, không hỏi lưu", async () => {
  const user = userEvent.setup();
  const { put } = mockApi("SALES_MANAGER");
  renderScreen(
    <GoongMapKeyProvider value="test-maptiles-key">
      <OriginDialog row={NO_POINT} close={vi.fn()} />
    </GoongMapKeyProvider>,
    "SALES_MANAGER",
  );
  await user.type(screen.getByRole("combobox", { name: L.address }), "Bangkok");
  await waitFor(() => expect(fake.maps).toHaveLength(1));
  act(() => fake.maps[0]?.click(13.75, 100.5));
  await user.click(screen.getByRole("button", { name: L.save }));
  expect(await screen.findByText(M.outside)).toBeVisible();
  expect(screen.queryByText(L.originConfirmTitle)).toBeNull();
  expect(put).not.toHaveBeenCalled();
});
