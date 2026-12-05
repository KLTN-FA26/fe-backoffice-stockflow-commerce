import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { UI_LABELS } from "@/constants";
import { PRICING_MESSAGES } from "@/constants/labels-pricing-settings";

import { ApiError } from "@/lib/api/error";
import { renderWithProviders } from "@/test/render";

import { toast } from "@/components/shared/Toast";

import { WarehouseAddressDialog } from "./WarehouseAddressDialog";

import type { Warehouse, WarehouseAddressBody } from "@/features/warehouse-map/types";

/** Gộp địa chỉ kho 05/12: "Đặt địa chỉ" một lần cho kho chưa có toạ độ (`POST /warehouses/{id}/address`). */

type Handlers = { onSuccess: () => void; onError: (e: unknown) => void };
const mutate =
  vi.fn<(input: { warehouseId: string; body: WarehouseAddressBody }, h: Handlers) => void>();
vi.mock("@/features/warehouse-map/mutations", () => ({
  useSetWarehouseAddress: () => ({ mutate, isPending: false }),
}));

vi.mock("@/lib/references/address-suggestions", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/references/address-suggestions")>()),
  useAddressSuggestions: (text: string, typing: boolean) => ({
    data: typing && text ? [{ placeId: "goong-1", description: "VSIP II-A, Tân Uyên" }] : [],
  }),
  fetchAddressPlace: () => Promise.resolve({ lat: 11.1, lng: 106.7 }),
}));

const L = UI_LABELS.warehouseMap;
const FIELD = new RegExp(L.field.address);
const WAREHOUSE: Warehouse = {
  id: "wh-bdg",
  prefix: "BDG",
  name: "Kho Bình Dương",
  address: "Số 8 Đường số 6, KCN Sóng Thần 1",
  latitude: null,
  longitude: null,
  geoSource: null,
  mapUnit: "M",
  mapWidth: 60,
  mapHeight: 40,
  status: "ACTIVE",
  version: 4,
};

async function pickAndSave() {
  const field = screen.getByRole("combobox", { name: FIELD });
  await userEvent.clear(field);
  await userEvent.type(field, "VSIP");
  await userEvent.click(await screen.findByRole("option", { name: "VSIP II-A, Tân Uyên" }));
  await waitFor(() => expect(screen.getByText(/Đã xác định vị trí/)).toBeInTheDocument());
  await userEvent.click(screen.getByRole("button", { name: L.form.addressConfirm }));
  expect(await screen.findByText(L.form.addressConfirmDescription)).toBeVisible();
  expect(mutate).not.toHaveBeenCalled();
  const confirm = screen.getAllByRole("button", { name: L.form.addressConfirm }).at(-1);
  if (!confirm) throw new Error("Missing confirm button");
  await userEvent.click(confirm);
  await waitFor(() => expect(mutate).toHaveBeenCalledTimes(1));
}

beforeEach(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  Element.prototype.scrollIntoView ??= () => {};
  mutate.mockReset();
});

describe("đặt địa chỉ kho một lần", () => {
  it("chưa chọn gợi ý → lỗi tại ô, con trỏ về ô, chưa gửi", async () => {
    renderWithProviders(<WarehouseAddressDialog warehouse={WAREHOUSE} onClose={() => {}} />);
    expect(screen.getByRole("dialog", { name: L.setAddressOf("BDG") })).toBeVisible();
    await userEvent.click(screen.getByRole("button", { name: L.form.addressConfirm }));
    expect(await screen.findByText(PRICING_MESSAGES.point)).toBeVisible();
    await waitFor(() => expect(screen.getByRole("combobox", { name: FIELD })).toHaveFocus());
    expect(mutate).not.toHaveBeenCalled();
  }, 20_000);

  it("chọn gợi ý → hỏi lại, gửi chữ Goong + toạ độ + version, xong thì đóng", async () => {
    const onClose = vi.fn();
    renderWithProviders(<WarehouseAddressDialog warehouse={WAREHOUSE} onClose={onClose} />);
    await pickAndSave();
    expect(mutate.mock.calls[0]?.[0]).toEqual({
      warehouseId: "wh-bdg",
      body: {
        address: "VSIP II-A, Tân Uyên",
        latitude: 11.1,
        longitude: 106.7,
        geoSource: "GOONG",
        version: 4,
      },
    });
    mutate.mock.calls[0]?.[1].onSuccess();
    expect(onClose).toHaveBeenCalled();
  }, 20_000);

  it("người khác vừa đặt (409 WAREHOUSE_ADDRESS_LOCKED) → báo ngắn, đóng", async () => {
    const warning = vi.spyOn(toast, "warning").mockImplementation(() => "");
    const onClose = vi.fn();
    renderWithProviders(<WarehouseAddressDialog warehouse={WAREHOUSE} onClose={onClose} />);
    await pickAndSave();
    mutate.mock.calls[0]?.[1].onError(
      new ApiError(409, "WAREHOUSE_ADDRESS_LOCKED", "The warehouse address is set"),
    );
    expect(warning).toHaveBeenCalledWith("Địa chỉ kho đã đặt và không đổi được");
    expect(onClose).toHaveBeenCalled();
    warning.mockRestore();
  }, 20_000);
});
