import { ContractActions } from "../components/contract/ContractActions";
import { ContractDialogs } from "../components/contract/ContractDialogs";
import { useContractDialogs } from "../components/contract/useContractDialogs";

import type { ComponentProps } from "react";

/** The button of a contract with what it opens, as its tab puts the two on the page. */
export function ContractActionsScreen(
  props: Omit<ComponentProps<typeof ContractActions>, "dialogs" | "onEdit">,
) {
  const dialogs = useContractDialogs();
  return (
    <>
      <ContractActions {...props} dialogs={dialogs} onEdit={() => undefined} />
      <ContractDialogs
        contract={props.contract}
        dialogs={dialogs}
        owner={props.owner}
        onSigned={() => undefined}
      />
    </>
  );
}
