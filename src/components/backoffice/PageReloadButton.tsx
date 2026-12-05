"use client";

import { useQueryClient } from "@tanstack/react-query";
import { RotateCw } from "lucide-react";
import { useState } from "react";

import { SHELL_TOGGLE_LABELS } from "@/constants/labels-nav";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

/**
 * Nút tải lại dữ liệu của trang ở đầu topbar: gọi lại mọi query đang hiện trên màn (không F5 cả app,
 * nên giữ bộ lọc, form đang nhập và trạng thái sidebar). Đang tải thì khoá nút, icon quay.
 */
export function PageReloadButton() {
  const queryClient = useQueryClient();
  const [pending, setPending] = useState(false);
  const label = pending ? SHELL_TOGGLE_LABELS.reloading : SHELL_TOGGLE_LABELS.reload;

  const reload = async () => {
    setPending(true);
    try {
      await queryClient.refetchQueries({ type: "active" });
    } finally {
      setPending(false);
    }
  };

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          onClick={reload}
          disabled={pending}
          className="text-ink-primary hover:bg-bg-muted size-7 shrink-0 rounded-[var(--r-sm)] bg-transparent"
          aria-label={label}
        >
          <RotateCw
            strokeWidth={2.5}
            className={cn("size-3.5", pending && "animate-spin motion-reduce:animate-none")}
          />
        </Button>
      </TooltipTrigger>
      <TooltipContent side="bottom">{label}</TooltipContent>
    </Tooltip>
  );
}
