/**
 * Inventory — chỗ cắm thêm ở đầu panel chi tiết thùng (kế hoạch v2 FE-4b: "Nên tìm ở đâu" của trợ lý, contract trợ lý
 * §3.2). Feature không import chéo nhau nên panel chỉ đưa ra một khe tuỳ chọn nhận LPN; chỗ ghép
 * (`components/backoffice/CartonListWithAssistant`) vẽ khối. Không truyền khe → panel y như trước.
 */

import type { ReactNode } from "react";

export type CartonExtraSlot = (lpn: string) => ReactNode;
