import { readFile, writeFile } from "node:fs/promises";

import { Plugin } from "@opencode/plugin";

import { FormatterBinaryFinder } from "./formatter/binaries.ts";
import { DEFAULT_FORMATTER_DEFINITIONS, FormatterRegistry } from "./formatter/registry.ts";
import { FormatterRunner } from "./formatter/runner.ts";
import { FormatterWorkspaceFinder } from "./formatter/workspace.ts";
import { DEFAULT_HOOK_DEFINITIONS, registerHooks } from "./hooks/registry.ts";
import { parseOptions } from "./options.ts";
import { PLUGIN_ID } from "./plugin.ts";
import { OpencodeFormatterService } from "./service.ts";

export default Plugin.define({
  id: PLUGIN_ID,
  async setup(ctx) {
    const options = parseOptions(ctx.options);
    if (!options.enabled) {
      return;
    }
    const projectDirectory = ctx.location.directory;

    const formatterRegistry = new FormatterRegistry(DEFAULT_FORMATTER_DEFINITIONS, options);
    const workspaceFinder = new FormatterWorkspaceFinder(projectDirectory);
    const binaryFinder = new FormatterBinaryFinder(process.env);
    const runner = new FormatterRunner(process.env);
    const service = new OpencodeFormatterService(
      formatterRegistry,
      workspaceFinder,
      binaryFinder,
      runner,
      (file) => readFile(file, "utf8"),
      (file, text) => writeFile(file, text, "utf8"),
    );

    // Registered during setup: OpenCode runs execute.after hooks in plugin order, which only holds for hooks
    // registered here.
    const registration = await registerHooks(DEFAULT_HOOK_DEFINITIONS, projectDirectory, options, ctx.tool, service);

    return () => registration.dispose();
  },
});
