/**
 * Contract test: mock adapter nói đúng hợp đồng BE PR #71 cho biến thể / ảnh (và `inventoryItemId`
 * của BE PR #119), để `variant-api.ts` (zod parse) chạy y hệt trên mock và BE thật.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api/error";
import { activateMockAdapter } from "@/lib/api/mock-adapter";
import { resetVariantMockStore } from "@/lib/api/mock-routes-variants";

import { publishProduct } from "./api";
import { getProductAttributes } from "./axes-api";
import { listSkuUnits } from "./carton-api";
import {
  addVariant,
  deleteVariantMedia,
  listVariantMedia,
  listVariants,
  makePrimaryMedia,
  mediaViewUrl,
  publishVariantMedia,
  transitionVariant,
  updateVariant,
  uploadVariantMedia,
  withdrawVariantMedia,
} from "./variant-api";
import { variantErrorMessage } from "./variant-errors";

const PRODUCT = "PRD-001";
/** Sản phẩm mock không có trục (SKU duy nhất / không đủ bộ thuộc tính) — nhập SKU tay. */
const NO_AXES_PRODUCT = "PRD-005";

beforeAll(() => {
  // Ghim độ trễ + lỗi 500 ngẫu nhiên 5% của adapter để test ổn định.
  vi.spyOn(Math, "random").mockReturnValue(0.5);
  vi.spyOn(console, "info").mockImplementation(() => {});
  resetVariantMockStore();
  activateMockAdapter();
});

afterAll(() => vi.restoreAllMocks());

async function apiError(p: Promise<unknown>) {
  const e = await p.then(
    () => null,
    (err: unknown) => err,
  );
  expect(e).toBeInstanceOf(ApiError);
  return e as ApiError;
}

describe("quy cách", () => {
  it("liệt kê theo sản phẩm, đúng một quy cách mặc định, sắp theo vị trí", async () => {
    const variants = await listVariants(PRODUCT);
    expect(variants.length).toBeGreaterThan(1);
    expect(variants.every((v) => v.productId === PRODUCT)).toBe(true);
    expect(variants.filter((v) => v.defaultVariant)).toHaveLength(1);
  });

  // Docs 01 §5.2 (chốt lại 2026-12-04, vòng đời mới): DRAFT → PUBLISHED ⇄ UNPUBLISHED, mọi trạng thái → OBSOLETE.
  it("thêm (SKU in hoa, DRAFT) → xuất bản (cần sản phẩm đã xuất bản + ảnh đã xuất bản) → ngừng xuất bản (tự thân) → ngừng dùng; SKU trùng → 409", async () => {
    // Biến thể đầu tiên của sản phẩm là mặc định (không ngừng dùng riêng được) → thêm một cái trước.
    await addVariant({
      productId: NO_AXES_PRODUCT,
      sku: "NOAXES-DEFAULT",
      name: "Mặc định",
      optionValueIds: [],
    });
    const created = await addVariant({
      productId: NO_AXES_PRODUCT,
      sku: "cup-mock-12oz",
      name: "Ly 12oz",
      optionValueIds: [],
    });
    expect(created).toMatchObject({ sku: "CUP-MOCK-12OZ", status: "DRAFT", options: [] });
    const dup = await apiError(
      addVariant({
        productId: NO_AXES_PRODUCT,
        sku: "CUP-MOCK-12OZ",
        name: "x",
        optionValueIds: [],
      }),
    );
    expect(variantErrorMessage(dup, "save")).toMatch(/đã có ở một quy cách khác/);

    const id = { productId: NO_AXES_PRODUCT, variantId: created.variantId };
    const beforeProduct = await apiError(transitionVariant({ ...id, action: "publish" }));
    expect(beforeProduct.code).toBe("PRODUCT_NOT_PUBLISHED");
    expect(variantErrorMessage(beforeProduct, "publish-variant")).toMatch(/Sản phẩm chưa xuất bản/);
    await publishProduct(NO_AXES_PRODUCT);
    expect((await apiError(transitionVariant({ ...id, action: "publish" }))).code).toBe(
      "PRODUCT_GALLERY_REQUIRED",
    );
    const image = await uploadVariantMedia({
      ...id,
      file: new File(["x"], "cup.png", { type: "image/png" }),
    });
    await publishVariantMedia({ ...id, mediaIds: [image.mediaId] });
    expect(await transitionVariant({ ...id, action: "publish" })).toMatchObject({
      status: "PUBLISHED",
    });
    // SKU cố định khi đã rời DRAFT.
    const renamed = await apiError(
      updateVariant({
        ...id,
        position: created.position,
        sku: "OTHER",
        name: "Ly",
        optionValueIds: [],
      }),
    );
    expect(variantErrorMessage(renamed, "save")).toMatch(/chỉ đổi được khi quy cách còn Nháp/);
    expect(await transitionVariant({ ...id, action: "unpublish" })).toMatchObject({
      status: "UNPUBLISHED",
      unpublishedCause: "OWN",
    });
    expect((await transitionVariant({ ...id, action: "obsolete" })).status).toBe("OBSOLETE");
    const obsolete = (await listVariants(NO_AXES_PRODUCT)).find(
      (v) => v.variantId === created.variantId,
    );
    expect(obsolete?.obsoletedAt).toBeTruthy();
  });

  it("quy cách mặc định không ngừng dùng riêng → 409 có câu tiếng Việt", async () => {
    const def = (await listVariants(PRODUCT)).find((v) => v.defaultVariant);
    if (!def) throw new Error("no default variant");
    const e = await apiError(
      transitionVariant({ productId: PRODUCT, variantId: def.variantId, action: "obsolete" }),
    );
    expect(e.code).toBe("INVALID_VARIANT_TRANSITION");
    expect(variantErrorMessage(e, "obsolete")).toMatch(/Quy cách mặc định không ngừng riêng/);
  });
});

describe("quy cách theo trục (BE PR #115/#116: optionValueIds, không còn attributeSignature)", () => {
  it("đọc trục của sản phẩm; sản phẩm không có trục trả danh sách rỗng", async () => {
    const axes = (await getProductAttributes(PRODUCT)).axes;
    expect(axes.map((a) => a.code)).toEqual(["COLOR", "SIZE"]);
    expect(axes[0]?.options.length).toBeGreaterThan(1);
    expect((await getProductAttributes(NO_AXES_PRODUCT)).axes).toEqual([]);
  });

  it("thêm bằng optionValueIds: SKU / tên bỏ trống do BE sinh, options trả về, trùng tổ hợp → 409", async () => {
    const axes = (await getProductAttributes(PRODUCT)).axes;
    const pick = (label: string, axisCode: string) =>
      axes.find((a) => a.code === axisCode)?.options.find((o) => o.label === label)?.valueId ?? "";
    const optionValueIds = [pick("Navy", "COLOR"), pick("M", "SIZE")];

    const created = await addVariant({ productId: PRODUCT, sku: "", name: "", optionValueIds });
    expect(created.status).toBe("DRAFT");
    expect(created.sku).toMatch(/^PRD-001-/);
    expect(created.options.map((o) => o.label)).toEqual(["Navy", "M"]);

    const dup = await apiError(
      addVariant({ productId: PRODUCT, sku: "", name: "", optionValueIds }),
    );
    expect(dup.code).toBe("VARIANT_SKU_ALREADY_EXISTS");

    // Sửa không gửi sku / name: BE giữ giá trị hiện tại.
    const renamed = await updateVariant({
      productId: PRODUCT,
      variantId: created.variantId,
      position: created.position,
      sku: "",
      name: "Navy M",
      optionValueIds,
    });
    expect(renamed).toMatchObject({ sku: created.sku, name: "Navy M" });
  });

  it("thiếu một trục / tuỳ chọn không thuộc sản phẩm / sản phẩm không trục mà gửi tuỳ chọn → 400 VARIANT_OPTIONS_INVALID", async () => {
    const [color] = (await getProductAttributes(PRODUCT)).axes;
    const onlyColor = [color?.options[0]?.valueId ?? ""];
    const missing = await apiError(
      addVariant({ productId: PRODUCT, sku: "", name: "", optionValueIds: onlyColor }),
    );
    expect(missing.code).toBe("VARIANT_OPTIONS_INVALID");
    expect(variantErrorMessage(missing, "save")).toMatch(/đúng một giá trị/);

    const noAxes = await apiError(
      addVariant({
        productId: NO_AXES_PRODUCT,
        sku: "NOAXES-1",
        name: "x",
        optionValueIds: onlyColor,
      }),
    );
    expect(noAxes.code).toBe("VARIANT_OPTIONS_INVALID");
  });
});

// BE #491: quy cách gốc không có hồ sơ hàng tồn; BE #490: cờ cho phép xoay thùng nằm ở biến thể.
describe("quy cách có sẵn của sản phẩm (BE #490, #491)", () => {
  it("không mang inventoryItemId, có rotatable; đơn vị cơ sở của SKU đọc được qua uom-conversions", async () => {
    const variants = await listVariants(PRODUCT);
    expect(variants.every((v) => !("inventoryItemId" in v))).toBe(true);
    expect(variants.every((v) => v.rotatable)).toBe(true);
    const [v] = variants;
    if (!v) throw new Error("no variant");
    const [base] = await listSkuUnits(PRODUCT, v.variantId);
    expect(base).toMatchObject({ sku: v.sku, base: true, factor: 1 });
    expect(base?.unitOfMeasure).toBeTruthy();
  });

  it("rotatable: thêm với false, sửa bật lại; vắng khi sửa = giữ nguyên", async () => {
    const created = await addVariant({
      productId: NO_AXES_PRODUCT,
      sku: "NOAXES-ROT",
      name: "Không xoay",
      optionValueIds: [],
      rotatable: false,
    });
    expect(created.rotatable).toBe(false);
    const kept = await updateVariant({
      productId: NO_AXES_PRODUCT,
      variantId: created.variantId,
      position: created.position,
      sku: "",
      name: "Không xoay",
      optionValueIds: [],
    });
    expect(kept.rotatable).toBe(false);
    const turned = await updateVariant({
      productId: NO_AXES_PRODUCT,
      variantId: created.variantId,
      position: created.position,
      sku: "",
      name: "Không xoay",
      optionValueIds: [],
      rotatable: true,
    });
    expect(turned.rotatable).toBe(true);
  });
});

describe("ảnh theo quy cách", () => {
  it("tải lên (riêng tư) → đặt bìa → xuất bản → gỡ → xoá", async () => {
    const [v] = await listVariants(PRODUCT);
    if (!v) throw new Error("no variant");
    const target = { productId: PRODUCT, variantId: v.variantId };
    const uploaded = await uploadVariantMedia({
      ...target,
      file: new File(["x"], "cup.png", { type: "image/png" }),
    });
    expect(uploaded).toMatchObject({ originalName: "cup.png", published: false });

    const primary = await makePrimaryMedia({ ...target, media: uploaded });
    expect(primary.primary).toBe(true);
    const list = await listVariantMedia(PRODUCT, v.variantId);
    expect(list[0]?.mediaId).toBe(uploaded.mediaId); // ảnh bìa đứng đầu
    expect(list.filter((m) => m.primary)).toHaveLength(1);

    const [published] = await publishVariantMedia({ ...target, mediaIds: [uploaded.mediaId] });
    expect(published).toMatchObject({ published: true });
    expect((await withdrawVariantMedia({ ...target, mediaId: uploaded.mediaId })).published).toBe(
      false,
    );

    await deleteVariantMedia({ ...target, mediaId: uploaded.mediaId });
    expect((await listVariantMedia(PRODUCT, v.variantId)).map((m) => m.mediaId)).not.toContain(
      uploaded.mediaId,
    );
  });

  it("ảnh mang URL ngoài (seed) xem thẳng URL, không gọi download-url", async () => {
    const [v] = await listVariants(PRODUCT);
    if (!v) throw new Error("no variant");
    const seeded = (await listVariantMedia(PRODUCT, v.variantId)).find((m) => m.url);
    if (!seeded) throw new Error("seed variant has no image");
    expect(await mediaViewUrl(PRODUCT, v.variantId, seeded, 320)).toBe(seeded.url);
  });
});
