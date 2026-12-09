import { describe, expect, it } from "bun:test";
import path from "node:path";

import { FormatterBinaryFinder } from "../../src/formatter/binaries.ts";
import { writeFakeBinaryProject } from "../fixtures/project.ts";

describe("FormatterBinaryFinder", () => {
  it.each([
    ["node_modules/.bin/tool", ["node_modules/.bin/tool", "active-venv/bin/tool", ".venv/bin/tool", "path/tool"]],
    ["active-venv/bin/tool", ["active-venv/bin/tool", ".venv/bin/tool", "path/tool"]],
    [".venv/bin/tool", [".venv/bin/tool", "venv/bin/tool", "path/tool"]],
    ["venv/bin/tool", ["venv/bin/tool", "path/tool"]],
    ["path/tool", ["path/tool"]],
  ])("finds %p first", async (expectedBinaryPath, binaryPaths) => {
    // Arrange
    const projectDirectory = await writeFakeBinaryProject(binaryPaths);
    const finder = new FormatterBinaryFinder({
      VIRTUAL_ENV: path.join(projectDirectory, "active-venv"),
      PATH: path.join(projectDirectory, "path"),
    });

    // Act
    const binary = await finder.findBinary("tool", projectDirectory);

    // Assert
    expect(binary).toBe(path.join(projectDirectory, expectedBinaryPath));
  });

  it("finds a node binary installed above the workspace directory", async () => {
    // Arrange
    const projectDirectory = await writeFakeBinaryProject(["node_modules/.bin/tool"]);
    const finder = new FormatterBinaryFinder({});

    // Act
    const binary = await finder.findBinary("tool", path.join(projectDirectory, "packages/web"));

    // Assert
    expect(binary).toBe(path.join(projectDirectory, "node_modules/.bin/tool"));
  });

  it("finds the command of an installed binary", async () => {
    // Arrange
    const projectDirectory = await writeFakeBinaryProject(["path/tool"]);
    const finder = new FormatterBinaryFinder({ PATH: path.join(projectDirectory, "path") });

    // Act
    const result = await finder.findCommand("tool", projectDirectory, ["--stdin"]);

    // Assert
    expect(result).toEqual({
      status: "ok",
      command: { command: [path.join(projectDirectory, "path/tool"), "--stdin"] },
    });
  });

  it("reports a missing binary as unavailable", async () => {
    // Arrange
    const projectDirectory = await writeFakeBinaryProject([]);
    const finder = new FormatterBinaryFinder({ PATH: "" });

    // Act
    const result = await finder.findCommand("tool", projectDirectory, []);

    // Assert
    expect(result).toEqual({ status: "unavailable", reason: "tool not found" });
  });
});
