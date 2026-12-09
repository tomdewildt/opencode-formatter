import type { OpencodeToolEvent } from "../../types.ts";
import { isJsonObject } from "../../utils.ts";
import { formatFormattedFiles } from "../format.ts";
import type { HookDefinition } from "../hook.ts";
import { findToolString } from "../hook.ts";

const EDIT_TOOLS_BY_NAME: ReadonlyMap<string, EditedFilesFinder> = new Map([
  ["edit", ({ input }) => [findToolString(input, "path")]],
  ["write", ({ input, result }) => [findToolString(result.output, "target") ?? findToolString(input, "path")]],
  ["patch", ({ result }) => findFilesEditedByPatch(result.metadata)],
]);

type EditedFilesFinder = (event: OpencodeToolEvent) => Array<string | undefined>;

export const edit: HookDefinition = {
  name: "edit",
  toolNames: [...EDIT_TOOLS_BY_NAME.keys()],
  findFiles: (event) => EDIT_TOOLS_BY_NAME.get(event.tool)?.(event) ?? [],
  sendRequest: async (files, event, options, directory, service) => {
    const formattedFiles = await service.formatFiles(files, options.timeoutMs);
    const blocks = formatFormattedFiles(formattedFiles, directory);
    event.result = { ...event.result, content: buildToolResultContent(event.result.content, blocks) };
  },
};

function findFilesEditedByPatch(metadata: unknown): Array<string | undefined> {
  const field = isJsonObject(metadata) ? metadata.files : undefined;
  const files: ReadonlyArray<unknown> = Array.isArray(field) ? field : [];
  return files
    .values()
    .filter((file) => findToolString(file, "status") !== "deleted")
    .map((file) => findToolString(file, "file"))
    .toArray();
}

function buildToolResultContent<C>(
  content: string | ReadonlyArray<C> | undefined,
  blocks: ReadonlyArray<string>,
): string | ReadonlyArray<C | { type: "text"; text: string }> | undefined {
  if (blocks.length === 0 || content === undefined) {
    return content;
  }
  if (typeof content === "string") {
    return content + blocks.map((block) => `\n\n${block}`).join("");
  }
  return [...content, ...blocks.map((text) => ({ type: "text" as const, text }))];
}
