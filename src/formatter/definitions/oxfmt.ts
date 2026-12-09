import path from "node:path";

import type { FormatterDefinition } from "../types.ts";

const OXFMT_EXTENSIONS = [".js", ".jsx", ".mjs", ".cjs", ".ts", ".tsx", ".mts", ".cts", ".json", ".jsonc", ".md"];
const OXFMT_CONFIG_FILES = [".oxfmtrc", ".oxfmtrc.json", ".oxfmtrc.jsonc", "oxfmt.config.*"];

export const oxfmt: FormatterDefinition = {
  id: "oxfmt",
  extensions: OXFMT_EXTENSIONS,
  findWorkspaceDirectory: (file, workspaceFinder) =>
    workspaceFinder.findMatchingDirectory(path.dirname(file), async (directory) => {
      const markerResults = await Promise.all([
        workspaceFinder.hasAnyMarkerFile(directory, OXFMT_CONFIG_FILES),
        workspaceFinder.hasPackageJsonDependency(directory, "oxfmt"),
      ]);
      return markerResults.includes(true);
    }),
  findCommand: (file, directory, binaryFinder) =>
    binaryFinder.findCommand("oxfmt", directory, ["--stdin-filepath", file]),
};
