/**
 * Mock routes — từ điển thuộc tính (BE PR #113 `AttributeController`). Quy tắc theo `Attribute` của BE:
 * mã viết hoa theo mẫu, chỉ SELECT / MULTISELECT / COLOR có giá trị, COLOR bắt buộc có #RRGGBB,
 * sửa / xoá kèm `version`, đang được dùng thì không xoá (409 ATTRIBUTE_IN_USE).
 */

import { registerMockRoute } from "./mock-adapter";
import {
  byDictionaryOrder,
  findMockAttribute,
  isMockAttributeInUse,
  isMockValueInUse,
  mockDictionary,
} from "./mock-attribute-store";
import {
  bodyOf,
  fail,
  ok,
  optimisticLock,
  pageOf,
  pathParams,
  queryOf,
  text,
  validationFailed,
} from "./mock-route-utils";

import type { MockAttrType, MockAttrValue, MockAttribute } from "./mock-attribute-store";

const TYPES: readonly MockAttrType[] = [
  "TEXT",
  "NUMBER",
  "BOOLEAN",
  "SELECT",
  "MULTISELECT",
  "COLOR",
];
const ATTRIBUTE_CODE = /^[A-Z0-9][A-Z0-9_]{0,49}$/;
const VALUE_CODE = /^[A-Z0-9][A-Z0-9_-]{0,49}$/;
const HEX = /^#[0-9A-F]{6}$/;

const holdsValues = (type: MockAttrType) =>
  type === "SELECT" || type === "MULTISELECT" || type === "COLOR";

const attributeNotFound = () => fail(404, "ATTRIBUTE_NOT_FOUND", "No attribute");
const valueNotFound = () => fail(404, "ATTRIBUTE_VALUE_NOT_FOUND", "No such value");

const sortValues = (attribute: MockAttribute) => ({
  ...attribute,
  values: [...attribute.values].sort(byDictionaryOrder),
});

/** Trường chung của thuộc tính (tạo / sửa), theo `AttributeDetails`. */
function readDetails(body: Record<string, unknown>) {
  const name = text(body.name);
  const unit = text(body.unit);
  if (!name || name.length > 255)
    return { error: validationFailed("name", "name must be 1-255 characters") };
  if (unit.length > 20)
    return { error: validationFailed("unit", "unit must be at most 20 characters") };
  return {
    details: {
      name,
      unit: unit || null,
      filterable: body.filterable === true,
      searchable: body.searchable === true,
      sortOrder: typeof body.sortOrder === "number" ? body.sortOrder : 0,
    },
  };
}

/** Trường chung của giá trị, theo `AttributeValueDetails` + `Attribute.requireShape`. */
function readValueDetails(attribute: MockAttribute, body: Record<string, unknown>) {
  const label = text(body.label);
  if (!label || label.length > 255)
    return { error: validationFailed("label", "label must be 1-255 characters") };
  const hex = text(body.hexColor).toUpperCase() || null;
  if (attribute.dataType === "COLOR" && hex === null)
    return { error: validationFailed("hexColor", "A colour value needs a hex colour") };
  if (attribute.dataType !== "COLOR" && hex !== null)
    return { error: validationFailed("hexColor", "Only a colour value has a hex colour") };
  if (hex !== null && !HEX.test(hex))
    return { error: validationFailed("hexColor", "Hex colour must look like #RRGGBB") };
  const raw = body.valueNumber;
  const valueNumber = typeof raw === "number" ? raw : null;
  if (raw !== undefined && raw !== null && typeof raw !== "number")
    return { error: validationFailed("valueNumber", "valueNumber must be a number") };
  return {
    details: {
      label,
      hexColor: hex,
      valueNumber,
      sortOrder: typeof body.sortOrder === "number" ? body.sortOrder : 0,
    },
  };
}

function versionParam(config: Parameters<typeof queryOf>[0]): number | null {
  const raw = queryOf(config).get("version");
  return raw !== null && raw !== "" && Number.isInteger(Number(raw)) ? Number(raw) : null;
}

export function registerAttributeMockRoutes(): void {
  registerMockRoute("GET", "/attributes", async (config) => {
    const query = queryOf(config);
    const q = query.get("q")?.trim().toLowerCase();
    const type = query.get("dataType");
    const active = query.get("active");
    const page = Math.max(0, Number(query.get("page")) || 0);
    const size = Math.min(200, Math.max(1, Number(query.get("size")) || 20));
    const sort = (query.get("sort") ?? "sortOrder,asc").split(",");
    let rows = [...(await mockDictionary())];
    if (q)
      rows = rows.filter(
        (a) => a.code.toLowerCase().includes(q) || a.name.toLowerCase().includes(q),
      );
    if (type) rows = rows.filter((a) => a.dataType === type);
    if (active !== null) rows = rows.filter((a) => a.active === (active === "true"));
    const key = (sort[0] ?? "sortOrder") as "sortOrder" | "code" | "name";
    const direction = sort[1] === "desc" ? -1 : 1;
    rows.sort(
      (a, b) =>
        direction *
        (key === "sortOrder"
          ? a.sortOrder - b.sortOrder
          : String(a[key]).localeCompare(String(b[key]))),
    );
    return ok(pageOf(rows.map(sortValues), page, size));
  });

  registerMockRoute("GET", "/attributes/:id", async (config) => {
    const attribute = await findMockAttribute(pathParams(config).id ?? "");
    return attribute ? ok(sortValues(attribute)) : attributeNotFound();
  });

  registerMockRoute("POST", "/attributes", async (config) => {
    const body = bodyOf(config);
    const code = text(body.code).toUpperCase();
    if (!ATTRIBUTE_CODE.test(code))
      return validationFailed(
        "code",
        "Attribute code must be A-Z, 0-9 or underscore, 1-50 characters",
      );
    if (typeof body.dataType !== "string" || !TYPES.includes(body.dataType as MockAttrType))
      return validationFailed("dataType", "dataType is required");
    const read = readDetails(body);
    if (read.error) return read.error;
    const rows = await mockDictionary();
    if (rows.some((a) => a.code === code))
      return fail(409, "ATTRIBUTE_CODE_ALREADY_EXISTS", `Attribute ${code} exists`);
    const created: MockAttribute = {
      attributeId: crypto.randomUUID(),
      code,
      dataType: body.dataType as MockAttrType,
      ...read.details,
      active: true,
      version: 0,
      values: [],
    };
    rows.push(created);
    return ok(created, 201);
  });

  registerMockRoute("PUT", "/attributes/:id", async (config) => {
    const attribute = await findMockAttribute(pathParams(config).id ?? "");
    if (!attribute) return attributeNotFound();
    const body = bodyOf(config);
    if (typeof body.version !== "number") return validationFailed("version", "version is required");
    if (typeof body.active !== "boolean") return validationFailed("active", "active is required");
    const read = readDetails(body);
    if (read.error) return read.error;
    if (body.version !== attribute.version) return optimisticLock();
    Object.assign(attribute, read.details, { active: body.active, version: attribute.version + 1 });
    return ok(sortValues(attribute));
  });

  registerMockRoute("DELETE", "/attributes/:id", async (config) => {
    const attribute = await findMockAttribute(pathParams(config).id ?? "");
    if (!attribute) return attributeNotFound();
    const version = versionParam(config);
    if (version === null) return validationFailed("version", "version is required");
    if (version !== attribute.version) return optimisticLock();
    if (await isMockAttributeInUse(attribute.attributeId))
      return fail(409, "ATTRIBUTE_IN_USE", `Attribute ${attribute.code} is in use`);
    const rows = await mockDictionary();
    rows.splice(rows.indexOf(attribute), 1);
    return ok(null);
  });

  registerMockRoute("POST", "/attributes/:id/values", async (config) => {
    const attribute = await findMockAttribute(pathParams(config).id ?? "");
    if (!attribute) return attributeNotFound();
    const body = bodyOf(config);
    if (!holdsValues(attribute.dataType))
      return validationFailed(
        "attribute",
        `A ${attribute.dataType} attribute has no list of values`,
      );
    const code = text(body.code).toUpperCase();
    if (!VALUE_CODE.test(code))
      return validationFailed(
        "code",
        "Value code must be A-Z, 0-9, underscore or hyphen, 1-50 characters",
      );
    const read = readValueDetails(attribute, body);
    if (read.error) return read.error;
    if (attribute.values.some((v) => v.code === code))
      return fail(
        409,
        "ATTRIBUTE_CODE_ALREADY_EXISTS",
        `Attribute ${attribute.code} already has a value ${code}`,
      );
    const value: MockAttrValue = {
      valueId: crypto.randomUUID(),
      code,
      ...read.details,
      active: true,
      version: 0,
    };
    attribute.values.push(value);
    return ok(sortValues(attribute), 201);
  });

  registerMockRoute("PUT", "/attributes/:id/values/:valueId", async (config) => {
    const attribute = await findMockAttribute(pathParams(config).id ?? "");
    if (!attribute) return attributeNotFound();
    const value = attribute.values.find((v) => v.valueId === pathParams(config).valueId);
    if (!value) return valueNotFound();
    const body = bodyOf(config);
    if (typeof body.version !== "number") return validationFailed("version", "version is required");
    if (typeof body.active !== "boolean") return validationFailed("active", "active is required");
    if (body.version !== value.version) return optimisticLock();
    const read = readValueDetails(attribute, body);
    if (read.error) return read.error;
    Object.assign(value, read.details, { active: body.active, version: value.version + 1 });
    return ok(sortValues(attribute));
  });

  registerMockRoute("DELETE", "/attributes/:id/values/:valueId", async (config) => {
    const attribute = await findMockAttribute(pathParams(config).id ?? "");
    if (!attribute) return attributeNotFound();
    const value = attribute.values.find((v) => v.valueId === pathParams(config).valueId);
    if (!value) return valueNotFound();
    const version = versionParam(config);
    if (version === null) return validationFailed("version", "version is required");
    if (version !== value.version) return optimisticLock();
    if (await isMockValueInUse(value.valueId))
      return fail(409, "ATTRIBUTE_IN_USE", `Value ${value.valueId} is in use`);
    attribute.values.splice(attribute.values.indexOf(value), 1);
    return ok(sortValues(attribute));
  });
}
