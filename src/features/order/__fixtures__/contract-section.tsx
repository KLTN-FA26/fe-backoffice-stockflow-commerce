import {
  ContractLegalNotice,
  ContractOwnerNote,
  ContractStartAction,
} from "../components/contract/ContractStartAction";
import { OrderContractSection } from "../components/contract/OrderContractSection";
import { useContractWork } from "../components/contract/useContractWork";

import type { ReactNode } from "react";
import type { PermissionCode } from "@/lib/auth";
import type { Order } from "../types";

/** The contract of an order as its page holds it: the button that draws one up (in the page's header) and the tab. */
export function ContractSectionScreen({
  order,
  can,
  children,
}: {
  order: Order;
  can: (code: PermissionCode) => boolean;
  children?: ReactNode;
}) {
  const work = useContractWork(order, can);
  return (
    <>
      {work.actions.includes("create") && (
        <>
          <ContractStartAction work={work} />
          <ContractOwnerNote order={order} work={work} />
        </>
      )}
      <ContractLegalNotice order={order} work={work} />
      <OrderContractSection order={order} can={can} work={work}>
        {children}
      </OrderContractSection>
    </>
  );
}
