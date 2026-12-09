import path from "node:path";

import { PLUGIN_ID } from "../plugin.ts";
import type { FormattedFile } from "../service.ts";

export function formatFormattedFiles(files: ReadonlyArray<FormattedFile>, directory: string): Array<string> {
  return files.map((formattedFile) => {
    const attributes = new Map([
      ["file", path.relative(directory, formattedFile.file)],
      ["formatter", formattedFile.formatterID],
    ]);
    if (formattedFile.status === "changed") {
      return formatHookBlock(attributes, [
        "The formatter changed this file. If you edit the reformatted lines, re-read the file first.",
      ]);
    }
    return formatHookBlock(attributes, [`The formatter failed: ${formattedFile.reason}`, "The file is not formatted."]);
  });
}

function formatAttributeValue(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");
}

function formatHookBlock(attributes: ReadonlyMap<string, string>, lines: ReadonlyArray<string>): string {
  const formattedAttributes = [["hook", PLUGIN_ID], ...attributes]
    .map(([name, value]) => ` ${name}="${formatAttributeValue(value)}"`)
    .join("");
  return `<formatting${formattedAttributes}>\n${lines.join("\n")}\n</formatting>`;
}
