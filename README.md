# OpenCode Formatter

[![Version](https://img.shields.io/npm/v/@tomdewildt/opencode-formatter)](https://www.npmjs.com/package/@tomdewildt/opencode-formatter)
[![Build](https://img.shields.io/github/actions/workflow/status/tomdewildt/opencode-formatter/ci.yml?branch=master&label=build)](https://github.com/tomdewildt/opencode-formatter/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/actions/workflow/status/tomdewildt/opencode-formatter/cd.yml?label=release)](https://github.com/tomdewildt/opencode-formatter/actions/workflows/cd.yml)
[![License](https://img.shields.io/github/license/tomdewildt/opencode-formatter)](https://github.com/tomdewildt/opencode-formatter/blob/master/LICENSE)

Plugin for [OpenCode](https://opencode.ai/) v2 that formats every file the agent edits, and tells the model when that changed the file or failed. It replaces OpenCode's built-in formatter.

# How To Run

Prerequisites:

- mise version `2025.1.0` or later
- bun version `1.4.0` or later
- opencode version `2.0.0` or later

### Development

1. Run `mise run init` to initialize the environment and install the formatters for the e2e tests into `.e2e/`.
2. Run `mise run test` to run the tests.
3. Run `mise run build` to bundle the plugin into `dist/`.

# How To Use

List the plugin before `@tomdewildt/opencode-lsp`, so diagnostics come from the formatted file, and leave OpenCode's built-in `formatter` off:

```json
{
  "plugins": ["@tomdewildt/opencode-formatter", "@tomdewildt/opencode-lsp"]
}
```

### Configuration

| Option     | Default | Description                                                             |
| ---------- | ------- | ----------------------------------------------------------------------- |
| enabled    | `true`  | Set to `false` to turn the plugin off.                                  |
| timeout    | `10000` | Milliseconds a formatter may run before it is stopped.                  |
| formatters | `{}`    | Per-formatter overrides, e.g. `{ "gofmt": { "command": ["gofumpt"] } }` |
| hooks      | `{}`    | Per-hook overrides, e.g. `{ "edit": { "disabled": true } }`             |

### Formatters

| Formatter | Files                                                    | Used when                                                     |
| --------- | -------------------------------------------------------- | ------------------------------------------------------------- |
| oxfmt     | `.js .jsx .mjs .cjs .ts .tsx .mts .cts .json .jsonc .md` | An oxfmt config file or an `oxfmt` dependency in package.json |
| prettier  | the files above and `.css .scss .less .html`             | A prettier config file or a `prettier` key or dependency      |
| ruff      | `.py .pyi`                                               | `ruff.toml` or a `pyproject.toml` that mentions ruff          |
| gofmt     | `.go`                                                    | Always                                                        |
| rustfmt   | `.rs`                                                    | Always                                                        |
| terraform | `.tf .tfvars`                                            | Always                                                        |
| cljfmt    | `.clj .cljs .cljc .edn`                                  | Always                                                        |

### Hooks

| Hook | Tools                    | Description                         |
| ---- | ------------------------ | ----------------------------------- |
| edit | `edit`, `write`, `patch` | Formats every changed file in place |

When formatting changed the file or failed, the tool result gets:

```
<formatting hook="tomdewildt.formatter" file="src/app.ts" formatter="oxfmt">
The formatter changed this file. If you edit the reformatted lines, re-read the file first.
</formatting>
```

# References

[Bun Docs](https://bun.sh/docs)

[OpenCode Docs](https://opencode.ai/docs/)

[OpenCode Formatters Docs](https://opencode.ai/docs/formatters/)

[OpenCode Plugins Docs](https://opencode.ai/docs/plugins/)

[Oxc Docs](https://oxc.rs/docs/guide/introduction.html)
