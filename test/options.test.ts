import { describe, expect, it } from "bun:test";

import { parseOptions } from "../src/options.ts";

describe("parseOptions", () => {
  it("falls back to the defaults", () => {
    // Act
    const options = parseOptions(undefined);

    // Assert
    expect(options).toEqual({ enabled: true, timeoutMs: 10_000, formatters: {}, hooks: {} });
  });

  it("reads every option", () => {
    // Act
    const options = parseOptions({
      enabled: false,
      timeout: 2500,
      formatters: { prettier: { disabled: true, command: ["prettier"], extensions: [".ts"], env: { A: "1" } } },
      hooks: { edit: { disabled: true } },
    });

    // Assert
    expect(options).toEqual({
      enabled: false,
      timeoutMs: 2500,
      formatters: { prettier: { disabled: true, command: ["prettier"], extensions: [".ts"], env: { A: "1" } } },
      hooks: { edit: { disabled: true } },
    });
  });

  it.each([
    ["a negative timeout", { timeout: -1 }],
    ["a string timeout", { timeout: "5s" }],
  ] as const)("ignores %s", (_case, raw) => {
    // Act
    const options = parseOptions(raw);

    // Assert
    expect(options.timeoutMs).toBe(10_000);
  });

  it("drops invalid formatter override fields", () => {
    // Act
    const options = parseOptions({ formatters: { ruff: { command: [], extensions: "py", env: { A: 1 } }, x: 1 } });

    // Assert
    expect(options.formatters).toEqual({ ruff: {} });
  });
});
