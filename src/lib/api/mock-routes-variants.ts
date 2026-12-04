/**
 * Mock routes — biến thể, ảnh theo biến thể (BE PR #71 `ProductVariantController`,
 * `ProductMediaController`).
 *
 * Trả đúng hình response BE (VariantResponse kèm `rotatable` của BE #490, không `inventoryItemId` từ BE #491) để
 * `features/product/variant-api.ts` chạy một luồng cho cả mock lẫn BE thật (MediaResponse như BE). Dữ liệu khởi tạo từ
 * các SKU trong mock-data (mỗi SKU mock = một biến thể). Logistics của từng biến thể vẫn giữ ở đây
 * (kho `logistics`) nhưng chỉ phục vụ mock `/inventory/items` — BE PR #119 đã bỏ route logistics
 * theo SKU dưới sản phẩm.
 */

import { SKU_INPUT_PATTERN } from "@/lib/validation/sku";

import { registerMockRoute } from "./mock-adapter";
import { mockCustomerPriceUsesSku } from "./mock-customer-price-store";
import {
  ensureAttributeStore,
  mockAxesOf,
  mockDictionary,
  resetAttributeMockStore,
  setMockAxes,
} from "./mock-attribute-store";
import { beProductStatus, recordMockHistory } from "./mock-product-history";
import { allMockProducts, findMockProduct, mockProductAcceptsChanges } from "./mock-product-store";
import {
  bodyOf as body,
  fail,
  ok,
  pageOf,
  pathParams as params,
  queryOf,
  slugCode,
  text as str,
} from "./mock-route-utils";
import { comboKey, matrixDefaultName, planMatrix } from "./mock-variant-matrix";

import type { AxiosRequestConfig } from "axios";
import type { Sku } from "@/lib/mock-data";
import type { MockAttribute, MockAxisRow } from "./mock-attribute-store";
import type { MatrixAxis } from "./mock-variant-matrix";

/** Docs 01 §5.1 (chốt lại 2026-12-04, vòng đời mới), BE `VariantStatus`. */
type VariantStatus = "DRAFT" | "PUBLISHED" | "UNPUBLISHED" | "OBSOLETE";
/** BE `VariantUnpublishedCause`: có khi và chỉ khi UNPUBLISHED (`ck_variants_unpublished_cause`). */
type UnpublishedCause = "PRODUCT" | "OWN";

/** BE `VariantOptionResponse`. */
interface MockOption {
  attributeId: string;
  attributeCode: string;
  valueId: string;
  valueCode: string;
  label: string;
}

interface MockVariant {
  variantId: string;
  productId: string;
  sku: string;
  name: string;
  status: VariantStatus;
  defaultVariant: boolean;
  attributeSignature: string | null;
  position: number;
  obsoletedAt: string | null;
  version: number;
  options: MockOption[];
  /** Lần xuất bản gần nhất — có khi và chỉ khi PUBLISHED (`ck_variants_published`). */
  publishedAt: string | null;
  unpublishedCause: UnpublishedCause | null;
  /** Mô tả riêng (ADR-0013): HTML của Tiptap; thiếu / null = dùng mô tả của sản phẩm. */
  description?: string | null;
}

/**
 * Logistics của hồ sơ hàng tồn (BE PR #119), khoá theo id biến thể — nguồn của mock `/inventory/items`. Không có số
 * đo: BE #396 bỏ khỏi hồ sơ, số đo là của thùng (docs 01 BR-03, `mock-routes-uom-conversions.ts`).
 */
export interface MockLogistics {
  skuId: string;
  sku: string;
  version: number;
  unitOfMeasure: string;
  barcode: string | null;
}

interface MockMedia {
  mediaId: string;
  variantId: string;
  kind: string;
  url: string | null;
  originalName: string | null;
  contentType: string | null;
  sizeBytes: number | null;
  storedAt: string | null;
  renditions: {
    edge: number;
    width: number;
    height: number;
    contentType: string;
    sizeBytes: number;
  }[];
  altText: string | null;
  sortOrder: number;
  primary: boolean;
  published: boolean;
  publishedAt: string | null;
  publishedBy: string | null;
  uploadedBy: string | null;
  /** Issue #286 — `MediaResponse.publishedByName` / `uploadedByName`. */
  publishedByName: string | null;
  uploadedByName: string | null;
  uploadedAt: string | null;
  version: number;
}

/** Người tải ảnh lên / xuất bản ảnh trong mock (BE không còn bốn mắt khi xuất bản ảnh). */
const MOCK_UPLOADER = "mock-uploader";
const MOCK_PUBLISHER = "mock-user";
const NEXT: Record<VariantStatus, readonly VariantStatus[]> = {
  DRAFT: ["PUBLISHED", "OBSOLETE"],
  PUBLISHED: ["UNPUBLISHED", "OBSOLETE"],
  UNPUBLISHED: ["PUBLISHED", "OBSOLETE"],
  OBSOLETE: [],
};

/**
 * Seed SKU (vòng đời cũ Active / Blocked / Obsolete) → vòng đời mới như migration BE V20270314000100: Active của sản
 * phẩm Published → PUBLISHED; Active của sản phẩm chưa Published → UNPUBLISHED (PRODUCT); Blocked → UNPUBLISHED (OWN).
 * ASSUMPTION: seed không có cờ "đánh dấu lên sàn" — coi SKU Active (có ảnh đã xuất bản trong mock cũ) là đã đánh dấu.
 */
function seedLifecycle(
  sku: Sku,
  productStatus: string | undefined,
): Pick<MockVariant, "status" | "unpublishedCause" | "publishedAt"> {
  switch (sku.status) {
    case "Active":
      return productStatus === "Published"
        ? { status: "PUBLISHED", unpublishedCause: null, publishedAt: "2026-03-14T12:00:00+07:00" }
        : { status: "UNPUBLISHED", unpublishedCause: "PRODUCT", publishedAt: null };
    case "Blocked":
      return { status: "UNPUBLISHED", unpublishedCause: "OWN", publishedAt: null };
    case "Obsolete":
      return { status: "OBSOLETE", unpublishedCause: null, publishedAt: null };
  }
}

let variantsPromise: Promise<MockVariant[]> | null = null;
const logistics = new Map<string, MockLogistics>();
const media = new Map<string, MockMedia[]>();

export function resetVariantMockStore(): void {
  variantsPromise = null;
  logistics.clear();
  media.clear();
  resetAttributeMockStore();
}

/** Biến thể mock: mỗi SKU của mock-data là một biến thể, tuỳ chọn suy ra từ trục + từ điển. */
function store(): Promise<MockVariant[]> {
  variantsPromise ??= buildStore();
  return variantsPromise;
}

async function buildStore(): Promise<MockVariant[]> {
  const { skus } = await import("@/lib/mock-data");
  const productStatus = new Map((await allMockProducts()).map((p) => [p.productId, p.status]));
  await ensureAttributeStore();
  const dictionary = await mockDictionary();
  const axesByProduct = new Map<string, MockAxisRow[]>();
  for (const productId of new Set(skus.map((sku) => sku.productId))) {
    axesByProduct.set(productId, await mockAxesOf(productId));
  }
  const seen = new Set<string>();
  return skus.map((sku, i) => {
    const first = !seen.has(sku.productId);
    seen.add(sku.productId);
    const lifecycle = seedLifecycle(sku, productStatus.get(sku.productId));
    const status = lifecycle.status;
    logistics.set(sku.skuId, {
      ...defaultLogistics(sku.skuId, sku.skuId),
      unitOfMeasure: sku.uom.toUpperCase(),
      barcode: sku.barcode || null,
    });
    media.set(
      sku.skuId,
      sku.imageUrl
        ? [
            newMedia(sku.skuId, {
              url: sku.imageUrl,
              primary: true,
              // Ảnh của SKU đang bán trong seed cũ đã xuất bản — quy cách ngừng do sản phẩm về lại được
              published: sku.status === "Active",
            }),
          ]
        : [],
    );
    return {
      variantId: sku.skuId,
      productId: sku.productId,
      sku: sku.skuId,
      name: sku.variantLabel,
      defaultVariant: first,
      attributeSignature:
        Object.entries(sku.attributes)
          .map(([k, v]) => `${k.toUpperCase()}=${v.toUpperCase()}`)
          .join(";") || null,
      position: i,
      obsoletedAt: status === "OBSOLETE" ? "2026-09-01T00:00:00Z" : null,
      version: 0,
      ...lifecycle,
      options: optionsOfSku(sku, axesByProduct.get(sku.productId) ?? [], dictionary),
    };
  });
}

/** Giá trị của SKU trên từng trục của sản phẩm (khớp theo khoá thuộc tính `ATTR-<KHOÁ>` và mã giá trị). */
function optionsOfSku(sku: Sku, axes: MockAxisRow[], dictionary: MockAttribute[]): MockOption[] {
  return axes.flatMap((axis) => {
    const attribute = dictionary.find((a) => a.attributeId === axis.attributeId);
    const raw = Object.entries(sku.attributes).find(
      ([key]) => `ATTR-${slugCode(key)}` === axis.attributeId,
    );
    const value = raw && attribute?.values.find((v) => v.code === slugCode(raw[1]));
    return attribute && value
      ? [
          {
            attributeId: attribute.attributeId,
            attributeCode: attribute.code,
            valueId: value.valueId,
            valueCode: value.code,
            label: value.label,
          },
        ]
      : [];
  });
}

function defaultLogistics(skuId: string, sku: string): MockLogistics {
  return {
    skuId,
    sku,
    version: 0,
    unitOfMeasure: "EACH",
    barcode: null,
  };
}

function newMedia(variantId: string, over: Partial<MockMedia> = {}): MockMedia {
  const now = new Date().toISOString();
  return {
    mediaId: crypto.randomUUID(),
    variantId,
    kind: "IMAGE",
    url: null,
    originalName: null,
    contentType: "image/jpeg",
    sizeBytes: null,
    storedAt: now,
    renditions: [],
    altText: null,
    sortOrder: 0,
    primary: false,
    published: false,
    publishedAt: null,
    publishedBy: null,
    uploadedBy: MOCK_UPLOADER,
    // Issue #286: cột lưu username → BE trả chính username làm tên
    publishedByName: null,
    uploadedByName: MOCK_UPLOADER,
    uploadedAt: now,
    version: 0,
    ...over,
  };
}

/** Id mock của hồ sơ hàng tồn mà mock `/inventory/items` dựng từ kho logistics — `item-<variantId>`. */
export const inventoryItemIdOf = (variantId: string): string => `item-${variantId}`;

/**
 * BE #490 (Q9): cờ cho phép xoay thùng của quy cách gốc, khoá theo id biến thể; vắng = true (mặc định của BE).
 */
const rotatableFlags = new Map<string, boolean>();

/** BE `VariantResponse`: không còn `inventoryItemId` (BE #491 — quy cách gốc không có hồ sơ hàng tồn), có `rotatable`. */
const toResponse = (variant: MockVariant) => ({
  ...variant,
  rotatable: rotatableFlags.get(variant.variantId) ?? true,
});

async function find(config: AxiosRequestConfig) {
  const { id, variantId } = params(config);
  return (await store()).find((v) => v.productId === id && v.variantId === variantId);
}

const variantNotFound = () => fail(404, "VARIANT_NOT_FOUND", "Variant not found");
const productNotFound = () => fail(404, "PRODUCT_NOT_FOUND", "Product not found");
const productNotChangeable = () =>
  fail(
    409,
    "INVALID_PRODUCT_STATUS_TRANSITION",
    "The product is discontinued and accepts no change",
  );

/**
 * BE `ProductVariantService.requireChangeable`: sản phẩm phải tồn tại và nhận thay đổi (chưa ngừng kinh doanh),
 * kèm thông tin để sinh SKU / tên.
 */
async function changeableProduct(productId: string | undefined) {
  const product = await findMockProduct(productId ?? "");
  if (!product) return { error: productNotFound() };
  if (!mockProductAcceptsChanges(product)) {
    return {
      error: fail(
        409,
        "INVALID_PRODUCT_STATUS_TRANSITION",
        `Product ${product.productId} is ${product.status} and accepts no change`,
      ),
    };
  }
  return { product };
}

/** Trục của sản phẩm cùng từ điển, để đối chiếu tuỳ chọn gửi lên. */
async function axesWithDictionary(productId: string | undefined) {
  const dictionary = await mockDictionary();
  const rows = await mockAxesOf(productId ?? "");
  return rows.flatMap((row) => {
    const attribute = dictionary.find((a) => a.attributeId === row.attributeId);
    return attribute ? [{ row, attribute }] : [];
  });
}

/** Tuỳ chọn gửi lên → đúng một giá trị mỗi trục, hoặc mã lỗi BE `VARIANT_OPTIONS_INVALID`. */
async function resolveOptions(
  productId: string | undefined,
  raw: unknown,
  /** Giá trị đang mang thì được giữ dù đã bị vô hiệu (BE: chỉ giá trị mới chọn phải còn dùng). */
  keepValueIds: readonly string[] = [],
): Promise<{ options: MockOption[] } | { error: ReturnType<typeof fail> }> {
  const axes = await axesWithDictionary(productId);
  const ids = Array.isArray(raw) ? raw.filter((v): v is string => typeof v === "string") : [];
  if (axes.length === 0) {
    return ids.length === 0
      ? { options: [] }
      : {
          error: fail(
            400,
            "VARIANT_OPTIONS_INVALID",
            "This product has no axes, so a variant carries no options",
          ),
        };
  }
  const options: MockOption[] = [];
  for (const { row, attribute } of axes) {
    const chosen = attribute.values.filter(
      (v) => row.optionValueIds.includes(v.valueId) && ids.includes(v.valueId),
    );
    const value = chosen[0];
    if (chosen.length !== 1 || !value) {
      return {
        error: fail(
          400,
          "VARIANT_OPTIONS_INVALID",
          `Axis ${attribute.code} needs exactly one value`,
        ),
      };
    }
    if (!value.active && !keepValueIds.includes(value.valueId)) {
      return {
        error: fail(400, "VARIANT_OPTIONS_INVALID", `Value ${value.code} is inactive`),
      };
    }
    options.push({
      attributeId: attribute.attributeId,
      attributeCode: attribute.code,
      valueId: value.valueId,
      valueCode: value.code,
      label: value.label,
    });
  }
  if (ids.length !== options.length) {
    return {
      error: fail(400, "VARIANT_OPTIONS_INVALID", "A value is not an option of this product"),
    };
  }
  return { options };
}

const signatureOf = (options: MockOption[], sku: string) =>
  options.length > 0
    ? options.map((o) => `${o.attributeCode}=${o.valueCode}`).join(";")
    : `SKU=${sku}`;

/**
 * BE `VariantRequest`: sản phẩm có trục → sku / name tuỳ chọn (sinh theo mã sản phẩm + tuỳ chọn);
 * không có trục → sku / name bắt buộc. `current` = biến thể đang sửa (thiếu sku / name thì giữ).
 */
async function readVariant(
  product: { productId: string; name: string },
  raw: Record<string, unknown>,
  current?: MockVariant,
) {
  const resolved = await resolveOptions(
    product.productId,
    raw.optionValueIds,
    current?.options.map((o) => o.valueId),
  );
  const hasAxes = (await mockAxesOf(product.productId)).length > 0;
  const errors: { field: string; message: string }[] = [];
  let sku = str(raw.sku).toUpperCase();
  let name = str(raw.name);
  if ("error" in resolved) return { error: resolved.error, errors };
  const { options } = resolved;
  if (!sku) {
    if (current) sku = current.sku;
    else if (hasAxes)
      sku = [product.productId, ...options.map((o) => o.valueCode)].join("-").toUpperCase();
  }
  if (!name) {
    if (current) name = current.name;
    else if (hasAxes)
      name = matrixDefaultName(
        product.name,
        options.map((o) => ({ option: o })),
      );
  }
  if (!sku || !SKU_INPUT_PATTERN.test(sku))
    errors.push({ field: "sku", message: "sku is invalid" });
  if (!name) errors.push({ field: "name", message: "name is required" });
  return { error: null, errors, sku, name, options, signature: signatureOf(options, sku) };
}

function transition(target: VariantStatus) {
  return async (config: AxiosRequestConfig) => {
    const variant = await find(config);
    if (!variant) return variantNotFound();
    if (
      !NEXT[variant.status].includes(target) ||
      (target === "OBSOLETE" && variant.defaultVariant)
    ) {
      return fail(409, "INVALID_VARIANT_TRANSITION", `Variant cannot go to ${target}`);
    }
    const from = variant.status;
    variant.status = target;
    variant.obsoletedAt = target === "OBSOLETE" ? new Date().toISOString() : null;
    variant.publishedAt = null;
    variant.unpublishedCause = null;
    variant.version += 1;
    recordMockHistory(variant.productId, "VARIANT_STATUS", {
      subjectId: variant.variantId,
      fromStatus: from,
      toStatus: target,
    });
    return ok(toResponse(variant));
  };
}

/**
 * Kho mock khác giữ dữ liệu theo SKU (BE: bảng trỏ tới hồ sơ hàng tồn / mã SKU). `inUse` = BE
 * `inventory.item_in_use` có tham chiếu → không đổi SKU được; `rename` = dữ liệu nằm TRÊN hồ sơ hàng tồn
 * nên đi theo SKU mới (ON UPDATE CASCADE). Kho nào import ngược file này (vòng) thì tự đăng ký theo `key`
 * — đăng ký lại (module nạp lại / HMR) THAY bản cũ, không nhân đôi; kho không vòng thì gọi thẳng bên dưới.
 */
interface MockSkuReferences {
  inUse?: (sku: string) => boolean;
  rename?: (from: string, to: string) => void;
}
const skuReferences = new Map<string, MockSkuReferences>();

export function registerMockSkuReferences(key: string, references: MockSkuReferences): void {
  skuReferences.set(key, references);
}

/** Bảng giá riêng của khách (`catalog.customer_price`) đọc thẳng — không phụ thuộc thứ tự nạp module. */
const mockSkuInUse = (sku: string) =>
  mockCustomerPriceUsesSku(sku) || [...skuReferences.values()].some((r) => r.inUse?.(sku) ?? false);

/**
 * BE `inventory.guard_item_sku_rename` (V20261008000200): hồ sơ hàng tồn giữ nguyên id, SKU đi theo biến
 * thể, `version` + 1; dữ liệu trên hồ sơ (thông tin mua hàng, NCC mặc định) đi theo SKU mới.
 */
function renameMockSku(variant: MockVariant, next: string): void {
  const row = logistics.get(variant.variantId);
  if (row) logistics.set(variant.variantId, { ...row, sku: next, version: row.version + 1 });
  for (const references of skuReferences.values()) references.rename?.(variant.sku, next);
}

/** Thêm một biến thể mới (không phải tổ hợp đầu tiên của biến thể mặc định chưa gán). */
function newVariant(
  all: MockVariant[],
  productId: string,
  fields: Pick<MockVariant, "sku" | "name" | "attributeSignature" | "options"> &
    Partial<Pick<MockVariant, "defaultVariant" | "position">>,
): MockVariant {
  const variant: MockVariant = {
    variantId: crypto.randomUUID(),
    productId,
    status: "DRAFT",
    defaultVariant: fields.defaultVariant ?? !all.some((v) => v.productId === productId),
    position: fields.position ?? all.filter((v) => v.productId === productId).length,
    obsoletedAt: null,
    version: 0,
    publishedAt: null,
    unpublishedCause: null,
    sku: fields.sku,
    name: fields.name,
    attributeSignature: fields.attributeSignature,
    options: fields.options,
  };
  all.push(variant);
  logistics.set(variant.variantId, defaultLogistics(variant.variantId, variant.sku));
  media.set(variant.variantId, []);
  return variant;
}

/** Biến thể mặc định còn Nháp và chưa mang tuỳ chọn — sẽ nhận tổ hợp đầu tiên (BE `isUnassigned`). */
const unassignedDefault = (all: MockVariant[], productId: string) =>
  all.find(
    (v) =>
      v.productId === productId &&
      v.defaultVariant &&
      v.options.length === 0 &&
      v.status === "DRAFT",
  );

/** Gán các tuỳ chọn cho biến thể mặc định (SKU giữ nguyên) — ghi vào lịch sử như một lần sửa biến thể. */
function assignDefaultOptions(variant: MockVariant, options: MockOption[], name: string): void {
  const changed = ["name", "attributeSignature"];
  Object.assign(variant, {
    name,
    options,
    attributeSignature: signatureOf(options, variant.sku),
    version: variant.version + 1,
  });
  recordMockHistory(variant.productId, "VARIANT_UPDATED", {
    subjectId: variant.variantId,
    changedFields: changed,
  });
}

const toMatrixAxes = (
  axes: { row: { optionValueIds: string[] }; attribute: MockAttribute }[],
  restriction?: Map<string, string[]>,
): MatrixAxis[] =>
  axes.map(({ row, attribute }) => ({
    attributeId: attribute.attributeId,
    code: attribute.code,
    name: attribute.name,
    options: [...attribute.values]
      .filter(
        (v) =>
          v.active &&
          row.optionValueIds.includes(v.valueId) &&
          (restriction?.get(attribute.attributeId)?.includes(v.valueId) ?? true),
      )
      .sort((a, b) => a.sortOrder - b.sortOrder || a.code.localeCompare(b.code))
      .map((v) => ({ valueId: v.valueId, code: v.code, label: v.label })),
  }));

export function registerVariantMockRoutes(): void {
  // BE `GET /variants` (`VariantCatalogueController`, plan 2026-12-02 §5.2.1): biến thể của mọi sản phẩm.
  registerMockRoute("GET", "/variants", async (config) => {
    const query = queryOf(config);
    const products = new Map((await allMockProducts()).map((p) => [p.productId, p]));
    const term = (query.get("q") ?? "").trim().toLowerCase();
    const sku = (query.get("sku") ?? "").trim().toLowerCase();
    const statuses = query.getAll("status");
    const rows = (await store()).filter((v) => {
      const product = products.get(v.productId);
      const haystack = [v.sku, v.name, product?.name ?? "", product?.productId ?? ""]
        .join(" ")
        .toLowerCase();
      return (
        (!term || haystack.includes(term)) &&
        (!sku || v.sku.toLowerCase().includes(sku)) &&
        (!query.get("productId") || v.productId === query.get("productId")) &&
        (!query.get("categoryId") || product?.categoryId === query.get("categoryId")) &&
        (statuses.length === 0 || statuses.includes(v.status))
      );
    });
    const [key = "sku", dir] = (query.get("sort") ?? "").split(",");
    const field = key === "name" || key === "status" ? key : "sku";
    rows.sort((a, b) => (dir === "desc" ? -1 : 1) * a[field].localeCompare(b[field]));
    const page = Number(query.get("page") ?? 0);
    const size = Number(query.get("size") ?? 20);
    return ok(
      pageOf(
        rows.map((v) => {
          const product = products.get(v.productId);
          return {
            variantId: v.variantId,
            sku: v.sku,
            name: v.name,
            status: v.status,
            defaultVariant: v.defaultVariant,
            productId: v.productId,
            // Mock product mang mã ở `productId` (PRD-xxx), không có trường `code` riêng.
            productCode: product?.productId ?? null,
            productName: product?.name ?? null,
            productStatus: product ? beProductStatus(product.status) : null,
            categoryName: product?.categoryName ?? null,
          };
        }),
        page,
        size,
      ),
    );
  });

  // Trang quy cách trên cửa hàng (BE CatalogManagementController, kltn-docs 13 BR-18): giữ trong bộ nhớ mock. Lên sàn
  // là trạng thái của quy cách (docs 01 §5.1, chốt lại 2026-12-04) — bảng này chỉ còn slug / SEO.
  const shelf = new Map<
    string,
    {
      slug: string;
      seoTitle: string | null;
      seoDescription: string | null;
      firstPublishedAt: string | null;
      version: number;
    }
  >();
  const listingOf = async (config: AxiosRequestConfig) => {
    const variant = await find(config);
    if (!variant) return undefined;
    const product = await findMockProduct(variant.productId);
    const own = shelf.get(variant.variantId) ?? {
      slug: variant.sku
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, ""),
      seoTitle: null,
      seoDescription: null,
      firstPublishedAt: variant.publishedAt,
      version: 0,
    };
    shelf.set(variant.variantId, own);
    // Mock giữ status sản phẩm dạng chữ hiển thị; BE trả enum viết hoa (PUBLISHED…).
    const productStatus = beProductStatus(product?.status ?? "Draft");
    const published = variant.status === "PUBLISHED";
    return {
      variant,
      own,
      product,
      body: {
        productId: variant.productId,
        variantId: variant.variantId,
        sku: variant.sku,
        name: variant.name,
        status: variant.status,
        productStatus,
        slug: own.slug,
        seoTitle: own.seoTitle,
        seoDescription: own.seoDescription,
        published,
        publishedAt: variant.publishedAt,
        publishedBy: published ? MOCK_PUBLISHER : null,
        onStorefront: published && productStatus === "PUBLISHED",
        slugLocked: own.firstPublishedAt !== null,
        version: own.version,
        ...(variant.unpublishedCause ? { unpublishedCause: variant.unpublishedCause } : {}),
      },
    };
  };
  registerMockRoute("GET", "/products/:id/variants/:variantId/ecommerce", async (config) => {
    const found = await listingOf(config);
    return found ? ok(found.body) : fail(404, "VARIANT_NOT_FOUND", "Không tìm thấy biến thể");
  });
  registerMockRoute("PUT", "/products/:id/variants/:variantId/ecommerce", async (config) => {
    const found = await listingOf(config);
    if (!found) return fail(404, "VARIANT_NOT_FOUND", "Không tìm thấy biến thể");
    const input = body(config);
    const slug = str(input.slug);
    if (found.own.firstPublishedAt && slug !== found.own.slug)
      return fail(409, "CONFLICT", "Đường dẫn đã khoá");
    Object.assign(found.own, {
      slug,
      seoTitle: str(input.seoTitle) || null,
      seoDescription: str(input.seoDescription) || null,
      version: found.own.version + 1,
    });
    return ok((await listingOf(config))!.body);
  });
  // BE `ProductVariantService.publishVariant`: sản phẩm PUBLISHED trước (PRODUCT_NOT_PUBLISHED), rồi ≥ 1 ảnh riêng
  // đã xuất bản (PRODUCT_GALLERY_REQUIRED). Đã PUBLISHED → giữ nguyên.
  registerMockRoute("POST", "/products/:id/variants/:variantId/publication", async (config) => {
    const found = await listingOf(config);
    if (!found) return fail(404, "VARIANT_NOT_FOUND", "Không tìm thấy biến thể");
    const { variant, own, product } = found;
    if (!product || !mockProductAcceptsChanges(product)) return productNotChangeable();
    if (product.status !== "Published")
      return fail(409, "PRODUCT_NOT_PUBLISHED", "The product is not published");
    if (variant.status === "PUBLISHED") return ok(found.body);
    if (!NEXT[variant.status].includes("PUBLISHED"))
      return fail(409, "INVALID_VARIANT_TRANSITION", "Variant cannot go to PUBLISHED");
    if (!hasPublishedImage(variant.variantId))
      return fail(409, "PRODUCT_GALLERY_REQUIRED", "The variant needs a published image");
    const from = variant.status;
    publishVariant(variant);
    own.firstPublishedAt ??= variant.publishedAt;
    recordMockHistory(variant.productId, "VARIANT_STATUS", {
      subjectId: variant.variantId,
      fromStatus: from,
      toStatus: "PUBLISHED",
    });
    return ok((await listingOf(config))!.body);
  });
  // BE `unpublishVariant`: PUBLISHED → UNPUBLISHED (OWN), không lý do; đang ngừng DO SẢN PHẨM → thành OWN.
  registerMockRoute("POST", "/products/:id/variants/:variantId/unpublication", async (config) => {
    const found = await listingOf(config);
    if (!found) return fail(404, "VARIANT_NOT_FOUND", "Không tìm thấy biến thể");
    const { variant, product } = found;
    if (!product || !mockProductAcceptsChanges(product)) return productNotChangeable();
    if (variant.status === "UNPUBLISHED" && variant.unpublishedCause === "OWN")
      return ok(found.body);
    if (variant.status !== "UNPUBLISHED" && !NEXT[variant.status].includes("UNPUBLISHED"))
      return fail(409, "INVALID_VARIANT_TRANSITION", "Variant cannot go to UNPUBLISHED");
    const from = variant.status;
    unpublishVariant(variant, "OWN");
    recordMockHistory(variant.productId, "VARIANT_STATUS", {
      subjectId: variant.variantId,
      fromStatus: from,
      toStatus: "UNPUBLISHED",
    });
    return ok((await listingOf(config))!.body);
  });

  registerMockRoute("GET", "/products/:id/variants", async (config) => {
    const { id } = params(config);
    const rows = (await store()).filter((v) => v.productId === id);
    return ok({
      items: rows.map(toResponse),
      page: 0,
      size: Math.max(rows.length, 1),
      totalElements: rows.length,
      totalPages: rows.length ? 1 : 0,
      hasNext: false,
      hasPrevious: false,
    });
  });

  registerMockRoute("GET", "/products/:id/variants/:variantId", async (config) => {
    const variant = await find(config);
    return variant ? ok(toResponse(variant)) : variantNotFound();
  });

  registerMockRoute("POST", "/products/:id/variants", async (config) => {
    const { id } = params(config);
    const all = await store();
    const guard = await changeableProduct(id);
    if (guard.error) return guard.error;
    const read = await readVariant(guard.product, body(config));
    if (read.error) return read.error;
    const { sku, name, signature, options, errors } = read;
    if (errors.length || sku === undefined || name === undefined) {
      return fail(400, "VALIDATION_FAILED", "Invalid request data", errors);
    }
    // BE: chỉ tổ hợp đầu tiên của ma trận đi vào biến thể mặc định chưa gán; SKU gửi kèm = đổi tên SKU.
    const target = unassignedDefault(all, guard.product.productId);
    const firstOptions = (await axesWithDictionary(id)).map(
      ({ row, attribute }) =>
        [...attribute.values]
          .filter((v) => v.active && row.optionValueIds.includes(v.valueId))
          .sort((a, b) => a.sortOrder - b.sortOrder || a.code.localeCompare(b.code))[0]?.valueId,
    );
    const isFirst = options.length > 0 && options.every((o, i) => o.valueId === firstOptions[i]);
    if (target && isFirst) {
      if (sku !== target.sku && all.some((v) => v.sku === sku)) {
        return fail(409, "VARIANT_SKU_ALREADY_EXISTS", `SKU ${sku} is taken`);
      }
      if (str(body(config).sku) && sku !== target.sku) {
        // BE `translate`: trigger đổi SKU từ chối SKU đã được dùng → 409 INVALID_VARIANT_TRANSITION
        if (mockSkuInUse(target.sku)) {
          return fail(
            409,
            "INVALID_VARIANT_TRANSITION",
            "This SKU is referenced and can no longer be renamed",
          );
        }
        renameMockSku(target, sku);
        target.sku = sku;
      }
      assignDefaultOptions(target, options, name);
      return ok(toResponse(target), 201);
    }
    if (
      all.some((v) => v.sku === sku || (v.productId === id && v.attributeSignature === signature))
    ) {
      return fail(409, "VARIANT_SKU_ALREADY_EXISTS", `SKU ${sku} or its options are taken`);
    }
    const variant = newVariant(all, id ?? "", {
      sku,
      name,
      attributeSignature: signature,
      options,
    });
    if (body(config).rotatable === false) rotatableFlags.set(variant.variantId, false);
    recordMockHistory(variant.productId, "VARIANT_ADDED", { subjectId: variant.variantId });
    return ok(toResponse(variant), 201);
  });

  // BE `POST /products/{id}/variants/generation`: tạo các tổ hợp còn thiếu của ma trận (tối đa 100
  // mỗi lần, idempotent). `optionValueIds` (trục → giá trị) chỉ hạn chế các trục được nêu.
  registerMockRoute("POST", "/products/:id/variants/generation", async (config) => {
    const { id } = params(config);
    const all = await store();
    const guard = await changeableProduct(id);
    if (guard.error) return guard.error;
    const axes = await axesWithDictionary(id);
    if (axes.length === 0) {
      return fail(
        400,
        "VARIANT_OPTIONS_INVALID",
        "This product has no axes to generate variants from",
      );
    }
    const restriction = new Map<string, string[]>();
    const raw = body(config).optionValueIds;
    if (raw !== undefined && raw !== null) {
      if (typeof raw !== "object" || Array.isArray(raw)) {
        return fail(400, "VALIDATION_FAILED", "optionValueIds must map an axis to its values");
      }
      for (const [attributeId, ids] of Object.entries(raw as Record<string, unknown>)) {
        if (!axes.some(({ attribute }) => attribute.attributeId === attributeId)) {
          return fail(
            400,
            "VARIANT_OPTIONS_INVALID",
            `Attribute ${attributeId} is not an axis of this product`,
          );
        }
        restriction.set(attributeId, Array.isArray(ids) ? (ids as string[]) : []);
      }
    }
    for (const { row, attribute } of axes) {
      const offered = attribute.values.filter(
        (v) => v.active && row.optionValueIds.includes(v.valueId),
      );
      if (offered.length === 0) {
        return fail(
          400,
          "VARIANT_OPTIONS_INVALID",
          `Axis ${attribute.code} has no active option to generate from`,
        );
      }
      const wanted = restriction.get(attribute.attributeId);
      if (
        wanted &&
        (wanted.length === 0 || !wanted.every((w) => offered.some((o) => o.valueId === w)))
      ) {
        return fail(
          400,
          "VARIANT_OPTIONS_INVALID",
          `Axis ${attribute.code}: a value is not an active option`,
        );
      }
    }
    const mine = all.filter((v) => v.productId === id);
    const plan = planMatrix({
      productCode: guard.product.productId,
      productName: guard.product.name,
      axes: toMatrixAxes(axes, restriction),
      existingCombos: new Set(
        mine
          .filter((v) => v.options.length > 0)
          .map((v) => comboKey(v.options.map((o) => o.valueId))),
      ),
      existingSkus: new Set(all.map((v) => v.sku)),
      defaultUnassigned: Boolean(unassignedDefault(all, guard.product.productId)),
      bornWithMatrix: false,
    });
    if (plan.error) return plan.error;
    const target = unassignedDefault(all, guard.product.productId);
    if (plan.forDefault && target) {
      assignDefaultOptions(
        target,
        plan.forDefault.map(({ axis, option }) => ({
          attributeId: axis.attributeId,
          attributeCode: axis.code,
          valueId: option.valueId,
          valueCode: option.code,
          label: option.label,
        })),
        matrixDefaultName(guard.product.name, plan.forDefault),
      );
    }
    const created = plan.toInsert.map((planned) => {
      const options = planned.options.map(({ axis, option }) => ({
        attributeId: axis.attributeId,
        attributeCode: axis.code,
        valueId: option.valueId,
        valueCode: option.code,
        label: option.label,
      }));
      const variant = newVariant(all, guard.product.productId, {
        sku: planned.sku,
        name: planned.name,
        attributeSignature: signatureOf(options, planned.sku),
        options,
        defaultVariant: false,
      });
      recordMockHistory(variant.productId, "VARIANT_ADDED", { subjectId: variant.variantId });
      return variant;
    });
    return ok({ created: created.map(toResponse), skipped: plan.skipped }, 201);
  });

  registerMockRoute("PUT", "/products/:id/variants/:variantId", async (config) => {
    const variant = await find(config);
    if (!variant) return variantNotFound();
    const guard = await changeableProduct(variant.productId);
    if (guard.error) return guard.error;
    // `optionValueIds` vắng = giữ tuỳ chọn hiện có (BE).
    const raw = body(config);
    const read = await readVariant(
      guard.product,
      raw.optionValueIds === undefined
        ? { ...raw, optionValueIds: variant.options.map((o) => o.valueId) }
        : raw,
      variant,
    );
    if (read.error) return read.error;
    const { sku, name, signature, options, errors } = read;
    if (errors.length || sku === undefined || name === undefined) {
      return fail(400, "VALIDATION_FAILED", "Invalid request data", errors);
    }
    const sameOptions =
      options.map((o) => o.valueId).join("|") === variant.options.map((o) => o.valueId).join("|");
    if ((sku !== variant.sku || !sameOptions) && variant.status !== "DRAFT") {
      return fail(
        409,
        "INVALID_VARIANT_TRANSITION",
        "The SKU and options of a variant are fixed once it has left DRAFT",
      );
    }
    // BE `requireSkuUnused`: SKU đã được dùng (vd có dòng danh mục NCC) thì không đổi được nữa
    if (sku !== variant.sku && mockSkuInUse(variant.sku)) {
      return fail(
        409,
        "INVALID_VARIANT_TRANSITION",
        "This SKU is referenced and can no longer be renamed",
      );
    }
    if (sku !== variant.sku) renameMockSku(variant, sku);
    const nextSignature =
      variant.options.length === 0 && options.length === 0 ? variant.attributeSignature : signature;
    // BE `VariantRequest.rotatable`: null = giữ nguyên; sửa được ở mọi trạng thái
    const rotatable = typeof raw.rotatable === "boolean" ? raw.rotatable : undefined;
    const rotatableChanged =
      rotatable !== undefined && rotatable !== (rotatableFlags.get(variant.variantId) ?? true);
    if (rotatable !== undefined) rotatableFlags.set(variant.variantId, rotatable);
    const changed = [
      ...(sku !== variant.sku ? ["sku"] : []),
      ...(name !== variant.name ? ["name"] : []),
      ...(nextSignature !== variant.attributeSignature ? ["attributeSignature"] : []),
      ...(rotatableChanged ? ["rotatable"] : []),
    ];
    Object.assign(variant, {
      sku,
      name,
      options,
      attributeSignature: nextSignature,
      version: variant.version + 1,
    });
    if (changed.length > 0) {
      recordMockHistory(variant.productId, "VARIANT_UPDATED", {
        subjectId: variant.variantId,
        changedFields: changed,
      });
    }
    return ok(toResponse(variant));
  });

  registerMockRoute("POST", "/products/:id/variants/:variantId/obsoletion", transition("OBSOLETE"));

  // BE `PUT …/variants/{id}/description` (ADR-0013): `html` rỗng / null gỡ mô tả. BE lọc HTML; mock giữ nguyên.
  registerMockRoute("PUT", "/products/:id/variants/:variantId/description", async (config) => {
    const variant = await find(config);
    if (!variant) return variantNotFound();
    const html = str(body(config).html).trim() || null;
    if (html !== (variant.description ?? null)) {
      Object.assign(variant, { description: html, version: variant.version + 1 });
      recordMockHistory(variant.productId, "VARIANT_UPDATED", {
        subjectId: variant.variantId,
        changedFields: ["description"],
      });
    }
    return ok(toResponse(variant));
  });

  registerMockRoute("GET", "/products/:id/variants/:variantId/media", async (config) => {
    const variant = await find(config);
    return variant ? ok(media.get(variant.variantId) ?? []) : variantNotFound();
  });

  registerMockRoute("POST", "/products/:id/variants/:variantId/media", async (config) => {
    const variant = await find(config);
    if (!variant) return variantNotFound();
    if (variant.status === "OBSOLETE") {
      return fail(409, "INVALID_VARIANT_TRANSITION", "An obsolete variant takes no new images");
    }
    const file = config.data instanceof FormData ? config.data.get("file") : null;
    const list = media.get(variant.variantId) ?? [];
    const created = newMedia(variant.variantId, {
      originalName: file instanceof File ? file.name : "upload.jpg",
      contentType: file instanceof File ? file.type : "image/jpeg",
      sizeBytes: file instanceof File ? file.size : null,
      // Mock không có kho ảnh: xem trước bằng object URL của chính file vừa chọn.
      url:
        file instanceof File && typeof URL.createObjectURL === "function"
          ? URL.createObjectURL(file)
          : null,
      renditions: [{ edge: 320, width: 320, height: 320, contentType: "image/webp", sizeBytes: 1 }],
      sortOrder: list.length,
      primary: list.length === 0,
    });
    media.set(variant.variantId, [...list, created]);
    recordMockHistory(variant.productId, "MEDIA", { subjectId: created.mediaId });
    return ok(created, 201);
  });

  registerMockRoute("PUT", "/products/:id/variants/:variantId/media/:mediaId", async (config) => {
    const variant = await find(config);
    const list = variant ? (media.get(variant.variantId) ?? []) : [];
    const target = list.find((m) => m.mediaId === params(config).mediaId);
    if (!variant || !target) return fail(404, "MEDIA_NOT_FOUND", "Media not found");
    const b = body(config);
    if (b.primary === true) list.forEach((m) => (m.primary = m.mediaId === target.mediaId));
    target.altText = str(b.altText) || null;
    if (typeof b.sortOrder === "number") target.sortOrder = b.sortOrder;
    target.version += 1;
    return ok(target);
  });

  registerMockRoute(
    "DELETE",
    "/products/:id/variants/:variantId/media/:mediaId",
    async (config) => {
      const variant = await find(config);
      if (!variant) return variantNotFound();
      const list = media.get(variant.variantId) ?? [];
      media.set(
        variant.variantId,
        list.filter((m) => m.mediaId !== params(config).mediaId),
      );
      recordMockHistory(variant.productId, "MEDIA", { subjectId: params(config).mediaId });
      return { status: 204, data: null, headers: {} };
    },
  );

  registerMockRoute(
    "POST",
    "/products/:id/variants/:variantId/media/publication",
    async (config) => {
      const variant = await find(config);
      if (!variant) return variantNotFound();
      const ids = Array.isArray(body(config).mediaIds) ? (body(config).mediaIds as string[]) : [];
      const list = media.get(variant.variantId) ?? [];
      const chosen = list.filter((m) => ids.includes(m.mediaId));
      if (chosen.length === 0) return fail(400, "VALIDATION_FAILED", "mediaIds is required");
      const now = new Date().toISOString();
      chosen.forEach((m) =>
        Object.assign(m, {
          published: true,
          publishedAt: now,
          publishedBy: MOCK_PUBLISHER,
          publishedByName: MOCK_PUBLISHER,
        }),
      );
      chosen.forEach((m) =>
        recordMockHistory(variant.productId, "MEDIA", { subjectId: m.mediaId }),
      );
      return ok(chosen);
    },
  );

  registerMockRoute(
    "POST",
    "/products/:id/variants/:variantId/media/:mediaId/withdrawal",
    async (config) => {
      const variant = await find(config);
      const target =
        variant &&
        (media.get(variant.variantId) ?? []).find((m) => m.mediaId === params(config).mediaId);
      if (!target) return fail(404, "MEDIA_NOT_FOUND", "Media not found");
      Object.assign(target, {
        published: false,
        publishedAt: null,
        publishedBy: null,
        publishedByName: null,
      });
      recordMockHistory(variant.productId, "MEDIA", { subjectId: target.mediaId });
      return ok(target);
    },
  );

  const downloadUrl = async (config: AxiosRequestConfig) => {
    const variant = await find(config);
    const target =
      variant &&
      (media.get(variant.variantId) ?? []).find((m) => m.mediaId === params(config).mediaId);
    if (!target) return fail(404, "MEDIA_NOT_FOUND", "Media not found");
    if (!target.url) return fail(503, "STORAGE_ERROR", "Mock has no image store");
    return ok({ url: target.url, expiresAt: new Date(Date.now() + 5 * 60_000).toISOString() });
  };
  registerMockRoute(
    "GET",
    "/products/:id/variants/:variantId/media/:mediaId/download-url",
    downloadUrl,
  );
  registerMockRoute(
    "GET",
    "/products/:id/variants/:variantId/media/:mediaId/renditions/:edge/download-url",
    downloadUrl,
  );
}

/* ── Hàm dùng chung cho các file route mock khác ───────────────────────── */

/** Logistics của mọi biến thể kèm id hồ sơ hàng tồn — nguồn của mock `/inventory/items`. */
export async function mockInventoryItemRows(): Promise<{ id: string; row: MockLogistics }[]> {
  return (await store()).flatMap((v) => {
    const row = logistics.get(v.variantId);
    return row ? [{ id: inventoryItemIdOf(v.variantId), row }] : [];
  });
}

/** Biến thể `variantId` của sản phẩm `productId` (BE `variantSku(productId, variantId)`), không có → undefined. */
export async function findMockVariant(
  productId: string,
  variantId: string,
): Promise<MockVariant | undefined> {
  return (await store()).find((v) => v.productId === productId && v.variantId === variantId);
}

/** Biến thể có mã SKU này (mã đã chuẩn hoá) — mock giá chuẩn đọc tên và chữ ký SKU riêng của khách. */
export async function findMockVariantBySku(
  sku: string,
): Promise<Pick<MockVariant, "productId" | "sku" | "name" | "attributeSignature"> | undefined> {
  return (await store()).find((v) => v.sku === sku);
}

/** BE `ProductService.nameForSku(code).isPresent()`: SKU có trong danh mục biến thể (mã đã chuẩn hoá). */
export async function mockSkuExists(sku: string): Promise<boolean> {
  return (await store()).some((v) => v.sku === sku);
}

/** Hồ sơ hàng tồn của biến thể (giữ `version` dùng chung); null khi SKU chưa có hồ sơ. */
export function mockItemRowOf(variantId: string): MockLogistics | null {
  return logistics.get(variantId) ?? null;
}

/**
 * Issue #286 — `ProductVersionResponse.subjectSku` / `subjectLabel` của một dòng lịch sử: biến thể →
 * SKU + tên biến thể; ảnh → SKU của biến thể + tên file. Đối tượng đã xoá (hoặc id không phải biến thể /
 * ảnh) → rỗng, như BE.
 */
export async function mockHistorySubject(
  subjectId: string,
): Promise<{ subjectSku?: string; subjectLabel?: string }> {
  const variants = await store();
  const variant = variants.find((v) => v.variantId === subjectId);
  if (variant) return { subjectSku: variant.sku, subjectLabel: variant.name };
  for (const [variantId, list] of media) {
    const image = list.find((m) => m.mediaId === subjectId);
    if (!image) continue;
    const owner = variants.find((v) => v.variantId === variantId);
    return {
      ...(owner ? { subjectSku: owner.sku } : {}),
      ...(image.originalName ? { subjectLabel: image.originalName } : {}),
    };
  }
  return {};
}

/** Biến thể của một sản phẩm (đã sắp theo vị trí). */
export async function mockVariantsOf(productId: string): Promise<MockVariant[]> {
  return (await store())
    .filter((v) => v.productId === productId)
    .sort((a, b) => a.position - b.position);
}

function hasPublishedImage(variantId: string): boolean {
  return (media.get(variantId) ?? []).some((m) => m.published);
}

function publishVariant(variant: MockVariant): void {
  variant.status = "PUBLISHED";
  variant.publishedAt = new Date().toISOString();
  variant.unpublishedCause = null;
  variant.version += 1;
}

function unpublishVariant(variant: MockVariant, cause: UnpublishedCause): void {
  variant.status = "UNPUBLISHED";
  variant.publishedAt = null;
  variant.unpublishedCause = cause;
  variant.version += 1;
}

/** Ngừng xuất bản sản phẩm: quy cách PUBLISHED ngừng theo, nguyên nhân PRODUCT (docs 01 §4.9 bước 1). */
export async function unpublishMockVariantsWithProduct(productId: string): Promise<void> {
  for (const variant of await mockVariantsOf(productId)) {
    if (variant.status !== "PUBLISHED") continue;
    unpublishVariant(variant, "PRODUCT");
    recordMockHistory(productId, "VARIANT_STATUS", {
      subjectId: variant.variantId,
      fromStatus: "PUBLISHED",
      toStatus: "UNPUBLISHED",
    });
  }
}

/**
 * Xuất bản lại sản phẩm: quy cách ngừng DO SẢN PHẨM về PUBLISHED; quy cách không còn ảnh riêng đã xuất bản ở lại
 * UNPUBLISHED và được trả về (`variantsLeftUnpublished`, docs 01 §4.9 bước 2, G19).
 */
export async function republishMockVariants(productId: string): Promise<string[]> {
  const left: string[] = [];
  for (const variant of await mockVariantsOf(productId)) {
    if (variant.status !== "UNPUBLISHED" || variant.unpublishedCause !== "PRODUCT") continue;
    if (!hasPublishedImage(variant.variantId)) {
      left.push(variant.variantId);
      continue;
    }
    publishVariant(variant);
    recordMockHistory(productId, "VARIANT_STATUS", {
      subjectId: variant.variantId,
      fromStatus: "UNPUBLISHED",
      toStatus: "PUBLISHED",
    });
  }
  return left;
}

/**
 * BE `ProductVariantService.obsoleteAll`: ngừng kinh doanh sản phẩm thì MỌI biến thể thành OBSOLETE,
 * kể cả biến thể mặc định; mỗi lần chuyển ghi lý do của sản phẩm vào lịch sử.
 */
export async function obsoleteMockVariants(productId: string, reason: string): Promise<void> {
  for (const variant of await mockVariantsOf(productId)) {
    if (variant.status === "OBSOLETE") continue;
    const from = variant.status;
    variant.status = "OBSOLETE";
    variant.obsoletedAt = new Date().toISOString();
    variant.publishedAt = null;
    variant.unpublishedCause = null;
    variant.version += 1;
    recordMockHistory(productId, "VARIANT_STATUS", {
      subjectId: variant.variantId,
      fromStatus: from,
      toStatus: "OBSOLETE",
      reason,
    });
  }
}

/** `DELETE /products/{id}` xoá cả biến thể, logistics và ảnh của sản phẩm nháp. */
export async function deleteMockProductVariants(productId: string): Promise<void> {
  const all = await store();
  for (const variant of all.filter((v) => v.productId === productId)) {
    logistics.delete(variant.variantId);
    media.delete(variant.variantId);
    all.splice(all.indexOf(variant), 1);
  }
  const { dropMockProductAttributes } = await import("./mock-attribute-store");
  dropMockProductAttributes(productId);
}

interface MockOpenReference {
  kind: "PRODUCTION_ORDER_LINE" | "SALES_ORDER_LINE";
  documentNumber: string;
  documentId: string;
  sku: string;
}

/** Số chứng từ tối đa BE trả (`OpenReferences.LIMIT`). */
const OPEN_REFERENCE_LIMIT = 20;
/** PO đã gửi NCC mà chưa nhận đủ / đóng: dòng còn thiếu hàng là "còn mở" (BE `PoLineReferences.openLines`). */
const OPEN_PO_STATUSES = ["Approved", "Confirmed", "Partially Received"];
/** Đơn đã đặt mà chưa giao: dòng chưa shipped (BE `OrderLineReferences.unshippedLines`). */
const UNSHIPPED_LINE_STATUSES = ["pending", "in-production", "picking", "picked", "packed"];
const NOT_PLACED_ORDER_STATUSES = ["Pending Payment", "Payment Failed", "Cancelled"];

/**
 * BE `GET /products/{id}/open-references`: dòng Đơn sản xuất và đơn bán còn mở tham chiếu SKU của sản phẩm,
 * tối đa 20, lấy lần lượt từng loại. mock-data chưa có Đơn sản xuất mang dòng SKU nên mock lấy dòng PO cũ còn
 * thiếu hàng làm nguồn giả lập cho loại `PRODUCTION_ORDER_LINE`.
 */
export async function mockOpenReferences(
  productId: string,
): Promise<{ references: MockOpenReference[]; truncated: boolean }> {
  const { orders, purchaseOrders } = await import("@/lib/mock-data");
  const skus = new Set((await mockVariantsOf(productId)).map((v) => v.sku));
  const purchase: MockOpenReference[] = purchaseOrders
    .filter((po) => OPEN_PO_STATUSES.includes(po.status))
    .flatMap((po) =>
      po.lines
        .filter((line) => skus.has(line.skuId) && line.receivedQty < line.orderedQty)
        .map((line) => ({
          kind: "PRODUCTION_ORDER_LINE" as const,
          documentNumber: po.poNumber,
          documentId: po.poId,
          sku: line.skuId,
        })),
    );
  const sales: MockOpenReference[] = orders
    .filter((order) => !NOT_PLACED_ORDER_STATUSES.includes(order.status))
    .flatMap((order) =>
      order.lines
        .filter(
          (line) =>
            skus.has(line.skuId) && UNSHIPPED_LINE_STATUSES.includes(line.fulfillmentStatus),
        )
        .map((line) => ({
          kind: "SALES_ORDER_LINE" as const,
          documentNumber: order.orderNumber,
          documentId: order.orderId,
          sku: line.skuId,
        })),
    );
  const total = purchase.length + sales.length;
  const sample: MockOpenReference[] = [];
  for (let i = 0; sample.length < OPEN_REFERENCE_LIMIT && sample.length < total; i++) {
    for (const list of [purchase, sales]) {
      const item = list[i];
      if (item && sample.length < OPEN_REFERENCE_LIMIT) sample.push(item);
    }
  }
  return { references: sample, truncated: total > OPEN_REFERENCE_LIMIT };
}

/**
 * BE `POST /products` (PR #116): không có `axes` → một biến thể mặc định có SKU = mã sản phẩm; có
 * `axes` → ghi trục rồi tạo mọi tổ hợp giá trị đang dùng (SKU `MÃ-GIÁ_TRỊ-…`, tổ hợp đầu tiên là biến
 * thể mặc định). Kiểm tra hết rồi mới ghi, nên bị từ chối thì không để lại gì (BE: rollback).
 */
export async function createMockProductMatrix(input: {
  productId: string;
  productName: string;
  axes: unknown;
}): Promise<{ error: ReturnType<typeof fail> | null }> {
  const all = await store();
  const requested = Array.isArray(input.axes) ? input.axes : [];
  if (requested.length === 0) {
    if (all.some((v) => v.sku === input.productId.toUpperCase())) {
      return { error: fail(409, "VARIANT_SKU_ALREADY_EXISTS", `SKU ${input.productId} is taken`) };
    }
    newVariant(all, input.productId, {
      sku: input.productId.toUpperCase(),
      name: input.productName,
      attributeSignature: `SKU=${input.productId.toUpperCase()}`,
      options: [],
      defaultVariant: true,
    });
    return { error: null };
  }
  const dictionary = await mockDictionary();
  const rows: MockAxisRow[] = [];
  const axes: MatrixAxis[] = [];
  const seen = new Set<string>();
  for (const [index, raw] of (requested as Record<string, unknown>[]).entries()) {
    const attribute = dictionary.find((a) => a.attributeId === str(raw?.attributeId));
    if (!attribute) {
      return {
        error: fail(404, "ATTRIBUTE_NOT_FOUND", `Attribute ${str(raw?.attributeId)} not found`),
      };
    }
    const ids = Array.isArray(raw.optionValueIds) ? (raw.optionValueIds as string[]) : [];
    const invalid = (message: string) => ({
      error: fail(400, "VALIDATION_FAILED", message, [{ field: "axes", message }]),
    });
    if (seen.has(attribute.attributeId))
      return invalid("An attribute appears twice among the axes");
    seen.add(attribute.attributeId);
    if (attribute.dataType !== "SELECT" && attribute.dataType !== "COLOR")
      return invalid(
        `A ${attribute.dataType} attribute (${attribute.code}) cannot be a variant axis`,
      );
    if (!attribute.active) return invalid(`Attribute ${attribute.code} is inactive`);
    if (ids.length === 0) return invalid(`Axis ${attribute.code} needs at least one option`);
    if (new Set(ids).size !== ids.length)
      return invalid(`Axis ${attribute.code} lists the same value twice`);
    const chosen = attribute.values.filter((v) => ids.includes(v.valueId));
    if (chosen.length !== ids.length || chosen.some((v) => !v.active))
      return invalid(`A value of axis ${attribute.code} is unknown or inactive`);
    const sortOrder = typeof raw.sortOrder === "number" ? raw.sortOrder : index;
    const ordered = [...chosen].sort(
      (a, b) => a.sortOrder - b.sortOrder || a.code.localeCompare(b.code),
    );
    rows.push({
      attributeId: attribute.attributeId,
      sortOrder,
      optionValueIds: ordered.map((v) => v.valueId),
    });
    axes.push({
      attributeId: attribute.attributeId,
      code: attribute.code,
      name: attribute.name,
      options: ordered.map((v) => ({ valueId: v.valueId, code: v.code, label: v.label })),
    });
  }
  const ordered = rows
    .map((row, i) => ({ row, axis: axes[i] as MatrixAxis }))
    .sort((a, b) => a.row.sortOrder - b.row.sortOrder);
  const plan = planMatrix({
    productCode: input.productId,
    productName: input.productName,
    axes: ordered.map((o) => o.axis),
    existingCombos: new Set(),
    existingSkus: new Set(all.map((v) => v.sku)),
    defaultUnassigned: false,
    bornWithMatrix: true,
  });
  if (plan.error) return { error: plan.error };
  await setMockAxes(
    input.productId,
    ordered.map((o) => o.row),
  );
  for (const planned of plan.toInsert) {
    const options = planned.options.map(({ axis, option }) => ({
      attributeId: axis.attributeId,
      attributeCode: axis.code,
      valueId: option.valueId,
      valueCode: option.code,
      label: option.label,
    }));
    newVariant(all, input.productId, {
      sku: planned.sku,
      name: planned.name,
      attributeSignature: signatureOf(options, planned.sku),
      options,
      defaultVariant: planned.isDefault,
    });
  }
  return { error: null };
}
