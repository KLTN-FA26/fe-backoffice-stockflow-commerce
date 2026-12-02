import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AxiosError } from "axios";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ASSISTANT_API, ASSISTANT_PERMISSIONS as P } from "@/constants/assistant";
import { ASSISTANT_CHAT_LABELS as L } from "@/constants/labels-assistant-chat";

import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";

import { assistantCalls, mockAssistantApi, renderAssistant } from "../../__fixtures__/render";
import {
  capabilitiesFixture,
  conversationPageFixture,
  errorExplanationFixture,
  todayFixture,
} from "../../__fixtures__/contract";
import { AssistantLauncher } from "./AssistantLauncher";

import type { AxiosResponse, InternalAxiosRequestConfig } from "axios";
import type { PermissionCode } from "@/lib/auth/me-permissions";
import type { Routes } from "../../__fixtures__/render";

const READ_ONLY: PermissionCode[] = [P.conversationsRead];
const READ_CREATE: PermissionCode[] = [P.conversationsRead, P.conversationsCreate];

const panelRoutes = (extra: Routes = {}): Routes => ({
  [ASSISTANT_API.capabilities]: () => capabilitiesFixture,
  [ASSISTANT_API.today]: () => todayFixture,
  [ASSISTANT_API.conversations]: () => conversationPageFixture,
  ...extra,
});

/** Gửi một request thật qua chuỗi interceptor của `api`, adapter giả trả lỗi BE 409. */
function failingRequest(errorCode: string) {
  return api.request({
    url: "/orders/x/handover",
    method: "post",
    adapter: (config: InternalAxiosRequestConfig) => {
      const response: AxiosResponse = {
        data: { success: false, errorCode, message: "Không bàn giao được" },
        status: 409,
        statusText: "Conflict",
        headers: {},
        config,
      };
      return Promise.reject(new AxiosError("409", "ERR_BAD_REQUEST", config, null, response));
    },
  });
}

afterEach(() => vi.restoreAllMocks());

describe("AssistantLauncher — cờ và quyền", () => {
  it("cờ tắt: không render nút, không lệnh mạng, không gắn interceptor", async () => {
    const use = vi.spyOn(api.interceptors.response, "use");
    const { get, post } = mockAssistantApi(READ_CREATE, { get: panelRoutes() });
    renderAssistant(<AssistantLauncher />, { flag: false });
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(screen.queryByRole("button", { name: L.launcher })).toBeNull();
    expect(assistantCalls(get) + assistantCalls(post)).toBe(0);
    expect(use).not.toHaveBeenCalled();
  });

  it("không có quyền nào: ẩn nút, không lệnh tới /assistant", async () => {
    const { get } = mockAssistantApi([], { get: panelRoutes() });
    renderAssistant(<AssistantLauncher />);
    await waitFor(() =>
      expect(get).toHaveBeenCalledWith("/identity/me/permissions", expect.anything()),
    );
    expect(screen.queryByRole("button", { name: L.launcher })).toBeNull();
    expect(assistantCalls(get)).toBe(0);
  });

  it("chỉ READ: xem được, không có ô hỏi; /capabilities chỉ gọi khi mở drawer", async () => {
    const { get } = mockAssistantApi(READ_ONLY, { get: panelRoutes() });
    renderAssistant(<AssistantLauncher />);
    const launcher = await screen.findByRole("button", { name: L.launcher });
    expect(assistantCalls(get)).toBe(0);
    await userEvent.click(launcher);
    expect(await screen.findByText(L.quota(3, 50))).toBeInTheDocument();
    expect(await screen.findByText(L.composer.readOnly)).toBeInTheDocument();
    expect(screen.queryByRole("textbox", { name: L.composer.label })).toBeNull();
    expect(screen.queryByRole("button", { name: L.newConversation })).toBeNull();
    expect(await screen.findByText("Còn bao nhiêu CUP-A?")).toBeInTheDocument();
  });

  it("READ + CREATE: có ô hỏi và nút hội thoại mới", async () => {
    mockAssistantApi(READ_CREATE, { get: panelRoutes() });
    renderAssistant(<AssistantLauncher />);
    await userEvent.click(await screen.findByRole("button", { name: L.launcher }));
    expect(await screen.findByRole("textbox", { name: L.composer.label })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: L.newConversation })).toBeInTheDocument();
  });

  it("bàn phím: focus nút, Enter mở drawer, Esc đóng và trả focus về nút", async () => {
    mockAssistantApi(READ_ONLY, { get: panelRoutes() });
    renderAssistant(<AssistantLauncher />);
    const launcher = await screen.findByRole("button", { name: L.launcher });
    launcher.focus();
    await userEvent.keyboard("{Enter}");
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await waitFor(() => expect(launcher).toHaveFocus());
  });

  it("503 ASSISTANT_DISABLED từ /capabilities: ẩn nút", async () => {
    mockAssistantApi(READ_CREATE, {
      get: panelRoutes({
        [ASSISTANT_API.capabilities]: () => {
          throw new ApiError(503, "ASSISTANT_DISABLED", "off");
        },
      }),
    });
    renderAssistant(<AssistantLauncher />);
    await userEvent.click(await screen.findByRole("button", { name: L.launcher }));
    await waitFor(() => expect(screen.queryByRole("button", { name: L.launcher })).toBeNull());
  });
});

describe("AssistantLauncher — Lỗi gần đây (interceptor chỉ quan sát)", () => {
  it("lỗi trả về y nguyên: cùng một đối tượng ApiError trước và sau interceptor", async () => {
    let before: unknown;
    const probe = api.interceptors.response.use(undefined, (error: unknown) => {
      before = error;
      return Promise.reject(error);
    });
    mockAssistantApi(READ_ONLY, { get: panelRoutes() });
    renderAssistant(<AssistantLauncher />);
    await screen.findByRole("button", { name: L.launcher });
    const received = await failingRequest("LOAD_HANDOVER_BLOCKED").catch((e: unknown) => e);
    api.interceptors.response.eject(probe);
    expect(received).toBe(before);
    expect(received).toBeInstanceOf(ApiError);
    expect(received).toMatchObject({ status: 409, code: "LOAD_HANDOVER_BLOCKED" });
  });

  it("gỡ interceptor khi unmount", async () => {
    const use = vi.spyOn(api.interceptors.response, "use");
    const eject = vi.spyOn(api.interceptors.response, "eject");
    mockAssistantApi(READ_ONLY, { get: panelRoutes() });
    const { unmount } = renderAssistant(<AssistantLauncher />);
    await screen.findByRole("button", { name: L.launcher });
    const id = use.mock.results.at(-1)?.value;
    unmount();
    expect(eject).toHaveBeenCalledWith(id);
  });

  it("ghi mã lỗi, bỏ lỗi của trợ lý; 'Vì sao?' hiện quy tắc + việc nên làm", async () => {
    mockAssistantApi(READ_ONLY, {
      get: panelRoutes({
        [ASSISTANT_API.errorExplanation("LOAD_HANDOVER_BLOCKED")]: () => errorExplanationFixture,
      }),
    });
    renderAssistant(<AssistantLauncher />);
    const launcher = await screen.findByRole("button", { name: L.launcher });
    await failingRequest("LOAD_HANDOVER_BLOCKED").catch(() => undefined);
    await failingRequest("ASSISTANT_BUSY").catch(() => undefined);
    await userEvent.click(launcher);
    // Dòng chính là câu báo, mã mono là dòng phụ
    expect(await screen.findByText("Không bàn giao được")).toBeInTheDocument();
    expect(screen.getByText("LOAD_HANDOVER_BLOCKED")).toBeInTheDocument();
    expect(screen.queryByText("ASSISTANT_BUSY")).toBeNull();
    // Tên nút khớp chữ nhìn thấy; lỗi nào qua mô tả, trạng thái qua aria-expanded
    const why = screen.getByRole("button", { name: L.recentErrors.why });
    expect(why).toHaveAccessibleDescription(/LOAD_HANDOVER_BLOCKED/);
    expect(why).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(why);
    expect(why).toHaveAttribute("aria-expanded", "true");
    expect(await screen.findByText("15 BR-08 — Thanh toán trước khi giao")).toBeInTheDocument();
    expect(screen.getByText("Nhắc khách thanh toán đợt còn nợ")).toBeInTheDocument();
    // href của quy tắc luôn null → chữ, không link
    expect(screen.getByText("15 BR-08 — Thanh toán trước khi giao").closest("a")).toBeNull();
  });

  it("rules và nextSteps rỗng → 'Chưa có giải thích cho lỗi này'", async () => {
    mockAssistantApi(READ_ONLY, {
      get: panelRoutes({
        [ASSISTANT_API.errorExplanation("SOME_CODE")]: () => ({
          errorCode: "SOME_CODE",
          message: "Không làm được",
          rules: [],
          nextSteps: [],
        }),
      }),
    });
    renderAssistant(<AssistantLauncher />);
    const launcher = await screen.findByRole("button", { name: L.launcher });
    await failingRequest("SOME_CODE").catch(() => undefined);
    await userEvent.click(launcher);
    await userEvent.click(await screen.findByRole("button", { name: L.recentErrors.why }));
    expect(await screen.findByText(L.recentErrors.none)).toBeInTheDocument();
    expect(screen.getByText("Không làm được")).toBeInTheDocument();
  });

  it("chưa có lỗi nào → dòng trống của mục", async () => {
    mockAssistantApi(READ_ONLY, { get: panelRoutes() });
    renderAssistant(<AssistantLauncher />);
    await userEvent.click(await screen.findByRole("button", { name: L.launcher }));
    expect(await screen.findByText(L.recentErrors.empty)).toBeInTheDocument();
  });
});
