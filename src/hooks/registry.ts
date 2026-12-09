import path from "node:path";

import type { OpencodeFormatterOptions } from "../options.ts";
import type { OpencodeFormatterService } from "../service.ts";
import type { OpencodeToolApi } from "../types.ts";
import { edit } from "./definitions/edit.ts";
import type { HookDefinition } from "./hook.ts";

export const DEFAULT_HOOK_DEFINITIONS: ReadonlyArray<HookDefinition> = [edit];

export function registerHooks(
  definitions: ReadonlyArray<HookDefinition>,
  directory: string,
  options: OpencodeFormatterOptions,
  api: OpencodeToolApi,
  service: OpencodeFormatterService,
): ReturnType<OpencodeToolApi["hook"]> {
  const enabledDefinitions = definitions.filter((definition) => !options.hooks[definition.name]?.disabled);

  return api.hook("execute.after", async (event) => {
    if (event.status !== "completed") {
      return;
    }

    const matchingDefinitions = enabledDefinitions.filter((definition) => definition.toolNames.includes(event.tool));
    for (const definition of matchingDefinitions) {
      const files = definition
        .findFiles(event)
        .filter((file) => typeof file === "string")
        .map((file) => path.resolve(directory, file));
      if (files.length === 0) {
        continue;
      }

      try {
        await definition.sendRequest(files, event, options, directory, service);
      } catch {
        // Formatting is best effort, never fail the tool call that triggered it.
      }
    }
  });
}
