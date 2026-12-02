import { MOVE_LABELS } from "@/constants/move";

import { MoveCreateOfTab } from "./_components/MoveCreateOfTab";

/** Tạo lệnh di chuyển (docs 11 §4.1) trong kho của tab — `(operations)` chặn kho không được gán. */
export default function WorkspaceMoveCreatePage() {
  return <MoveCreateOfTab title={MOVE_LABELS.formTitle} />;
}
