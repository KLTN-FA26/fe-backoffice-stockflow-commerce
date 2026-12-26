/**
 * "Người liên hệ" (HOP-DONG-API-B §B2): danh sách, thêm / sửa / đặt chính / xoá, kiểm tra trước khi gửi, giới hạn 20, lỗi
 * của BE, và quyền (đọc `customer-customers:READ`, ghi `customer-customers:UPDATE`).
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { apiError, mockApi, renderScreen } from "@/test/api-screen";

import { ContactsSection } from "../components/detail/ContactsSection";

afterEach(() => vi.restoreAllMocks());

const URL = "/customers/c-1/contacts";
const contact = (n: number, extra: Record<string, unknown> = {}) => ({
  contactId: `k-${n}`,
  customerId: "c-1",
  fullName: `Người ${n}`,
  jobTitle: null,
  phone: "0901234567",
  email: null,
  note: null,
  primary: false,
  version: 0,
  ...extra,
});
const PRIMARY = contact(1, {
  fullName: "Nguyễn Văn An",
  primary: true,
  jobTitle: "Trưởng phòng mua",
});
const OTHER = contact(2, { fullName: "Trần Thị Bình", email: "binh@cty.vn", phone: null });

function render(role: "SALES_STAFF" | "ACCOUNTANT" = "SALES_STAFF") {
  renderScreen(
    <ContactsSection customerId="c-1" canRead canUpdate={role === "SALES_STAFF"} />,
    role,
  );
}

const menuOf = (name: string) => screen.findByRole("button", { name: `Thao tác với ${name}` });

describe("ContactsSection", () => {
  it("lists the contacts with the primary marked; no add button without UPDATE", async () => {
    mockApi("ACCOUNTANT", { get: { [URL]: () => [PRIMARY, OTHER] } });
    render("ACCOUNTANT");
    const row = (await screen.findByText("Nguyễn Văn An")).closest("tr");
    expect(row && within(row).getByText("Liên hệ chính")).toBeTruthy();
    expect(screen.getByText("binh@cty.vn")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Thêm liên hệ/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /Thao tác với/ })).toBeNull();
  });

  it("shows the empty state", async () => {
    mockApi("SALES_STAFF", { get: { [URL]: () => [] } });
    render();
    expect(await screen.findByText("Chưa có người liên hệ")).toBeInTheDocument();
  });

  it("checks the form before sending: name, phone or e-mail, e-mail shape", async () => {
    const api = mockApi("SALES_STAFF", { get: { [URL]: () => [PRIMARY] }, post: {} });
    render();
    await userEvent.click(await screen.findByRole("button", { name: /Thêm liên hệ/ }));
    await userEvent.click(screen.getByRole("button", { name: "Lưu" }));
    expect(await screen.findByText("Nhập họ tên")).toBeInTheDocument();
    expect(screen.getByText("Nhập điện thoại hoặc email")).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText(/Họ tên/), "Lê Văn Cường");
    await userEvent.type(screen.getByLabelText("Email"), "sai-email");
    await userEvent.click(screen.getByRole("button", { name: "Lưu" }));
    expect(await screen.findByText("Email không hợp lệ")).toBeInTheDocument();
    expect(api.post).not.toHaveBeenCalled();
  });

  it("adds a contact; blank fields go as null", async () => {
    const api = mockApi("SALES_STAFF", {
      get: { [URL]: () => [PRIMARY] },
      post: { [URL]: () => contact(3, { fullName: "Lê Văn Cường" }) },
    });
    render();
    await userEvent.click(await screen.findByRole("button", { name: /Thêm liên hệ/ }));
    await userEvent.type(screen.getByLabelText(/Họ tên/), "Lê Văn Cường");
    await userEvent.type(screen.getByLabelText("Điện thoại"), "0912 345 678");
    await userEvent.click(screen.getByRole("button", { name: "Lưu" }));
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith(URL, {
        fullName: "Lê Văn Cường",
        jobTitle: null,
        phone: "0912 345 678",
        email: null,
        note: null,
        primary: false,
      }),
    );
  });

  it("the first contact is always primary", async () => {
    mockApi("SALES_STAFF", { get: { [URL]: () => [] } });
    render();
    await userEvent.click(await screen.findByRole("button", { name: /Thêm liên hệ/ }));
    const box = screen.getByRole("checkbox");
    expect(box).toBeChecked();
    expect(box).toBeDisabled();
  });

  it("edits with the version read; a 409 keeps the dialog and says why", async () => {
    const api = mockApi("SALES_STAFF", {
      get: { [URL]: () => [PRIMARY, OTHER] },
      put: {
        [`${URL}/k-2`]: () => {
          throw apiError(409, "OPTIMISTIC_LOCK");
        },
      },
    });
    render();
    await userEvent.click(await menuOf("Trần Thị Bình"));
    await userEvent.click(await screen.findByRole("button", { name: "Sửa" }));
    expect(screen.getByLabelText(/Họ tên/)).toHaveValue("Trần Thị Bình");
    await userEvent.click(screen.getByRole("button", { name: "Lưu" }));
    expect(
      await screen.findByText("Người khác vừa sửa danh sách liên hệ, đã tải lại."),
    ).toBeInTheDocument();
    expect(api.put.mock.calls[0]?.[1]).toMatchObject({ version: 0, primary: false });
  });

  it("keeps the dialog and what was typed when a colleague deleted the contact meanwhile", async () => {
    let deleted = false;
    mockApi("SALES_STAFF", {
      get: { [URL]: () => (deleted ? [PRIMARY] : [PRIMARY, OTHER]) },
      put: {
        [`${URL}/k-2`]: () => {
          deleted = true;
          throw apiError(404, "CUSTOMER_CONTACT_NOT_FOUND");
        },
      },
    });
    render();
    await userEvent.click(await menuOf("Trần Thị Bình"));
    await userEvent.click(await screen.findByRole("button", { name: "Sửa" }));
    await userEvent.type(screen.getByLabelText(/Họ tên/), " Hai");
    await userEvent.click(screen.getByRole("button", { name: "Lưu" }));
    expect(
      await screen.findByText("Người liên hệ này đã bị xoá, đã tải lại danh sách."),
    ).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText("binh@cty.vn")).toBeNull());
    expect(screen.getByLabelText(/Họ tên/)).toHaveValue("Trần Thị Bình Hai");
  });

  it("makes another contact primary", async () => {
    const api = mockApi("SALES_STAFF", {
      get: { [URL]: () => [PRIMARY, OTHER] },
      post: { [`${URL}/k-2/primary`]: () => ({ ...OTHER, primary: true, version: 1 }) },
    });
    render();
    await userEvent.click(await menuOf("Trần Thị Bình"));
    await userEvent.click(await screen.findByRole("button", { name: "Đặt làm liên hệ chính" }));
    await waitFor(() => expect(api.post).toHaveBeenCalledWith(`${URL}/k-2/primary`));
  });

  it("the primary cannot be deleted while others exist; another one can, after confirming", async () => {
    const api = mockApi("SALES_STAFF", {
      get: { [URL]: () => [PRIMARY, OTHER] },
      delete: { [`${URL}/k-2`]: () => null },
    });
    render();
    await userEvent.click(await menuOf("Nguyễn Văn An"));
    expect(await screen.findByRole("button", { name: /Xoá/ })).toBeDisabled();
    await userEvent.keyboard("{Escape}");
    await userEvent.click(await menuOf("Trần Thị Bình"));
    await userEvent.click(await screen.findByRole("button", { name: /Xoá/ }));
    const dialog = await screen.findByRole("dialog");
    await userEvent.click(within(dialog).getByRole("button", { name: "Xoá" }));
    await waitFor(() => expect(api.delete).toHaveBeenCalledWith(`${URL}/k-2`));
  });

  it("stops adding at 20 contacts", async () => {
    const twenty = [PRIMARY, ...Array.from({ length: 19 }, (_, i) => contact(i + 10))];
    mockApi("SALES_STAFF", { get: { [URL]: () => twenty } });
    render();
    expect(await screen.findByRole("button", { name: /Đã đủ 20 người/ })).toBeDisabled();
  });
});
