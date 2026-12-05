import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { UI_LABELS } from "@/constants";
import { useAuthStore } from "@/lib/auth";

import { IDENTITIES } from "../../__fixtures__/render";
import { STARTER_ID, apiSession, startedSession } from "../../__fixtures__/carton-check";
import { toCartonCheckSession } from "../../carton-check-api";
import { cartonCheckAccess } from "../../carton-check-lifecycle";
import { CartonCheckProfile } from "./CartonCheckProfile";

import type { AuthUser } from "@/lib/auth";
import type { CartonCheckSessionDto } from "../../carton-check-types";
import type { FulfillmentActor } from "../../lifecycle";

const S = UI_LABELS.cartonCheck.status;
const actor: FulfillmentActor = {
  can: (code) => IDENTITIES.warehouseStaff.permissions.includes(code),
  userId: STARTER_ID,
};

const baseUser: AuthUser = {
  userId: STARTER_ID,
  username: "t@t.vn",
  fullName: "Test",
  email: "t@t.vn",
  status: "ACTIVE",
  roles: [],
  lastLoginAt: null,
  mustChangePassword: false,
};

function renderProfile(dto: CartonCheckSessionDto) {
  const session = toCartonCheckSession(dto);
  render(<CartonCheckProfile session={session} access={cartonCheckAccess(session, actor)} />);
}
const steps = () =>
  within(screen.getByRole("list", { name: S.lifecycle })).getAllByRole("listitem");
const current = () => steps().find((item) => item.getAttribute("aria-current") === "step");

describe("CartonCheckProfile — object page ERP (B10–B11, docs 08 §5)", () => {
  it("tên đầu trang là số đơn; phiên chưa bắt đầu → bước đầu là bước hiện tại, người kiểm 'Chưa bắt đầu'", () => {
    renderProfile(apiSession({ orderNumber: "SO-20261010-000431" }));
    expect(
      screen.getByRole("heading", { level: 1, name: "SO-20261010-000431" }),
    ).toBeInTheDocument();
    expect(steps()).toHaveLength(3);
    expect(current()).toBe(steps()[0]);
    // Thông tin ngắn nằm trên dòng meta dưới số đơn (B11c), không còn khung hồ sơ
    expect(screen.getByText(`${S.starter}: ${S.waiting}`)).toBeInTheDocument();
  });

  it("chính mình đang kiểm → bước giữa, người kiểm là tên tài khoản (không phải 'Bạn')", () => {
    renderProfile(startedSession());
    expect(current()).toBe(steps()[1]);
    expect(screen.getByText(`${S.starter}: Hoàng Anh Tuấn`)).toBeInTheDocument();
    expect(screen.queryByText(/Bạn/)).toBeNull();
  });

  it("chính mình đang kiểm nhưng BE chưa trả tên → dùng tên tài khoản đăng nhập", () => {
    useAuthStore.setState({
      user: { ...baseUser, userId: STARTER_ID, fullName: "Trần Thị Mai" },
    });
    renderProfile(startedSession({ startedByName: null }));
    expect(screen.getByText(`${S.starter}: Trần Thị Mai`)).toBeInTheDocument();
  });

  it("phiên huỷ → nhánh riêng hai bước, đã qua hết", () => {
    renderProfile(apiSession({ status: "CANCELLED" }));
    expect(steps()).toHaveLength(2);
    expect(current()).toBeUndefined();
  });
});
