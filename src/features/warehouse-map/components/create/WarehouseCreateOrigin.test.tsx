import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { TOAST_MESSAGES, UI_LABELS } from "@/constants";
import { PRICING_LABELS, PRICING_MESSAGES } from "@/constants/labels-pricing-settings";
import { FREIGHT_BUDGET_SETTING_PERMISSIONS } from "@/constants/permissions";

import { ApiError } from "@/lib/api/error";

import { toast } from "@/components/shared/Toast";

import { WarehouseCreateDialog } from "./WarehouseCreateDialog";
import { renderWithProviders } from "@/test/render";

import type { WarehouseOriginBody } from "@/features/warehouse-map/warehouse-origin";

/** Hợp đồng Goong 04/12: tạo kho (API cũ) xong gọi ngay đặt điểm kho với điểm đã chọn. */

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

type CreateHandlers = { onSuccess: (w: { id: string; prefix: string }) => void };
const create = vi.fn<(body: unknown, handlers: CreateHandlers) => void>();
vi.mock("@/features/warehouse-map/mutations", () => ({
  useCreateWarehouse: () => ({ mutate: create, isPending: false }),
}));

type OriginHandlers = { onError: (e: unknown) => void; onSettled: () => void };
const setOrigin =
  vi.fn<(input: { warehouseId: string; body: WarehouseOriginBody }, h: OriginHandlers) => void>();
vi.mock("@/features/warehouse-map/warehouse-origin", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/features/warehouse-map/warehouse-origin")>()),
  useSetWarehouseOrigin: () => ({ mutate: setOrigin, isPending: false }),
}));

const granted = { value: true };
vi.mock("@/lib/auth", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/auth")>()),
  useCan: (code: string) =>
    code === FREIGHT_BUDGET_SETTING_PERMISSIONS.update ? granted.value : true,
}));

vi.mock("@/lib/references/address-suggestions", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/references/address-suggestions")>()),
  useAddressSuggestions: (text: string, typing: boolean) => ({
    data: typing && text ? [{ placeId: "goong-1", description: "Lô CN2, KCN Bắc Thăng Long" }] : [],
  }),
  fetchAddressPlace: () => Promise.resolve({ lat: 21.1, lng: 105.8 }),
}));

vi.mock("@/lib/references/vn-divisions", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/references/vn-divisions")>()),
  useVnProvinces: () => ({
    data: [{ code: 1, name: "Thành phố Hà Nội", codename: "ha_noi" }],
    isPending: false,
    isError: false,
  }),
  useVnWards: (code: number | null) => ({
    data:
      code === 1 ? [{ code: 4, name: "Phường Ba Đình", codename: "phuong_ba_dinh" }] : undefined,
    isPending: code === null,
    isError: false,
  }),
}));

const L = UI_LABELS.warehouseMap;
const FILL_TIMEOUT = 20_000;
const ADDRESS = "Lô CN2, KCN Bắc Thăng Long, Phường Ba Đình, Thành phố Hà Nội";

async function pick(label: RegExp, search: string, option: string) {
  await userEvent.type(screen.getByRole("combobox", { name: label }), search);
  await userEvent.click(await screen.findByRole("option", { name: option }));
}

async function fillWarehouse() {
  await userEvent.type(screen.getByLabelText(/^Prefix mã vị trí/), "hn");
  await userEvent.type(screen.getByLabelText(/Tên kho/), "Kho Hà Nội");
  await pick(/Tỉnh \/ thành phố/, "ha noi", "Thành phố Hà Nội");
  await pick(/Phường \/ xã/, "ba dinh", "Phường Ba Đình");
  await userEvent.type(screen.getByLabelText(/Số nhà, tên đường/), "Lô CN2, KCN Bắc Thăng Long");
  await userEvent.type(screen.getByLabelText(/Chiều rộng/), "60");
  await userEvent.type(screen.getByLabelText(/Chiều dài/), "40");
}

async function pickPoint() {
  await pick(new RegExp(L.field.point), "Lô", "Lô CN2, KCN Bắc Thăng Long");
}

/** Có điểm → hộp "Lưu điểm kho?" phải xác nhận rồi mới tạo kho (điểm đặt một lần). */
async function submitAndCreate(withPoint = true) {
  await userEvent.click(screen.getByRole("button", { name: L.form.submit }));
  if (withPoint) {
    expect(await screen.findByText(PRICING_LABELS.originConfirmDescription)).toBeVisible();
    expect(create).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: PRICING_LABELS.originConfirm }));
  }
  await waitFor(() => expect(create).toHaveBeenCalledTimes(1));
  create.mock.calls[0]?.[1].onSuccess({ id: "wh-new", prefix: "HN" });
}

beforeEach(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  Element.prototype.scrollIntoView ??= () => {};
  granted.value = true;
  push.mockReset();
  create.mockReset();
  setOrigin.mockReset();
});

describe("tạo kho + điểm kho", () => {
  it("chỉ đổi điểm kho → Huỷ hỏi trước; Quay lại giữ điểm", async () => {
    const onClose = vi.fn();
    renderWithProviders(<WarehouseCreateDialog onClose={onClose} />);
    await pickPoint();
    await userEvent.click(screen.getByRole("button", { name: L.form.cancel }));
    expect(await screen.findByRole("dialog", { name: L.form.discardTitle })).toBeVisible();
    expect(onClose).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Quay lại" }));
    expect(screen.getByRole("combobox", { name: new RegExp(L.field.point) })).toHaveValue(
      "Lô CN2, KCN Bắc Thăng Long",
    );
    expect(screen.getByText(/Đã xác định vị trí/)).toBeVisible();
    expect(create).not.toHaveBeenCalled();
  });

  it("chỉ gõ địa chỉ điểm → Esc hỏi trước khi bỏ", async () => {
    const onClose = vi.fn();
    renderWithProviders(<WarehouseCreateDialog onClose={onClose} />);
    await userEvent.type(screen.getByRole("combobox", { name: new RegExp(L.field.point) }), "x");
    // Esc đầu đóng gợi ý; Esc tiếp yêu cầu đóng form.
    await userEvent.keyboard("{Escape}{Escape}");
    expect(await screen.findByRole("dialog", { name: L.form.discardTitle })).toBeVisible();
    expect(onClose).not.toHaveBeenCalled();
  });

  it(
    "chọn điểm → tạo kho xong gọi ngay đặt điểm kho rồi mở bản đồ kho",
    async () => {
      renderWithProviders(<WarehouseCreateDialog onClose={() => {}} />);
      await fillWarehouse();
      await pickPoint();
      await waitFor(() => expect(screen.getByText(/Đã xác định vị trí/)).toBeInTheDocument());
      await submitAndCreate();
      expect(setOrigin).toHaveBeenCalledTimes(1);
      expect(setOrigin.mock.calls[0]?.[0]).toEqual({
        warehouseId: "wh-new",
        body: {
          version: null,
          address: "Lô CN2, KCN Bắc Thăng Long",
          latitude: 21.1,
          longitude: 105.8,
          geoSource: "GOONG",
        },
      });
      expect(push).not.toHaveBeenCalled();
      setOrigin.mock.calls[0]?.[1].onSettled();
      expect(push).toHaveBeenCalledWith("/admin/warehouse-map/HN");
    },
    FILL_TIMEOUT,
  );

  it(
    "đặt điểm lỗi → kho vẫn tạo, báo ngắn, vẫn mở bản đồ kho",
    async () => {
      const warning = vi.spyOn(toast, "warning").mockImplementation(() => "");
      const onClose = vi.fn();
      renderWithProviders(<WarehouseCreateDialog onClose={onClose} />);
      await fillWarehouse();
      await pickPoint();
      await waitFor(() => expect(screen.getByText(/Đã xác định vị trí/)).toBeInTheDocument());
      await submitAndCreate();
      const handlers = setOrigin.mock.calls[0]?.[1];
      handlers?.onError(new ApiError(400, "VALIDATION_FAILED", "Toạ độ nằm ngoài Việt Nam"));
      handlers?.onSettled();
      // BE 400 → lý do BE gửi đi kèm câu ngắn
      expect(warning).toHaveBeenCalledWith(
        TOAST_MESSAGES.warehouseMap.originNotSaved,
        "Toạ độ nằm ngoài Việt Nam",
      );
      expect(onClose).toHaveBeenCalled();
      expect(push).toHaveBeenCalledWith("/admin/warehouse-map/HN");
      warning.mockRestore();
    },
    FILL_TIMEOUT,
  );

  it(
    "không chọn điểm → chỉ tạo kho, không gọi đặt điểm",
    async () => {
      renderWithProviders(<WarehouseCreateDialog onClose={() => {}} />);
      await fillWarehouse();
      await submitAndCreate(false);
      expect(create.mock.calls[0]?.[0]).toMatchObject({ address: ADDRESS });
      expect(setOrigin).not.toHaveBeenCalled();
      expect(push).toHaveBeenCalledWith("/admin/warehouse-map/HN");
    },
    FILL_TIMEOUT,
  );

  it(
    "không có quyền đặt điểm → ẩn phần điểm kho, vẫn tạo kho được",
    async () => {
      granted.value = false;
      renderWithProviders(<WarehouseCreateDialog onClose={() => {}} />);
      expect(screen.queryByRole("combobox", { name: new RegExp(L.field.point) })).toBeNull();
      await fillWarehouse();
      await submitAndCreate(false);
      expect(setOrigin).not.toHaveBeenCalled();
      expect(push).toHaveBeenCalledWith("/admin/warehouse-map/HN");
    },
    FILL_TIMEOUT,
  );

  it(
    "gõ ô điểm mà chưa chọn gợi ý → lỗi tại ô điểm, chưa tạo kho; có hint 'Đặt một lần, không sửa'",
    async () => {
      renderWithProviders(<WarehouseCreateDialog onClose={() => {}} />);
      expect(screen.getByText(PRICING_LABELS.originDescription)).toBeVisible();
      await fillWarehouse();
      await userEvent.type(screen.getByRole("combobox", { name: new RegExp(L.field.point) }), "x");
      await userEvent.keyboard("{Escape}");
      await userEvent.click(screen.getByRole("button", { name: L.form.submit }));
      expect(await screen.findByText(PRICING_MESSAGES.point)).toBeVisible();
      expect(screen.getByRole("combobox", { name: new RegExp(L.field.point) })).toHaveFocus();
      expect(screen.queryByText(PRICING_LABELS.originConfirmTitle)).toBeNull();
      expect(create).not.toHaveBeenCalled();
    },
    FILL_TIMEOUT,
  );
});
