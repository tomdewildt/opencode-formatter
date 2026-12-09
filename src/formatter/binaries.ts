import { access } from "node:fs/promises";
import path from "node:path";

import type { FormatterCommandResult } from "./types.ts";

const IS_WINDOWS = process.platform === "win32";

export class FormatterBinaryFinder {
  readonly #environment: Readonly<Record<string, string | undefined>>;

  constructor(environment: Readonly<Record<string, string | undefined>>) {
    this.#environment = environment;
  }

  async findBinary(name: string, directory: string): Promise<string | undefined> {
    const nodeBinary = await this.findNodeModule(directory, path.join(".bin", IS_WINDOWS ? `${name}.cmd` : name));
    if (nodeBinary) {
      return nodeBinary;
    }

    const venvs = [path.join(directory, ".venv"), path.join(directory, "venv")];
    const activeVenv = this.#environment.VIRTUAL_ENV;
    if (activeVenv) {
      venvs.unshift(activeVenv);
    }
    for (const venv of venvs) {
      const binary = IS_WINDOWS ? path.join(venv, "Scripts", `${name}.exe`) : path.join(venv, "bin", name);
      if (await this.#isFileAccessible(binary)) {
        return binary;
      }
    }

    return Bun.which(name, { PATH: this.#environment.PATH ?? "" }) ?? undefined;
  }

  async findCommand(name: string, directory: string, args: ReadonlyArray<string>): Promise<FormatterCommandResult> {
    const binary = await this.findBinary(name, directory);
    if (!binary) {
      return { status: "unavailable", reason: `${name} not found` };
    }
    return { status: "ok", command: { command: [binary, ...args] } };
  }

  async findNodeModule(directory: string, file: string): Promise<string | undefined> {
    let currentDirectory = directory;
    while (true) {
      const candidate = path.join(currentDirectory, "node_modules", file);
      if (await this.#isFileAccessible(candidate)) {
        return candidate;
      }

      const parent = path.dirname(currentDirectory);
      if (parent === currentDirectory) {
        return undefined;
      }
      currentDirectory = parent;
    }
  }

  #isFileAccessible(file: string): Promise<boolean> {
    return access(file).then(
      () => true,
      () => false,
    );
  }
}
