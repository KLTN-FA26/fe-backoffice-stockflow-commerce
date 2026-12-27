"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";

import { SAMPLE_PREVIEW_DELAY_MS, SAMPLE_PREVIEW_PATH, SAMPLE_PREVIEW_READY_MS } from "@/constants";

import { previewAnswerSchema } from "@/features/design-library/sample/preview";

import type { SampleFamily } from "@/constants";
import type { PreviewPicture, PreviewRequest } from "@/features/design-library/sample/preview";

export type ShownPicture = Pick<PreviewPicture, "product" | "reason"> & { url?: string };
type Link = "connecting" | "ready" | "lost";

/**
 * Nhờ trang khách vẽ thử (docs 12 §4.13): trang `/xem-thu-mau` nằm trong một khung ẩn, chỉ nói chuyện với đúng khung đó
 * và đúng địa chỉ đó. `key` đổi là cần vẽ lại; `request` null = chưa đủ hình để vẽ. Không có trang khách thì màn soạn vẫn
 * dùng được bình thường.
 */
export function useSamplePreview(storefront: string, key: string, request: PreviewRequest | null) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [attempt, setAttempt] = useState(0);
  const [link, setLink] = useState<Link>("connecting");
  const [pictures, setPictures] = useState<ShownPicture[] | null>(null);
  const [failedKey, setFailedKey] = useState<string | null>(null);
  const [drawnKey, setDrawnKey] = useState<string | null>(null);
  /** Lần gửi gần nhất; câu trả lời của lần trước đó thì bỏ. */
  const sent = useRef({ id: 0, key: "" });
  const { origin } = new URL(storefront);

  const onMessage = useEffectEvent((event: MessageEvent<unknown>) => {
    if (!frame.current || event.source !== frame.current.contentWindow || event.origin !== origin)
      return;
    const { data: answer } = previewAnswerSchema.safeParse(event.data);
    if (!answer) return;
    if (answer.type === "sample-preview:ready") return setLink("ready");
    if (answer.requestId !== String(sent.current.id)) return;
    if (answer.type === "sample-preview:failed") return setFailedKey(sent.current.key);
    setPictures(
      answer.pictures.map(({ product, image, reason }) => ({
        product,
        reason,
        url: image && URL.createObjectURL(image),
      })),
    );
    setDrawnKey(sent.current.key);
    setFailedKey(null);
  });
  useEffect(() => {
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  const isDrawing = link !== "lost" && request !== null && drawnKey !== key && failedKey !== key;
  // Không nối được, hoặc nối rồi mà không trả lời (trang khách không nhận địa chỉ này): thôi chờ
  const isWaiting = link === "connecting" || isDrawing;
  useEffect(() => {
    if (!isWaiting) return;
    const timer = setTimeout(() => setLink("lost"), SAMPLE_PREVIEW_READY_MS);
    return () => clearTimeout(timer);
  }, [isWaiting, link, key, attempt]);

  const send = useEffectEvent(() => {
    if (!request) return;
    sent.current = { id: sent.current.id + 1, key };
    frame.current?.contentWindow?.postMessage(
      { ...request, requestId: String(sent.current.id) },
      origin,
    );
  });
  useEffect(() => {
    if (link !== "ready") return;
    const timer = setTimeout(send, SAMPLE_PREVIEW_DELAY_MS);
    return () => clearTimeout(timer);
  }, [link, key]);

  // Hình cũ không còn hiện thì trả lại bộ nhớ
  useEffect(
    () => () => pictures?.forEach(({ url }) => url && URL.revokeObjectURL(url)),
    [pictures],
  );

  return {
    frame,
    src: `${origin}${SAMPLE_PREVIEW_PATH}`,
    attempt,
    link,
    pictureOf: (family: SampleFamily) => pictures?.find(({ product }) => product === family),
    isDrawing,
    isFailed: failedKey === key,
    retry: () => {
      setAttempt((n) => n + 1);
      setLink("connecting");
      setFailedKey(null);
    },
  };
}
