/**
 * Ô chuyển bố cục (HOP-DONG-API-1 §E1) khi trình duyệt chặn bộ nhớ (chế độ riêng tư, chính sách công ty): không lưu
 * được lựa chọn, nhưng bố cục vẫn đổi trong phiên — như chú thích của `storeWorkProfile` hứa.
 */
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { mockApi, renderScreen } from "@/test/api-screen";

import { readStoredWorkProfile, storeWorkProfile, useWorkProfile } from "./work-profiles";

function ProfileProbe() {
  const { profile, setProfile } = useWorkProfile();
  return (
    <div>
      <p>hồ sơ: {profile ?? "đang tải"}</p>
      <button type="button" onClick={() => setProfile("finance")}>
        chọn Kế toán
      </button>
    </div>
  );
}

describe("bộ nhớ trình duyệt bị chặn", () => {
  beforeEach(() => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new DOMException("blocked", "SecurityError");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("blocked", "SecurityError");
    });
  });
  afterEach(() => vi.restoreAllMocks());

  it("lựa chọn vẫn áp trong phiên, theo từng người dùng", () => {
    storeWorkProfile("u-blocked-1", "finance");
    expect(readStoredWorkProfile("u-blocked-1")).toBe("finance");
    expect(readStoredWorkProfile("u-blocked-2")).toBeNull();
  });

  it("người khớp Kinh doanh + Kế toán đổi bố cục được dù không lưu được", async () => {
    mockApi("SALES_STAFF", {}, { extra: ["payment-receipts:CREATE"] });
    renderScreen(<ProfileProbe />, "SALES_STAFF");
    expect(await screen.findByText("hồ sơ: all")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "chọn Kế toán" }));
    await waitFor(() => expect(screen.getByText("hồ sơ: finance")).toBeInTheDocument());
  });
});
