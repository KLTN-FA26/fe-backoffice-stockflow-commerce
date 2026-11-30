/**
 * Address change after signing — evidence endpoints (HOP-DONG-API-2 §C3, `sales-order-addresses:UPDATE`, staff):
 * - AC1 `POST /orders/{orderId}/shipping-address/evidence/uploads`: declare a file, get a short-lived PUT
 *   (`lib/api/direct-upload.ts`); the `uploadId` then goes in the address change request.
 * - AC2 `GET /orders/{orderId}/shipping-address/evidence/messages`: the customer's own chat messages (conversations about
 *   this order or about none), newest first — the same `ConsentMessageView` as the window move's evidence.
 * The change itself (AC3) stays `PUT /orders/{orderId}/shipping-address` (`shipping-address-api.ts`).
 */

import { z } from "zod";

import { api } from "@/lib/api/client";
import { uploadSlotSchema } from "@/lib/api/direct-upload";

import { orderPath } from "./api";
import { consentMessageSchema } from "./delivery-window-api";

import type { UploadDeclaration, UploadSlot } from "@/lib/api/direct-upload";
import type { ConsentMessage } from "./delivery-window-api";

const evidencePath = (orderId: string, suffix: string) =>
  orderPath(orderId, `/shipping-address/evidence/${suffix}`);

export async function beginAddressEvidenceUpload(
  orderId: string,
  declaration: UploadDeclaration,
  signal?: AbortSignal,
): Promise<UploadSlot> {
  const { data } = await api.post<unknown>(evidencePath(orderId, "uploads"), declaration, {
    signal,
  });
  return uploadSlotSchema.parse(data);
}

export async function getAddressConsentMessages(
  orderId: string,
  signal?: AbortSignal,
): Promise<ConsentMessage[]> {
  const { data } = await api.get<unknown>(evidencePath(orderId, "messages"), { signal });
  return z.array(consentMessageSchema).parse(data);
}
