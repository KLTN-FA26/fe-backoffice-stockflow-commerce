// Ported from stockflow-storefront src/features/product-design/engine/model3d/measure.ts
import { Mesh, type Object3D, type Vector3 } from "three";

import { MODEL3D_LIMITS } from "@/constants/numbers";

import { findNearMissNames } from "./find-print-meshes";
import { issueMessages, type ModelIssue, modelIssue } from "./issues";
import { lidIssues } from "./lid";
import { measureBag } from "./measure-bag";
import { measureBox } from "./measure-box";
import { readBagStock, readBoxStock, readCupStock, type KnownMaterials } from "./material-of";
import { cupModelOf, measureCup } from "./measure-cup";
import { highestWorldY, lowestWorldY, printPoints, triangleCount } from "./measure-points";
import { type PrintMeshInfo, resolvePrintMeshes } from "./measure-resolve";
import { BOX_CODES, isPanel } from "./measure-types";

import type { FaceInput } from "./measure-face";
import type { MeasuredModel, PrintAreaCode, ProductKind } from "./model-types";

const {
  maxFileBytes: MAX_FILE_BYTES,
  maxTriangles: MAX_TRIANGLES,
  shapeToleranceMm: SHAPE_TOLERANCE_MM,
} = MODEL3D_LIMITS;

/**
 * Recognise, measure and check a model that is already loaded as a three object tree (spec §5).
 * Pure: no React, no WebGL, no loader. The geometry must already be in millimetres (the loader
 * scales the file from metres); world transforms are applied here. Never throws.
 */

export { type BandShape, type FaceShape, type PanelShape, type PrintShape } from "./measure-types";
export type { PrintMeshInfo } from "./measure-resolve";

export type ModelMeasurement = {
  /** Told by the print parts: a body makes a cup, a lid or a base a box, walls alone a bag. */
  kind: ProductKind | null;
  /**
   * For a cup, the WHOLE cup: heightMm is the highest world Y of all meshes (the base is Y 0), the
   * cone through the band's two rings is extended to Y 0 and to that height for the diameters, and
   * the band offsets are measured along the slant of the whole cup from rim and base. A body whose
   * cone closes before the base or the rim is INVALID_GEOMETRY. The band alone is each mesh's `shape`.
   * Any error-level issue means `model` is null. It can also be null with warnings only
   * (`BAG_MODEL_INCOMPLETE`, `BOX_MODEL_INCOMPLETE`: not enough faces to size the whole); the
   * per-mesh `shape`s are still filled in then.
   */
  model: MeasuredModel | null;
  printMeshes: PrintMeshInfo[];
  issues: ModelIssue[];
};

type ModelShapes = Partial<Record<PrintAreaCode, PrintMeshInfo["shape"]>>;

/** World vertices of every mesh (a mesh that cannot be read adds none: it is reported elsewhere). */
function worldPoints(root: Object3D): Vector3[] {
  const points: Vector3[] = [];
  root.traverse((object) => {
    if (!(object instanceof Mesh)) return;
    const read = printPoints(object);
    if ("points" in read) for (const p of read.points) points.push(p);
  });
  return points;
}

/** A face is still sized when its material cannot be read: the result is blocked by that error anyway. */
const UNREAD_MATERIAL = "unread";

/** A trim (a bag's handle) is only a shape for the 3D preview: not part of the body measured (kltn-docs 01 §4.10). */
const isTrim = (object: Object3D) => /^handle/i.test(object.name);

export function measureModel(
  root: Object3D,
  info: { byteLength?: number; materials?: KnownMaterials } = {},
): ModelMeasurement {
  root.updateMatrixWorld(true);

  const issues: ModelIssue[] = [];
  let triangles = 0;
  let minY = Infinity;
  let maxY = -Infinity;
  let bodyTopY = -Infinity;
  let bodyBottomY = Infinity;
  root.traverse((object) => {
    if (!(object instanceof Mesh)) return;
    triangles += triangleCount(object);
    const [bottom, top] = [lowestWorldY(object), highestWorldY(object)];
    minY = Math.min(minY, bottom);
    maxY = Math.max(maxY, top);
    if (isTrim(object) || (object.parent !== null && isTrim(object.parent))) return;
    bodyTopY = Math.max(bodyTopY, top);
    bodyBottomY = Math.min(bodyBottomY, bottom);
  });
  if (info.byteLength !== undefined && info.byteLength > MAX_FILE_BYTES) {
    issues.push(
      modelIssue("FILE_TOO_LARGE", issueMessages.fileTooLarge(info.byteLength, MAX_FILE_BYTES)),
    );
  }
  if (triangles > MAX_TRIANGLES) {
    issues.push(
      modelIssue("TOO_MANY_TRIANGLES", issueMessages.tooManyTriangles(triangles, MAX_TRIANGLES)),
    );
  }

  const { printMeshes, measurable } = resolvePrintMeshes(root, issues);
  for (const miss of findNearMissNames(root)) {
    issues.push(
      modelIssue(
        "PRINT_NAME_NEAR_MISS",
        issueMessages.nameNearMiss(miss.name, miss.expected),
        miss.name,
      ),
    );
  }
  const present = new Set(printMeshes.map((m) => m.printAreaCode));
  const hasBody = present.has("BODY");
  const hasFaces = BOX_CODES.some((code) => present.has(code));

  let kind: ModelMeasurement["kind"] = null;
  let model: MeasuredModel | null = null;
  if (hasBody && hasFaces) {
    issues.push(modelIssue("MIXED_KINDS", issueMessages.mixedKinds()));
  } else if (!hasBody && !hasFaces) {
    issues.push(modelIssue("NO_PRINT_MESH", issueMessages.noPrintMesh()));
  } else if (hasBody) {
    kind = "cup";
    const body = measurable.get("BODY");
    if (body) {
      const result = measureCup(
        body.entry.meshName,
        body.points,
        body.triangles,
        Number.isFinite(maxY - minY) ? maxY - minY : undefined,
      );
      issues.push(...result.issues);
      body.entry.shape = result.shape;
      const stock = body.entry.mesh
        ? readCupStock([{ mesh: body.entry.mesh, meshName: body.entry.meshName }], info.materials)
        : { material: null, issues: [] };
      issues.push(...stock.issues);
      if (result.band && stock.material) {
        const whole = cupModelOf(result.band, maxY, worldPoints(root), stock.material);
        model = whole.model;
        if (whole.closes) {
          const name = body.entry.meshName;
          issues.push(
            modelIssue("INVALID_GEOMETRY", issueMessages.coneCloses(name, whole.closes), name),
          );
        }
      }
    }
  } else {
    kind = [...present].some(isPanel) ? "box" : "bag";
    const found = BOX_CODES.flatMap((code) => measurable.get(code) ?? []);
    const faces: Partial<Record<PrintAreaCode, FaceInput>> = {};
    for (const { entry, points, triangles } of found) {
      faces[entry.printAreaCode] = { name: entry.meshName, points, triangles };
    }
    // with no usable face the invalid meshes are already reported
    const stock = (kind === "box" ? readBoxStock : readBagStock)(
      found.flatMap(({ entry: { mesh, meshName } }) => (mesh ? [{ mesh, meshName }] : [])),
      info.materials,
    );
    issues.push(...stock.issues);
    if (found.length > 0) {
      const context = {
        // Each face is still sized without a stock; a missing one is an error, so no model is kept (`blocked` below).
        material: stock.material ?? UNREAD_MATERIAL,
        body: Number.isFinite(bodyTopY) ? { bottomYMm: bodyBottomY, topYMm: bodyTopY } : null,
      };
      const result = kind === "box" ? measureBox(faces, context) : measureBag(faces, context);
      issues.push(...result.issues);
      const shapes: ModelShapes = result.shapes;
      for (const { entry } of found) entry.shape = shapes[entry.printAreaCode] ?? null;
      model = result.model;
    }
    if (model?.kind === "parametric-box") {
      issues.push(...lidIssues(root, model, measurable.get("TOP")?.entry.mesh ?? null));
    }
  }

  const blocked = issues.some((i) => i.level === "error");
  if (!blocked && Number.isFinite(minY) && Math.abs(minY) > SHAPE_TOLERANCE_MM) {
    issues.push(modelIssue("BASE_NOT_AT_ZERO", issueMessages.baseNotAtZero(minY)));
  }
  return { kind, model: blocked ? null : model, printMeshes, issues };
}
