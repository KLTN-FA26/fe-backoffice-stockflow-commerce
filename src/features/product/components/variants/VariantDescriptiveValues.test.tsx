import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { installApi, pickOption, renderApp } from "../../product-test-utils";
import { VariantDescriptiveValues } from "./VariantDescriptiveValues";

const PRODUCT = "11111111-1111-4111-8111-111111111111";
const VARIANT = "22222222-2222-4222-8222-222222222222";
const VALUES_URL = `/products/${PRODUCT}/variants/${VARIANT}/descriptive-values`;

const attr = (
  attributeId: string,
  code: string,
  dataType: string,
  values: string[] = [],
  unit: string | null = null,
) => ({
  attributeId,
  code,
  name: `Tên ${code}`,
  dataType,
  unit,
  filterable: false,
  searchable: false,
  sortOrder: 0,
  active: true,
  version: 0,
  values: values.map((v, i) => ({
    valueId: `${code}-${v}`,
    code: v,
    label: `Nhãn ${v}`,
    valueNumber: null,
    hexColor: null,
    sortOrder: i,
    active: true,
    version: 0,
  })),
});
const dictionary = [
  attr("a-text", "MATERIAL", "TEXT"),
  attr("a-num", "WEIGHT", "NUMBER", [], "g"),
  attr("a-bool", "ORGANIC", "BOOLEAN"),
  attr("a-multi", "CERT", "MULTISELECT", ["ISO", "FSC"]),
];
/** Khai báo của sản phẩm kèm giá trị của quy cách (BE `GET …/descriptive-values`). */
const declared = (text: string | null = null) =>
  dictionary.map((a, sortOrder) => ({
    attributeId: a.attributeId,
    code: a.code,
    name: a.name,
    dataType: a.dataType,
    unit: a.unit,
    sortOrder,
    values: [],
    text: a.attributeId === "a-text" ? text : null,
    number: null,
    bool: null,
  }));

afterEach(() => vi.restoreAllMocks());

function setup(text: string | null = null) {
  return installApi({
    permissions: [],
    get: (url) => {
      if (url === VALUES_URL) return declared(text);
      if (url === "/attributes") {
        return {
          items: dictionary,
          page: 0,
          size: 200,
          totalElements: dictionary.length,
          totalPages: 1,
          hasNext: false,
          hasPrevious: false,
        };
      }
      return undefined;
    },
    put: (url) =>
      url === VALUES_URL
        ? declared("Cotton")
        : url === `/products/${PRODUCT}/descriptive-values`
          ? { variants: 3 }
          : undefined,
  });
}

const renderPanel = (canEdit = true) =>
  renderApp(
    <VariantDescriptiveValues productId={PRODUCT} variantId={VARIANT} canRead canEdit={canEdit} />,
  );

// Giá trị thuộc tính mô tả là của từng quy cách (kltn-docs 13 chốt lại 2026-12-04).
describe("VariantDescriptiveValues — GET|PUT /products/{id}/variants/{variantId}/descriptive-values", () => {
  it("hiện giá trị của quy cách, thuộc tính chưa có giá trị hiện —; thiếu quyền sửa thì không có nút", async () => {
    setup("Lanh");
    renderPanel(false);
    expect(await screen.findByText("Lanh")).toBeInTheDocument();
    expect(screen.getAllByText("—")).toHaveLength(3);
    expect(screen.queryByRole("button", { name: /Sửa thông số/ })).not.toBeInTheDocument();
  });

  it("mỗi loại có ô nhập đúng kiểu; ô để trống không gửi; lưu cho riêng quy cách này", async () => {
    const { put } = setup();
    const user = userEvent.setup();
    renderPanel();
    await user.click(await screen.findByRole("button", { name: /Sửa thông số/ }));
    const dialog = await screen.findByRole("dialog", { name: "Thông số của quy cách" });
    await user.type(await within(dialog).findByLabelText("Nội dung"), "  Cotton  ");
    await user.type(within(dialog).getByLabelText("Số"), "12.5");
    await pickOption(user, "Giá trị", "Không");
    await user.click(within(dialog).getByRole("button", { name: "Lưu thông số" }));

    await waitFor(() =>
      expect(put).toHaveBeenCalledWith(VALUES_URL, {
        values: [
          { attributeId: "a-text", text: "Cotton" },
          { attributeId: "a-num", number: 12.5 },
          { attributeId: "a-bool", bool: false },
        ],
      }),
    );
  });

  it("giá trị chưa hợp lệ chặn lưu và báo ngay dưới thuộc tính", async () => {
    setup();
    const user = userEvent.setup();
    renderPanel();
    await user.click(await screen.findByRole("button", { name: /Sửa thông số/ }));
    const dialog = await screen.findByRole("dialog", { name: "Thông số của quy cách" });
    await user.type(await within(dialog).findByLabelText("Số"), "abc");
    expect(
      within(dialog).getByText(/Nhập số \(tối đa 14 chữ số nguyên, 4 số lẻ\)/),
    ).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Lưu thông số" })).toBeDisabled();
  });

  it("tick Áp dụng cho mọi quy cách: gửi PUT /products/{id}/descriptive-values", async () => {
    const { put } = setup("Lanh");
    const user = userEvent.setup();
    renderPanel();
    await user.click(await screen.findByRole("button", { name: /Sửa thông số/ }));
    const dialog = await screen.findByRole("dialog", { name: "Thông số của quy cách" });
    await user.click(within(dialog).getByRole("checkbox", { name: /Áp dụng cho mọi quy cách/ }));
    await user.click(within(dialog).getByRole("button", { name: "Áp dụng cho mọi quy cách" }));
    await waitFor(() =>
      expect(put).toHaveBeenCalledWith(`/products/${PRODUCT}/descriptive-values`, {
        values: [{ attributeId: "a-text", text: "Lanh" }],
      }),
    );
  });
});
