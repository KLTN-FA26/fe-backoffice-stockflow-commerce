/**
 * Mock người liên hệ (HOP-DONG-API-B §B2) qua axios thật + lớp api của FE: luật của BE — liên hệ chính từ hồ sơ, đầu tiên
 * luôn chính, `primary: true` chuyển dấu, không bỏ / xoá liên hệ chính khi còn người khác, tối đa 20, `version` khi sửa.
 */

import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import {
  createCustomerContact,
  deleteCustomerContact,
  listCustomerContacts,
  makeCustomerContactPrimary,
  updateCustomerContact,
} from "@/features/customer/contacts-api";
import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
import { useAuthStore } from "@/lib/auth/auth-store";

import { activateMockAdapter } from "./mock-adapter";
import { mockCustomerId } from "./mock-customer-store";
import { resetCustomerContactMockStore } from "./mock-routes-customer-contacts";

const originalAdapter = api.defaults.adapter;
const CUSTOMER = mockCustomerId(1);
const values = (fullName: string, extra = {}) => ({
  fullName,
  jobTitle: "",
  phone: "0901234567",
  email: "",
  note: "",
  primary: false,
  ...extra,
});

async function codeOf(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
  } catch (error: unknown) {
    if (error instanceof ApiError) return error.code;
    throw error;
  }
  throw new Error("Expected request to fail");
}

beforeAll(() => {
  // The adapter fails a few requests at random to show error states; never in this test
  vi.spyOn(Math, "random").mockReturnValue(0.05);
  activateMockAdapter();
  useAuthStore.setState({
    user: {
      userId: "USER-SALE-01",
      fullName: "T",
      email: "t@t.vn",
      roles: [],
      username: "t",
      status: "ACTIVE",
      lastLoginAt: null,
      mustChangePassword: false,
    },
    isAuthenticated: true,
    status: "authenticated",
  });
});
afterEach(() => resetCustomerContactMockStore());
afterAll(() => {
  api.defaults.adapter = originalAdapter;
  vi.restoreAllMocks();
});

describe("mock customer contacts", () => {
  it("starts with one primary contact made from the profile", async () => {
    const rows = await listCustomerContacts(CUSTOMER);
    expect(rows).toHaveLength(1);
    expect(rows[0]?.primary).toBe(true);
  });

  it("moves the primary mark and keeps exactly one", async () => {
    const [first] = await listCustomerContacts(CUSTOMER);
    const added = await createCustomerContact({
      customerId: CUSTOMER,
      values: values("An", { primary: true }),
    });
    let rows = await listCustomerContacts(CUSTOMER);
    expect(rows.filter((row) => row.primary).map((row) => row.contactId)).toEqual([
      added.contactId,
    ]);
    await makeCustomerContactPrimary({ customerId: CUSTOMER, contactId: first?.contactId ?? "" });
    rows = await listCustomerContacts(CUSTOMER);
    expect(rows[0]?.contactId).toBe(first?.contactId);
    expect(rows.filter((row) => row.primary)).toHaveLength(1);
  });

  it("refuses to unmark or delete the primary while others exist, and a stale version", async () => {
    const [first] = await listCustomerContacts(CUSTOMER);
    await createCustomerContact({ customerId: CUSTOMER, values: values("An") });
    const ref = { customerId: CUSTOMER, contactId: first?.contactId ?? "" };
    expect(await codeOf(deleteCustomerContact(ref))).toBe("CUSTOMER_CONTACT_PRIMARY_REQUIRED");
    expect(
      await codeOf(
        updateCustomerContact({ ...ref, version: first?.version ?? 0, values: values("X") }),
      ),
    ).toBe("CUSTOMER_CONTACT_PRIMARY_REQUIRED");
    expect(await codeOf(updateCustomerContact({ ...ref, version: 99, values: values("X") }))).toBe(
      "OPTIMISTIC_LOCK",
    );
  });

  it("asks for a phone or an e-mail and stops at 20", async () => {
    expect(
      await codeOf(
        createCustomerContact({ customerId: CUSTOMER, values: values("An", { phone: "" }) }),
      ),
    ).toBe("VALIDATION_FAILED");
    for (let n = 0; n < 19; n += 1)
      await createCustomerContact({ customerId: CUSTOMER, values: values(`Người ${n}`) });
    expect(
      await codeOf(createCustomerContact({ customerId: CUSTOMER, values: values("Thừa") })),
    ).toBe("CUSTOMER_CONTACT_LIMIT_REACHED");
  }, 20_000);
});
