import path from "node:path";

import type { FormatterDefinition } from "../types.ts";

const RUFF_EXTENSIONS = [".py", ".pyi"];
const RUFF_CONFIG_FILES = ["ruff.toml", ".ruff.toml"];
// Matches a [tool.ruff] section as well as ruff in any dependency list.
const RUFF_PYPROJECT_MENTION = /\bruff\b/;

export const ruff: FormatterDefinition = {
  id: "ruff",
  extensions: RUFF_EXTENSIONS,
  findWorkspaceDirectory: (file, workspaceFinder) =>
    workspaceFinder.findMatchingDirectory(path.dirname(file), async (directory) => {
      const markerResults = await Promise.all([
        workspaceFinder.hasAnyMarkerFile(directory, RUFF_CONFIG_FILES),
        workspaceFinder.hasMarkerFileMatching(directory, "pyproject.toml", RUFF_PYPROJECT_MENTION),
      ]);
      return markerResults.includes(true);
    }),
  findCommand: (file, directory, binaryFinder) =>
    binaryFinder.findCommand("ruff", directory, ["format", "--stdin-filename", file, "-"]),
};
