"use client";

import { useState } from "react";

import { CONTRACT_ESIGN_LABELS } from "@/constants/contract-esign";

import { toast } from "@/components/shared/Toast";

import type { ContractEsignAction } from "../../sales-contract-esign-api";

export type ContractDialog = "send" | "sign" | "cancel" | null;

/**
 * Which dialog of a contract is open. Held above the form and the reading view: an answer that swaps one for the other
 * (sent, or gone to somebody for approval) must not take the open dialog away with what it still has to say.
 */
export function useContractDialogs() {
  const [dialog, setDialog] = useState<ContractDialog>(null);
  const [esign, setEsign] = useState<ContractEsignAction | null>(null);
  // The BE has no such endpoint for this contract or this viewer: the action goes, the contract stays as it is
  const [unavailable, setUnavailable] = useState<readonly ContractEsignAction[]>([]);
  return {
    dialog,
    setDialog,
    esign,
    setEsign,
    unavailable,
    dropEsign: () => {
      if (esign) setUnavailable((gone) => [...gone, esign]);
      setEsign(null);
      toast.warning(CONTRACT_ESIGN_LABELS.unavailable);
    },
  };
}

export type ContractDialogsState = ReturnType<typeof useContractDialogs>;
