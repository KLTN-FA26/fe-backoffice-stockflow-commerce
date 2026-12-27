/**
 * Mock routes — kho mẫu của studio (BE `DesignLibraryItemController`, `DesignLibraryGroupController`; docs 12 §4.13). Giữ
 * trạng thái trong phiên. File SVG chỉ được đọc màu (`fill="#…"`): bộ đọc thật nằm ở BE.
 */

import { DESIGN_LIBRARY_KINDS, DESIGN_LIBRARY_LIMITS as LIMITS } from "@/constants";
import { textIncludes } from "@/lib/text-match";

import { registerMockRoute } from "./mock-adapter";
import { seedGroups, seedItems, squares } from "./mock-design-library-seed";
import { createSampleStore } from "./mock-routes-design-library-samples";
import { createTextStore } from "./mock-routes-design-library-texts";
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
} from "./mock-route-utils";

import type { AxiosRequestConfig } from "axios";
import type { MockLibraryDrawing, MockLibraryItem } from "./mock-design-library-seed";
import type { MockResponseShape } from "./mock-route-utils";

let groups = seedGroups();
let items = seedItems();
const texts = createTextStore((id) => groups.find((group) => group.id === id));
const samples = createSampleStore((id) => items.find((item) => item.id === id));
export function resetDesignLibraryMockStore() {
  groups = seedGroups();
  items = seedItems();
  texts.reset();
  samples.reset();
}

const ITEMS = "/design-library-items";
const GROUPS = "/design-library-groups";
const now = () => new Date().toISOString();
const itemMissing = () => fail(404, "DESIGN_LIBRARY_ITEM_NOT_FOUND", "Không tìm thấy mẫu.");
const groupMissing = () =>
  fail(404, "DESIGN_LIBRARY_GROUP_NOT_FOUND", "Hãy chọn nhóm.", [
    { field: "groupId", message: "Hãy chọn nhóm." },
  ]);
const nameTaken = (name: string) => {
  const message = `Tên "${name}" đã được dùng.`;
  return fail(409, "DESIGN_LIBRARY_NAME_TAKEN", message, [{ field: "name", message }]);
};
const groupOf = (id: string) => groups.find((group) => group.id === id);
const view = (item: MockLibraryItem) => ({
  ...item,
  colourCount: item.colours.length,
  groupName: groupOf(item.groupId)?.name ?? "",
  groupSortOrder: groupOf(item.groupId)?.sortOrder ?? 0,
});
const groupView = (id: string) => {
  const group = groupOf(id);
  const itemCount = [...items, ...texts.all()].filter((row) => row.groupId === id).length;
  return { ...group, itemCount };
};
const kindOf = (kind: string) =>
  DESIGN_LIBRARY_KINDS.find((known) => known === kind) ?? "BACKGROUND";
const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Multipart: `config.data` là FormData; JSON: object. */
const field = (config: AxiosRequestConfig, name: string): string =>
  config.data instanceof FormData
    ? String(config.data.get(name) ?? "")
    : String(bodyOf(config)[name] ?? "");

async function drawingOf(config: AxiosRequestConfig): Promise<MockLibraryDrawing | null> {
  const file = config.data instanceof FormData ? config.data.get("file") : null;
  if (!(file instanceof File)) return null;
  const svg = await file.text();
  const colours = [...new Set([...svg.matchAll(/fill="(#[0-9a-f]{6})"/gi)].map((m) => m[1] ?? ""))];
  if (colours.length === 0 || colours.length > LIMITS.maxColours.ELEMENT) return null;
  return squares(colours, `mock-${file.name}-${svg.length}`);
}
const PROBLEM = { code: "NO_COLOUR", message: "File không có hình nào được tô màu." };
const refused = () =>
  fail(422, "DESIGN_LIBRARY_DRAWING_REFUSED", PROBLEM.message, [{ field: "file", ...PROBLEM }]);

const SORT: Readonly<Record<string, (item: MockLibraryItem) => string | number>> = {
  name: (item) => item.name,
  group: (item) => groupOf(item.groupId)?.name ?? "",
  colourCount: (item) => item.colours.length,
  status: (item) => item.status,
  sortOrder: (item) => item.sortOrder,
  lastModifiedAt: (item) => item.lastModifiedAt,
};

function list(config: AxiosRequestConfig): MockResponseShape {
  const q = queryOf(config);
  const [key = "", direction = "asc"] = (q.get("sort") || "lastModifiedAt,desc").split(",");
  const value = SORT[key] ?? SORT.lastModifiedAt!;
  const rows = items
    .filter((item) => item.kind === q.get("kind"))
    .filter((item) => !q.get("groupId") || item.groupId === q.get("groupId"))
    .filter((item) => !q.get("status") || item.status === q.get("status"))
    .filter((item) => !q.get("colourCount") || item.colours.length === Number(q.get("colourCount")))
    .filter((item) => textIncludes(item.name, q.get("q") ?? ""))
    .sort((a, b) => {
      const order = String(value(a)).localeCompare(String(value(b)), "vi", { numeric: true });
      return direction === "desc" ? -order : order;
    });
  return ok(pageOf(rows.map(view), Number(q.get("page") ?? 0), Number(q.get("size") ?? 20)));
}

/** Tìm mẫu, so `version`, đổi rồi tăng `version` — như khoá lạc quan của BE. */
function change(
  config: AxiosRequestConfig,
  apply: (item: MockLibraryItem) => Partial<MockLibraryItem> | MockResponseShape,
): MockResponseShape {
  const item = items.find((row) => row.id === pathParams(config).id);
  if (!item) return itemMissing();
  if (Number(field(config, "version")) !== item.version) return optimisticLock();
  const next = apply(item);
  if ("data" in next && "headers" in next) return next as MockResponseShape;
  Object.assign(item, next, { version: item.version + 1, lastModifiedAt: now() });
  return ok(view(item));
}

async function create(config: AxiosRequestConfig): Promise<MockResponseShape> {
  const drawing = await drawingOf(config);
  if (!drawing) return refused();
  const [kind, name, groupId] = [
    field(config, "kind"),
    text(field(config, "name")),
    field(config, "groupId"),
  ];
  if (!groupOf(groupId)) return groupMissing();
  if (items.some((row) => row.kind === kind && sameName(row.name, name))) return nameTaken(name);
  const file = (config.data as FormData).get("file") as File;
  const item: MockLibraryItem = {
    ...drawing,
    id: crypto.randomUUID(),
    kind: kind === "ELEMENT" ? "ELEMENT" : "BACKGROUND",
    groupId,
    name,
    status: "INACTIVE",
    sortOrder: Number(field(config, "sortOrder")) || 0,
    sourceName: file.name,
    sourceSize: file.size,
    version: 0,
    lastModifiedAt: now(),
  };
  items = [item, ...items];
  return ok(view(item), 201);
}

function registerGroupRoutes() {
  registerMockRoute("get", GROUPS, (config) =>
    ok(groups.filter((g) => g.kind === queryOf(config).get("kind")).map((g) => groupView(g.id))),
  );
  registerMockRoute("post", GROUPS, (config) => {
    const [kind, name] = [field(config, "kind"), text(field(config, "name"))];
    if (groups.some((g) => g.kind === kind && sameName(g.name, name))) return nameTaken(name);
    const id = crypto.randomUUID();
    const sortOrder = Number(field(config, "sortOrder")) || 0;
    groups = [...groups, { id, kind: kindOf(kind), name, sortOrder, version: 0 }];
    return ok(groupView(id), 201);
  });
  registerMockRoute("put", `${GROUPS}/:id`, (config) => {
    const group = groupOf(pathParams(config).id ?? "");
    if (!group) return groupMissing();
    if (Number(field(config, "version")) !== group.version) return optimisticLock();
    const name = text(field(config, "name"));
    if (groups.some((g) => g !== group && g.kind === group.kind && sameName(g.name, name)))
      return nameTaken(name);
    const order = field(config, "sortOrder");
    Object.assign(group, { name, version: group.version + 1 });
    if (order !== "") group.sortOrder = Number(order);
    return ok(groupView(group.id));
  });
}

export function registerDesignLibraryMockRoutes() {
  registerGroupRoutes();
  texts.register();
  samples.register();
  registerMockRoute("get", ITEMS, list);
  registerMockRoute("post", `${ITEMS}/readings`, async (config) => {
    const drawing = await drawingOf(config);
    return ok(drawing ? { problems: [], drawing } : { problems: [PROBLEM] });
  });
  registerMockRoute("post", ITEMS, create);
  registerMockRoute("put", `${ITEMS}/:id`, (config) =>
    change(config, (item) => {
      const [name, groupId] = [text(field(config, "name")), field(config, "groupId")];
      if (!groupOf(groupId)) return groupMissing();
      if (items.some((row) => row !== item && row.kind === item.kind && sameName(row.name, name)))
        return nameTaken(name);
      const order = field(config, "sortOrder");
      return { name, groupId, ...(order === "" ? {} : { sortOrder: Number(order) }) };
    }),
  );
  registerMockRoute("put", `${ITEMS}/:id/drawing`, async (config) => {
    const drawing = await drawingOf(config);
    return drawing ? change(config, () => drawing) : refused();
  });
  registerMockRoute("post", `${ITEMS}/:id/activation`, (config) =>
    change(config, () => ({ status: "ACTIVE" })),
  );
  registerMockRoute("post", `${ITEMS}/:id/deactivation`, (config) =>
    change(config, () => ({ status: "INACTIVE" })),
  );
  registerMockRoute("delete", `${ITEMS}/:id`, (config) => {
    const item = items.find((row) => row.id === pathParams(config).id);
    if (!item) return itemMissing();
    if (Number(queryOf(config).get("version")) !== item.version) return optimisticLock();
    items = items.filter((row) => row !== item);
    return noContent();
  });
  registerMockRoute("get", `${ITEMS}/:id/source-url`, (config) =>
    items.some((row) => row.id === pathParams(config).id)
      ? ok({ url: "data:image/svg+xml,", expiresAt: now() })
      : itemMissing(),
  );
}
