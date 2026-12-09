import { describe, expect, it } from "bun:test";
import path from "node:path";

import { ruff } from "../../../src/formatter/definitions/ruff.ts";
import { FormatterWorkspaceFinder } from "../../../src/formatter/workspace.ts";
import { writeFakeProject } from "../../fixtures/project.ts";

describe("ruff", () => {
  it.each([
    ["a ruff.toml", { "ruff.toml": "" }, true],
    ["a [tool.ruff] section", { "pyproject.toml": "[tool.ruff]\nline-length = 100\n" }, true],
    ["a ruff dev dependency", { "pyproject.toml": '[dependency-groups]\ndev = ["ruff>=0.6"]\n' }, true],
    ["a pyproject.toml without ruff", { "pyproject.toml": '[project]\nname = "app"\n' }, false],
    ["no Python config", {}, false],
  ] as const)("is used with %s: %p", async (_case, contentByPath, isExpected) => {
    // Arrange
    const projectDirectory = await writeFakeProject({ ...contentByPath, "app/main.py": "" });

    // Act
    const directory = await ruff.findWorkspaceDirectory(
      path.join(projectDirectory, "app/main.py"),
      new FormatterWorkspaceFinder(projectDirectory),
    );

    // Assert
    expect(directory).toBe(isExpected ? projectDirectory : undefined);
  });
});
