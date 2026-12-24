/** Mock routes — mẫu chữ của kho mẫu (BE `DesignLibraryTextController`; docs 12 §4.13, BR-28). Giữ trạng thái trong phiên. */

import { TEXT_TEMPLATE_LIMITS as LIMITS } from "@/constants";
import { textIncludes } from "@/lib/text-match";

import { registerMockRoute } from "./mock-adapter";
import { uuid } from "./mock-design-library-seed";
import { TEXT_SEED } from "./mock-design-library-texts-seed";
import {
  bodyOf,
  fail,
  noContent,
  ok,
  optimisticLock,
  pageOf,
  pathParams,
  queryOf,
  text,
  validationFailed,
} from "./mock-route-utils";

import type { AxiosRequestConfig } from "axios";
import type { DesignLibraryStatus } from "@/constants";
import type { MockLibraryGroup } from "./mock-design-library-seed";
import type { MockTextPart } from "./mock-design-library-texts-seed";
import type { MockResponseShape } from "./mock-route-utils";

interface MockText {
  id: string;
  groupId: string;
  name: string;
  colours: string[];
  parts: MockTextPart[];
  status: DesignLibraryStatus;
  sortOrder: number;
  version: number;
  lastModifiedAt: string;
}

const TEXTS = "/design-library-texts";
const now = () => new Date().toISOString();
const missing = () => fail(404, "DESIGN_LIBRARY_ITEM_NOT_FOUND", "Không tìm thấy mẫu.");
const seed = (): MockText[] =>
  TEXT_SEED.map(([group, name, colours, parts], i) => ({
    id: uuid(8, i + 1),
    groupId: uuid(3, group),
    name,
    colours: [...colours],
    parts: [...parts],
    status: i === TEXT_SEED.length - 1 ? "INACTIVE" : "ACTIVE",
    sortOrder: (i + 1) * 10,
    version: 0,
    lastModifiedAt: `2026-12-${String(18 + i)}T03:00:00Z`,
  }));

/** Kho mẫu chữ trong phiên; nhóm do `mock-routes-design-library` giữ, đọc qua `groupOf`. */
export function createTextStore(groupOf: (id: string) => MockLibraryGroup | undefined) {
  let texts = seed();
  const view = (row: MockText) => ({
    ...row,
    colourCount: row.colours.length,
    fontCodes: [...new Set(row.parts.map((part) => part.fontCode))].sort(),
    groupName: groupOf(row.groupId)?.name ?? "",
    groupSortOrder: groupOf(row.groupId)?.sortOrder ?? 0,
  });
  const SORT: Readonly<Record<string, (row: MockText) => string | number>> = {
    name: (row) => row.name,
    group: (row) => groupOf(row.groupId)?.name ?? "",
    colourCount: (row) => row.colours.length,
    status: (row) => row.status,
    sortOrder: (row) => row.sortOrder,
    lastModifiedAt: (row) => row.lastModifiedAt,
  };
  const find = (config: AxiosRequestConfig) =>
    texts.find((row) => row.id === pathParams(config).id);

  function list(config: AxiosRequestConfig): MockResponseShape {
    const q = queryOf(config);
    const [key = "", direction = "asc"] = (q.get("sort") || "lastModifiedAt,desc").split(",");
    const value = SORT[key] ?? ((row: MockText) => row.lastModifiedAt);
    const [group, status, colours, font] = ["groupId", "status", "colourCount", "fontCode"].map(
      (name) => q.get(name) || null,
    );
    const rows = texts
      .filter((row) => !group || row.groupId === group)
      .filter((row) => !status || row.status === status)
      .filter((row) => !colours || row.colours.length === Number(colours))
      .filter((row) => !font || row.parts.some((part) => part.fontCode === font))
      .filter((row) => textIncludes(row.name, q.get("q") ?? ""))
      .sort((a, b) => {
        const order = String(value(a)).localeCompare(String(value(b)), "vi", { numeric: true });
        return direction === "desc" ? -order : order;
      });
    return ok(pageOf(rows.map(view), Number(q.get("page") ?? 0), Number(q.get("size") ?? 20)));
  }

  /** Thân gửi lên thành các trường của mẫu, hoặc lỗi như BE. */
  function read(
    config: AxiosRequestConfig,
    self?: MockText,
  ): Partial<MockText> | MockResponseShape {
    const body = bodyOf(config);
    const [name, groupId] = [text(body.name), text(body.groupId)];
    const colours = Array.isArray(body.colours) ? (body.colours as string[]) : [];
    const parts = Array.isArray(body.parts) ? (body.parts as MockTextPart[]) : [];
    if (!name) return validationFailed("name", "Hãy nhập tên mẫu.");
    if (!groupOf(groupId))
      return fail(404, "DESIGN_LIBRARY_GROUP_NOT_FOUND", "Hãy chọn nhóm.", [
        { field: "groupId", message: "Hãy chọn nhóm." },
      ]);
    if (texts.some((row) => row !== self && row.name.toLowerCase() === name.toLowerCase())) {
      const message = `Tên "${name}" đã được dùng.`;
      return fail(409, "DESIGN_LIBRARY_NAME_TAKEN", message, [{ field: "name", message }]);
    }
    if (parts.length < 1 || parts.length > LIMITS.maxParts)
      return validationFailed("parts", `Mẫu có từ 1 đến ${LIMITS.maxParts} phần chữ.`);
    if (colours.length < 1 || colours.length > LIMITS.maxColours)
      return validationFailed("colours", `Mẫu có từ 1 đến ${LIMITS.maxColours} màu.`);
    const order = body.sortOrder;
    return {
      name,
      groupId,
      colours,
      parts,
      ...(order == null ? {} : { sortOrder: Number(order) }),
    };
  }

  const refused = (value: Partial<MockText> | MockResponseShape): value is MockResponseShape =>
    "headers" in value;

  /** So `version`, đổi rồi tăng `version` — như khoá lạc quan của BE. */
  function change(
    config: AxiosRequestConfig,
    apply: (row: MockText) => Partial<MockText> | MockResponseShape,
  ): MockResponseShape {
    const row = find(config);
    if (!row) return missing();
    if (Number(bodyOf(config).version) !== row.version) return optimisticLock();
    const next = apply(row);
    if (refused(next)) return next;
    Object.assign(row, next, { version: row.version + 1, lastModifiedAt: now() });
    return ok(view(row));
  }

  function create(config: AxiosRequestConfig): MockResponseShape {
    const fields = read(config);
    if (refused(fields)) return fields;
    const row: MockText = {
      id: crypto.randomUUID(),
      groupId: "",
      name: "",
      colours: [],
      parts: [],
      status: "INACTIVE",
      sortOrder: 0,
      version: 0,
      lastModifiedAt: now(),
      ...fields,
    };
    texts = [row, ...texts];
    return ok(view(row), 201);
  }

  return {
    all: (): readonly MockText[] => texts,
    reset: () => {
      texts = seed();
    },
    register: () => {
      registerMockRoute("get", TEXTS, list);
      registerMockRoute("post", TEXTS, create);
      registerMockRoute("get", `${TEXTS}/:id`, (config) => {
        const row = find(config);
        return row ? ok(view(row)) : missing();
      });
      registerMockRoute("put", `${TEXTS}/:id`, (config) =>
        change(config, (row) => read(config, row)),
      );
      registerMockRoute("post", `${TEXTS}/:id/activation`, (config) =>
        change(config, () => ({ status: "ACTIVE" })),
      );
      registerMockRoute("post", `${TEXTS}/:id/deactivation`, (config) =>
        change(config, () => ({ status: "INACTIVE" })),
      );
      registerMockRoute("delete", `${TEXTS}/:id`, (config) => {
        const row = find(config);
        if (!row) return missing();
        if (Number(queryOf(config).get("version")) !== row.version) return optimisticLock();
        texts = texts.filter((other) => other !== row);
        return noContent();
      });
    },
  };
}
