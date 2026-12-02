import { assistantStreamHandler } from "@/lib/auth/server/assistant-stream";

import type { NextRequest } from "next/server";

/**
 * Stream câu trả lời của trợ lý (kế hoạch v2 §1b). Chỉ POST đúng một đường dẫn; mọi method khác cũng vào handler để
 * nhận cùng một lỗi BFF (405) thay vì trang lỗi mặc định của Next.
 */
async function handle(
  request: NextRequest,
  context: RouteContext<"/api/assistant-stream/[...path]">,
) {
  const { path } = await context.params;
  return assistantStreamHandler(request, path);
}
export {
  handle as GET,
  handle as HEAD,
  handle as POST,
  handle as PUT,
  handle as PATCH,
  handle as DELETE,
};
