import { DEFAULT_HOOK_DEFINITIONS, registerHooks } from "../../src/hooks/registry.ts";
import { parseOptions } from "../../src/options.ts";
import { FAKE_PROJECT_DIRECTORY, FakeOpencodeFormatterService } from "./service.ts";
import { FakeOpencodeToolApi } from "./tool-api.ts";

export async function registerFakeHooks(rawOptions: unknown = {}) {
  const service = new FakeOpencodeFormatterService();
  const api = new FakeOpencodeToolApi();
  await registerHooks(
    DEFAULT_HOOK_DEFINITIONS,
    FAKE_PROJECT_DIRECTORY,
    parseOptions(rawOptions),
    api.getApi(),
    service.getService(),
  );
  return { service, sendHookEvent: api.sendHookEvent };
}
