"use client";

import { DESIGN_ARTIFACT_ROLE_LABELS } from "@/constants";

import { useFetchArtifactLink, useFetchArtifactViewLink } from "@/features/design-review/queries";
import { useDesignAssets, useDesignSourceFiles } from "@/features/design-review/queries-originals";
import { labelOf, originalFiles } from "@/features/design-review/selectors";

import { DetailPanel } from "@/components/shared/DetailPanel";
import { Button } from "@/components/ui/button";

import { DESIGN_DETAIL_LABELS as L } from "../copy";
import { DesignFileRow } from "./DesignFileRow";
import { openInTab } from "./file-links";
import { OriginalFiles } from "./OriginalFiles";

import type { DesignArtifact } from "@/features/design-review/types";
import type { Submission } from "@/features/design-review/selectors";

/** The preview image is already shown beside this panel, so it is not listed again. */
const listed = (artifacts: DesignArtifact[]) =>
  artifacts.filter((artifact) => artifact.role !== "CUSTOMER_PREVIEW");

/**
 * Bộ file đang chờ duyệt (bản mới nhất mỗi loại); bản đã duyệt thêm nhóm phiếu hệ thống sinh lúc duyệt (hướng dẫn sản
 * xuất). File của các lần gửi trước không hiện (người dùng chốt 2026-12-06: người duyệt chỉ cần bộ đang chờ). Nhóm cuối là
 * ảnh gốc và file nguồn khách tải lên (docs 12 §4.4 bước 13; 01 §4.8), chỉ những ảnh bản vẽ có dùng. "Xem" mở file ở tab mới
 * để trình duyệt hiện thẳng (link BE ký `inline`); "Tải về" lưu file.
 */
export function SubmittedFiles({
  designId,
  submission,
  title = L.files,
}: {
  designId: string;
  submission: Submission;
  title?: string;
}) {
  const fetchViewLink = useFetchArtifactViewLink(designId);
  const fetchDownloadLink = useFetchArtifactLink(designId);
  const assets = useDesignAssets(designId);
  const sources = useDesignSourceFiles(designId);
  const row = ({ artifactId, role, originalName, sizeBytes, storedAt }: DesignArtifact) => (
    <DesignFileRow
      key={artifactId}
      kind={labelOf(DESIGN_ARTIFACT_ROLE_LABELS, role)}
      name={originalName}
      sizeBytes={sizeBytes}
      storedAt={storedAt}
      onView={() => openInTab(() => fetchViewLink(artifactId))}
      onDownload={() => openInTab(() => fetchDownloadLink(artifactId))}
    />
  );
  const current = listed(submission.current);
  const { generated } = submission;
  const originals = originalFiles(assets.data ?? [], sources.data ?? []);
  const failed = [assets, sources].filter((query) => query.isError);
  const count = current.length + generated.length + originals.length;
  const list = <ul className="divide-y divide-(--table-line)">{current.map(row)}</ul>;

  return (
    <DetailPanel title={title} count={count} description={L.filesDescription}>
      <div className="space-y-3">
        {count === 0 && !failed.length && (
          <p className="text-ink-tertiary text-[0.8125rem]">{L.noFiles}</p>
        )}
        {current.length > 0 &&
          (count === current.length && !failed.length ? (
            list
          ) : (
            <FileGroup title={L.filesFromCustomer}>{list}</FileGroup>
          ))}
        {generated.length > 0 && (
          <FileGroup title={L.filesGenerated}>
            <ul className="divide-y divide-(--table-line)">{generated.map(row)}</ul>
          </FileGroup>
        )}
        {originals.length > 0 && (
          <FileGroup title={L.filesOriginal}>
            <OriginalFiles designId={designId} files={originals} />
          </FileGroup>
        )}
        {failed.length > 0 && (
          <p role="alert" className="text-ink-tertiary flex items-center gap-2 text-[0.8125rem]">
            {L.originalsFailed}
            <Button
              type="button"
              size="xs"
              variant="outline"
              onClick={() => failed.forEach((query) => void query.refetch())}
            >
              {L.preflightRetry}
            </Button>
          </p>
        )}
      </div>
    </DetailPanel>
  );
}

function FileGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section aria-label={title}>
      <h3 className="text-ink-secondary text-xs font-semibold">{title}</h3>
      {children}
    </section>
  );
}
