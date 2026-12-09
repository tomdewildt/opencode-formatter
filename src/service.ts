import type { FormatterBinaryFinder } from "./formatter/binaries.ts";
import type { FormatterRegistry } from "./formatter/registry.ts";
import type { FormatterRunner } from "./formatter/runner.ts";
import type { FormatterDefinition } from "./formatter/types.ts";
import type { FormatterWorkspaceFinder } from "./formatter/workspace.ts";

export type FileReader = (file: string) => Promise<string>;

export type FileWriter = (file: string, text: string) => Promise<void>;

export type FormattedFile =
  | { file: string; formatterID: string; status: "changed" }
  | { file: string; formatterID: string; status: "failed"; reason: string };

interface FileFormatter {
  definition: FormatterDefinition;
  directory: string;
}

export class OpencodeFormatterService {
  readonly #registry: FormatterRegistry;
  readonly #workspaceFinder: FormatterWorkspaceFinder;
  readonly #binaryFinder: FormatterBinaryFinder;
  readonly #runner: FormatterRunner;
  readonly #readFile: FileReader;
  readonly #writeFile: FileWriter;

  constructor(
    registry: FormatterRegistry,
    workspaceFinder: FormatterWorkspaceFinder,
    binaryFinder: FormatterBinaryFinder,
    runner: FormatterRunner,
    readFile: FileReader,
    writeFile: FileWriter,
  ) {
    this.#registry = registry;
    this.#workspaceFinder = workspaceFinder;
    this.#binaryFinder = binaryFinder;
    this.#runner = runner;
    this.#readFile = readFile;
    this.#writeFile = writeFile;
  }

  async formatFiles(files: ReadonlyArray<string>, timeoutMs: number): Promise<Array<FormattedFile>> {
    const formattedFiles: Array<FormattedFile> = [];
    for (const file of files) {
      const formattedFile = await this.#formatFile(file, timeoutMs).catch(() => undefined);
      if (formattedFile) {
        formattedFiles.push(formattedFile);
      }
    }
    return formattedFiles;
  }

  async #findFormatter(file: string): Promise<FileFormatter | undefined> {
    const definitions = this.#registry.getDefinitionsForFile(file);
    const directories = await Promise.all(
      definitions.map((definition) => definition.findWorkspaceDirectory(file, this.#workspaceFinder)),
    );

    let nearest: FileFormatter | undefined;
    for (const [index, definition] of definitions.entries()) {
      const directory = directories[index];
      // Every directory is an ancestor of the file, so the longer path is the nearer one.
      if (directory !== undefined && directory.length > (nearest?.directory.length ?? -1)) {
        nearest = { definition, directory };
      }
    }
    return nearest;
  }

  async #formatFile(file: string, timeoutMs: number): Promise<FormattedFile | undefined> {
    if (!this.#workspaceFinder.isFileInProjectDirectory(file)) {
      return undefined;
    }
    const formatter = await this.#findFormatter(file);
    if (!formatter) {
      return undefined;
    }

    const formatterID = formatter.definition.id;
    try {
      return await this.#sendFile(file, formatter, timeoutMs);
    } catch (error) {
      return { file, formatterID, status: "failed", reason: error instanceof Error ? error.message : String(error) };
    }
  }

  async #sendFile(
    file: string,
    { definition, directory }: FileFormatter,
    timeoutMs: number,
  ): Promise<FormattedFile | undefined> {
    const commandResult = await definition.findCommand(file, directory, this.#binaryFinder, this.#workspaceFinder);
    if (commandResult.status !== "ok") {
      return undefined;
    }

    const text = await this.#readFile(file);
    const result = await this.#runner.sendText(commandResult.command, text, directory, timeoutMs);
    if (result.status === "failed") {
      return { file, formatterID: definition.id, status: "failed", reason: result.reason };
    }
    // An empty answer for a non-empty file is never a formatting; writing it would wipe the file.
    if (result.text === text || (result.text === "" && text !== "")) {
      return undefined;
    }

    // The formatter reads the text on stdin and the result is written back only when the file is still what it read.
    if ((await this.#readFile(file)) !== text) {
      return undefined;
    }
    await this.#writeFile(file, result.text);
    return { file, formatterID: definition.id, status: "changed" };
  }
}
