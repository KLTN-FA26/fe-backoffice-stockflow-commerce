"use client";

import { Download, Eye } from "lucide-react";

import { DESIGN_ARTIFACT_ROLE_LABELS } from "@/constants";

import { safeHttpUrl } from "@/lib/api/signed-url";
import { formatDateTime } from "@/lib/format/date";

import { designReviewErrorMessage } from "@/features/design-review/errors";
import { useFetchArtifactLink, useFetchArtifactViewLink } from "@/features/design-review/queries";
import { fileSizeLabel, labelOf } from "@/features/design-review/selectors";

import { DetailPanel } from "@/components/shared/DetailPanel";
import { toast } from "@/components/shared/Toast";
import { Button } from "@/components/ui/button";

import { DESIGN_DETAIL_LABELS as L } from "../copy";

import type { DesignArtifact } from "@/features/design-review/types";
import type { Submission } from "@/features/design-review/selectors";

/** The preview image is already shown in the "Xem trước" panel beside this one, so it is not listed again. */
const listed = (artifacts: DesignArtifact[]) =>
  artifacts.filter((artifact) => artifact.role !== "CUSTOMER_PREVIEW");

function ArtifactRow({
  artifact,
  onView,
  onDownload,
}: {
  artifact: DesignArtifact;
  onView: () => void;
  onDownload: () => void;
}) {
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-[0.8125rem]">
      <span className="text-ink-tertiary w-36 shrink-0 text-xs font-medium">
        {labelOf(DESIGN_ARTIFACT_ROLE_LABELS, artifact.role)}
      </span>
      <span className="text-ink-primary min-w-0 flex-1 truncate" title={artifact.originalName}>
        {artifact.originalName}
      </span>
      <span className="text-ink-tertiary text-xs tabular-nums">
        {fileSizeLabel(artifact.sizeBytes)} · {formatDateTime(artifact.storedAt)}
      </span>
      <Button type="button" size="xs" variant="outline" onClick={onView}>
        <Eye className="size-3.5" /> Xem
      </Button>
      <Button type="button" size="xs" variant="outline" onClick={onDownload}>
        <Download className="size-3.5" /> Tải về
      </Button>
    </li>
  );
}

/**
 * Bộ file đang chờ duyệt (bản mới nhất mỗi loại); bản đã duyệt thêm nhóm phiếu hệ thống sinh lúc duyệt (hướng dẫn sản xuất). File của các lần gửi trước không hiện (người dùng chốt 2026-12-06:
 * người duyệt chỉ cần bộ đang chờ). "Xem" mở file ở tab mới để trình duyệt hiện thẳng (link BE ký `inline`); "Tải về" lưu file (`attachment`).
 * Cả hai lấy link mới lúc bấm vì link ký ngắn hạn.
 */
export function SubmittedFiles({
  designId,
  submission,
}: {
  designId: string;
  submission: Submission;
}) {
  const fetchViewLink = useFetchArtifactViewLink(designId);
  const fetchDownloadLink = useFetchArtifactLink(designId);
  const openInTab = (fetch: (artifactId: string) => Promise<{ url: string }>, artifactId: string) =>
    void fetch(artifactId).then(
      (link) => {
        const url = safeHttpUrl(link.url);
        if (url) window.open(url, "_blank", "noopener,noreferrer");
        else toast.error("Link file không hợp lệ — không mở.");
      },
      (error: unknown) => toast.error(designReviewErrorMessage(error)),
    );
  const row = (artifact: DesignArtifact) => (
    <ArtifactRow
      key={artifact.artifactId}
      artifact={artifact}
      onView={() => openInTab(fetchViewLink, artifact.artifactId)}
      onDownload={() => openInTab(fetchDownloadLink, artifact.artifactId)}
    />
  );
  const current = listed(submission.current);
  const { generated } = submission;
  const count = current.length + generated.length;

  return (
    <DetailPanel title={L.files} count={count} description={L.filesDescription}>
      {count === 0 ? (
        <p className="text-ink-tertiary text-[0.8125rem]">{L.noFiles}</p>
      ) : generated.length === 0 ? (
        <ul className="divide-y divide-(--table-line)">{current.map(row)}</ul>
      ) : (
        // Bản đã duyệt: tách file khách gửi với phiếu hệ thống sinh lúc duyệt (hướng dẫn sản xuất cho nhà sản xuất).
        <div className="space-y-3">
          <FileGroup title={L.filesFromCustomer}>{current.map(row)}</FileGroup>
          <FileGroup title={L.filesGenerated}>{generated.map(row)}</FileGroup>
        </div>
      )}
    </DetailPanel>
  );
}

function FileGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section aria-label={title}>
      <h3 className="text-ink-secondary text-xs font-semibold">{title}</h3>
      <ul className="divide-y divide-(--table-line)">{children}</ul>
    </section>
  );
}
