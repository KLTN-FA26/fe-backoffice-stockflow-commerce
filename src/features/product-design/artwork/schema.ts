/**
 * What a view of a design reads of its template (BE `GET /designs/{id}/template`, `TemplateShapes`): the figures the
 * surfaces are built from and a link to the `.glb`. The rest of the answer (fonts, file rules…) is the studio's.
 */
import { z } from "zod";

import { omittedOrNull } from "@/lib/validation/primitives";

import { printAreaSchema } from "../model3d/model-types";
import { printModelSchema } from "../schemas";

export const designTemplateSchema = z.object({
  /** Absent for a template written before templates had a model. */
  model: omittedOrNull(printModelSchema),
  printAreas: z.array(printAreaSchema).nullish(),
  /** Absent when the template has no file; the link is signed for a working session. */
  model3d: omittedOrNull(z.object({ url: z.string() })),
  /**
   * The template is the one kept with the approval. An approved design whose snapshot kept none is answered on today's
   * template (`false`), which must not be shown as what was approved (kltn-docs 12 §4.4 step 13).
   */
  frozen: omittedOrNull(z.boolean()),
});

export type DesignTemplate = z.infer<typeof designTemplateSchema>;

/** BE `ArtifactDownloadResponse`. */
export const fileLinkSchema = z.object({ url: z.string() });
