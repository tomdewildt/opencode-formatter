import type { FormatterBinaryFinder } from "./binaries.ts";
import type { FormatterWorkspaceFinder } from "./workspace.ts";

export interface FormatterCommand {
  command: Array<string>;
  env?: Record<string, string>;
}

export type FormatterCommandResult =
  | { status: "ok"; command: FormatterCommand }
  | { status: "unavailable"; reason: string };

export interface FormatterDefinition {
  id: string;
  extensions: ReadonlyArray<string> | "all";
  // Undefined when the project doesn't use this formatter for the file.
  findWorkspaceDirectory(file: string, workspaceFinder: FormatterWorkspaceFinder): Promise<string | undefined>;
  findCommand(
    file: string,
    directory: string,
    binaryFinder: FormatterBinaryFinder,
    workspaceFinder: FormatterWorkspaceFinder,
  ): Promise<FormatterCommandResult>;
}

export type FormatResult = { status: "ok"; text: string } | { status: "failed"; reason: string };
