import path from "node:path";

import type { FormatterDefinition } from "../types.ts";

const PRETTIER_EXTENSIONS = [
  ".js",
  ".jsx",
  ".mjs",
  ".cjs",
  ".ts",
  ".tsx",
  ".mts",
  ".cts",
  ".json",
  ".jsonc",
  ".md",
  ".css",
  ".scss",
  ".less",
  ".html",
];
const PRETTIER_CONFIG_FILES = [".prettierrc", ".prettierrc.*", "prettier.config.*"];

export const prettier: FormatterDefinition = {
  id: "prettier",
  extensions: PRETTIER_EXTENSIONS,
  findWorkspaceDirectory: (file, workspaceFinder) =>
    workspaceFinder.findMatchingDirectory(path.dirname(file), async (directory) => {
      const markerResults = await Promise.all([
        workspaceFinder.hasAnyMarkerFile(directory, PRETTIER_CONFIG_FILES),
        workspaceFinder.hasPackageJsonKey(directory, "prettier"),
        workspaceFinder.hasPackageJsonDependency(directory, "prettier"),
      ]);
      return markerResults.includes(true);
    }),
  findCommand: (file, directory, binaryFinder) =>
    binaryFinder.findCommand("prettier", directory, ["--stdin-filepath", file]),
};
