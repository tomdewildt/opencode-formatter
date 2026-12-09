import plugin from "../../../src/server.ts";
import { FakeOpencodeToolApi } from "../../fixtures/tool-api.ts";

const PLUGIN_CLEANUPS: Array<() => Promise<void> | void> = [];

export async function startPlugin(projectDirectory: string, options: { formatters?: unknown } = {}) {
  const api = new FakeOpencodeToolApi();
  const cleanup = await plugin.setup({
    location: { directory: projectDirectory },
    options,
    tool: api.getApi(),
  } as unknown as Parameters<typeof plugin.setup>[0]);
  if (cleanup) {
    PLUGIN_CLEANUPS.push(cleanup);
  }
  return { sendHookEvent: api.sendHookEvent };
}

export async function disposePlugins(): Promise<void> {
  await Promise.all(PLUGIN_CLEANUPS.splice(0).map((cleanup) => cleanup()));
}
