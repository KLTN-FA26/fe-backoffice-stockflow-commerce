import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { CUSTOMER_ID } from "../__fixtures__/quote-ds02";
import { ADDRESS_ID, WAREHOUSE_ID } from "../__fixtures__/quote-freight";
import { PROJECT_ID, pickProject } from "./project-picker";
import { renderCreate, saves, lastSave, pick } from "./quote-delivery-plan.test-support";

describe("Địa chỉ giao và kho dự kiến xuất (VC-7, VC-9)", () => {
  it("bấm ô tỉnh và kho mở danh sách mà không cần gõ", async () => {
    renderCreate();
    const user = userEvent.setup();
    await screen.findByText("Ly 12oz xanh");
    await pickProject(user);
    await user.click(screen.getByRole("combobox", { name: "Tỉnh / thành giao" }));
    await user.click(await screen.findByRole("option", { name: /Thành phố Hà Nội/ }));
    expect(screen.getByRole("combobox", { name: "Tỉnh / thành giao" })).toHaveValue(
      "Thành phố Hà Nội",
    );
    await user.click(screen.getByRole("combobox", { name: "Kho dự kiến xuất" }));
    await user.click(await screen.findByRole("option", { name: /Kho Hồ Chí Minh/ }));
    expect(screen.getByRole("combobox", { name: "Kho dự kiến xuất" })).toHaveValue(
      "Kho Hồ Chí Minh",
    );
  });
  it("chọn địa chỉ trong sổ → tỉnh lấy theo địa chỉ, ô tỉnh ẩn; chọn kho → body mang cả hai", async () => {
    const api = renderCreate();
    const user = userEvent.setup();
    await screen.findByText("Ly 12oz xanh");
    await pickProject(user);
    expect(screen.getByRole("combobox", { name: "Tỉnh / thành giao" })).toBeVisible();
    await user.click(screen.getByRole("combobox", { name: "Địa chỉ giao" }));
    await user.click(await screen.findByRole("option", { name: /Kho A/ }));
    expect(screen.getByRole("combobox", { name: "Địa chỉ giao" })).toHaveValue(
      "Kho A, 12 Nguyễn Huệ, Phường Bến Nghé, Thành phố Hồ Chí Minh",
    );
    expect(screen.queryByRole("combobox", { name: "Tỉnh / thành giao" })).toBeNull();
    await pick("Kho dự kiến xuất", /Kho Hồ Chí Minh/);
    await user.type(screen.getByLabelText(/Số thùng/), "60");
    // F3: a line needs its carton price before it saves.
    await user.type(screen.getByRole("textbox", { name: "Giá / thùng dòng 1" }), "1200000");
    await user.click(screen.getByRole("button", { name: "Lưu nháp" }));
    await waitFor(() => expect(saves(api)).toHaveLength(1));
    expect(lastSave(api)).toMatchObject({
      projectId: PROJECT_ID,
      deliveryAddressId: ADDRESS_ID,
      originWarehouseId: WAREHOUSE_ID,
      deliveryProvinceCode: "79",
      deliveryProvinceName: "Thành phố Hồ Chí Minh",
      plannedDeliveryBatches: 1,
    });
  });

  it("không có customer-addresses:CREATE → không có nút 'Thêm địa chỉ mới'", async () => {
    renderCreate();
    await screen.findByText("Ly 12oz xanh");
    expect(screen.queryByRole("button", { name: "Thêm địa chỉ mới" })).toBeNull();
  });

  it("thêm địa chỉ mới: gợi ý Goong điền phường / tỉnh và toạ độ, lưu vào sổ (SHIPPING, không mặc định) rồi chọn ngay", async () => {
    const api = renderCreate(["customer-addresses:CREATE", "address-suggestions:READ"]);
    const user = userEvent.setup();
    await screen.findByText("Ly 12oz xanh");
    await pickProject(user);
    await user.click(screen.getByRole("button", { name: "Thêm địa chỉ mới" }));
    const dialog = await screen.findByRole("dialog");
    // Realtime validation: nothing to save until the address is complete.
    expect(within(dialog).getByRole("button", { name: "Lưu và chọn" })).toBeDisabled();
    await user.type(within(dialog).getByLabelText(/^Người nhận/), "Chị Lan");
    await user.type(within(dialog).getByLabelText(/^Số điện thoại/), "0912345678");
    await user.type(within(dialog).getByRole("combobox", { name: "Số nhà, tên đường" }), "1 Lê");
    await user.click(await screen.findByRole("option", { name: /1 Lê Duẩn/ }));
    await waitFor(() =>
      expect(within(dialog).getByRole("combobox", { name: "Phường / xã" })).toHaveValue(
        "Phường Sài Gòn",
      ),
    );
    await user.click(within(dialog).getByRole("button", { name: "Lưu và chọn" }));
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith(`/customers/${CUSTOMER_ID}/addresses`, {
        type: "SHIPPING",
        recipientName: "Chị Lan",
        phone: "0912345678",
        // The ward and province matched into their fields are not repeated in the street.
        line1: "1 Lê Duẩn",
        wardCode: "26734",
        wardName: "Phường Sài Gòn",
        provinceCode: "79",
        provinceName: "Thành phố Hồ Chí Minh",
        countryCode: "VN",
        defaultAddress: false,
        latitude: 10.78,
        longitude: 106.7,
        geoSource: "GOONG",
      }),
    );
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    // Saving the address never submits the quote.
    expect(saves(api)).toHaveLength(0);
    expect(screen.getByRole("combobox", { name: "Địa chỉ giao" })).toHaveValue(
      "Chị Lan, 1 Lê Duẩn, Phường Sài Gòn, Thành phố Hồ Chí Minh",
    );
    // 18 BR-13: the new address has its point — no "not located" line under the picker.
    expect(screen.queryByText("Chưa xác định vị trí trên bản đồ")).toBeNull();
  });

  it("18 BR-13: mỗi lựa chọn ghi 'Chưa ghim' / 'Đã ghim'; chọn địa chỉ chưa ghim → báo chưa có vị trí, không có quyền sửa thì không có 'Ghim ngay'", async () => {
    renderCreate();
    const user = userEvent.setup();
    await screen.findByText("Ly 12oz xanh");
    await pickProject(user);
    await user.click(screen.getByRole("combobox", { name: "Địa chỉ giao" }));
    const option = await screen.findByRole("option", { name: /Kho A/ });
    expect(option).toHaveTextContent("Chưa ghim");
    await user.click(option);
    expect(await screen.findByText("Chưa xác định vị trí trên bản đồ")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Ghim ngay" })).toBeNull();
  });

  it("Ghim ngay: mở hộp sửa đúng địa chỉ đó, chọn gợi ý Goong → PUT giữ loại, mặc định, mã bưu chính, version và gửi toạ độ; địa chỉ vẫn được chọn", async () => {
    const api = renderCreate(["customer-addresses:UPDATE", "address-suggestions:READ"]);
    const user = userEvent.setup();
    await screen.findByText("Ly 12oz xanh");
    await pickProject(user);
    await user.click(screen.getByRole("combobox", { name: "Địa chỉ giao" }));
    await user.click(await screen.findByRole("option", { name: /Kho A/ }));
    await user.click(await screen.findByRole("button", { name: "Ghim ngay" }));
    const dialog = await screen.findByRole("dialog", { name: "Sửa địa chỉ giao" });
    expect(within(dialog).getByLabelText(/^Người nhận/)).toHaveValue("Kho A");
    const street = within(dialog).getByRole("combobox", { name: "Số nhà, tên đường" });
    await user.clear(street);
    await user.type(street, "1 Lê");
    await user.click(await screen.findByRole("option", { name: /1 Lê Duẩn/ }));
    await waitFor(() =>
      expect(within(dialog).getByRole("combobox", { name: "Phường / xã" })).toHaveValue(
        "Phường Sài Gòn",
      ),
    );
    await user.click(within(dialog).getByRole("button", { name: "Lưu và chọn" }));
    await waitFor(() =>
      expect(api.put).toHaveBeenCalledWith(`/customers/${CUSTOMER_ID}/addresses/${ADDRESS_ID}`, {
        type: "SHIPPING",
        recipientName: "Kho A",
        phone: "0900000000",
        line1: "1 Lê Duẩn",
        wardCode: "26734",
        wardName: "Phường Sài Gòn",
        provinceCode: "79",
        provinceName: "Thành phố Hồ Chí Minh",
        countryCode: "VN",
        postalCode: "700000",
        defaultAddress: true,
        version: 3,
        latitude: 10.78,
        longitude: 106.7,
        geoSource: "GOONG",
      }),
    );
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(api.post).not.toHaveBeenCalledWith(
      `/customers/${CUSTOMER_ID}/addresses`,
      expect.anything(),
    );
    expect(screen.queryByText("Chưa xác định vị trí trên bản đồ")).toBeNull();
  });
});
