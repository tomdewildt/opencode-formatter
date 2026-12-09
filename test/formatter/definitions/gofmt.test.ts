import { describe, expect, it } from "bun:test";
import path from "node:path";

import { gofmt } from "../../../src/formatter/definitions/gofmt.ts";
import { FormatterWorkspaceFinder } from "../../../src/formatter/workspace.ts";
import { writeFakeProject } from "../../fixtures/project.ts";

describe("gofmt", () => {
  it.each([
    ["the go.work directory over the nearest go.mod", { "go.work": "", "service/go.mod": "" }, "."],
    ["the nearest go.mod directory", { "service/go.mod": "" }, "service"],
    ["the project directory without a module", {}, "."],
  ] as const)("runs in %s", async (_case, contentByPath, expectedDirectory) => {
    // Arrange
    const projectDirectory = await writeFakeProject({ ...contentByPath, "service/main.go": "" });

    // Act
    const directory = await gofmt.findWorkspaceDirectory(
      path.join(projectDirectory, "service/main.go"),
      new FormatterWorkspaceFinder(projectDirectory),
    );

    // Assert
    expect(directory).toBe(path.join(projectDirectory, expectedDirectory));
  });
});
