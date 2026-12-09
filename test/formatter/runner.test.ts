import { describe, expect, it } from "bun:test";

import { FormatterRunner } from "../../src/formatter/runner.ts";
import { writeFakeProject } from "../fixtures/project.ts";
import { buildFakeFormatterCommand } from "../fixtures/runner.ts";

const TIMEOUT_MS = 5000;

describe("FormatterRunner", () => {
  it("answers with the formatter's output for the text on stdin", async () => {
    // Arrange
    const runner = new FormatterRunner(process.env);

    // Act
    const result = await runner.sendText(buildFakeFormatterCommand("uppercase"), "const a = 1;\n", "/", TIMEOUT_MS);

    // Assert
    expect(result).toEqual({ status: "ok", text: "CONST A = 1;\n" });
  });

  it("runs the formatter in the given directory", async () => {
    // Arrange
    const directory = await writeFakeProject({});
    const runner = new FormatterRunner(process.env);

    // Act
    const result = await runner.sendText(buildFakeFormatterCommand("cwd"), "", directory, TIMEOUT_MS);

    // Assert
    expect(result).toEqual({ status: "ok", text: directory });
  });

  it("passes the command's environment on top of its own", async () => {
    // Arrange
    const runner = new FormatterRunner({ ...process.env, FAKE_VALUE: "from runner" });

    // Act
    const result = await runner.sendText(
      buildFakeFormatterCommand("env", { FAKE_VALUE: "from command" }),
      "",
      "/",
      TIMEOUT_MS,
    );

    // Assert
    expect(result).toEqual({ status: "ok", text: "from command" });
  });

  it.each([
    ["the formatter fails", buildFakeFormatterCommand("fail"), "syntax error at 1:1"],
    ["the formatter fails without output", buildFakeFormatterCommand("silent-fail"), "exited with code 3"],
  ] as const)("reports the reason when %s", async (_case, command, reason) => {
    // Arrange
    const runner = new FormatterRunner(process.env);

    // Act
    const result = await runner.sendText(command, "text", "/", TIMEOUT_MS);

    // Assert
    expect(result).toEqual({ status: "failed", reason });
  });

  it("kills a formatter that runs past the timeout", async () => {
    // Arrange
    const runner = new FormatterRunner(process.env);

    // Act
    const result = await runner.sendText(buildFakeFormatterCommand("hang"), "text", "/", 200);

    // Assert
    expect(result).toEqual({ status: "failed", reason: "timed out after 0.2 s" });
  });

  it("reports a formatter that can't be started", async () => {
    // Arrange
    const runner = new FormatterRunner(process.env);

    // Act
    const result = await runner.sendText({ command: ["/missing/formatter"] }, "text", "/", TIMEOUT_MS);

    // Assert
    expect(result.status).toBe("failed");
  });
});
