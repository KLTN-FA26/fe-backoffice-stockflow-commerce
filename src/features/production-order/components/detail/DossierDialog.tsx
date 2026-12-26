"use client";

import { Download } from "lucide-react";

import { DOSSIER_FILE_KIND_LABELS, PRODUCTION_DOSSIER_LABELS as D } from "@/constants";

import { ApiError } from "@/lib/api/error";
import { printLayoutName } from "@/lib/domain/print-layout";
import { formatDateTime } from "@/lib/format/date";

import { useDossier } from "@/features/production-order/dossier";

import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";
import { Notice } from "@/components/shared/Notice";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";

import type { Dossier } from "@/features/production-order/dossier";

const SECTION = "text-ink-primary text-[0.8125rem] font-semibold";

function ImageRights({ rights }: { rights: Dossier["imageRights"] }) {
  if (!rights) return <p className="text-ink-tertiary text-[0.8125rem]">{D.imageRightsNone}</p>;
  return (
    <p className="text-ink-primary text-[0.8125rem]" title={D.imageRightsTerms(rights.terms)}>
      {D.imageRightsText(
        rights.confirmedByName ?? D.imageRightsUnknownUser,
        formatDateTime(rights.confirmedAt),
      )}
    </p>
  );
}

function PrintInfo({ print }: { print: Dossier["print"] }) {
  if (!print) return <p className="text-ink-tertiary text-[0.8125rem]">{D.printUnreadable}</p>;
  return (
    <div className="space-y-2 text-[0.8125rem]">
      <p className="text-ink-primary">
        {D.printText(
          print.methodName,
          printLayoutName(print.layout, print.modelKind),
          print.colourCount,
          print.plateCount,
        )}
      </p>
      {print.overLimitReason && (
        <p className="text-ink-secondary">
          {D.overLimitReason}: {print.overLimitReason}
        </p>
      )}
      {print.inks.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label={D.inks}>
          {print.inks.map((ink) => {
            const flags = [
              ink.white && D.inkFlags.white,
              ink.spot && D.inkFlags.spot,
              ink.special && D.inkFlags.special,
            ].filter(Boolean);
            return (
              <li
                key={ink.hex}
                className="border-border-default flex items-center gap-1.5 rounded-(--r-sm) border px-2 py-1"
              >
                {/* Ô màu: màu mực lấy đúng hex khách khai — dữ liệu, không phải màu giao diện */}
                <span
                  aria-hidden
                  className="border-border-default size-3 rounded-full border"
                  style={{ backgroundColor: ink.hex }}
                />
                <span className="font-[family-name:var(--font-mono)] text-xs">{ink.hex}</span>
                {ink.name && <span>{ink.name}</span>}
                {ink.ref && <span className="text-ink-tertiary text-xs">{ink.ref}</span>}
                {flags.length > 0 && (
                  <span className="text-ink-tertiary text-xs">({flags.join(", ")})</span>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/**
 * Hồ sơ in của một dòng (FE-02 §B11): thông tin in + mực, file với nút tải, cam kết quyền hình ảnh ("Chưa ghi
 * nhận" khi trống), cảnh báo "Thiếu file: …" (không báo lỗi cả hồ sơ). Link sống vài phút → bấm Tải thì đọc lại hồ sơ để
 * lấy link mới rồi mở.
 */
export function DossierDialog({
  orderId,
  line,
  onClose,
}: {
  orderId: string;
  line: { id: string; sku: string } | null;
  onClose: () => void;
}) {
  const query = useDossier(orderId, line?.id ?? null);
  const download = async (kind: string, name: string) => {
    const fresh = await query.refetch();
    const file = fresh.data?.files.find(
      (candidate) => candidate.kind === kind && candidate.name === name,
    );
    if (file) window.open(file.url, "_blank", "noopener,noreferrer");
  };
  const error = query.error;
  const errorText =
    error instanceof ApiError && error.code === "STORAGE_ERROR" ? D.storageError : D.loadError;
  const dossier = query.data;

  return (
    <FormDialog
      open={line != null}
      onOpenChange={(next) => !next && onClose()}
      className="sm:max-w-2xl"
    >
      {line && (
        <FormDialogBody
          title={D.title(line.sku)}
          submitLabel={D.close}
          canSubmit
          isPending={false}
          error={null}
          hideCancel
          onSubmit={onClose}
          onCancel={onClose}
        >
          {query.isPending && <Skeleton className="h-40 w-full" />}
          {query.isError && <Notice tone="danger">{errorText}</Notice>}
          {dossier && (
            <>
              {dossier.missing.length > 0 && (
                <Notice tone="warning">
                  {D.missing(
                    dossier.missing
                      .map(
                        (m) =>
                          m.name ??
                          `${DOSSIER_FILE_KIND_LABELS[m.kind] ?? m.kind} (${D.missingUnnamed})`,
                      )
                      .join(", "),
                  )}
                </Notice>
              )}
              <section className="space-y-1.5">
                <h3 className={SECTION}>{D.print}</h3>
                <PrintInfo print={dossier.print} />
              </section>
              <section className="space-y-1.5">
                <h3 className={SECTION}>{D.files}</h3>
                {dossier.files.length === 0 ? (
                  <p className="text-ink-tertiary text-[0.8125rem]">{D.noFiles}</p>
                ) : (
                  <ul className="divide-y divide-(--table-line)">
                    {dossier.files.map((file) => (
                      <li
                        key={`${file.kind}-${file.name}`}
                        className="flex items-center justify-between gap-3 py-1.5 text-[0.8125rem]"
                      >
                        <span className="min-w-0 truncate">
                          <span className="text-ink-secondary">
                            {DOSSIER_FILE_KIND_LABELS[file.kind] ?? file.kind}
                          </span>
                          {" · "}
                          <span className="text-ink-primary">{file.name}</span>
                        </span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="gap-1"
                          aria-label={D.downloadAria(file.name)}
                          disabled={query.isFetching}
                          onClick={() => void download(file.kind, file.name)}
                        >
                          <Download className="size-3.5" aria-hidden />
                          {D.download}
                        </Button>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
              <section className="space-y-1.5">
                <h3 className={SECTION}>{D.imageRights}</h3>
                <ImageRights rights={dossier.imageRights} />
              </section>
            </>
          )}
        </FormDialogBody>
      )}
    </FormDialog>
  );
}
