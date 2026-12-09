import { describe, expect, it } from "bun:test";
import path from "node:path";

import { FormatterWorkspaceFinder } from "../../src/formatter/workspace.ts";
import { writeFakeProject } from "../fixtures/project.ts";

describe("FormatterWorkspaceFinder", () => {
  it.each([
    ["a dependency", '{ "dependencies": { "prettier": "^3.0.0" } }', true],
    ["a dev dependency", '{ "devDependencies": { "prettier": "^3.0.0" } }', true],
    ["a peer dependency", '{ "peerDependencies": { "prettier": "^3.0.0" } }', false],
    ["another dependency", '{ "devDependencies": { "oxfmt": "^0.73.0" } }', false],
    ["an unparsable package.json", "{ prettier", false],
  ] as const)("finds a dependency in %s: %p", async (_case, packageJson, isExpected) => {
    // Arrange
    const projectDirectory = await writeFakeProject({ "package.json": packageJson });
    const finder = new FormatterWorkspaceFinder(projectDirectory);

    // Act
    const hasDependency = await finder.hasPackageJsonDependency(projectDirectory, "prettier");

    // Assert
    expect(hasDependency).toBe(isExpected);
  });

  it("has no dependency without a package.json", async () => {
    // Arrange
    const projectDirectory = await writeFakeProject({});
    const finder = new FormatterWorkspaceFinder(projectDirectory);

    // Act
    const hasDependency = await finder.hasPackageJsonDependency(projectDirectory, "prettier");

    // Assert
    expect(hasDependency).toBe(false);
  });

  it("finds a top-level package.json key", async () => {
    // Arrange
    const projectDirectory = await writeFakeProject({ "package.json": '{ "prettier": { "semi": false } }' });
    const finder = new FormatterWorkspaceFinder(projectDirectory);

    // Act
    const hasKey = await finder.hasPackageJsonKey(projectDirectory, "prettier");

    // Assert
    expect(hasKey).toBe(true);
  });

  it("finds a marker by glob", async () => {
    // Arrange
    const projectDirectory = await writeFakeProject({ "prettier.config.mjs": "" });
    const finder = new FormatterWorkspaceFinder(projectDirectory);

    // Act
    const hasMarker = await finder.hasAnyMarkerFile(projectDirectory, [".prettierrc", "prettier.config.*"]);

    // Assert
    expect(hasMarker).toBe(true);
  });

  it("stops searching at the project directory", async () => {
    // Arrange
    const rootDirectory = await writeFakeProject({ ".prettierrc": "", "project/src/app.ts": "" });
    const projectDirectory = path.join(rootDirectory, "project");
    const finder = new FormatterWorkspaceFinder(projectDirectory);

    // Act
    const directory = await finder.findMarkerDirectoryForFile(path.join(projectDirectory, "src/app.ts"), [
      ".prettierrc",
    ]);

    // Assert
    expect(directory).toBeUndefined();
  });

  it.each([
    ["src/app.ts", true],
    ["../other/app.ts", false],
    ["", false],
  ] as const)("treats %p as inside the project: %p", (relativePath, isExpected) => {
    // Arrange
    const finder = new FormatterWorkspaceFinder("/project");

    // Act
    const isInside = finder.isFileInProjectDirectory(path.join("/project", relativePath));

    // Assert
    expect(isInside).toBe(isExpected);
  });
});
