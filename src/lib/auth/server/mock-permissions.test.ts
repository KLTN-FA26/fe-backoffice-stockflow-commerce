// @vitest-environment node
import { existsSync, readFileSync } from "node:fs";

import { NextRequest } from "next/server";
import { describe, expect, it, vi } from "vitest";

import { AUTH_COOKIE_NAME, MOCK_LOGIN_PASSWORD } from "@/constants/auth";
import {
  ATTRIBUTE_PERMISSIONS,
  CANCELLATION_REQUEST_PERMISSIONS,
  ORDER_DELIVERY_BATCH_PERMISSIONS,
  CREDIT_HOLD_PERMISSIONS,
  CUSTOMER_CREDIT_PROFILE_PERMISSIONS,
  CUSTOMER_PERMISSIONS,
  CUSTOMER_PRICE_PERMISSIONS,
  FULFILLMENT_PICK_PERMISSIONS,
  INVENTORY_ITEM_PERMISSIONS as ITEM_PERMISSIONS,
  INVENTORY_ITEM_PERMISSIONS,
  INVENTORY_OVERVIEW_PERMISSIONS,
  INVENTORY_PERMISSIONS,
  ORDER_PERMISSIONS,
  ORDER_SHIPPING_WAREHOUSE_PERMISSIONS,
  PERMISSION_QUERY,
  PRODUCT_PERMISSIONS,
  SHIPMENT_PERMISSIONS,
  SUPPLIER_PERMISSIONS,
  VARIANT_PERMISSIONS,
  WAREHOUSE_PERMISSIONS,
} from "@/constants/permissions";

import { getMockStaffUsers } from "@/lib/api/mock-adapter";
import { toBackendRoles } from "@/lib/api/mock-backend-roles";
import { useAuthStore } from "@/lib/auth/auth-store";
import { myPermissionsSchema } from "@/lib/auth/me-permissions";

import { backendProxyHandler, loginHandler } from "./handlers";
import { mockSessionPermissions } from "./mock-permissions";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/config", () => ({ IS_MOCK: true }));

describe("explicit mock permission responses", () => {
  it("grants depend only on explicit session fixture, never supplied or impersonated roles", () => {
    expect(mockSessionPermissions("USER-PLAN-01", ["System Admin"]).permissions).toEqual(
      mockSessionPermissions("USER-PLAN-01", []).permissions,
    );
    expect(mockSessionPermissions("USER-PLAN-01", ["System Admin"]).permissions).not.toContain(
      INVENTORY_PERMISSIONS.adjustmentApprove,
    );
    // Fixture "không có quyền": user không có trong bảng grant, kể cả khi giả lập System Admin
    expect(mockSessionPermissions("unknown", ["System Admin"]).permissions).toEqual([]);
    expect(mockSessionPermissions("USER-PROC-01", []).permissions).toContain(
      SUPPLIER_PERMISSIONS.create,
    );
  });
  // Seed BE: V20260903000100 (sales-orders APPROVE, nay đã xoá), V20261013000200
  // (sales-order-cancellations:UPDATE cho SALES_STAFF + ORDER_COORDINATOR), V20261013000400
  // (sales-order-credit-holds APPROVE chỉ ACCOUNTANT; Sales/Coordinator chỉ VIEW_PAGE/READ).
  it("order / cancellation / credit-hold grants match the BE seed exactly, per role", () => {
    const orderScope = (userId: string) =>
      mockSessionPermissions(userId, []).permissions.filter(
        (code) => code.startsWith("sales-order") || code === ORDER_PERMISSIONS.lostShipmentClosure,
      );
    const ORDER = ORDER_PERMISSIONS;
    const CREDIT = CREDIT_HOLD_PERMISSIONS;
    // BE PR #150: SALES_STAFF quyết giao một phần (không phải ORDER_COORDINATOR); BE PR #157: ORDER_COORDINATOR
    // chọn / đổi hình thức giao; BE PR #148 ("ACCREAD"): ACCOUNTANT xem đơn
    // WF4: SALES_STAFF + SYSTEM_ADMIN đọc hàng đợi yêu cầu huỷ (`sales-order-cancellations:READ`, resource riêng)
    const queue = CANCELLATION_REQUEST_PERMISSIONS.read;
    // BE PR #317 (V20261124000650): lịch giao `sales-order-delivery-batches:READ` cho mọi vai đọc hợp đồng và vai release
    const schedule = ORDER_DELIVERY_BATCH_PERMISSIONS.read;
    // 4B-7 (PermissionMatrixTest): `sales-order-shipping-warehouses` READ + UPDATE cho SALES_STAFF + SYSTEM_ADMIN
    const shipping = Object.values(ORDER_SHIPPING_WAREHOUSE_PERMISSIONS);
    const sales = [
      ORDER.viewPage,
      ORDER.read,
      ORDER.cancel,
      // BE: SALES_STAFF + SYSTEM_ADMIN giữ / gỡ giữ đơn (sales-order-holds:UPDATE)
      ORDER.hold,
      ORDER.partialShipment,
      // PR-0 V20261216000050 (WF-05 Q-12): đóng phần thất lạc
      ORDER.lostShipmentClosure,
      CREDIT.viewPage,
      CREDIT.read,
      queue,
      schedule,
      ...shipping,
      // Seed BE (vòng kiểm 3, S1 — Sale nhận đúng quyền của SALES_STAFF): tạo / sửa đơn và đổi địa chỉ giao của đơn
      ORDER.create,
      "sales-orders:UPDATE",
      ORDER.shippingAddress,
    ];
    const coordinator = [
      ...new Set([
        ...Object.values(ORDER).filter(
          // Đóng phần thất lạc (PR-0 V20261216000050): chỉ SALES_STAFF + SYSTEM_ADMIN
          (code) =>
            code !== ORDER.partialShipment &&
            code !== ORDER.hold &&
            code !== ORDER.lostShipmentClosure,
        ),
        CREDIT.viewPage,
        CREDIT.read,
        schedule,
      ]),
    ];
    const accountant = [
      ORDER.viewPage,
      ORDER.read,
      CREDIT.viewPage,
      CREDIT.read,
      CREDIT.approve,
      schedule,
    ];
    // Quản trị demo giữ thêm mọi quyền SYSTEM_ADMIN của seed BE (vòng kiểm 3, P1): sửa / xuất đơn
    const admin = [
      ...new Set([
        ...Object.values(ORDER),
        ...Object.values(CREDIT),
        queue,
        schedule,
        ...shipping,
        "sales-orders:UPDATE",
        "sales-orders:EXPORT",
      ]),
    ];

    for (const id of ["USER-SALE-01", "USER-SALE-02", "USER-SALE-03"]) {
      expect(orderScope(id)).toEqual([...sales].sort());
    }
    expect(orderScope("USER-COORD-01")).toEqual([...coordinator].sort());
    expect(orderScope("USER-ACC-01")).toEqual([...accountant].sort());
    expect(orderScope("USER-ADMIN-01")).toEqual([...admin].sort());

    // Vắng mặt quan trọng: không role nào được nới quyền do merge
    expect(orderScope("USER-ACC-01")).not.toContain(ORDER.hold);
    expect(orderScope("USER-COORD-01")).not.toContain(ORDER.hold);
    expect(orderScope("USER-COORD-01")).not.toContain(CREDIT.approve);
    expect(orderScope("USER-SALE-01")).not.toContain(ORDER.release);
    expect(orderScope("USER-SALE-01")).not.toContain(CREDIT.approve);
    // Quyền không thuộc đơn bán của develop vẫn giữ (kho xuất của Coordinator, NCC của Accountant)
    expect(mockSessionPermissions("USER-COORD-01", []).permissions).toContain(
      FULFILLMENT_PICK_PERMISSIONS.read,
    );
    expect(mockSessionPermissions("USER-ACC-01", []).permissions).toContain(
      SUPPLIER_PERMISSIONS.read,
    );
  });
  it("customer-credit-profiles:READ theo seed BE V20261013000400 — chỉ vai trò được cấp", () => {
    const read = CUSTOMER_CREDIT_PROFILE_PERMISSIONS.read;
    for (const id of ["USER-ACC-01", "USER-SALE-01", "USER-COORD-01", "USER-ADMIN-01"]) {
      expect(mockSessionPermissions(id, []).permissions).toContain(read);
    }
    for (const id of ["USER-WH-01", "USER-QC-01", "USER-PROC-01", "USER-ECAD-01", "USER-PLAN-01"]) {
      expect(mockSessionPermissions(id, []).permissions).not.toContain(read);
    }
  });

  it("USER-COORD-01 giữ đủ quyền đơn bán / công nợ (PR #27) VÀ chuyển kho / chuyến xe (PR #28)", () => {
    const coord = mockSessionPermissions("USER-COORD-01", []).permissions;
    // Đơn bán + công nợ (chỉ xem công nợ, release được, huỷ được, đọc hồ sơ công nợ)
    for (const code of [
      ORDER_PERMISSIONS.viewPage,
      ORDER_PERMISSIONS.read,
      ORDER_PERMISSIONS.release,
      ORDER_PERMISSIONS.cancel,
      CREDIT_HOLD_PERMISSIONS.viewPage,
      CREDIT_HOLD_PERMISSIONS.read,
      CUSTOMER_CREDIT_PROFILE_PERMISSIONS.read,
    ]) {
      expect(coord).toContain(code);
    }
    // Chuyến xe
    for (const code of Object.values(SHIPMENT_PERMISSIONS)) expect(coord).toContain(code);
    // Không nới: duyệt công nợ chỉ ACCOUNTANT
    expect(coord).not.toContain(CREDIT_HOLD_PERMISSIONS.approve);
  });

  it("admin và E-commerce Admin có product-attributes / product-variants (seed BE V20260928006000); nhân viên kho thì không", () => {
    for (const userId of ["USER-ADMIN-01", "USER-ECAD-01"]) {
      const { permissions } = mockSessionPermissions(userId, []);
      for (const code of [
        ...Object.values(ATTRIBUTE_PERMISSIONS),
        ...Object.values(VARIANT_PERMISSIONS),
      ])
        expect(permissions).toContain(code);
    }
    const warehouse = mockSessionPermissions("USER-WH-01", []).permissions;
    expect(warehouse).not.toContain(ATTRIBUTE_PERMISSIONS.viewPage);
    expect(warehouse).not.toContain(VARIANT_PERMISSIONS.create);
  });
  // BE V20270314000100 (docs 01 §2, §5.1 chốt lại 2026-12-04, vòng đời mới): không còn product-lifecycle:APPROVE;
  // xuất bản / ngừng xuất bản / ngừng kinh doanh là product-products:APPROVE; Sales Staff chỉ xem sản phẩm.
  it("product-products:APPROVE thay product-lifecycle; Sales Staff chỉ xem sản phẩm / quy cách", () => {
    const admin = mockSessionPermissions("USER-ADMIN-01", []).permissions;
    expect(admin).toContain(PRODUCT_PERMISSIONS.approve);
    expect(admin).not.toContain("product-lifecycle:APPROVE");
    const sales = mockSessionPermissions("USER-SALE-01", []).permissions;
    expect(sales).toContain(PRODUCT_PERMISSIONS.read);
    for (const code of [
      PRODUCT_PERMISSIONS.create,
      PRODUCT_PERMISSIONS.update,
      PRODUCT_PERMISSIONS.approve,
      VARIANT_PERMISSIONS.create,
      VARIANT_PERMISSIONS.update,
    ])
      expect(sales).not.toContain(code);
    for (const userId of ["USER-WH-01", "USER-PROC-01", "USER-SALE-01", "USER-PLAN-01"])
      expect(mockSessionPermissions(userId, []).permissions).not.toContain(
        "product-lifecycle:APPROVE",
      );
  });
  it("BFF permissions return the cookie-selected user's validated list despite frontend impersonation", async () => {
    vi.stubEnv("APP_ORIGIN", "");
    const staff = (await getMockStaffUsers()).find(
      (candidate) => candidate.userId === "USER-PLAN-01",
    );
    if (!staff) throw new Error("Missing existing demo staff");
    const origin = "http://localhost:3000";
    const response = await loginHandler(
      new NextRequest(`${origin}/api/auth/login`, {
        method: "POST",
        headers: { Origin: origin },
        body: JSON.stringify({ username: staff.email, password: MOCK_LOGIN_PASSWORD }),
      }),
    );
    const cookie = response.cookies.get(AUTH_COOKIE_NAME);
    useAuthStore.getState().setImpersonatedRole("System Admin");
    const permissions = await backendProxyHandler(
      new NextRequest(`${origin}/api/backend${PERMISSION_QUERY.path}`, {
        headers: { Cookie: `${AUTH_COOKIE_NAME}=${cookie?.value}` },
      }),
      ["identity", "me", "permissions"],
    );
    expect(permissions.status).toBe(200);
    expect(myPermissionsSchema.parse(await permissions.json())).toEqual({
      roles: toBackendRoles(staff.roles),
      // Đúng danh sách của phiên (planner), không phải quyền của vai trò đang giả lập
      permissions: mockSessionPermissions("USER-PLAN-01", []).permissions,
      dataScope: "ALL",
    });
    useAuthStore.getState().setImpersonatedRole(null);
    vi.unstubAllEnvs();
  });
  it("production authorization contains no legacy role policy or browser credential regression", () => {
    expect(existsSync("src/lib/auth/permissions.ts")).toBe(false);
    expect(existsSync("src/lib/api/mock-routes-me.ts")).toBe(false);
    for (const path of [
      "src/lib/auth/components/Can.tsx",
      "src/lib/auth/me-permissions.ts",
      "src/features/product/lifecycle.ts",
    ]) {
      expect(readFileSync(path, "utf8")).not.toMatch(
        /effectiveRoles|impersonatedRole|RoleName|ROLE_PERMISSIONS|permissionsFor|accessToken|refreshToken|Authorization.*Bearer/,
      );
    }
  });
});

describe("Fulfillment / order grants (BE PR #148, V20261022000200)", () => {
  const grants = (userId: string) => mockSessionPermissions(userId, []).permissions;

  it("nhân viên kho: lấy hàng + đóng gói + xếp xe; không gán / giám sát / huỷ chuyến / kết quả giao", () => {
    const staff = grants("USER-WH-01");
    for (const code of [
      "fulfillment-picking:READ",
      "fulfillment-picking:UPDATE",
      "fulfillment-packing:READ",
      "fulfillment-packing:UPDATE",
      "fulfillment-dispatch:UPDATE",
      "fulfillment-waybill-imports:READ",
      "fulfillment-waybill-imports:CREATE",
    ])
      expect(staff).toContain(code);
    for (const code of [
      "fulfillment-packing:APPROVE",
      "fulfillment-task-assignment:UPDATE",
      "fulfillment-task-oversight:READ",
      "fulfillment-waybill-corrections:UPDATE",
      "fulfillment-carriers:UPDATE",
      "fulfillment-delivery-outcomes:UPDATE",
    ])
      expect(staff).not.toContain(code);
  });

  it("admin demo (đồng thời quản lý kho): đủ các nhóm kho", () => {
    const manager = grants("USER-ADMIN-01");
    for (const code of [
      "fulfillment-packing:APPROVE",
      "fulfillment-task-assignment:CREATE",
      "fulfillment-task-oversight:READ",
      "fulfillment-waybill-corrections:UPDATE",
      "fulfillment-carriers:UPDATE",
      "fulfillment-delivery-outcomes:UPDATE",
    ])
      expect(manager).toContain(code);
  });

  it("QC không đóng gói; kế toán đọc được đơn (BE PR #148 ACCREAD); điều phối ghi đã giao", () => {
    const qc = grants("USER-QC-01");
    expect(qc).not.toContain("fulfillment-packing:UPDATE");
    const accountant = grants("USER-ACC-01");
    expect(accountant).toEqual(
      expect.arrayContaining(["sales-orders:VIEW_PAGE", "sales-orders:READ"]),
    );
    expect(grants("USER-COORD-01")).toContain("fulfillment-delivery-outcomes:APPROVE");
  });

  it("loại xe (BE PR #153): nhân viên kho / điều phối chỉ xem, quản lý kho (admin demo) được cập nhật", () => {
    for (const userId of ["USER-WH-01", "USER-COORD-01"]) {
      const codes = grants(userId);
      expect(codes).toEqual(
        expect.arrayContaining([
          "fulfillment-vehicle-types:VIEW_PAGE",
          "fulfillment-vehicle-types:READ",
        ]),
      );
      expect(codes).not.toContain("fulfillment-vehicle-types:UPDATE");
    }
    expect(grants("USER-ADMIN-01")).toContain("fulfillment-vehicle-types:UPDATE");
    for (const userId of ["USER-QC-01", "USER-PROC-01", "USER-PLAN-01"])
      expect(grants(userId)).not.toContain("fulfillment-vehicle-types:READ");
  });

  it("release đơn + ước tính xếp xe (BE V20261115000200 / PR #160): quản lý kho / quản trị release được; Sales, kế toán và nhân viên kho thì không; hình thức giao đã bỏ", () => {
    // sales-order-releases:UPDATE — seed WAREHOUSE_MANAGER + SYSTEM_ADMIN (mock: tài khoản điều phối cũ giữ mọi mã đơn bán)
    for (const userId of ["USER-COORD-01", "USER-ADMIN-01"])
      expect(grants(userId)).toContain("sales-order-releases:UPDATE");
    for (const userId of ["USER-SALE-01", "USER-WH-01", "USER-ACC-01"])
      expect(grants(userId)).not.toContain("sales-order-releases:UPDATE");
    // sales-contracts:READ (đọc hợp đồng) — Sales, kế toán, quản trị; KHÔNG có quản lý kho / NV kho
    for (const userId of ["USER-SALE-01", "USER-ACC-01", "USER-ADMIN-01"])
      expect(grants(userId)).toContain("sales-contracts:READ");
    for (const userId of ["USER-WH-01", "USER-QC-01"])
      expect(grants(userId)).not.toContain("sales-contracts:READ");
    // sales-order-delivery-batches:READ (BE PR #317: đọc lịch giao để chọn đợt) — mọi vai đọc hợp đồng VÀ vai release
    // (quản lý kho), nhân viên kho / QC thì không
    for (const userId of ["USER-SALE-01", "USER-ACC-01", "USER-ADMIN-01", "USER-COORD-01"])
      expect(grants(userId)).toContain("sales-order-delivery-batches:READ");
    for (const userId of ["USER-WH-01", "USER-QC-01"])
      expect(grants(userId)).not.toContain("sales-order-delivery-batches:READ");
    // Mã hình thức giao và sales-orders:APPROVE-làm-release không còn ở đâu
    for (const userId of ["USER-COORD-01", "USER-ADMIN-01", "USER-SALE-01", "USER-WH-01"])
      expect(grants(userId)).not.toContain("sales-order-delivery-modes:UPDATE");
    // fulfillment-load-estimates CREATE + READ — ORDER_COORDINATOR, WAREHOUSE_MANAGER, SYSTEM_ADMIN
    for (const userId of ["USER-COORD-01", "USER-ADMIN-01"])
      expect(grants(userId)).toEqual(
        expect.arrayContaining([
          "fulfillment-load-estimates:CREATE",
          "fulfillment-load-estimates:READ",
        ]),
      );
    for (const userId of ["USER-WH-01", "USER-SALE-01", "USER-QC-01", "USER-PLAN-01"]) {
      expect(grants(userId)).not.toContain("fulfillment-load-estimates:CREATE");
      expect(grants(userId)).not.toContain("fulfillment-load-estimates:READ");
    }
  });

  it("kế hoạch xếp xe (BE PR #161): nhân viên kho lập và sửa, tài khoản điều phối kiêm nhân viên kho cũng xem được, vai khác không thấy", () => {
    expect(grants("USER-WH-01")).toEqual(
      expect.arrayContaining([
        "fulfillment-load-plans:VIEW_PAGE",
        "fulfillment-load-plans:READ",
        "fulfillment-load-plans:CREATE",
        "fulfillment-load-plans:UPDATE",
      ]),
    );
    const coordinator = grants("USER-COORD-01");
    expect(coordinator).toEqual(
      expect.arrayContaining(["fulfillment-load-plans:VIEW_PAGE", "fulfillment-load-plans:READ"]),
    );
    expect(grants("USER-ADMIN-01")).toContain("fulfillment-load-plans:UPDATE");
    for (const userId of ["USER-QC-01", "USER-PROC-01", "USER-PLAN-01"])
      expect(grants(userId)).not.toContain("fulfillment-load-plans:READ");
  });

  it("không còn mã quyền cũ không bảo vệ endpoint nào trong bộ quyền demo", () => {
    for (const userId of ["USER-ADMIN-01", "USER-WH-01", "USER-COORD-01", "USER-QC-01"]) {
      const codes = grants(userId);
      for (const dead of [
        "fulfillment-pick-lists:UPDATE",
        "fulfillment-packages:CREATE",
        "fulfillment-shipments:CREATE",
        "fulfillment-shipments:UPDATE",
      ])
        expect(codes).not.toContain(dead);
    }
  });
});

describe("Inventory grants in the authoritative server session", () => {
  it.each([
    ["System Admin", ["USER-ADMIN-01"], true],
    ["Warehouse Manager", ["USER-ADMIN-01"], true],
    [
      "Warehouse Staff",
      ["USER-WH-01", "USER-WH-02", "USER-WH-03", "USER-WH-04", "USER-COORD-01"],
      false,
    ],
    ["Inventory Planner", ["USER-PLAN-01"], false],
    ["QC Staff", ["USER-QC-01"], false],
  ] as const)("%s receives only its seeded Inventory grants", async (role, ids, approves) => {
    const users = await getMockStaffUsers();
    const codes = Object.values(INVENTORY_PERMISSIONS);
    for (const id of ids) {
      const user = users.find((candidate) => candidate.userId === id);
      if (!user) throw new Error(`Missing mock user ${id}`);
      expect(user.roles).toContain(role);
      const actual = mockSessionPermissions(user.userId, user.roles).permissions.filter((code) =>
        codes.some((inventoryCode) => inventoryCode === code),
      );
      const expected =
        role === "QC Staff"
          ? [INVENTORY_PERMISSIONS.stockRead]
          : codes.filter((code) => approves || code !== INVENTORY_PERMISSIONS.adjustmentApprove);
      expect(actual).toEqual(expected.sort());
    }
  });
});

describe("Inventory item grants (BE PR #119, seed V20260928006000)", () => {
  const ITEM = INVENTORY_ITEM_PERMISSIONS;
  const ALL = Object.values(ITEM);
  const READ = [ITEM.viewPage, ITEM.read];
  it.each([
    // System Admin + Warehouse Manager
    ["USER-ADMIN-01", ALL],
    ["USER-PLAN-01", ALL],
    ["USER-WH-01", READ],
    ["USER-WH-04", READ],
    // Order Coordinator + Warehouse Staff
    ["USER-COORD-01", READ],
    ["USER-PROC-01", READ],
    ["USER-QC-01", []],
    ["USER-ACC-01", []],
    ["USER-ECAD-01", []],
    ["USER-SALE-01", []],
  ] as const)("%s nhận đúng quyền hồ sơ hàng tồn theo seed", (userId, expected) => {
    const codes: readonly string[] = ALL;
    const actual = mockSessionPermissions(userId, []).permissions.filter((code) =>
      codes.includes(code),
    );
    expect(actual).toEqual([...expected].sort());
  });
});

describe("Overview grants match backend seeds", () => {
  const OV = INVENTORY_OVERVIEW_PERMISSIONS;
  it.each([
    ["USER-ADMIN-01", true, true, true],
    ["USER-WH-01", true, true, true],
    ["USER-PLAN-01", true, false, true],
    ["USER-QC-01", true, false, false],
    ["USER-PROC-01", false, false, true],
    ["USER-ECAD-01", false, false, false],
    ["USER-SALE-01", false, false, true],
  ] as const)(
    "%s has seeded stock, reservation and directory reads",
    (id, stock, holds, directory) => {
      const { permissions } = mockSessionPermissions(id, []);
      for (const [code, allowed] of [
        [OV.stockRead, stock],
        [OV.reservationRead, holds],
        [WAREHOUSE_PERMISSIONS.read, directory],
      ] as const) {
        expect(permissions.includes(code)).toBe(allowed);
      }
      expect(new Set(permissions).size).toBe(permissions.length);
    },
  );
});

describe("Customer price grants after a real mock login (seed V20261017000510 + V20260919001600)", () => {
  const CP = CUSTOMER_PRICE_PERMISSIONS;
  const LOOKUP = CUSTOMER_PERMISSIONS.read;
  const origin = "http://localhost:3000";

  /** Đăng nhập mock bằng email + mật khẩu demo rồi đọc quyền qua BFF như trình duyệt. */
  async function sessionPermissions(userId: string): Promise<string[]> {
    vi.stubEnv("APP_ORIGIN", "");
    const staff = (await getMockStaffUsers()).find((candidate) => candidate.userId === userId);
    if (!staff) throw new Error(`Missing demo staff ${userId}`);
    const login = await loginHandler(
      new NextRequest(`${origin}/api/auth/login`, {
        method: "POST",
        headers: { Origin: origin },
        body: JSON.stringify({ username: staff.email, password: MOCK_LOGIN_PASSWORD }),
      }),
    );
    const cookie = login.cookies.get(AUTH_COOKIE_NAME);
    const response = await backendProxyHandler(
      new NextRequest(`${origin}/api/backend${PERMISSION_QUERY.path}`, {
        headers: { Cookie: `${AUTH_COOKIE_NAME}=${cookie?.value}` },
      }),
      ["identity", "me", "permissions"],
    );
    vi.unstubAllEnvs();
    expect(response.status).toBe(200);
    return myPermissionsSchema.parse(await response.json()).permissions;
  }
  const SALES_CUSTOMER_CODES: string[] = [
    CP.viewPage,
    CP.read,
    CUSTOMER_PERMISSIONS.viewPage,
    LOOKUP,
    CUSTOMER_PERMISSIONS.create,
    CUSTOMER_PERMISSIONS.update,
  ];
  const customerCodes = (permissions: readonly string[]) =>
    permissions
      .filter((code) => /^(catalog-customer-prices|customer-customers):/.test(code))
      .sort();

  it.each([
    // SYSTEM_ADMIN (+ Warehouse Manager): mọi quyền FE khai báo
    ["USER-ADMIN-01", [...Object.values(CP), ...SALES_CUSTOMER_CODES.slice(2)]],
    // ECOMMERCE_ADMIN: VIEW_PAGE / READ / CREATE / UPDATE (+ DELETE của BE, FE chưa dùng) + tra khách
    ["USER-ECAD-01", [...Object.values(CP), LOOKUP]],
    // SALES_STAFF: bảng giá riêng chỉ xem; khách hàng xem / tạo / sửa (seed BE customer-customers cho SALES_STAFF)
    ["USER-SALE-01", SALES_CUSTOMER_CODES],
    ["USER-SALE-02", SALES_CUSTOMER_CODES],
    ["USER-SALE-03", SALES_CUSTOMER_CODES],
    // ORDER_COORDINATOR (+ Warehouse Staff): chỉ READ — không VIEW_PAGE, không tra khách (khoảng trống G8 của BE)
    ["USER-COORD-01", [CP.read]],
    // Không có trong seed catalog-customer-prices / customer-customers
    ["USER-PROC-01", []],
    ["USER-PLAN-01", []],
    ["USER-WH-01", []],
    ["USER-QC-01", []],
    ["USER-ACC-01", []],
  ])("%s đăng nhập → quyền bảng giá / khách đúng seed BE", async (userId, expected) => {
    expect(customerCodes(await sessionPermissions(userId))).toEqual([...expected].sort());
  });

  it("G quyền sản phẩm / mua hàng / hồ sơ hàng tồn không bị nới theo bảng giá", async () => {
    const procurement = await sessionPermissions("USER-PROC-01");
    expect(procurement).not.toContain(PRODUCT_PERMISSIONS.update);
    expect(procurement).not.toContain(PRODUCT_PERMISSIONS.read);
    expect(procurement).not.toContain(ITEM_PERMISSIONS.update);
    for (const userId of ["USER-ECAD-01", "USER-SALE-01", "USER-COORD-01"]) {
      expect(await sessionPermissions(userId)).not.toContain(ITEM_PERMISSIONS.update);
    }
    // Sale giữ product-products:UPDATE theo seed BE (V20270130000100: mọi vai trò trừ khách); tài khoản điều phối cũ thì không
    expect(await sessionPermissions("USER-COORD-01")).not.toContain(PRODUCT_PERMISSIONS.update);
  });
});
