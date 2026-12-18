/** Lỗi BE của yêu cầu xin giá / đổi phương án → câu tiếng Việt (HOP-DONG-API §9). */

import { PRICING_REQUEST_ERROR_MESSAGES } from "@/constants/labels-pricing-request-form";
import { localizedServerErrorMessage } from "@/lib/api/error-message";

export const pricingErrorMessage = (error: unknown): string =>
  localizedServerErrorMessage(error, {}, undefined, PRICING_REQUEST_ERROR_MESSAGES);
