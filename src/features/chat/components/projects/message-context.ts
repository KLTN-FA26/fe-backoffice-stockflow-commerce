import { createContext } from "react";

import type { ChatConversation } from "../../schemas";

export const ProjectMessageContext = createContext<ChatConversation | undefined>(undefined);
