/** File gốc khách gửi kèm bản thiết kế: ảnh đã đặt lên khuôn và file nguồn — API layer. Parse tại biên. */

import { api } from "@/lib/api/client";

import { artifactLinkSchema, designAssetListSchema, designSourceFileListSchema } from "./schemas";

import type { ArtifactLink, DesignAsset, DesignSourceFile } from "./types";

const byId = (id: string) => `/designs/${encodeURIComponent(id)}`;

/** Ảnh khách tải lên bản thiết kế (BE `DesignAssetController`), mới nhất trước. */
export async function listDesignAssets(id: string, signal?: AbortSignal): Promise<DesignAsset[]> {
  const { data } = await api.get<unknown>(`${byId(id)}/assets`, { signal });
  return designAssetListSchema.parse(data);
}

/** File nguồn khách đính kèm (BE `DesignSourceFileController`), mới nhất trước. */
export async function listDesignSourceFiles(
  id: string,
  signal?: AbortSignal,
): Promise<DesignSourceFile[]> {
  const { data } = await api.get<unknown>(`${byId(id)}/source-files`, { signal });
  return designSourceFileListSchema.parse(data);
}

/** Link ảnh gốc: BE ký `inline` (để vẽ lên khuôn), nên "Tải về" phải tự lưu nội dung. */
export async function getAssetUrl(id: string, assetId: string): Promise<ArtifactLink> {
  const { data } = await api.get<unknown>(
    `${byId(id)}/assets/${encodeURIComponent(assetId)}/download-url`,
  );
  return artifactLinkSchema.parse(data);
}

/** Link file nguồn: BE chỉ ký `attachment` — tải về được, không mở xem trong trình duyệt. */
export async function getSourceFileUrl(id: string, sourceFileId: string): Promise<ArtifactLink> {
  const { data } = await api.get<unknown>(
    `${byId(id)}/source-files/${encodeURIComponent(sourceFileId)}/download-url`,
  );
  return artifactLinkSchema.parse(data);
}
