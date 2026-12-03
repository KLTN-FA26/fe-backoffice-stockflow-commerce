"use client";

import { Eye } from "lucide-react";

import { ADMIN_HOME_LABELS as L } from "@/constants/dashboard";
import { WORK_PROFILE_LABELS } from "@/constants/labels-nav";

import { Button } from "@/components/ui/button";

import { WorkCard } from "./WorkCard";

import type { WorkHomeProfile } from "../../work-queues";

interface AdminViewAsProps {
  /** Bộ hàng việc xem được: hồ sơ công việc người quản trị khớp (§E1) và kho / sản xuất. */
  choices: readonly WorkHomeProfile[];
  onView: (view: WorkHomeProfile) => void;
  className?: string;
}

const labelOf = (choice: WorkHomeProfile) =>
  choice === "operations" ? L.operations : WORK_PROFILE_LABELS[choice];

/**
 * "Xem việc như một vai trò": chỉ đổi trang chủ (khoá URL `view`) — menu theo hồ sơ khớp như mọi trang, quyền không đổi
 * (không còn ô chọn bố cục menu).
 */
export function AdminViewAs({ choices, onView, className }: AdminViewAsProps) {
  return (
    <WorkCard id="admin-view-as" title={L.viewAs} icon={Eye} className={className}>
      <p className="text-ink-tertiary px-3 text-xs">{L.viewAsHint}</p>
      <div className="flex flex-wrap gap-2 px-3 pt-2 pb-1">
        {choices.map((choice) => (
          <Button
            key={choice}
            type="button"
            variant="outline"
            size="sm"
            className="h-7"
            onClick={() => onView(choice)}
          >
            {labelOf(choice)}
          </Button>
        ))}
      </div>
    </WorkCard>
  );
}
