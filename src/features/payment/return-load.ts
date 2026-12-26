"use client";

import { parseAsString, useQueryState } from "nuqs";

import type { ReturnLoad } from "./components/ReceiptRecordedNotice";

/** Only an id / code shaped like one is taken from the URL, so "Quay lại chuyến" never shows or opens arbitrary text. */
const RETURN_ID = /^[0-9a-f-]{8,64}$/i;
const RETURN_CODE = /^[A-Za-z0-9._-]{1,40}$/;

/** S07-5: the load whose handover block sent the accountant here (`?loadId=&loadCode=`); null when they came otherwise. */
export function useReturnLoad(): ReturnLoad | null {
  const [loadId] = useQueryState("loadId", parseAsString);
  const [loadCode] = useQueryState("loadCode", parseAsString);
  return loadId && loadCode && RETURN_ID.test(loadId) && RETURN_CODE.test(loadCode)
    ? { loadId, loadCode }
    : null;
}
