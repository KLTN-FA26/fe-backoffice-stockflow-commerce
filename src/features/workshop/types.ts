import type { z } from "zod";
import type {
  printMethodChoiceDto,
  workshopDto,
  workshopFormSchema,
  workshopProgressDto,
} from "./schemas";

export type Workshop = z.infer<typeof workshopDto>;
export type WorkshopProgress = z.infer<typeof workshopProgressDto>;
export type WorkshopFormValues = z.infer<ReturnType<typeof workshopFormSchema>>;
export type PrintMethodChoice = z.infer<typeof printMethodChoiceDto>;

/** Phần chung của body tạo / sửa. `printMethods` thay cả danh sách; rỗng = xưởng không in gì. */
interface WorkshopFields {
  name: string;
  managerName?: string;
  managerPhone?: string;
  standardLeadDays: number;
  printMethods: { id: string; minOrderQuantity: number | null; leadTimeDays: number | null }[];
}

/** Body `POST /workshops` (BE `CreateRequest`). */
export interface CreateWorkshopBody extends WorkshopFields {
  warehouseId: string;
  code: string;
}

/** `PUT /workshops/{id}` (BE `UpdateRequest`). */
export interface UpdateWorkshopInput {
  id: string;
  body: WorkshopFields & { version: number };
}

/** Ngừng dùng / dùng lại: chỉ gửi `version` đã đọc. */
export interface WorkshopVersionInput {
  id: string;
  version: number;
}
