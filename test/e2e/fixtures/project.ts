import { cp, mkdtemp, realpath, symlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import { FormatterBinaryFinder } from "../../../src/formatter/binaries.ts";
import { DEFAULT_FORMATTER_DEFINITIONS } from "../../../src/formatter/registry.ts";
import { FormatterWorkspaceFinder } from "../../../src/formatter/workspace.ts";

export interface TestCase {
  testName: string;
  formatterID: string;
  filePath: string;
  // The file's text after the edit; undefined when the plugin must leave the file alone.
  expectedText?: string;
  expectedNote?: "changed" | "failed";
  nodeModulesDirectory?: string;
}

const FILES_DIRECTORY = path.join(import.meta.dir, "files");

export async function writeFakeProject(testCase: TestCase) {
  const projectDirectory = await realpath(
    await mkdtemp(path.join(tmpdir(), `opencode-formatter-e2e-${testCase.testName}-`)),
  );
  await cp(path.join(FILES_DIRECTORY, testCase.testName), projectDirectory, { recursive: true });
  if (testCase.nodeModulesDirectory) {
    await symlink(testCase.nodeModulesDirectory, path.join(projectDirectory, "node_modules"));
  }

  const file = path.join(projectDirectory, testCase.filePath);
  const originalText = await Bun.file(file).text();
  const unavailableReason = await findUnavailableReason(testCase, file, projectDirectory);
  return { testCase, projectDirectory, file, originalText, unavailableReason };
}

// The formatter's own binary decides whether a case can run, not whether the project uses it.
async function findUnavailableReason(
  { formatterID }: TestCase,
  file: string,
  projectDirectory: string,
): Promise<string | undefined> {
  const definition = DEFAULT_FORMATTER_DEFINITIONS.find(({ id }) => id === formatterID);
  if (!definition) {
    return `no formatter definition for ${formatterID}`;
  }
  const result = await definition.findCommand(
    file,
    projectDirectory,
    new FormatterBinaryFinder(process.env),
    new FormatterWorkspaceFinder(projectDirectory),
  );
  return result.status === "unavailable" ? result.reason : undefined;
}
