import { describe, expect, it } from "vitest";

import {
  permissionActionName,
  permissionGroupName,
  permissionResourceName,
} from "@/lib/auth/permission-text";

import { PERMISSION_CATALOG } from "./__fixtures__/catalog";

/** Tên BE giả: còn thấy nó nghĩa là mã đó chưa có tên tiếng Việt. */
const SERVER = "server name";
const groups = Object.entries(PERMISSION_CATALOG);

describe("mọi quyền của BE có tên tiếng Việt (trang Phân quyền)", () => {
  it("nhóm quyền", () => {
    const missing = groups
      .map(([group]) => group)
      .filter((name) => permissionGroupName(name) === name);
    expect(missing).toEqual([]);
  });

  it("đối tượng và hành động", () => {
    const missing = groups.flatMap(([, resources]) =>
      Object.entries(resources).flatMap(([code, actions]) =>
        actions
          .filter(
            (action) =>
              permissionResourceName(code, SERVER) === SERVER ||
              permissionActionName(action, SERVER) === SERVER,
          )
          .map((action) => `${code}:${action}`),
      ),
    );
    expect(missing).toEqual([]);
  });

  it("hai đối tượng khác nhau không mang cùng một tên", () => {
    const names = groups.flatMap(([, resources]) =>
      Object.keys(resources).map((code) => permissionResourceName(code, SERVER)),
    );
    expect(names.filter((name, index) => names.indexOf(name) !== index)).toEqual([]);
  });
});
