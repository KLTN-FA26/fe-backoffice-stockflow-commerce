/**
 * Mock route — gộp yêu cầu vào báo giá và báo giá bổ sung (flow audit 2026-12-03 §4, §6; BE `QuoteMergeController`,
 * `QuoteController.openSupplement`). Đăng ký SAU `registerQuoteMockRoutes` / `registerContractMockRoutes`: sửa, gửi, chấp
 * nhận, chuyển thành đơn của báo giá và gửi hợp đồng được bọc lại để thêm luật của báo giá bổ sung (cùng mẫu đường dẫn thì
 * route sau thay route trước).
 */

import { registerMockRoute } from "./mock-adapter";
import { creditWarningOf, contractView } from "./mock-contract-store";
import { sendContract } from "./mock-contract-rules";
import { absorbMergeAsk, declineMergeAsk } from "./mock-quote-merge";
import { mockActor } from "./mock-quote-price-actions";
import { MockRefusal, guarded } from "./mock-quote-refusal";
import { acceptQuote, convertQuote, sendQuote } from "./mock-quote-rules";
import { quoteView } from "./mock-quote-store";
import {
  applyAcceptedSupplement,
  editMockSupplement,
  openMockSupplement,
  requireNoOpenSupplement,
  requireNotSupplement,
  requireSupplementChanges,
} from "./mock-quote-supplement";
import { bodyOf, isUuidText, ok, pathParams, typeMismatch } from "./mock-route-utils";

import type { AxiosRequestConfig } from "axios";

function idOf(config: AxiosRequestConfig, key = "id"): string {
  const id = pathParams(config)[key] ?? "";
  if (!isUuidText(id)) throw new MockRefusal(typeMismatch(key, "UUID"));
  return id.toLowerCase();
}

const MERGE = "/quotes/:id/merge-asks/:requestId";

export function registerQuoteAmendmentMockRoutes(): void {
  registerMockRoute(
    "POST",
    "/quotes/:id/supplements",
    guarded((config) => {
      const { quote, created } = openMockSupplement(idOf(config), bodyOf(config));
      return ok(quoteView(quote), created ? 201 : 200);
    }),
  );
  registerMockRoute(
    "PUT",
    "/quotes/:id",
    guarded((config) => ok(quoteView(editMockSupplement(idOf(config), bodyOf(config))))),
  );
  registerMockRoute(
    "POST",
    "/quotes/:id/sending",
    guarded(async (config) => {
      const id = idOf(config);
      requireSupplementChanges(id);
      return ok(quoteView(sendQuote(id, bodyOf(config), await mockActor())));
    }),
  );
  registerMockRoute(
    "POST",
    "/quotes/:id/acceptance",
    guarded((config) => {
      const quote = acceptQuote(idOf(config), bodyOf(config));
      applyAcceptedSupplement(quote);
      return ok(quoteView(quote));
    }),
  );
  registerMockRoute(
    "POST",
    "/quotes/:id/conversion",
    guarded((config) => {
      const id = idOf(config);
      requireNotSupplement(id);
      return ok(quoteView(convertQuote(id, bodyOf(config))));
    }),
  );
  registerMockRoute(
    "POST",
    `${MERGE}/absorption`,
    guarded((config) =>
      ok(quoteView(absorbMergeAsk(idOf(config), idOf(config, "requestId"), bodyOf(config)))),
    ),
  );
  registerMockRoute(
    "POST",
    `${MERGE}/decline`,
    guarded((config) =>
      ok(quoteView(declineMergeAsk(idOf(config), idOf(config, "requestId"), bodyOf(config)))),
    ),
  );
  registerMockRoute(
    "POST",
    "/orders/:id/contract/sending",
    guarded(async (config) => {
      requireNoOpenSupplement(pathParams(config).id ?? "");
      const { order, contract } = await sendContract(pathParams(config).id ?? "", bodyOf(config));
      return ok(contractView(contract, order, creditWarningOf(order, contract)));
    }),
  );
}
