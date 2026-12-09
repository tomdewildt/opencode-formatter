import { describe, expect, it } from "bun:test";
import path from "node:path";

import { FormatterBinaryFinder } from "../../../src/formatter/binaries.ts";
import { rustfmt } from "../../../src/formatter/definitions/rustfmt.ts";
import { FormatterWorkspaceFinder } from "../../../src/formatter/workspace.ts";
import { writeFakeProject } from "../../fixtures/project.ts";

const CRATE_DIRECTORY = "crates/app";

describe("rustfmt", () => {
  it.each([
    [
      "the package's edition",
      { [`${CRATE_DIRECTORY}/Cargo.toml`]: '[package]\nname = "app"\nedition = "2021"\n' },
      ["--edition", "2021", "--emit", "stdout"],
    ],
    [
      "the workspace's edition",
      {
        "Cargo.toml": '[workspace]\nmembers = ["crates/*"]\n\n[workspace.package]\nedition = "2024"\n',
        [`${CRATE_DIRECTORY}/Cargo.toml`]: '[package]\nname = "app"\nedition.workspace = true\n',
      },
      ["--edition", "2024", "--emit", "stdout"],
    ],
    [
      "2015 without an edition",
      { [`${CRATE_DIRECTORY}/Cargo.toml`]: '[package]\nname = "app"\n' },
      ["--edition", "2015", "--emit", "stdout"],
    ],
    [
      "no edition when rustfmt.toml sets it",
      {
        "rustfmt.toml": 'edition = "2021"\n',
        [`${CRATE_DIRECTORY}/Cargo.toml`]: '[package]\nname = "app"\nedition = "2018"\n',
      },
      ["--emit", "stdout"],
    ],
  ] as const)("passes %s", async (_case, contentByPath, expectedArgs) => {
    // Arrange
    const projectDirectory = await writeFakeProject({ ...contentByPath, "node_modules/.bin/rustfmt": "" });
    const workspaceFinder = new FormatterWorkspaceFinder(projectDirectory);
    const file = path.join(projectDirectory, CRATE_DIRECTORY, "src/lib.rs");
    const directory = await rustfmt.findWorkspaceDirectory(file, workspaceFinder);

    // Act
    const result = await rustfmt.findCommand(
      file,
      directory ?? projectDirectory,
      new FormatterBinaryFinder({}),
      workspaceFinder,
    );

    // Assert
    expect({ directory, result }).toEqual({
      directory: path.join(projectDirectory, CRATE_DIRECTORY),
      result: {
        status: "ok",
        command: { command: [path.join(projectDirectory, "node_modules/.bin/rustfmt"), ...expectedArgs] },
      },
    });
  });
});
