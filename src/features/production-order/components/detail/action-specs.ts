import {
  CalendarClock,
  ClipboardCheck,
  Lock,
  PackageCheck,
  Pencil,
  Play,
  Send,
  XCircle,
} from "lucide-react";

import { PRODUCTION_LABELS } from "@/constants";

import type { LucideIcon } from "lucide-react";
import type { ProductionOrderActions } from "@/features/production-order/lifecycle";
import type { ConfirmActionKind } from "./ConfirmActionDialog";
import type { ExpectedDateMode } from "./ExpectedDateDialog";
import type { SampleMediaMode } from "../sample/SampleMediaDialog";

const A = PRODUCTION_LABELS.actions;

export type Dialog =
  | { kind: "confirm"; action: ConfirmActionKind }
  | { kind: "date"; mode: ExpectedDateMode }
  | { kind: "edit" }
  | { kind: "handover" }
  | { kind: "sample"; mode: SampleMediaMode };

export interface ActionSpec {
  key: keyof ProductionOrderActions;
  label: string;
  icon: LucideIcon;
  dialog: Dialog;
  /** Việc chuyển trạng thái chính — nút nền đậm khi đứng đầu. */
  primary?: boolean;
  danger?: boolean;
}

/** Thứ tự: việc chính trước, huỷ / đóng cuối (docs 17 §5.3, brief BE §3.2). */
export const ACTIONS: ActionSpec[] = [
  // BR-23 (docs 17 §6, chốt lại 2026-11-20): gửi thẳng, không qua duyệt
  {
    key: "send",
    label: A.send,
    icon: Send,
    dialog: { kind: "confirm", action: "send" },
    primary: true,
  },
  {
    key: "accept",
    label: A.accept,
    icon: ClipboardCheck,
    dialog: { kind: "date", mode: "accept" },
    primary: true,
  },
  {
    key: "startProduction",
    label: A.startProduction,
    icon: Play,
    dialog: { kind: "date", mode: "start" },
    primary: true,
  },
  // Docs 17 §4.3 bước 11: in xong thùng nào bàn giao thùng đó, kho đếm rồi mới tính là đã nhập
  {
    key: "handOver",
    label: A.handOver,
    icon: PackageCheck,
    dialog: { kind: "handover" },
    primary: true,
  },
  { key: "edit", label: A.edit, icon: Pencil, dialog: { kind: "edit" } },
  {
    key: "changeExpected",
    label: A.changeExpected,
    icon: CalendarClock,
    dialog: { kind: "date", mode: "expected" },
  },
  {
    key: "close",
    label: A.close,
    icon: Lock,
    dialog: { kind: "confirm", action: "close" },
    danger: true,
  },
  {
    key: "cancel",
    label: A.cancel,
    icon: XCircle,
    dialog: { kind: "confirm", action: "cancel" },
    danger: true,
  },
];
