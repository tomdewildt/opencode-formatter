import path from "node:path";

import type { OpencodeFormatterOptions, OpencodeFormatterOverride } from "../options.ts";
import { cljfmt } from "./definitions/cljfmt.ts";
import { gofmt } from "./definitions/gofmt.ts";
import { oxfmt } from "./definitions/oxfmt.ts";
import { prettier } from "./definitions/prettier.ts";
import { ruff } from "./definitions/ruff.ts";
import { rustfmt } from "./definitions/rustfmt.ts";
import { terraform } from "./definitions/terraform.ts";
import type { FormatterCommandResult, FormatterDefinition } from "./types.ts";

// The order breaks ties between formatters found in the same directory.
export const DEFAULT_FORMATTER_DEFINITIONS: ReadonlyArray<FormatterDefinition> = [
  oxfmt,
  prettier,
  ruff,
  gofmt,
  rustfmt,
  terraform,
  cljfmt,
];
const FORMATTER_COMMAND_FILE_PLACEHOLDER = "$FILE";

export class FormatterRegistry {
  readonly #definitions: ReadonlyArray<FormatterDefinition>;

  constructor(defaultDefinitions: ReadonlyArray<FormatterDefinition>, options: OpencodeFormatterOptions) {
    this.#definitions = [
      ...this.#buildDefaultDefinitions(defaultDefinitions, options),
      ...this.#buildCustomDefinitions(defaultDefinitions, options),
    ];
  }

  getDefinitionsForFile(file: string): Array<FormatterDefinition> {
    const extension = path.extname(file) || path.basename(file);
    return this.#definitions.filter(
      (definition) => definition.extensions === "all" || definition.extensions.includes(extension),
    );
  }

  #getExtensions(extensions: ReadonlyArray<string>): ReadonlyArray<string> | "all" {
    // An empty extensions list in the options means every file.
    return extensions.length === 0 ? "all" : extensions;
  }

  #buildCustomDefinition(
    formatterID: string,
    override: OpencodeFormatterOverride,
    command: Array<string>,
  ): FormatterDefinition {
    return {
      id: formatterID,
      extensions: this.#getExtensions(override.extensions ?? []),
      findWorkspaceDirectory: async (_file, workspaceFinder) => workspaceFinder.directory,
      findCommand: async (file) => this.#buildOverriddenCommand(file, command, override),
    };
  }

  #buildCustomDefinitions(
    defaultDefinitions: ReadonlyArray<FormatterDefinition>,
    options: OpencodeFormatterOptions,
  ): Array<FormatterDefinition> {
    const defaultFormatterIDs = new Set(defaultDefinitions.map((definition) => definition.id));

    const definitions: Array<FormatterDefinition> = [];
    for (const [formatterID, override] of Object.entries(options.formatters)) {
      if (!defaultFormatterIDs.has(formatterID) && !override.disabled && override.command) {
        definitions.push(this.#buildCustomDefinition(formatterID, override, override.command));
      }
    }
    return definitions;
  }

  #buildDefaultDefinitions(
    defaultDefinitions: ReadonlyArray<FormatterDefinition>,
    options: OpencodeFormatterOptions,
  ): Array<FormatterDefinition> {
    return defaultDefinitions
      .values()
      .filter((definition) => !options.formatters[definition.id]?.disabled)
      .map((definition) => {
        const override = options.formatters[definition.id];
        return override ? this.#buildOverriddenDefinition(definition, override) : definition;
      })
      .toArray();
  }

  #buildOverriddenCommand(
    file: string,
    command: ReadonlyArray<string>,
    override: OpencodeFormatterOverride,
  ): FormatterCommandResult {
    return {
      status: "ok",
      command: {
        command: command.map((argument) => argument.replaceAll(FORMATTER_COMMAND_FILE_PLACEHOLDER, file)),
        env: override.env,
      },
    };
  }

  #buildOverriddenDefinition(
    defaultDefinition: FormatterDefinition,
    override: OpencodeFormatterOverride,
  ): FormatterDefinition {
    return {
      ...defaultDefinition,
      extensions: override.extensions ? this.#getExtensions(override.extensions) : defaultDefinition.extensions,
      findCommand: async (file, directory, binaryFinder, workspaceFinder) => {
        if (override.command) {
          return this.#buildOverriddenCommand(file, override.command, override);
        }

        const result = await defaultDefinition.findCommand(file, directory, binaryFinder, workspaceFinder);
        if (result.status !== "ok") {
          return result;
        }
        return { status: "ok", command: { ...result.command, env: { ...result.command.env, ...override.env } } };
      },
    };
  }
}
