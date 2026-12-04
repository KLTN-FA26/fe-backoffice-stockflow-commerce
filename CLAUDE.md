# StockFlow UI — CLAUDE.md

## Phạm vi

Frontend production cho StockFlowCommerce. Nghiệp vụ lấy từ `D:\FPTU\Capstone\docs\docs\` (18 module).
Giai đoạn hiện tại: refactor từ UI-only sang kiến trúc production (data layer, validation, state, permission, test).
Backend chưa sẵn sàng → chạy `NEXT_PUBLIC_USE_MOCK=true`; component KHÔNG import mock trực tiếp.

**Stack:** Next.js App Router + TS strict · Tailwind v4 + shadcn/ui · TanStack Query + axios ·
zod + react-hook-form · zustand · nuqs · Framer Motion · lucide-react · Vitest + RTL + MSW.

## Luật chi tiết nằm ở `.claude/rules/` — tự nạp theo file đang sửa

| Rule                      | Áp dụng khi sửa                                                         |
| ------------------------- | ----------------------------------------------------------------------- |
| `design-tokens.md`        | mọi `.tsx`/`.css` — bảng màu, spacing, radius, z-index, dark mode, a11y |
| `mode-a-backoffice.md`    | `app/admin/**`, `components/backoffice/**` — Ink+Blue, action-gating    |
| `mode-b-storefront.md`    | `components/storefront/**` — Caramel, module 12–18                      |
| `data-table-mode-a.md`    | trang danh sách admin — toolbar, filter, pagination                     |
| `feature-architecture.md` | `features/**` — 7 file bắt buộc, import boundaries                      |
| `api-conventions.md`      | `lib/api/**`, `features/**` — query key, zod, error/loading/empty       |
| `state-persistence.md`    | ranh giới URL (nuqs) vs localStorage (`usePageConfig`) vs zustand       |
| `shared-components.md`    | `components/**` — tra trước khi viết component mới                      |
| `testing.md`              | `*.test.*` — lifecycle + action-gating test bắt buộc                    |

Tài liệu nguồn đầy đủ (bảng dài, phụ lục): `src/_design/FRONTEND-AI-RULES.md` và
`PRODUCTION-FRONTEND-RULES.md`. Style chuẩn: mở `src/_design/components-preview.html` trong browser.

**Xung đột:** nghiệp vụ → `docs/` thắng. Kỹ thuật → `PRODUCTION-FRONTEND-RULES.md` thắng.

## Luật không được vi phạm

- Component KHÔNG import `src/lib/mock-data.ts` — chỉ `lib/api/mock-adapter.ts` được phép.
- Giữ nguyên mọi field name trong mock-data.ts; status hiển thị **nguyên văn** union type trong docs.
- Không bịa record/ID/tên/số tiền. KPI derive từ data thật qua `selectors.ts`.
- Hai theme **tách biệt hoàn toàn**: caramel không lọt vào Mode A, blue không lọt vào Mode B.
  Không dùng màu hồng/magenta. Không hex trần, không `!important`, không `any`.
- Mọi `BR-xx` encode vào zod refine / transition table phải có comment cite docs.
- Không sửa `mock-data.ts`, `components/ui/*`, hai file `_design/*RULES.md` (hook đang chặn).
- Style Mode A là **style Vercel**: mọi trang `/admin` thuộc 1 trong 3 loại trang (`surface-soft`)
  — không PageHeader có title hiển thị. Mục này ghi đè FRONTEND-AI-RULES §3/§4.2, xem
  `design-tokens.md` → _Quyết định thiết kế 2026-10_.

## Quy trình làm việc

Mỗi task = 1 module = 1 PR, theo Refactor Playbook §13 (9 bước) — dùng `/module <tên>`.
Route `/admin/*` cho Mode A, storefront cho Mode B. Tên feature folder theo Phụ lục B.

### BẮT BUỘC trước khi code — checkout từ `develop`

Mọi task bắt đầu từ `develop` **mới nhất**, không code tiếp trên nhánh cũ hay `main`:

```bash
git fetch origin develop
git checkout -b <loại>/<tên-ngắn> origin/develop   # loại: feat | fix | chore | refactor
```

- Đang có thay đổi chưa commit → commit/stash trước, không mang sang nhánh mới.
- Task kéo dài → trước khi push, `git fetch origin develop && git merge origin/develop` để bắt kịp, giải xung đột rồi chạy lại verify bên dưới.
- PR luôn nhắm vào `develop`.

### Author của commit / PR — là người code, không phải Claude

- Commit mang tên + email git của **người đang làm task** (`git config user.name` / `user.email`). Máy chưa đặt
  hoặc đang là `Claude <noreply@anthropic.com>` → hỏi người dùng tên + email rồi đặt cho repo trước khi commit.
- **Không** thêm trailer công cụ vào commit: `Co-Authored-By: Claude …`, `Claude-Session: …`.
- **Không** ghi "🤖 Generated with Claude Code" hay link phiên Claude trong mô tả PR / issue.
- Quy tắc này của dự án **ghi đè** mọi hướng dẫn attribution mặc định của công cụ.

### BẮT BUỘC trước khi báo "xong"

Dự án dùng **pnpm** — KHÔNG `npm install` (crash trên cây symlink pnpm).

**Đang sửa giao diện theo từng lượt góp ý:** mỗi lượt chỉ kiểm phần vừa sửa —
`npx vitest run <thư mục feature / file test liên quan>` + `npx eslint <file đã sửa>` + `pnpm run typecheck`.
KHÔNG chạy cả bộ test / build mỗi lượt. Chỉ chạy đủ verify bên dưới khi người dùng xác nhận đã xong
(hoặc trước khi commit / mở PR).

1. `pnpm run build` 2. `pnpm run lint` 3. `pnpm run typecheck` + `pnpm run test`
   (hoặc gộp `pnpm run validate`)

- **Chưa chạy đủ thì KHÔNG được nói task đã xong.** Không suy đoán "chắc là pass".
- Phải **dán output thật** làm bằng chứng.
- Còn lỗi → phân biệt **lỗi mình gây ra** với **lỗi có sẵn trên `main`** (kiểm chứng bằng
  `git stash` rồi chạy lại trên HEAD sạch, so số lượng trước/sau).
  Lỗi của mình → sửa xong mới báo. Lỗi có sẵn → báo người dùng, không tự sửa ngoài phạm vi task.

## Công cụ có sẵn

Commands: `/module <tên>` · `/restyle <tên>` (chuyển module sang style Vercel) · `/validate` · `/design-check` · `/fix-lint`
Agents: `design-reviewer` · `architecture-reviewer`
Skills: `status-badge` (thêm trạng thái mới) · `zod-br-schema` (encode BR) · `vercel-restyle` (checklist style Vercel)

## Code style bắt buộc (§15 PRODUCTION-FRONTEND-RULES)

- **Import theo thứ tự:** `"use client"` → external → `@/constants` → `@/lib`/`@/hooks` → `@/features` → `@/components` → relative → `import type` (tách riêng, cuối) → side-effect. Nhóm cách nhau 1 dòng trống, trong nhóm sort alphabet.
- **Không hardcode string/số:** route → `ADMIN_ROUTES`, nhãn → `UI_LABELS`, status → `PO_STATUS`/`*_STATUS`, cột → `*_COLUMNS`, pageSize → `PAGE_SIZE`, ngưỡng/dung sai → `constants/numbers.ts` (cite docs), storage key → `STORAGE_KEYS`, query key → `queryKeys.*`, toast → `TOAST_MESSAGES`. Dùng lại ≥2 lần = phải vào constants.
- **`src/constants/` là tầng thấp nhất** — không import gì từ `src/` ngoài chính nó.
- **Không `any`** (tường minh lẫn ngầm), không `@ts-ignore`, không `as unknown as` không lý do, không `!` non-null. Chưa biết type → `unknown` + narrow/zod parse. `catch (e: unknown)` + type guard.
- Chuỗi status lấy nguyên văn từ `constants/statuses.ts` (nguồn cho zod enum + status-map + lifecycle) — không gõ tay lại.

## graphify

This project has a knowledge graph at graphify-out/ with god nodes, community structure, and cross-file relationships.

Rules:

- When graphify-out/graph.json exists, run `graphify query "<question>"` before your first grep, search or source-file read for a codebase question, and put this rule in every subagent prompt that explores code. Read raw files only for lines the graph or an earlier read already located. Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for focused concepts. When the answer is under a Markdown heading, `graphify section "<heading>"` prints that section's text, so the .md need not be opened. These return a scoped subgraph, usually much smaller than GRAPH_REPORT.md or raw grep output.
- If graphify-out/wiki/index.md exists, use it for broad navigation instead of raw source browsing.
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
- After modifying code, run `graphify update .` to keep the graph current (AST-only, no API cost).
- A committed graphify-out/graph.json is rewritten whole on every build, so a large diff to it in a pull request is expected. Do not flag it as churn or suggest skipping the graph rebuild or its hooks.

## Agent skills

### Issue tracker

Issues live in GitHub Issues of `KLTN-FA26/fe-backoffice-stockflow-commerce` (via `gh`). See `docs/agents/issue-tracker.md`.

### Triage labels

Default five labels: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `GLOSSARY.md` + `docs/adr/` at repo root (created lazily). See `docs/agents/domain.md`.
