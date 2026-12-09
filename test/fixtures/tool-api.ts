import type { OpencodeToolApi, OpencodeToolEvent, OpencodeToolResult } from "../../src/types.ts";

type FakeToolHook = (event: OpencodeToolEvent) => Promise<void> | void;

export const FAKE_TOOL_CONTEXT = {
  sessionID: "session",
  agent: "agent",
  messageID: "message",
  id: "call",
};

export const FAKE_TOOL_OUTPUT = "Edited";

export function buildFakeToolEvent(
  tool: string,
  input: unknown,
  result: Partial<OpencodeToolResult> = {},
): Pick<OpencodeToolEvent, "tool" | "input" | "result"> {
  return { tool, input, result: { content: FAKE_TOOL_OUTPUT, ...result } as OpencodeToolResult };
}

export class FakeOpencodeToolApi {
  #hook: FakeToolHook | undefined;

  // The registry takes the derived opencode type; this fake covers every member it calls.
  getApi(): OpencodeToolApi {
    return this as unknown as OpencodeToolApi;
  }

  async hook(_name: "execute.after", hook: FakeToolHook): Promise<{ dispose: () => Promise<void> }> {
    this.#hook = hook;
    return { dispose: async () => undefined };
  }

  readonly sendHookEvent = async (
    event: Pick<OpencodeToolEvent, "tool" | "input" | "result">,
    status: "completed" | "error" = "completed",
  ): Promise<OpencodeToolResult["content"]> => {
    const toolEvent = { ...FAKE_TOOL_CONTEXT, status, ...event } as OpencodeToolEvent;
    await this.#hook?.(toolEvent);
    return toolEvent.result.content;
  };
}
