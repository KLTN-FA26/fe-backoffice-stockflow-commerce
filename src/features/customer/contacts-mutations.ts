/**
 * Người liên hệ — mutations (HOP-DONG-API-B §B2). Mỗi thao tác, xong hay lỗi, đều tải lại danh sách của khách: dấu "chính"
 * chuyển giữa hai dòng (thêm / sửa với `primary: true`, đặt làm chính), và một lỗi 404 / 409 nghĩa là danh sách đang xem đã
 * cũ. Màn hình hiện câu lỗi tại chỗ (`contactErrorMessage`), nên tắt toast lỗi mặc định.
 */

import { useQueryClient } from "@tanstack/react-query";

import { CUSTOMER_CONTACT_LABELS as L } from "@/constants/labels-customer-contacts";
import { apiErrorMessage } from "@/lib/api/error-message";
import { createMutation } from "@/lib/api/query-factory";

import {
  createCustomerContact,
  deleteCustomerContact,
  makeCustomerContactPrimary,
  updateCustomerContact,
} from "./contacts-api";
import { customerContactsKey } from "./queries";

import type { ContactRefInput, CreateContactInput, UpdateContactInput } from "./contacts-api";
import type { MutationHook } from "@/lib/api/stale-refetch";
import type { CustomerContact } from "./types";

export function contactErrorMessage(error: unknown): string {
  return apiErrorMessage(error, L.errors);
}

function refetchingContacts<TInput extends { customerId: string }, TResult>(
  useBase: MutationHook<TInput, TResult>,
): MutationHook<TInput, TResult> {
  return function useContactMutation(options) {
    const queryClient = useQueryClient();
    return useBase({
      ...options,
      onSettled: (...args) => {
        const [, , variables] = args;
        void queryClient.invalidateQueries({ queryKey: customerContactsKey(variables.customerId) });
        options?.onSettled?.(...args);
      },
    });
  };
}

export const useCreateContact = refetchingContacts(
  createMutation<CreateContactInput, CustomerContact>(createCustomerContact, {
    successMessage: L.added,
    showErrorToast: false,
  }),
);

export const useUpdateContact = refetchingContacts(
  createMutation<UpdateContactInput, CustomerContact>(updateCustomerContact, {
    successMessage: L.saved,
    showErrorToast: false,
  }),
);

export const useMakeContactPrimary = refetchingContacts(
  createMutation<ContactRefInput, CustomerContact>(makeCustomerContactPrimary, {
    showErrorToast: false,
  }),
);

export const useDeleteContact = refetchingContacts(
  createMutation<ContactRefInput, void>(deleteCustomerContact, {
    successMessage: L.deleted,
    showErrorToast: false,
  }),
);
