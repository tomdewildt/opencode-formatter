import { describe, expect, it } from "bun:test";

import { FormatterBinaryFinder } from "../../src/formatter/binaries.ts";
import { DEFAULT_FORMATTER_DEFINITIONS, FormatterRegistry } from "../../src/formatter/registry.ts";
import { FormatterWorkspaceFinder } from "../../src/formatter/workspace.ts";
import { parseOptions } from "../../src/options.ts";
import { writeFakeBinaryProject } from "../fixtures/project.ts";

const FILE = "/project/src/app.ts";

function getFormatterIDs(registry: FormatterRegistry, file: string): Array<string> {
  return registry.getDefinitionsForFile(file).map(({ id }) => id);
}

describe("FormatterRegistry", () => {
  it.each([
    ["/project/src/app.ts", ["oxfmt", "prettier"]],
    ["/project/src/app.css", ["prettier"]],
    ["/project/main.py", ["ruff"]],
    ["/project/main.go", ["gofmt"]],
    ["/project/src/lib.rs", ["rustfmt"]],
    ["/project/main.tf", ["terraform"]],
    ["/project/src/core.clj", ["cljfmt"]],
    ["/project/playbook.yml", []],
  ])("matches %p to %p", (file, formatterIDs) => {
    // Arrange
    const registry = new FormatterRegistry(DEFAULT_FORMATTER_DEFINITIONS, parseOptions({}));

    // Act
    const ids = getFormatterIDs(registry, file);

    // Assert
    expect(ids).toEqual(formatterIDs);
  });

  it("leaves out a disabled formatter", () => {
    // Arrange
    const registry = new FormatterRegistry(
      DEFAULT_FORMATTER_DEFINITIONS,
      parseOptions({ formatters: { oxfmt: { disabled: true } } }),
    );

    // Act
    const ids = getFormatterIDs(registry, FILE);

    // Assert
    expect(ids).toEqual(["prettier"]);
  });

  it("replaces a formatter's extensions", () => {
    // Arrange
    const registry = new FormatterRegistry(
      DEFAULT_FORMATTER_DEFINITIONS,
      parseOptions({ formatters: { prettier: { extensions: [".yaml"] } } }),
    );

    // Act
    const ids = getFormatterIDs(registry, "/project/config.yaml");

    // Assert
    expect(ids).toEqual(["prettier"]);
  });

  it("runs an overridden command with the file in place of $FILE, without looking for the binary", async () => {
    // Arrange
    const registry = new FormatterRegistry(
      DEFAULT_FORMATTER_DEFINITIONS,
      parseOptions({ formatters: { gofmt: { command: ["gofumpt", "--stdin", "$FILE"], env: { A: "1" } } } }),
    );
    const [definition] = registry.getDefinitionsForFile("/project/main.go");

    // Act
    const result = await definition?.findCommand(
      "/project/main.go",
      "/project",
      new FormatterBinaryFinder({ PATH: "" }),
      new FormatterWorkspaceFinder("/project"),
    );

    // Assert
    expect(result).toEqual({
      status: "ok",
      command: { command: ["gofumpt", "--stdin", "/project/main.go"], env: { A: "1" } },
    });
  });

  it("adds the override's environment to a found command", async () => {
    // Arrange
    const projectDirectory = await writeFakeBinaryProject(["node_modules/.bin/oxfmt"]);
    const registry = new FormatterRegistry(
      DEFAULT_FORMATTER_DEFINITIONS,
      parseOptions({ formatters: { oxfmt: { env: { A: "1" } } } }),
    );
    const [definition] = registry.getDefinitionsForFile(FILE);

    // Act
    const result = await definition?.findCommand(
      FILE,
      projectDirectory,
      new FormatterBinaryFinder({}),
      new FormatterWorkspaceFinder(projectDirectory),
    );

    // Assert
    expect(result).toEqual({
      status: "ok",
      command: { command: [`${projectDirectory}/node_modules/.bin/oxfmt`, "--stdin-filepath", FILE], env: { A: "1" } },
    });
  });

  it("adds a custom formatter that applies in the project directory", async () => {
    // Arrange
    const registry = new FormatterRegistry(
      DEFAULT_FORMATTER_DEFINITIONS,
      parseOptions({ formatters: { yamlfmt: { command: ["yamlfmt", "-"], extensions: [".yaml"] } } }),
    );
    const [definition] = registry.getDefinitionsForFile("/project/config.yaml");

    // Act
    const directory = await definition?.findWorkspaceDirectory(
      "/project/config.yaml",
      new FormatterWorkspaceFinder("/project"),
    );

    // Assert
    expect({ id: definition?.id, directory }).toEqual({ id: "yamlfmt", directory: "/project" });
  });
});
