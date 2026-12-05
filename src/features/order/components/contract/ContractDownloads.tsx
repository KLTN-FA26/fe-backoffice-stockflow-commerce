"use client";

import { useState } from "react";
import { FileDown, LoaderCircle } from "lucide-react";

import { SALES_CONTRACT_SIGNED_STATUSES } from "@/constants";
import { CONTRACT_DRAFTING_LABELS } from "@/constants/labels-contract-drafting";
import { BUSINESS_DOCUMENT_PATHS } from "@/lib/api/business-documents";
import { openBlob, openLink } from "@/lib/files/open-blob";
import { DocumentDownloadButton } from "@/components/backoffice/DocumentDownloadButton";
import { Button } from "@/components/ui/button";

import { getContractLink, getContractPreview } from "../../sales-contract-api";

import type { SalesContract } from "../../sales-contract-schemas";

type Download = "preview" | "document" | "signed" | "original";

/**
 * "Xem bản hợp đồng" — PDF nháp (`/preview`, kế hoạch 2 bước 5: xem trước khi Gửi), tải bản đã gửi (`/document`), tải bản đã ký (`/signed-file`). Trong lúc BE dựng
 * PDF, nút đang chạy quay vòng và cả nhóm khoá lại — không bấm chồng nhiều lần (BO-UX-31). Sau khi ký: phụ lục hợp đồng
 * và biên bản thanh lý (BE `feat/business-documents` #1, #2; quyền `sales-contracts:READ`, tên file của BE).
 * "Tải bản đã ký" là bản để xem/in có ô "ĐÃ KÝ" (BE #648); liên kết phụ "Bản gốc ký số" tải bản PAdES (`copy=original`).
 */
export function ContractDownloads({
  contract,
  canPreview,
  onError,
  papers = { appendix: false, liquidation: false },
}: {
  contract: SalesContract;
  canPreview: boolean;
  onError: (error: unknown) => void;
  papers?: { appendix: boolean; liquidation: boolean };
}) {
  const [busy, setBusy] = useState<Download | null>(null);
  const run = async (kind: Download, load: () => Promise<void>) => {
    setBusy(kind);
    try {
      await load();
    } catch (error) {
      onError(error);
    } finally {
      setBusy(null);
    }
  };
  const sent =
    contract.status === "SENT" ||
    contract.status === "CUSTOMER_SIGNED" ||
    (SALES_CONTRACT_SIGNED_STATUSES as readonly string[]).includes(contract.status);
  const icon = (kind: Download) =>
    busy === kind ? (
      <LoaderCircle className="size-3.5 animate-spin" aria-hidden="true" />
    ) : (
      <FileDown className="size-3.5" aria-hidden="true" />
    );
  return (
    <>
      {canPreview && (
        <Button
          size="sm"
          variant="outline"
          disabled={busy !== null}
          aria-busy={busy === "preview" || undefined}
          onClick={() =>
            void run("preview", async () =>
              openBlob(
                await getContractPreview(contract.orderId),
                `${contract.contractNumber}.pdf`,
              ),
            )
          }
        >
          {icon("preview")} {CONTRACT_DRAFTING_LABELS.preview}
        </Button>
      )}
      {sent && (
        <Button
          size="sm"
          variant="outline"
          disabled={busy !== null}
          aria-busy={busy === "document" || undefined}
          onClick={() =>
            void run("document", async () =>
              openLink((await getContractLink(contract.orderId, "document")).url),
            )
          }
        >
          {icon("document")} Tải hợp đồng đã gửi
        </Button>
      )}
      {contract.signedFileName && (
        <Button
          size="sm"
          variant="outline"
          disabled={busy !== null}
          aria-busy={busy === "signed" || undefined}
          onClick={() =>
            void run("signed", async () =>
              openLink((await getContractLink(contract.orderId, "signed-file")).url),
            )
          }
        >
          {icon("signed")} Tải bản đã ký
        </Button>
      )}
      {contract.signedFileName && (
        <Button
          size="sm"
          variant="link"
          className="text-ink-secondary hover:text-accent-text h-7 px-1 text-xs"
          disabled={busy !== null}
          aria-busy={busy === "original" || undefined}
          onClick={() =>
            void run("original", async () =>
              openLink((await getContractLink(contract.orderId, "signed-file", "original")).url),
            )
          }
        >
          {busy === "original" && (
            <LoaderCircle className="size-3 animate-spin" aria-hidden="true" />
          )}
          {CONTRACT_DRAFTING_LABELS.signedOriginal}
        </Button>
      )}
      {papers.appendix && (
        <DocumentDownloadButton
          kind="contractAppendix"
          path={BUSINESS_DOCUMENT_PATHS.contractAppendix(contract.orderId)}
        />
      )}
      {papers.liquidation && (
        <DocumentDownloadButton
          kind="contractLiquidation"
          path={BUSINESS_DOCUMENT_PATHS.contractLiquidation(contract.orderId)}
        />
      )}
    </>
  );
}
