import type { ContractEsignAction } from "../../sales-contract-esign-api";
import type { ContractAction } from "../../sales-contract-rules";
import type { SalesContract } from "../../sales-contract-schemas";

export type ContractFileKey =
  "preview" | "signingCopy" | "document" | "signed" | "original" | "appendix" | "liquidation";

/** Everything the contract's header can offer; `create` has its own button, `withdraw-review` stands in its notice. */
export type ContractHeaderAction =
  | Exclude<ContractAction, "create" | "preview" | "withdraw-review">
  | ContractEsignAction
  | ContractFileKey;

/** The step forward of each state, then the paper to open once there is none. */
const STEPS: readonly ContractHeaderAction[] = ["approve", "companySign", "review", "send", "sign"];
const PAPERS: readonly ContractHeaderAction[] = ["signed", "document", "preview"];

/**
 * The one button in front; the others open from the arrow beside it (backoffice-erp-ui mục 24). `quiet` when it only opens
 * a paper: a filled button says there is something left to do.
 */
export function mainContractAction(
  offered: readonly ContractHeaderAction[],
  contract: Pick<SalesContract, "overdueToSign">,
): { action: ContractHeaderAction; quiet: boolean } | null {
  // Past the deadline the customer cannot sign (BE CONTRACT_SIGN_DEADLINE_PASSED): extending it comes first
  if (contract.overdueToSign && offered.includes("extend"))
    return { action: "extend", quiet: false };
  const step = STEPS.find((action) => offered.includes(action));
  if (step) return { action: step, quiet: false };
  const paper = PAPERS.find((action) => offered.includes(action));
  return paper ? { action: paper, quiet: true } : null;
}
