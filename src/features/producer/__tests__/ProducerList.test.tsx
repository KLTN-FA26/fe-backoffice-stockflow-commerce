import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { PRODUCER_PERMISSIONS, PRODUCTION_LABELS } from "@/constants";
import { mockProductionApi, renderProductionScreen } from "@/test/production-screen";
import { clickRowAction } from "@/test/ui-actions";

import { ProducerList } from "../components/ProducerList";

import type { PermissionCode } from "@/lib/auth";

const PICKED = "36 Đường Trần Duy Hưng, Yên Hòa, Hà Nội";

/** Gợi ý Goong thay API thật (mẫu form kho): một gợi ý, chọn xong ra toạ độ. */
vi.mock("@/lib/references/address-suggestions", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/references/address-suggestions")>()),
  useAddressSuggestions: (text: string, typing: boolean) => ({
    data: typing && text ? [{ placeId: "goong-1", description: PICKED }] : [],
  }),
  fetchAddressPlace: () => Promise.resolve({ lat: 21.011, lng: 105.8 }),
}));

const L = PRODUCTION_LABELS.producer;
const P = PRODUCER_PERMISSIONS;
const COORDINATOR = [P.viewPage, P.read, P.create, P.update] as PermissionCode[];
const SALES_MANAGER = [P.viewPage, P.read] as PermissionCode[];

const producer = {
  id: "p-1",
  code: "IN-MINHPHAT",
  name: "In Minh Phát",
  address: "KCN Tân Bình, TP.HCM",
  latitude: 10.8,
  longitude: 106.65,
  contactName: "Chị Lan",
  email: "don@minhphat.vn",
  channel: "EMAIL",
  standardLeadDays: 14,
  status: "ACTIVE",
  version: 4,
};
const page = (items: unknown[]) => ({
  items,
  page: 0,
  size: 15,
  totalElements: items.length,
  totalPages: items.length ? 1 : 0,
  hasNext: false,
  hasPrevious: false,
});

afterEach(() => vi.restoreAllMocks());

describe("ProducerList (docs 17 §4.3)", () => {
  it("Sales Manager chỉ xem: thấy bảng, nút tạo mới bị khoá, không có sửa", async () => {
    mockProductionApi(SALES_MANAGER, { get: { "/producers": () => page([producer]) } });
    renderProductionScreen(<ProducerList />);
    expect(await screen.findByText("IN-MINHPHAT")).toBeInTheDocument();
    expect(screen.getByText(L.days(14))).toBeInTheDocument();
    // Nút "Tạo mới" ở thanh breadcrumb (backoffice-erp-ui A1): vẫn hiện nhưng khoá
    expect(screen.getByRole("button", { name: L.createAria })).toBeDisabled();
    // Không được sửa: dòng không có menu "⋯" nên không có thao tác sửa
    expect(
      screen.queryByRole("button", { name: "Thao tác — IN-MINHPHAT" }),
    ).not.toBeInTheDocument();
  });

  it("Điều phối sản xuất ngừng dùng một đơn vị: PUT kèm version đã đọc, không gửi mã", async () => {
    const user = userEvent.setup();
    const { put } = mockProductionApi(COORDINATOR, {
      get: { "/producers": () => page([producer]) },
      put: { "/producers/p-1": (_, body) => ({ ...producer, ...(body as object), version: 5 }) },
    });
    renderProductionScreen(<ProducerList />);
    await clickRowAction(
      user,
      L.form.editTitle,
      (await screen.findByText("IN-MINHPHAT")).closest("tr") as HTMLElement,
    );
    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("radio", { name: "Ngừng dùng" }));
    await user.click(within(dialog).getByRole("button", { name: L.form.submitEdit }));
    await waitFor(() => expect(put).toHaveBeenCalled());
    const [, body] = put.mock.calls[0] ?? [];
    // Không đụng địa chỉ: gửi lại địa chỉ và toạ độ đã lưu
    expect(body).toMatchObject({
      status: "INACTIVE",
      version: 4,
      name: "In Minh Phát",
      address: "KCN Tân Bình, TP.HCM",
      latitude: 10.8,
      longitude: 106.65,
    });
    expect(body).not.toHaveProperty("code");
  });

  it("kênh Email chưa có email → không thêm được; nhập email thì thêm được", async () => {
    const user = userEvent.setup();
    const { post } = mockProductionApi(COORDINATOR, {
      get: { "/producers": () => page([]) },
      post: { "/producers": (_, body) => ({ ...producer, ...(body as object), id: "p-9" }) },
    });
    renderProductionScreen(<ProducerList />);
    await user.click(await screen.findByRole("button", { name: L.createAria }));
    const dialog = await screen.findByRole("dialog");
    await user.type(within(dialog).getByLabelText(new RegExp(`^${L.form.code}`)), "IN-B");
    await user.type(within(dialog).getByLabelText(new RegExp(`^${L.form.name}`)), "In B");
    const submit = within(dialog).getByRole("button", { name: L.form.submitCreate });
    await waitFor(() => expect(submit).toBeDisabled());
    await user.type(within(dialog).getByLabelText(new RegExp(`^${L.form.email}`)), "don@b.vn");
    // HOP-DONG-API 18/12 §9: địa chỉ bắt buộc, và phải chọn từ gợi ý (gõ tay chưa có toạ độ)
    await waitFor(() => expect(submit).toBeDisabled());
    const address = within(dialog).getByRole("combobox", { name: L.form.address });
    await user.type(address, "Trần");
    await waitFor(() => expect(submit).toBeDisabled());
    await user.click(await screen.findByRole("option", { name: PICKED }));
    await waitFor(() => expect(submit).toBeEnabled());
    await user.click(submit);
    await waitFor(() => expect(post).toHaveBeenCalled());
    expect(post.mock.calls[0]?.[1]).toMatchObject({
      address: PICKED,
      latitude: 21.011,
      longitude: 105.8,
    });
  });

  it("đơn vị lưu trước chưa có toạ độ: sửa phải chọn lại địa chỉ mới lưu được", async () => {
    const user = userEvent.setup();
    const { latitude: _lat, longitude: _lng, ...old } = producer;
    mockProductionApi(COORDINATOR, { get: { "/producers": () => page([old]) } });
    renderProductionScreen(<ProducerList />);
    await clickRowAction(
      user,
      L.form.editTitle,
      (await screen.findByText("IN-MINHPHAT")).closest("tr") as HTMLElement,
    );
    const dialog = await screen.findByRole("dialog");
    const submit = within(dialog).getByRole("button", { name: L.form.submitEdit });
    expect(await within(dialog).findByText(L.validation.addressPick)).toBeInTheDocument();
    expect(submit).toBeDisabled();
    const address = within(dialog).getByRole("combobox", { name: L.form.address });
    await user.clear(address);
    await user.type(address, "Trần");
    await user.click(await screen.findByRole("option", { name: PICKED }));
    await waitFor(() => expect(submit).toBeEnabled());
  });

  it("địa chỉ hiện dưới tên; đơn vị lưu trước chưa có địa chỉ thì nói rõ", async () => {
    const { address: _address, ...old } = producer;
    mockProductionApi(SALES_MANAGER, {
      get: { "/producers": () => page([producer, { ...old, id: "p-2", code: "IN-CU" }]) },
    });
    renderProductionScreen(<ProducerList />);
    expect(await screen.findByText("KCN Tân Bình, TP.HCM")).toBeInTheDocument();
    expect(screen.getByText(L.noAddress)).toBeInTheDocument();
  });

  it("lọc trạng thái trên header gửi status cho BE, có chip và cột thao tác", async () => {
    const user = userEvent.setup();
    const { get } = mockProductionApi(COORDINATOR, {
      get: { "/producers": () => page([producer]) },
    });
    renderProductionScreen(<ProducerList />);
    await screen.findByText("IN-MINHPHAT");
    expect(screen.getByRole("columnheader", { name: L.column.actions })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: `Lọc ${L.column.status}` }));
    await user.click(await screen.findByRole("option", { name: "Ngừng dùng" }));
    await waitFor(() =>
      expect(get.mock.calls.filter(([url]) => url === "/producers").at(-1)?.[1]).toMatchObject({
        params: { status: "INACTIVE" },
      }),
    );
    const clear = await screen.findByRole("button", { name: `Xoá ${L.statusFilter}` });
    expect(clear.parentElement).toHaveTextContent(`${L.statusFilter}Ngừng dùng`);
  });
});
