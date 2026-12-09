import type { OpencodeFormatterOptions } from "../options.ts";
import type { OpencodeFormatterService } from "../service.ts";
import type { OpencodeToolEvent } from "../types.ts";
import { isJsonObject } from "../utils.ts";

export interface HookDefinition {
  name: string;
  toolNames: ReadonlyArray<string>;
  findFiles(event: OpencodeToolEvent): Array<string | undefined>;
  sendRequest(
    files: Array<string>,
    event: OpencodeToolEvent,
    options: OpencodeFormatterOptions,
    directory: string,
    service: OpencodeFormatterService,
  ): Promise<void>;
}

export function findToolString(toolData: unknown, key: string): string | undefined {
  const value = isJsonObject(toolData) ? toolData[key] : undefined;
  return typeof value === "string" ? value : undefined;
}
