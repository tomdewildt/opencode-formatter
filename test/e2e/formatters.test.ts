import { afterAll, describe, expect, it } from "bun:test";
import path from "node:path";

import { buildFakeToolEvent, FAKE_TOOL_OUTPUT } from "../fixtures/tool-api.ts";
import { E2E_BIN_DIRECTORIES, E2E_LEGACY_NODE_MODULES, E2E_NODE_MODULES } from "./environment.ts";
import { disposePlugins, startPlugin } from "./fixtures/plugin.ts";
import { writeFakeProject } from "./fixtures/project.ts";
import type { TestCase } from "./fixtures/project.ts";

process.env.PATH = [...E2E_BIN_DIRECTORIES, process.env.PATH].join(path.delimiter);

const TEST_CASES: Array<TestCase> = [
  {
    testName: "oxfmt",
    formatterID: "oxfmt",
    filePath: "src/app.ts",
    expectedText: "const a = { b: 1 };\n",
    expectedNote: "changed",
    nodeModulesDirectory: E2E_NODE_MODULES,
  },
  {
    testName: "oxfmt-syntax-error",
    formatterID: "oxfmt",
    filePath: "src/app.ts",
    expectedNote: "failed",
    nodeModulesDirectory: E2E_NODE_MODULES,
  },
  {
    testName: "oxfmt-ignored",
    formatterID: "oxfmt",
    filePath: "src/ignored.ts",
    nodeModulesDirectory: E2E_NODE_MODULES,
  },
  {
    testName: "prettier",
    formatterID: "prettier",
    filePath: "src/app.css",
    expectedText: "a {\n  color: red;\n}\n",
    expectedNote: "changed",
    nodeModulesDirectory: E2E_NODE_MODULES,
  },
  {
    testName: "prettier-ignored",
    formatterID: "prettier",
    filePath: "src/ignored.ts",
    nodeModulesDirectory: E2E_NODE_MODULES,
  },
  {
    // Prettier 3 adds a trailing comma after the last parameter; the pinned prettier 2 doesn't.
    testName: "prettier-legacy",
    formatterID: "prettier",
    filePath: "src/app.ts",
    expectedText:
      "function f(\n  aaaaaaaaaaaaaaaaaaaa,\n  bbbbbbbbbbbbbbbbbbbbbbbbbb,\n  cccccccccccccccccccccccccc,\n  ddddddddddddddddd\n) {}\n",
    expectedNote: "changed",
    nodeModulesDirectory: E2E_LEGACY_NODE_MODULES,
  },
  {
    testName: "monorepo",
    formatterID: "oxfmt",
    filePath: "packages/web/src/app.ts",
    expectedText: "const a = { b: 1 };\n",
    expectedNote: "changed",
    nodeModulesDirectory: E2E_NODE_MODULES,
  },
  {
    // oxfmt and prettier are installed, but the project declares neither.
    testName: "no-formatter",
    formatterID: "oxfmt",
    filePath: "src/app.ts",
    nodeModulesDirectory: E2E_NODE_MODULES,
  },
  {
    testName: "ruff",
    formatterID: "ruff",
    filePath: "app/main.py",
    expectedText: 'x = {"a": 1}\n',
    expectedNote: "changed",
  },
  {
    testName: "gofmt",
    formatterID: "gofmt",
    filePath: "main.go",
    expectedText: "package main\n\nfunc main() {\n\tx := 1\n\t_ = x\n}\n",
    expectedNote: "changed",
  },
  {
    // OpenCode's built-in rustfmt runs without --edition and fails on `async fn`.
    testName: "rustfmt",
    formatterID: "rustfmt",
    filePath: "src/lib.rs",
    expectedText: "pub async fn run() {}\n",
    expectedNote: "changed",
  },
  {
    testName: "rustfmt-workspace",
    formatterID: "rustfmt",
    filePath: "crates/app/src/lib.rs",
    expectedText: "pub async fn run() {}\n",
    expectedNote: "changed",
  },
  {
    testName: "terraform",
    formatterID: "terraform",
    filePath: "main.tf",
    expectedText: 'resource "terraform_data" "app" {\n  input = "x"\n}\n',
    expectedNote: "changed",
  },
  {
    testName: "cljfmt",
    formatterID: "cljfmt",
    filePath: "src/app/core.clj",
    expectedText: "(ns app.core)\n\n(defn f [x]\n  (+ x 1))\n",
    expectedNote: "changed",
  },
];

const FAKE_PROJECTS = await Promise.all(TEST_CASES.map(writeFakeProject));

const NOTE_BY_STATUS = {
  changed: "The formatter changed this file.",
  failed: "The formatter failed: ",
};

describe("formatters", () => {
  afterAll(disposePlugins);

  for (const { testCase, projectDirectory, file, originalText, unavailableReason } of FAKE_PROJECTS) {
    const skippedNote = unavailableReason ? ` (skipped: ${unavailableReason})` : "";

    it.skipIf(unavailableReason !== undefined)(`${testCase.testName}${skippedNote}`, async () => {
      // Arrange
      const { sendHookEvent } = await startPlugin(projectDirectory);

      // Act
      const content = await sendHookEvent(buildFakeToolEvent("edit", { path: testCase.filePath }));

      // Assert
      const text = await Bun.file(file).text();
      const block = testCase.expectedNote
        ? `<formatting hook="tomdewildt.formatter" file="${testCase.filePath}" formatter="${testCase.formatterID}">\n${NOTE_BY_STATUS[testCase.expectedNote]}`
        : undefined;
      expect({ text, content: String(content) }).toEqual({
        text: testCase.expectedText ?? originalText,
        content: block ? expect.stringContaining(block) : FAKE_TOOL_OUTPUT,
      });
    });
  }
});
