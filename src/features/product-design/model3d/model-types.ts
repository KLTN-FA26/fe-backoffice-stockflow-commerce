// Ported from stockflow-storefront src/features/product-design/engine/template/schema.ts
import { z } from "zod";

import { MODEL3D_LIMITS, PRINT_CONFIG_LIMITS } from "@/constants/numbers";

import { cupSector, isCylindricalCup } from "./cup-sector";

/**
 * Customization template: mirrors `product.customization_templates` + `print_areas` (spec §4.1).
 * All lengths are millimetres. Field names are the back end's contract, kept identical.
 */

export const printAreaCodeSchema = z.enum([
  "BODY",
  "FRONT",
  "BACK",
  "LEFT",
  "RIGHT",
  "TOP",
  "BOTTOM",
]);

const lengthMm = z.number().positive();
const offsetMm = z.number().nonnegative();

export const cupModelSchema = z.object({
  kind: z.literal("parametric-cup"),
  topDiameterMm: lengthMm,
  bottomDiameterMm: lengthMm,
  heightMm: lengthMm,
  rimMm: offsetMm,
  bandTopOffsetMm: offsetMm,
  bandBottomOffsetMm: offsetMm,
  // kltn-docs 01 §4.10: paper, kraft, PET and PP (PP added 2026-12-02), read from the file's `stock:<code>`
  material: z.string().regex(PRINT_CONFIG_LIMITS.materialCode),
});

export const bagModelSchema = z.object({
  kind: z.literal("parametric-bag"),
  widthMm: lengthMm,
  gussetMm: lengthMm,
  heightMm: lengthMm,
  // kltn-docs 01 §4.10 (2026-12-03): the top fold and the band along the base are measured on the file, like a cup's
  // bands; a configuration saved before then has no bottom margin (0). No handle: it is only a shape in the file.
  topFoldMm: offsetMm,
  bottomMarginMm: offsetMm.default(0),
  material: z.string().regex(PRINT_CONFIG_LIMITS.materialCode),
});

/**
 * A box with a lid, measured closed: its outside width (X), depth (Z) and height (Y). All six faces are printed to
 * their edges, so there is no fold and no margin.
 */
export const boxModelSchema = z.object({
  kind: z.literal("parametric-box"),
  widthMm: lengthMm,
  depthMm: lengthMm,
  heightMm: lengthMm,
  material: z.string().regex(PRINT_CONFIG_LIMITS.materialCode),
});

/** glTF port: accepted by the contract but not enabled in v1. */
export const gltfModelSchema = z.object({
  kind: z.literal("gltf"),
  url: z.string().min(1),
  surfaces: z.array(z.object({ printAreaCode: z.string().min(1), meshName: z.string().min(1) })),
});

export const productModelSchema = z.discriminatedUnion("kind", [
  cupModelSchema,
  bagModelSchema,
  boxModelSchema,
  gltfModelSchema,
]);

/**
 * `shape_json`: a cup's sector keeps a copy of the band derived in §4.3. No glue flap, safe margin or
 * bleed (owner decision 2026-12-01): the shop describes where the artwork sits, the workshop builds the
 * press's file.
 */
const printAreaShapeSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("rect") }),
  z.object({
    type: z.literal("annular-sector"),
    innerRadiusMm: lengthMm,
    outerRadiusMm: lengthMm,
    sweepRad: z.number().positive(),
  }),
]);

export const printAreaSchema = z.object({
  code: printAreaCodeSchema,
  name: z.string().min(1),
  /** Bounding box on the 2D template (BE columns), informational for the engine. */
  xMm: z.number(),
  yMm: z.number(),
  widthMm: lengthMm,
  heightMm: lengthMm,
  shape: printAreaShapeSchema,
  uvMapping: z.object({ meshPart: z.string().min(1) }),
});

function shapeMatchesCup(shape: PrintArea["shape"], model: CupModel): boolean {
  if (isCylindricalCup(model)) return shape.type === "rect";
  if (shape.type !== "annular-sector") return false;

  const sector = cupSector(model);
  const near = (a: number, b: number, tolerance: number) => Math.abs(a - b) <= tolerance;
  const { sectorRadiusToleranceMm: radiusTolerance, sectorSweepToleranceRad } = MODEL3D_LIMITS;
  return (
    near(shape.innerRadiusMm, sector.trimInnerMm, radiusTolerance) &&
    near(shape.outerRadiusMm, sector.trimOuterMm, radiusTolerance) &&
    near(shape.sweepRad, sector.sweepRad, sectorSweepToleranceRad)
  );
}

export const customizationTemplateSchema = z
  .object({
    templateId: z.string().min(1),
    code: z.string().min(1),
    name: z.string().min(1),
    /** The template hangs off the variant (BE decision D5). */
    sku: z.string().min(1),
    minDpi: z.number().positive(),
    allowedFileFormats: z.array(z.string().min(1)),
    maxFileSizeMb: z.number().positive(),
    /** `null` = every font in the FE registry. */
    allowedFontCodes: z.array(z.string().min(1)).nullable(),
    model: productModelSchema,
    printAreas: z.array(printAreaSchema).min(1),
  })
  // Spec §4.1: a cup's print shapes must agree with its parametric sector; bag and box faces are rects.
  .superRefine((template, ctx) => {
    const { model } = template;
    template.printAreas.forEach((area, i) => {
      const path = ["printAreas", i, "shape"];
      if (model.kind === "parametric-cup" && !shapeMatchesCup(area.shape, model)) {
        ctx.addIssue({
          code: "custom",
          path,
          message: `Print area ${area.code} does not match the cup geometry`,
        });
      }
      const flatFaces = model.kind === "parametric-bag" || model.kind === "parametric-box";
      if (flatFaces && area.shape.type !== "rect") {
        ctx.addIssue({ code: "custom", path, message: `Print area ${area.code} must be a rect` });
      }
    });
  });

export type PrintAreaCode = z.infer<typeof printAreaCodeSchema>;
export type CupModel = z.infer<typeof cupModelSchema>;
export type BagModel = z.infer<typeof bagModelSchema>;
export type BoxModel = z.infer<typeof boxModelSchema>;
/** A model whose figures come from a `.glb`: what the screen measures, saves and shows. */
export type MeasuredModel = CupModel | BagModel | BoxModel;
/** What a person calls such a product: the labels are keyed by these. */
export type ProductKind = "cup" | "bag" | "box";
export const PRODUCT_KIND: Readonly<Record<MeasuredModel["kind"], ProductKind>> = {
  "parametric-cup": "cup",
  "parametric-bag": "bag",
  "parametric-box": "box",
};
export type ProductModel = z.infer<typeof productModelSchema>;
export type PrintArea = z.infer<typeof printAreaSchema>;
export type CustomizationTemplate = z.infer<typeof customizationTemplateSchema>;
export type MaterialKind = MeasuredModel["material"];
