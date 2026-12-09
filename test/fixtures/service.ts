import { FormatterBinaryFinder } from "../../src/formatter/binaries.ts";
import { FormatterRegistry } from "../../src/formatter/registry.ts";
import type { FormatterDefinition } from "../../src/formatter/types.ts";
import { FormatterWorkspaceFinder } from "../../src/formatter/workspace.ts";
import { parseOptions } from "../../src/options.ts";
import { OpencodeFormatterService } from "../../src/service.ts";
import type { FileReader, FileWriter, FormattedFile } from "../../src/service.ts";
import { FakeFormatterRunner } from "./runner.ts";

export const FAKE_PROJECT_DIRECTORY = "/project";

export interface FakeFormatterDefinition {
  id: string;
  extensions?: ReadonlyArray<string>;
  // Undefined: the project doesn't use the formatter.
  directory?: string;
  isInstalled?: boolean;
}

export interface FakeFormatRequest {
  files: ReadonlyArray<string>;
  timeoutMs: number;
}

export class FakeFileStore {
  readonly textByFile = new Map<string, string>();
  readonly writeRequests: Array<{ file: string; text: string }> = [];

  readonly readFile: FileReader = async (file) => {
    const text = this.textByFile.get(file);
    if (text === undefined) {
      throw new Error(`ENOENT: ${file}`);
    }
    return text;
  };

  readonly writeFile: FileWriter = async (file, text) => {
    this.writeRequests.push({ file, text });
    this.textByFile.set(file, text);
  };
}

export class FakeOpencodeFormatterService {
  readonly formatRequests: Array<FakeFormatRequest> = [];
  formattedFiles: Array<FormattedFile> = [];
  error: Error | undefined;

  getService(): OpencodeFormatterService {
    return this as unknown as OpencodeFormatterService;
  }

  async formatFiles(files: ReadonlyArray<string>, timeoutMs: number): Promise<Array<FormattedFile>> {
    this.formatRequests.push({ files, timeoutMs });
    if (this.error) {
      throw this.error;
    }
    return this.formattedFiles;
  }
}

export function buildFakeFormatterDefinition({
  id,
  extensions = [".ts"],
  directory,
  isInstalled = true,
}: FakeFormatterDefinition): FormatterDefinition {
  return {
    id,
    extensions,
    findWorkspaceDirectory: async () => directory,
    findCommand: async () => {
      if (!isInstalled) {
        return { status: "unavailable", reason: `${id} not found` };
      }
      return { status: "ok", command: { command: [id] } };
    },
  };
}

export function buildFakeService(definitions: ReadonlyArray<FakeFormatterDefinition>) {
  const files = new FakeFileStore();
  const runner = new FakeFormatterRunner(files);
  const service = new OpencodeFormatterService(
    new FormatterRegistry(definitions.map(buildFakeFormatterDefinition), parseOptions({})),
    new FormatterWorkspaceFinder(FAKE_PROJECT_DIRECTORY),
    new FormatterBinaryFinder({}),
    runner.getRunner(),
    files.readFile,
    files.writeFile,
  );
  return { files, runner, service };
}
