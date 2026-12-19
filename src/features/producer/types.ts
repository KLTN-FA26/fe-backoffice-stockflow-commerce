import type { z } from "zod";
import type { printMethodChoiceDto, producerDto, producerFormSchema } from "./schemas";

export type Producer = z.infer<typeof producerDto>;
export type ProducerFormValues = z.infer<ReturnType<typeof producerFormSchema>>;
export type PrintMethodChoice = z.infer<typeof printMethodChoiceDto>;

/** Body `POST` / `PUT /producers` (BE `ProducerRequest`); `code` chỉ khi tạo, `status` + `version` chỉ khi sửa. */
export interface ProducerBody {
  code?: string;
  name: string;
  address: string;
  /** Toạ độ của địa chỉ chọn từ gợi ý Goong — bắt buộc cùng `address`. */
  latitude: number;
  longitude: number;
  contactName?: string;
  contactPhone?: string;
  email?: string;
  channel: Producer["channel"];
  standardLeadDays?: number;
  note?: string;
  status?: Producer["status"];
  version?: number;
  /** Thay cả danh sách lẫn số riêng (FE-02 §B10); không gửi kèm `printMethodIds`. */
  printMethods?: { id: string; minOrderQuantity: number | null; leadTimeDays: number | null }[];
}

export interface UpdateProducerInput {
  id: string;
  body: ProducerBody;
}
