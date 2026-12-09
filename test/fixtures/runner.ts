import path from "node:path";

import type { FormatterRunner } from "../../src/formatter/runner.ts";
import type { FormatResult, FormatterCommand } from "../../src/formatter/types.ts";
import type { FakeMode } from "./scripts/run-formatter.ts";
import type { FakeFileStore } from "./service.ts";

export const FAKE_FORMATTER_SCRIPT = path.join(import.meta.dir, "scripts/run-formatter.ts");

export interface FakeSendRequest {
  command: FormatterCommand;
  text: string;
  directory: string;
  timeoutMs: number;
}

export function buildFakeFormatterCommand(mode: FakeMode, env: Record<string, string> = {}): FormatterCommand {
  return { command: [process.execPath, FAKE_FORMATTER_SCRIPT], env: { FAKE_MODE: mode, ...env } };
}

export class FakeFormatterRunner {
  readonly sendRequests: Array<FakeSendRequest> = [];
  nextResult: FormatResult = { status: "ok", text: "formatted" };
  // Written to the file store while the formatter runs, like an edit that ran in parallel.
  concurrentEdit: { file: string; text: string } | undefined;
  readonly #files: FakeFileStore;

  constructor(files: FakeFileStore) {
    this.#files = files;
  }

  getRunner(): FormatterRunner {
    return this as unknown as FormatterRunner;
  }

  async sendText(command: FormatterCommand, text: string, directory: string, timeoutMs: number): Promise<FormatResult> {
    this.sendRequests.push({ command, text, directory, timeoutMs });
    if (this.concurrentEdit) {
      this.#files.textByFile.set(this.concurrentEdit.file, this.concurrentEdit.text);
    }
    return this.nextResult;
  }
}
