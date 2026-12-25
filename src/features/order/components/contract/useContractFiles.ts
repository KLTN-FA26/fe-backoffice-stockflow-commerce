"use client";

import { useState } from "react";

import { SALES_CONTRACT_SIGNED_STATUSES } from "@/constants";
import { CONTRACT_ESIGN_LABELS } from "@/constants/contract-esign";
import { CONTRACT_ACTION_LABELS as L } from "@/constants/labels-contract-actions";
import { CONTRACT_DRAFTING_LABELS } from "@/constants/labels-contract-drafting";

import { BUSINESS_DOCUMENT_PATHS } from "@/lib/api/business-documents";
import { openLink } from "@/lib/files/open-blob";

import { useDocumentDownload } from "@/components/backoffice/useDocumentDownload";
import { toast } from "@/components/shared/Toast";

import { getContractLink } from "../../sales-contract-api";
import { getContractEsignLink } from "../../sales-contract-esign-api";
import { contractEsignError } from "../../sales-contract-esign-queries";

import { openContractPreview } from "./contract-preview";

import type { SalesContract } from "../../sales-contract-schemas";
import type { ContractFileKey } from "./contract-main-action";

export interface ContractFile {
  key: ContractFileKey;
  label: string;
  busy: boolean;
  run: () => void;
}

/**
 * The papers of a contract its state offers, in the order they come to be:
 * - "Xem bản hợp đồng": the draft's PDF (`/preview`, kế hoạch 2 bước 5: read before sending);
 * - "Tải bản để ký ngoài": the copy the company signs outside, with "Ký phía công ty" (`forSigning`);
 * - the sent copy (`/document`); the signed one with its "ĐÃ KÝ" box (BE #648) and the PAdES original (`copy=original`);
 * - after signing, the appendix and the liquidation record (BE `feat/business-documents` #1, #2).
 * One at a time: the BE draws a PDF for a moment, and a second press would only ask for it again (BO-UX-31). A link that
 * cannot be read goes to `onError`; what the BE says of a paper it will not draw stays on the page (`errors`).
 */
export function useContractFiles({
  contract,
  canPreview,
  forSigning,
  papers,
  onError,
}: {
  contract: SalesContract;
  canPreview: boolean;
  forSigning: boolean;
  papers: { appendix: boolean; liquidation: boolean };
  onError: (error: unknown) => void;
}): { files: ContractFile[]; busy: boolean; errors: string[] } {
  const { orderId, status } = contract;
  const [running, setRunning] = useState<ContractFileKey | null>(null);
  const [signingCopy, setSigningCopy] = useState<{ gone: boolean; error: string | null }>({
    gone: false,
    error: null,
  });
  const appendix = useDocumentDownload(
    "contractAppendix",
    BUSINESS_DOCUMENT_PATHS.contractAppendix(orderId),
  );
  const liquidation = useDocumentDownload(
    "contractLiquidation",
    BUSINESS_DOCUMENT_PATHS.contractLiquidation(orderId),
  );

  const start = async (
    key: ContractFileKey,
    load: () => Promise<void>,
    failed: (error: unknown) => void = onError,
  ) => {
    setRunning(key);
    try {
      await load();
    } catch (error) {
      failed(error);
    } finally {
      setRunning(null);
    }
  };
  const openContractFile = async (which: "document" | "signed-file", copy?: "original") =>
    openLink((await getContractLink(orderId, which, copy)).url);
  const openSigningCopy = async () => {
    setSigningCopy({ gone: false, error: null });
    const link = await getContractEsignLink(orderId, "/company-signature/document");
    if (link) return openLink(link.url);
    setSigningCopy({ gone: true, error: null });
    toast.warning(CONTRACT_ESIGN_LABELS.unavailable);
  };

  const file = (
    key: ContractFileKey,
    label: string,
    load: () => Promise<void>,
    failed?: (error: unknown) => void,
  ): ContractFile => ({
    key,
    label,
    busy: running === key,
    run: () => void start(key, load, failed),
  });
  const sent =
    status === "SENT" ||
    status === "CUSTOMER_SIGNED" ||
    (SALES_CONTRACT_SIGNED_STATUSES as readonly string[]).includes(status);
  const files = [
    canPreview &&
      file("preview", CONTRACT_DRAFTING_LABELS.preview, () => openContractPreview(contract)),
    forSigning &&
      !signingCopy.gone &&
      file("signingCopy", CONTRACT_ESIGN_LABELS.external, openSigningCopy, (error) =>
        setSigningCopy({ gone: false, error: contractEsignError(error) }),
      ),
    sent && file("document", L.downloadSent, () => openContractFile("document")),
    !!contract.signedFileName &&
      file("signed", L.downloadSigned, () => openContractFile("signed-file")),
    !!contract.signedFileName &&
      file("original", CONTRACT_DRAFTING_LABELS.signedOriginal, () =>
        openContractFile("signed-file", "original"),
      ),
    papers.appendix &&
      appendix.allowed && {
        key: "appendix" as const,
        label: appendix.label,
        busy: appendix.busy,
        run: () => void appendix.run(),
      },
    papers.liquidation &&
      liquidation.allowed && {
        key: "liquidation" as const,
        label: liquidation.label,
        busy: liquidation.busy,
        run: () => void liquidation.run(),
      },
  ].filter((one): one is ContractFile => one !== false);
  return {
    files,
    busy: files.some((one) => one.busy),
    errors: [signingCopy.error, appendix.error, liquidation.error].filter(
      (error): error is string => error !== null,
    ),
  };
}
