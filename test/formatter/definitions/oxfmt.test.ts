import { describe, expect, it } from "bun:test";
import path from "node:path";

import { oxfmt } from "../../../src/formatter/definitions/oxfmt.ts";
import { FormatterWorkspaceFinder } from "../../../src/formatter/workspace.ts";
import { writeFakeProject } from "../../fixtures/project.ts";

describe("oxfmt", () => {
  it.each([
    ["a .oxfmtrc.json", { ".oxfmtrc.json": "{}" }, true],
    ["an oxfmt.config.ts", { "oxfmt.config.ts": "" }, true],
    ["an oxfmt dev dependency", { "package.json": '{ "devDependencies": { "oxfmt": "*" } }' }, true],
    [
      "only another package's binary in node_modules/.bin",
      { "node_modules/.bin/oxfmt": "", "package.json": '{ "devDependencies": { "some-tool": "*" } }' },
      false,
    ],
  ] as const)("is used with %s: %p", async (_case, contentByPath, isExpected) => {
    // Arrange
    const projectDirectory = await writeFakeProject({ ...contentByPath, "src/app.ts": "" });

    // Act
    const directory = await oxfmt.findWorkspaceDirectory(
      path.join(projectDirectory, "src/app.ts"),
      new FormatterWorkspaceFinder(projectDirectory),
    );

    // Assert
    expect(directory).toBe(isExpected ? projectDirectory : undefined);
  });
});
