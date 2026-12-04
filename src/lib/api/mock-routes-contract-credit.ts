import { WORK_QUEUE_API } from "@/constants/dashboard";

import { paginatePage, registerMockRoute } from "./mock-adapter";
import {
  approveMockCredit,
  clearMockCredit,
  mockCreditPending,
  mockCreditRow,
} from "./mock-contract-credit";
import { requireNoMockMergeAsk } from "./mock-contract-merge";
import { loadContract, sendContract } from "./mock-contract-rules";
import { contractView, mockContracts } from "./mock-contract-store";
import { guarded, refuse } from "./mock-quote-refusal";
import { requireNoOpenSupplement } from "./mock-quote-supplement";
import { bodyOf, ok, pathParams, queryOf } from "./mock-route-utils";

export function registerContractCreditMockRoutes(): void {
  registerMockRoute("GET", WORK_QUEUE_API.contractCreditReviews, (config) => {
    const query = queryOf(config);
    const rows = mockContracts().flatMap((c) => {
      const row = mockCreditRow(c);
      return row ? [row] : [];
    });
    return ok(paginatePage(rows, Number(query.get("page") ?? 0), Number(query.get("size") ?? 20)));
  });
  for (const step of ["approval", "rejection", "withdrawal"] as const)
    registerMockRoute(
      "POST",
      `/orders/:id/contract/credit-review/${step}`,
      guarded(async (config) => {
        const id = pathParams(config).id ?? "";
        const body = bodyOf(config);
        const { order, contract } = await loadContract(
          id,
          typeof body.version === "number" ? body.version : -1,
        );
        if (!mockCreditPending(contract))
          refuse(
            409,
            "CONTRACT_CREDIT_REVIEW_NOT_PENDING",
            "Hợp đồng không còn chờ duyệt tín dụng.",
          );
        if (step === "approval") {
          requireNoMockMergeAsk(id);
          requireNoOpenSupplement(id);
          const sent = await sendContract(id, body, true);
          approveMockCredit(contract);
          return ok(contractView(sent.contract, sent.order));
        }
        clearMockCredit(contract);
        contract.version += 1;
        return ok(contractView(contract, order));
      }),
    );
}
