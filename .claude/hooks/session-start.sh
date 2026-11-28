#!/bin/bash
# SessionStart hook — chỉ cho cloud session.
# 1. Dev server chạy API thật: USE_MOCK=false (env process thắng .env.local của Next).
#    URL backend lấy từ biến API_URL của cloud environment (src/lib/auth/server/backend.ts).
# 2. Nhắc tạo nhánh từ develop trước khi code (guard-branch.mjs chặn sửa trên develop/main).
set -euo pipefail

if [ "${CLAUDE_CODE_REMOTE:-}" != "true" ]; then
  exit 0
fi

echo 'export USE_MOCK=false' >> "$CLAUDE_ENV_FILE"

if [ -n "${API_URL:-}" ]; then
  api_note="Backend thật: API_URL=${API_URL}."
else
  api_note="CẢNH BÁO: cloud environment chưa đặt API_URL — BFF sẽ gọi http://localhost:8080/api/v1 (không có ở cloud). Nhắc người dùng thêm API_URL (dev API) vào biến môi trường của environment."
fi

branch="$(git -C "${CLAUDE_PROJECT_DIR:-.}" rev-parse --abbrev-ref HEAD 2>/dev/null || echo '?')"

cat <<EOF
Cloud session: chạy app bằng \`pnpm run dev\` với API thật (USE_MOCK=false đã export) — không bật USE_MOCK=true trừ khi người dùng yêu cầu. ${api_note}
Nhánh hiện tại: ${branch}. Không code thẳng trên develop/main — trước khi sửa file: \`git fetch origin develop && git checkout -b <loại>/<tên-ngắn> origin/develop\`, push nhánh đó, PR vào develop.
EOF
