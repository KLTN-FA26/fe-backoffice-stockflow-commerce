"use client";

import { ContractActionDialogs } from "./ContractActionDialogs";
import { ContractEsignDialog } from "./ContractEsignDialog";

import type { ComponentProps } from "react";
import type { ContractDialogsState } from "./useContractDialogs";

/** What the buttons of `ContractActions` open, drawn apart from them: they move with the page, an open dialog stays. */
export function ContractDialogs({
  dialogs,
  contract,
  ...rest
}: { dialogs: ContractDialogsState } & Omit<
  ComponentProps<typeof ContractActionDialogs>,
  "dialog" | "setDialog"
>) {
  return (
    <>
      <ContractActionDialogs
        contract={contract}
        dialog={dialogs.dialog}
        setDialog={dialogs.setDialog}
        {...rest}
      />
      {dialogs.esign && (
        <ContractEsignDialog
          key={dialogs.esign}
          action={dialogs.esign}
          contract={contract}
          onClose={() => dialogs.setEsign(null)}
          onUnavailable={dialogs.dropEsign}
        />
      )}
    </>
  );
}
