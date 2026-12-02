import "server-only";

import { ASSISTANT_STREAM_EVENTS } from "@/constants/assistant";
import { ASSISTANT_STREAM_HTTP } from "@/constants/assistant-stream";

/** Công cụ mock "tra" trước khi trả lời — để khung chat hiện dòng "Đang tra …" như với BE thật. */
const MOCK_TOOL = "findOrders";
/** Khoảng nghỉ giữa hai event: đủ để thấy dòng "Đang tra …", không làm demo chậm. */
const MOCK_EVENT_GAP_MS = 400;

const sse = (event: string, data: unknown) => `event:${event}\ndata:${JSON.stringify(data)}\n\n`;

/** Câu hỏi trong body `{ "text": … }`; body sai hình → chuỗi rỗng (mock không từ chối, BE thật mới kiểm). */
function questionOf(body: Uint8Array): string {
  try {
    const parsed: unknown = JSON.parse(new TextDecoder().decode(body));
    return typeof parsed === "object" && parsed !== null && "text" in parsed
      ? String(parsed.text)
      : "";
  } catch {
    return "";
  }
}

/**
 * SSE mock của route stream (chế độ `USE_MOCK`, quyết định 7): KHÔNG gọi mạng. Đúng thứ tự BE
 * (`AssistantController.askStreaming`): một event `tool` rồi một event `answer` cùng hình `AnswerResponse`
 * (`answerDto`), rồi đóng. Lịch sử hội thoại mock nằm ở mock adapter phía trình duyệt — câu trả lời này không vào đó;
 * khung chat giữ lượt vừa stream xong (`useSendQuestion` → `turns`) nên vẫn thấy câu trả lời.
 */
export function mockAssistantStream(body: Uint8Array): Response {
  const question = questionOf(body);
  const encoder = new TextEncoder();
  const answer = {
    messageId: crypto.randomUUID(),
    answer: `**Bản mock** trả lời qua stream, không gọi mô hình. Bạn hỏi: "${question}". Xem [đơn hàng](/admin/orders).`,
    toolCalls: [{ tool: MOCK_TOOL, outcome: "OK" }],
    cutShort: false,
    usage: { inputTokens: 0, cachedInputTokens: 0, outputTokens: 0 },
    citations: [],
    tables: [],
    suggestions: ["Đơn nào đang bị giữ?"],
    unverifiedNumbers: [],
    unverifiedCodes: [],
    instructionLike: [],
  };
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      controller.enqueue(
        encoder.encode(sse(ASSISTANT_STREAM_EVENTS.tool, { tool: MOCK_TOOL, outcome: "OK" })),
      );
      await new Promise((resolve) => setTimeout(resolve, MOCK_EVENT_GAP_MS));
      controller.enqueue(encoder.encode(sse(ASSISTANT_STREAM_EVENTS.answer, answer)));
      controller.close();
    },
  });
  return new Response(stream, {
    status: 200,
    headers: { "Content-Type": ASSISTANT_STREAM_HTTP.responseContentType },
  });
}
