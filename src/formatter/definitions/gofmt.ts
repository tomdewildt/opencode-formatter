import type { FormatterDefinition } from "../types.ts";

const GOFMT_EXTENSIONS = [".go"];
const GOFMT_GO_WORK_FILES = ["go.work"];
const GOFMT_WORKSPACE_FILES = ["go.mod", "go.sum"];

export const gofmt: FormatterDefinition = {
  id: "gofmt",
  extensions: GOFMT_EXTENSIONS,
  // A go.work further up wins over the nearest go.mod: it joins several modules into one workspace.
  findWorkspaceDirectory: async (file, workspaceFinder) => {
    const goWorkDirectory = await workspaceFinder.findMarkerDirectoryForFile(file, GOFMT_GO_WORK_FILES);
    return goWorkDirectory ?? workspaceFinder.findWorkspaceDirectoryForFile(file, GOFMT_WORKSPACE_FILES);
  },
  findCommand: (_file, directory, binaryFinder) => binaryFinder.findCommand("gofmt", directory, []),
};
