import type { z } from "zod";

import type {
  costInput,
  extensionInput,
  fullSetInput,
  remakeInput,
  retirementInput,
  settingInput,
  transferInput,
} from "./input-schemas";
import type { plateSetDto, plateSettingDto } from "./schemas";

export type PlateSet = z.infer<typeof plateSetDto>;
export type PlateSetHistoryEntry = NonNullable<PlateSet["history"]>[number];
export type PlateSetUse = NonNullable<PlateSet["productionOrders"]>[number];
export type PlateSetting = z.infer<typeof plateSettingDto>;

export type ExtensionValues = z.input<ReturnType<typeof extensionInput>>;
export type ExtensionBody = z.output<ReturnType<typeof extensionInput>>;
export type RemakeValues = z.input<typeof remakeInput>;
export type RemakeBody = z.output<typeof remakeInput>;
export type FullSetValues = z.input<typeof fullSetInput>;
export type FullSetBody = z.output<typeof fullSetInput>;
export type RetirementValues = z.input<typeof retirementInput>;
export type RetirementBody = z.output<typeof retirementInput>;
export type TransferValues = z.input<ReturnType<typeof transferInput>>;
export type TransferBody = z.output<ReturnType<typeof transferInput>>;
export type CostValues = z.input<ReturnType<typeof costInput>>;
export type CostBody = z.output<ReturnType<typeof costInput>>;
export type SettingValues = z.input<typeof settingInput>;
export type SettingBody = z.output<typeof settingInput>;

/** Một thao tác trên một bộ: `version` đọc lúc mở hộp thoại (BE 409 OPTIMISTIC_LOCK khi lệch). */
export interface PlateSetActionInput<B> {
  id: string;
  version: number;
  body: B;
}

/** Thao tác hiện ở trang chi tiết (`lifecycle.ts` quyết định). */
export type PlateSetAction = "extend" | "remake" | "fullSet" | "transfer" | "cost" | "retire";
