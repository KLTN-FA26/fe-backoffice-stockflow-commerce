import { Material, type Mesh } from "three";

import { PRINT_CONFIG_LIMITS } from "@/constants/numbers";

import { issueMessages, type ModelIssue, modelIssue } from "./issues";

const { stockPrefix, materialCode } = PRINT_CONFIG_LIMITS;

/**
 * The material codes a new model may use, by shape (the BE's ACTIVE print materials, `lib/references/print-materials`);
 * `null` while the list is not read (loading, or no permission to read it): any well-formed code is taken, the BE
 * checks the catalogue on save.
 */
export type KnownMaterials = {
  cup: readonly string[];
  bag: readonly string[];
  box: readonly string[];
} | null;

/** The print mesh's one material name (`MULTI_MATERIAL_PRINT_MESH` already refuses several). */
function materialName(mesh: Mesh): string {
  const material = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
  return material instanceof Material ? material.name : "";
}

type Read<T> = { material: T | null; issues: ModelIssue[] };

/**
 * The stock a model is made of, read from its print meshes' material names `stock:<code>` (kltn-docs 01 §4.10, owner
 * decision 2026-12-02): never typed in, so the 3D preview and the stated material cannot disagree. A missing or
 * unknown code, or faces of a bag or a box on different stocks, is an error and the file is not saved.
 */
function readStock(
  meshes: readonly { mesh: Mesh; meshName: string }[],
  allowed: readonly string[] | null,
): Read<string> {
  const issues: ModelIssue[] = [];
  const found = new Map<string, string[]>();
  for (const { mesh, meshName } of meshes) {
    const name = materialName(mesh);
    if (!name.startsWith(stockPrefix)) {
      issues.push(
        modelIssue(
          "MATERIAL_MISSING",
          issueMessages.materialMissing(meshName, `${stockPrefix}${allowed?.[0] ?? "<mã>"}`),
          meshName,
        ),
      );
      continue;
    }
    const code = name.slice(stockPrefix.length);
    if (allowed ? !allowed.includes(code) : !materialCode.test(code)) {
      issues.push(
        modelIssue(
          "MATERIAL_UNKNOWN",
          issueMessages.materialUnknown(
            meshName,
            code,
            allowed?.join(", ") ?? "mã chữ thường, số, dấu gạch",
          ),
          meshName,
        ),
      );
      continue;
    }
    found.set(code, [...(found.get(code) ?? []), meshName]);
  }
  if (found.size > 1) {
    const names = [...found].map(([code, names]) => `${names.join(", ")}: ${code}`).join("; ");
    issues.push(modelIssue("MATERIAL_MISMATCH", issueMessages.materialMismatch(names)));
  }
  const material = issues.length === 0 && found.size === 1 ? ([...found.keys()][0] ?? null) : null;
  return { material, issues };
}

export const readCupStock = (
  meshes: readonly { mesh: Mesh; meshName: string }[],
  known: KnownMaterials = null,
) => readStock(meshes, known?.cup ?? null);

export const readBagStock = (
  meshes: readonly { mesh: Mesh; meshName: string }[],
  known: KnownMaterials = null,
) => readStock(meshes, known?.bag ?? null);

export const readBoxStock = (
  meshes: readonly { mesh: Mesh; meshName: string }[],
  known: KnownMaterials = null,
) => readStock(meshes, known?.box ?? null);
