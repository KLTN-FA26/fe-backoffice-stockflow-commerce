import { Material, type Mesh } from "three";

import { PRINT_CONFIG_LIMITS } from "@/constants/numbers";

import { issueMessages, type ModelIssue, modelIssue } from "./issues";

import type { BagModel, CupModel } from "./model-types";

const { stockPrefix, cupMaterials, bagMaterials } = PRINT_CONFIG_LIMITS;

/** The print mesh's one material name (`MULTI_MATERIAL_PRINT_MESH` already refuses several). */
function materialName(mesh: Mesh): string {
  const material = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
  return material instanceof Material ? material.name : "";
}

type Read<T> = { material: T | null; issues: ModelIssue[] };

/**
 * The stock a model is made of, read from its print meshes' material names `stock:<code>` (kltn-docs 01 §4.10, owner
 * decision 2026-12-02): never typed in, so the 3D preview and the stated material cannot disagree. A missing or
 * unknown code, or faces of a bag on different stocks, is an error and the file is not saved.
 */
function readStock<T extends string>(
  meshes: readonly { mesh: Mesh; meshName: string }[],
  allowed: readonly T[],
): Read<T> {
  const issues: ModelIssue[] = [];
  const found = new Map<string, string[]>();
  for (const { mesh, meshName } of meshes) {
    const name = materialName(mesh);
    if (!name.startsWith(stockPrefix)) {
      issues.push(
        modelIssue(
          "MATERIAL_MISSING",
          issueMessages.materialMissing(meshName, `${stockPrefix}${allowed[0]}`),
          meshName,
        ),
      );
      continue;
    }
    const code = name.slice(stockPrefix.length);
    if (!(allowed as readonly string[]).includes(code)) {
      issues.push(
        modelIssue(
          "MATERIAL_UNKNOWN",
          issueMessages.materialUnknown(meshName, code, allowed.join(", ")),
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
  const material = issues.length === 0 && found.size === 1 ? ([...found.keys()][0] as T) : null;
  return { material, issues };
}

export const readCupStock = (meshes: readonly { mesh: Mesh; meshName: string }[]) =>
  readStock<CupModel["material"]>(meshes, cupMaterials);

export const readBagStock = (meshes: readonly { mesh: Mesh; meshName: string }[]) =>
  readStock<BagModel["material"]>(meshes, bagMaterials);
