#!/usr/bin/env node
/**
 * PreToolUse hook (Edit/Write/NotebookEdit/Bash) — chỉ chạy trên cloud (CLAUDE_CODE_REMOTE=true).
 *
 * CLAUDE.md "BẮT BUỘC trước khi code — checkout từ develop": không code thẳng trên develop/main.
 * Chặn sửa file và `git commit` khi đang đứng trên nhánh được bảo vệ.
 */

import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const PROTECTED = ["develop", "main"];

function main() {
  if (process.env.CLAUDE_CODE_REMOTE !== "true") process.exit(0);

  let input;
  try {
    input = JSON.parse(readFileSync(0, "utf8"));
  } catch {
    process.exit(0);
  }

  if (input?.tool_name === "Bash") {
    const command = input?.tool_input?.command;
    // Chỉ chặn commit; lệnh checkout/fetch để tạo nhánh mới phải được chạy.
    if (typeof command !== "string" || !/(?:^|[\n;|&(])\s*git\s+commit\b/.test(command)) {
      process.exit(0);
    }
  }

  let branch;
  try {
    branch = execFileSync("git", ["rev-parse", "--abbrev-ref", "HEAD"], {
      cwd: process.env.CLAUDE_PROJECT_DIR ?? process.cwd(),
      encoding: "utf8",
    }).trim();
  } catch {
    process.exit(0);
  }
  if (!PROTECTED.includes(branch)) process.exit(0);

  process.stderr.write(
    `BỊ CHẶN: đang ở nhánh \`${branch}\` — không code thẳng lên ${PROTECTED.join("/")}.\n\n` +
      `Tạo nhánh mới từ develop mới nhất rồi làm tiếp:\n` +
      `  git fetch origin develop\n` +
      `  git checkout -b <feat|fix|chore|refactor>/<tên-ngắn> origin/develop\n` +
      `Thay đổi chưa commit sẽ đi theo sang nhánh mới. PR nhắm vào develop.\n`,
  );
  process.exit(2);
}

main();
