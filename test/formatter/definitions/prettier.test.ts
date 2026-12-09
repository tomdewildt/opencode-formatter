import { describe, expect, it } from "bun:test";
import path from "node:path";

import { prettier } from "../../../src/formatter/definitions/prettier.ts";
import { FormatterWorkspaceFinder } from "../../../src/formatter/workspace.ts";
import { writeFakeProject } from "../../fixtures/project.ts";

describe("prettier", () => {
  it.each([
    ["a .prettierrc", { ".prettierrc": "{}" }, true],
    ["a prettier.config.mjs", { "prettier.config.mjs": "" }, true],
    ["a prettier key in package.json", { "package.json": '{ "prettier": {} }' }, true],
    ["a prettier dependency", { "package.json": '{ "dependencies": { "prettier": "*" } }' }, true],
    [
      "only another package's binary in node_modules/.bin",
      { "node_modules/.bin/prettier": "", "package.json": '{ "devDependencies": { "some-tool": "*" } }' },
      false,
    ],
  ] as const)("is used with %s: %p", async (_case, contentByPath, isExpected) => {
    // Arrange
    const projectDirectory = await writeFakeProject({ ...contentByPath, "src/app.css": "" });

    // Act
    const directory = await prettier.findWorkspaceDirectory(
      path.join(projectDirectory, "src/app.css"),
      new FormatterWorkspaceFinder(projectDirectory),
    );

    // Assert
    expect(directory).toBe(isExpected ? projectDirectory : undefined);
  });

  it("is used from the nearest package that declares it", async () => {
    // Arrange
    const projectDirectory = await writeFakeProject({
      ".prettierrc": "{}",
      "packages/web/package.json": '{ "devDependencies": { "prettier": "*" } }',
      "packages/web/src/app.ts": "",
    });

    // Act
    const directory = await prettier.findWorkspaceDirectory(
      path.join(projectDirectory, "packages/web/src/app.ts"),
      new FormatterWorkspaceFinder(projectDirectory),
    );

    // Assert
    expect(directory).toBe(path.join(projectDirectory, "packages/web"));
  });
});
