import type { FormatterDefinition } from "../types.ts";

const CLJFMT_EXTENSIONS = [".clj", ".cljs", ".cljc", ".edn"];
const CLJFMT_WORKSPACE_FILES = ["deps.edn", "project.clj", "shadow-cljs.edn", "bb.edn", "build.boot"];

export const cljfmt: FormatterDefinition = {
  id: "cljfmt",
  extensions: CLJFMT_EXTENSIONS,
  findWorkspaceDirectory: (file, workspaceFinder) =>
    workspaceFinder.findWorkspaceDirectoryForFile(file, CLJFMT_WORKSPACE_FILES),
  findCommand: (_file, directory, binaryFinder) => binaryFinder.findCommand("cljfmt", directory, ["fix", "-"]),
};
