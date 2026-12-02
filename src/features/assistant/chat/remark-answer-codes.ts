/**
 * Plugin remark (không thêm dependency): trong mọi nút chữ — trừ chữ đã nằm trong link hay code — mã đơn / mã thùng
 * thành nút `link` tới màn tương ứng, mã / số chưa kiểm thành nút `mark` (`data.hName`, vẽ bằng `components.mark`).
 * Link vẫn đi qua `components.a` của `AnswerMarkdown` (chỉ `/admin/`).
 */
import { splitAnswerText } from "./answer-codes";

/** Phần cây mdast plugin này đọc / ghi (kiểu cấu trúc, không phụ thuộc `@types/mdast`). */
interface MdNode {
  type: string;
  value?: string;
  url?: string;
  children?: MdNode[];
  data?: { hName?: string };
}

/** Nút không được tách: chữ đã là link, hoặc là code (hiện nguyên văn). */
const SKIP = new Set(["link", "linkReference", "inlineCode", "code", "html"]);

function toNodes(text: string, unverified: readonly string[]): MdNode[] {
  return splitAnswerText(text, unverified).map((segment) => {
    if (segment.kind === "code")
      return {
        type: "link",
        url: segment.href,
        children: [{ type: "text", value: segment.value }],
      };
    if (segment.kind === "unverified")
      return {
        type: "emphasis",
        data: { hName: "mark" },
        children: [{ type: "text", value: segment.value }],
      };
    return { type: "text", value: segment.value };
  });
}

function transform(node: MdNode, unverified: readonly string[]): void {
  if (!node.children) return;
  node.children = node.children.flatMap((child) => {
    if (child.type === "text" && typeof child.value === "string")
      return toNodes(child.value, unverified);
    if (!SKIP.has(child.type)) transform(child, unverified);
    return [child];
  });
}

export function remarkAnswerCodes(options: { unverified: readonly string[] }) {
  return (tree: MdNode) => transform(tree, options.unverified);
}
