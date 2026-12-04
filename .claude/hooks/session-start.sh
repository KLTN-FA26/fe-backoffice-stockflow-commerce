#!/bin/bash
# SessionStart hook — chỉ cho cloud session.
# 1. Test bằng biến môi trường của cloud environment: API_URL (backend thật, đọc ở
#    src/lib/auth/server/backend.ts), TEST_USER / TEST_PASSWORD (tài khoản thật), USE_MOCK.
#    Env process thắng .env.local của Next. Cloud không đặt USE_MOCK → mặc định false (API thật).
# 2. Nhắc tạo nhánh từ develop trước khi code (guard-branch.mjs chặn sửa trên develop/main).
set -euo pipefail

if [ "${CLAUDE_CODE_REMOTE:-}" != "true" ]; then
  exit 0
fi

if [ -z "${USE_MOCK:-}" ]; then
  echo 'export USE_MOCK=false' >> "$CLAUDE_ENV_FILE"
fi
mode="${USE_MOCK:-false}"

missing=""
for v in API_URL TEST_USER TEST_PASSWORD; do
  [ -n "${!v:-}" ] || missing="$missing $v"
done

api_host="$(printf %s "${API_URL:-}" | sed -E 's#^(https?://[^/]+).*#\1#')"
branch="$(git -C "${CLAUDE_PROJECT_DIR:-.}" rev-parse --abbrev-ref HEAD 2>/dev/null || echo '?')"

cat <<EOF
Cloud session — test bằng biến môi trường của cloud environment, không tự đặt giá trị khác:
- Chạy app: \`pnpm run dev\` (USE_MOCK=${mode}; backend thật: ${api_host:-chưa đặt}). Không bật USE_MOCK=true trừ khi người dùng yêu cầu.
- Đăng nhập khi test (Playwright, gọi API): username = \$TEST_USER, password = \$TEST_PASSWORD. Đọc từ env trong script (process.env.TEST_USER…), KHÔNG in ra màn hình, log, screenshot caption, commit hay file trong repo.
EOF
if [ -n "$missing" ]; then
  echo "- CẢNH BÁO: cloud environment thiếu:${missing}. Nhắc người dùng thêm vào biến môi trường của environment; không tự bịa giá trị."
fi
cat <<EOF
Nhánh hiện tại: ${branch}. Không code thẳng trên develop/main — trước khi sửa file: \`git fetch origin develop && git checkout -b <loại>/<tên-ngắn> origin/develop\`, push nhánh đó, PR vào develop.
EOF
