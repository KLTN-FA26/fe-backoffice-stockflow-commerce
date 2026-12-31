/** What a 2D/3D view of a customer's design is drawn from: its template and its `PRINT_READY` file. */
import { api } from "@/lib/api/client";
import { safeHttpUrl } from "@/lib/api/signed-url";

import { designTemplateSchema, fileLinkSchema } from "./schema";

import type { DesignTemplate } from "./schema";

const designPath = (designId: string) => `/designs/${encodeURIComponent(designId)}`;

export async function getDesignTemplate(
  designId: string,
  signal?: AbortSignal,
): Promise<DesignTemplate> {
  const { data } = await api.get<unknown>(`${designPath(designId)}/template`, { signal });
  return designTemplateSchema.parse(data);
}

/** The bytes of a stored file of the design, through a link asked for just now (it expires within minutes). */
export async function getDesignFile(
  designId: string,
  artifactId: string,
  signal?: AbortSignal,
): Promise<Uint8Array> {
  const { data } = await api.get<unknown>(
    `${designPath(designId)}/artifacts/${encodeURIComponent(artifactId)}/view-url`,
    { signal },
  );
  const url = safeHttpUrl(fileLinkSchema.parse(data).url);
  if (!url) throw new Error("The link to the design file is not an http(s) one");
  // The file store, not the API: no session goes with it.
  const answer = await fetch(url, { signal, credentials: "omit" });
  if (!answer.ok) throw new Error(`The file store answered ${answer.status} for the design file`);
  return new Uint8Array(await answer.arrayBuffer());
}
