import path from "node:path";

import type { FormatterDefinition } from "../types.ts";

const TERRAFORM_EXTENSIONS = [".tf", ".tfvars"];

export const terraform: FormatterDefinition = {
  id: "terraform",
  extensions: TERRAFORM_EXTENSIONS,
  findWorkspaceDirectory: async (file) => path.dirname(file),
  findCommand: (_file, directory, binaryFinder) => binaryFinder.findCommand("terraform", directory, ["fmt", "-"]),
};
