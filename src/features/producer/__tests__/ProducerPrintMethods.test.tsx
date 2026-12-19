/**
 * Cách in đơn vị sản xuất làm được (FE-02 §B10, FE-01 luật 18): chỉ gửi `printMethods[]` (không kèm `printMethodIds`),
 * số trống = theo cách in, số đang áp dụng hiện mờ, cách in đã tắt có nhãn.
 */

import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { PRODUCER_PERMISSIONS, PRODUCTION_LABELS } from "@/constants";
import { mockProductionApi, renderProductionScreen } from "@/test/production-screen";
import { clickRowAction } from "@/test/ui-actions";

import { producerBodyOf, producerFormValuesOf } from "../api";
import { ProducerList } from "../components/ProducerList";
import { producerDto } from "../schemas";

import type { PermissionCode } from "@/lib/auth";

const L = PRODUCTION_LABELS.producer;
const P = PRODUCER_PERMISSIONS;
const COORDINATOR = [
  P.viewPage,
  P.read,
  P.create,
  P.update,
  "product-print-methods:READ",
] as PermissionCode[];

const producer = {
  id: "p-1",
  code: "IN-MINHPHAT",
  name: "In Minh Phát",
  address: "KCN Tân Bình, TP.HCM",
  latitude: 10.8,
  longitude: 106.65,
  email: "don@minhphat.vn",
  channel: "EMAIL",
  standardLeadDays: 14,
  status: "ACTIVE",
  version: 4,
  printMethods: [
    {
      id: "m-screen",
      code: "SCREEN",
      name: "In lụa",
      status: "ACTIVE",
      minOrderQuantity: 2000,
      effectiveMinOrderQuantity: 2000,
      effectiveLeadTimeDays: 5,
    },
    { id: "m-old", code: "OLD", name: "In cũ", status: "INACTIVE" },
  ],
};
const CHOICES = [
  { id: "m-screen", code: "SCREEN", name: "In lụa", minOrderQuantity: 1000, leadTimeDays: 5 },
  { id: "m-flexo", code: "FLEXO", name: "In flexo", minOrderQuantity: 5000, leadTimeDays: 7 },
];
const page = (items: unknown[]) => ({
  items,
  page: 0,
  size: 15,
  totalElements: items.length,
  totalPages: 1,
  hasNext: false,
  hasPrevious: false,
});

afterEach(() => vi.restoreAllMocks());

describe("producerBodyOf — printMethods", () => {
  it("số trống → null (theo cách in); số có → số", () => {
    const values = producerFormValuesOf(producerDto.parse(producer));
    const body = producerBodyOf(
      { ...values, printMethods: [{ id: "m-screen", minOrderQuantity: "", leadTimeDays: "6" }] },
      producerDto.parse(producer),
    );
    expect(body.printMethods).toEqual([
      { id: "m-screen", minOrderQuantity: null, leadTimeDays: 6 },
    ]);
    expect(body).not.toHaveProperty("printMethodIds");
  });
});

async function openEdit(
  put = vi.fn((_: unknown, body: unknown) => ({ ...producer, ...(body as object) })),
) {
  const user = userEvent.setup();
  const spies = mockProductionApi(COORDINATOR, {
    get: { "/producers": () => page([producer]), "/print-methods": () => CHOICES },
    put: { "/producers/p-1": put },
  });
  renderProductionScreen(<ProducerList />);
  await clickRowAction(
    user,
    L.form.editTitle,
    (await screen.findByText("IN-MINHPHAT")).closest("tr") as HTMLElement,
  );
  const dialog = await screen.findByRole("dialog");
  return { user, dialog, ...spies };
}

describe("Form đơn vị sản xuất — cách in làm được", () => {
  it("hiện số đang áp dụng; cách in đã tắt có nhãn; thêm flexo → PUT chỉ gửi printMethods", async () => {
    const { user, dialog, put } = await openEdit();
    expect(within(dialog).getByText("In lụa")).toBeInTheDocument();
    expect(within(dialog).getByText("Đang áp dụng: 2.000")).toBeInTheDocument();
    expect(within(dialog).getByText("Đang áp dụng: 5")).toBeInTheDocument();
    expect(within(dialog).getByText("Đã tắt")).toBeInTheDocument();
    await user.click(await within(dialog).findByRole("combobox", { name: "Thêm cách in" }));
    await user.click(await screen.findByRole("option", { name: "In flexo · FLEXO" }));
    await user.click(within(dialog).getByRole("button", { name: L.form.submitEdit }));
    await waitFor(() => expect(put).toHaveBeenCalled());
    const [, body] = put.mock.calls[0] ?? [];
    expect((body as { printMethods: unknown[] }).printMethods).toEqual([
      { id: "m-screen", minOrderQuantity: 2000, leadTimeDays: null },
      { id: "m-old", minOrderQuantity: null, leadTimeDays: null },
      { id: "m-flexo", minOrderQuantity: null, leadTimeDays: null },
    ]);
    expect(body).not.toHaveProperty("printMethodIds");
  });

  it("bỏ hết cách in → gửi [] và nói rõ 'nhận mọi cách in'", async () => {
    const { user, dialog, put } = await openEdit();
    await user.click(within(dialog).getByRole("button", { name: "Bỏ In lụa" }));
    await user.click(within(dialog).getByRole("button", { name: "Bỏ In cũ" }));
    expect(within(dialog).getByText(/đơn vị nhận mọi cách in/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: L.form.submitEdit }));
    await waitFor(() => expect(put).toHaveBeenCalled());
    expect((put.mock.calls[0]?.[1] as { printMethods: unknown[] }).printMethods).toEqual([]);
  });

  it("ngày làm 366 → lỗi tại ô, không lưu được", async () => {
    const { user, dialog } = await openEdit();
    const lead = within(dialog).getAllByLabelText("Ngày làm")[0] as HTMLElement;
    await user.type(lead, "366");
    expect(await within(dialog).findByText("Số nguyên từ 1 đến 365")).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: L.form.submitEdit })).toBeDisabled();
  });
});
