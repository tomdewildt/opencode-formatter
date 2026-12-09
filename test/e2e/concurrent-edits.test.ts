import { afterAll, describe, expect, it } from "bun:test";
import { writeFile } from "node:fs/promises";
import path from "node:path";

import { buildFakeToolEvent, FAKE_TOOL_OUTPUT } from "../fixtures/tool-api.ts";
import { E2E_NODE_MODULES } from "./environment.ts";
import { disposePlugins, startPlugin } from "./fixtures/plugin.ts";
import { writeFakeProject } from "./fixtures/project.ts";

const OXFMT_BINARY = path.join(E2E_NODE_MODULES, ".bin", "oxfmt");
const FORMATTING_DELAY_S = 1;
const FIRST_EDIT = "export const first={x:1}\n\nexport const second = 2;\n";
const SECOND_EDIT = "export const first={x:1}\n\nexport const second={y:2}\n";
const FORMATTED_SECOND_EDIT = "export const first = { x: 1 };\n\nexport const second = { y: 2 };\n";
const BLOCK = '<formatting hook="tomdewildt.formatter" file="src/app.ts" formatter="oxfmt">';

// The real oxfmt, slowed down so a second edit can land while the first is being formatted.
const SLOW_OXFMT_COMMAND = [
  "sh",
  "-c",
  `sleep ${FORMATTING_DELAY_S}; exec "${OXFMT_BINARY}" --stdin-filepath "$0"`,
  "$FILE",
];

const FAKE_PROJECT = await writeFakeProject({
  testName: "concurrent-edits",
  formatterID: "oxfmt",
  filePath: "src/app.ts",
  nodeModulesDirectory: E2E_NODE_MODULES,
});

const PATCH_RESULT = { metadata: { files: [{ file: "src/app.ts", status: "modified" }] } };

describe("concurrent edits", () => {
  afterAll(disposePlugins);

  it.skipIf(FAKE_PROJECT.unavailableReason !== undefined)(
    "keeps an edit that lands while the previous edit is being formatted",
    async () => {
      // Arrange
      const { file, projectDirectory } = FAKE_PROJECT;
      const { sendHookEvent } = await startPlugin(projectDirectory, {
        formatters: { oxfmt: { command: SLOW_OXFMT_COMMAND } },
      });
      await writeFile(file, FIRST_EDIT);

      // Act
      const firstFormatting = sendHookEvent(buildFakeToolEvent("patch", {}, PATCH_RESULT));
      await Bun.sleep((FORMATTING_DELAY_S * 1000) / 2);
      await writeFile(file, SECOND_EDIT);
      const firstContent = await firstFormatting;
      const textAfterFirstFormatting = await Bun.file(file).text();
      const secondContent = await sendHookEvent(buildFakeToolEvent("patch", {}, PATCH_RESULT));

      // Assert
      expect({
        textAfterFirstFormatting,
        firstContent,
        text: await Bun.file(file).text(),
        secondContent: String(secondContent),
      }).toEqual({
        textAfterFirstFormatting: SECOND_EDIT,
        firstContent: FAKE_TOOL_OUTPUT,
        text: FORMATTED_SECOND_EDIT,
        secondContent: expect.stringContaining(BLOCK),
      });
    },
  );
});
