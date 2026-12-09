import { describe, expect, it } from "bun:test";

import { buildFakeService } from "./fixtures/service.ts";

const FILE = "/project/packages/web/src/app.ts";
const TIMEOUT_MS = 1000;

describe("OpencodeFormatterService", () => {
  it("writes the formatted text and reports the change", async () => {
    // Arrange
    const { files, runner, service } = buildFakeService([{ id: "oxfmt", directory: "/project" }]);
    files.textByFile.set(FILE, "const a=1");
    runner.nextResult = { status: "ok", text: "const a = 1;\n" };

    // Act
    const formattedFiles = await service.formatFiles([FILE], TIMEOUT_MS);

    // Assert
    expect({ formattedFiles, text: files.textByFile.get(FILE), sendRequest: runner.sendRequests[0] }).toEqual({
      formattedFiles: [{ file: FILE, formatterID: "oxfmt", status: "changed" }],
      text: "const a = 1;\n",
      sendRequest: { command: { command: ["oxfmt"] }, text: "const a=1", directory: "/project", timeoutMs: TIMEOUT_MS },
    });
  });

  it.each([
    [
      "the nearest workspace",
      [
        { id: "prettier", directory: "/project" },
        { id: "oxfmt", directory: "/project/packages/web" },
      ],
      "oxfmt",
    ],
    [
      "the first formatter in the same workspace",
      [
        { id: "oxfmt", directory: "/project" },
        { id: "prettier", directory: "/project" },
      ],
      "oxfmt",
    ],
    ["the only formatter the project uses", [{ id: "oxfmt" }, { id: "prettier", directory: "/project" }], "prettier"],
  ] as const)("picks %s", async (_case, definitions, expectedFormatterID) => {
    // Arrange
    const { files, service } = buildFakeService(definitions);
    files.textByFile.set(FILE, "text");

    // Act
    const formattedFiles = await service.formatFiles([FILE], TIMEOUT_MS);

    // Assert
    expect(formattedFiles.map(({ formatterID }) => formatterID)).toEqual([expectedFormatterID]);
  });

  it.each([
    ["the project doesn't use a formatter", [{ id: "oxfmt" }], FILE],
    ["the formatter isn't installed", [{ id: "oxfmt", directory: "/project", isInstalled: false }], FILE],
    ["the file is outside the project", [{ id: "oxfmt", directory: "/" }], "/elsewhere/app.ts"],
  ] as const)("leaves the file alone when %s", async (_case, definitions, file) => {
    // Arrange
    const { files, runner, service } = buildFakeService(definitions);
    files.textByFile.set(file, "text");

    // Act
    const formattedFiles = await service.formatFiles([file], TIMEOUT_MS);

    // Assert
    expect({ formattedFiles, sendRequests: runner.sendRequests }).toEqual({ formattedFiles: [], sendRequests: [] });
  });

  it.each([
    ["the formatter changes nothing", "text"],
    ["the formatter answers nothing for a non-empty file", ""],
  ] as const)("doesn't write or report when %s", async (_case, formattedText) => {
    // Arrange
    const { files, runner, service } = buildFakeService([{ id: "oxfmt", directory: "/project" }]);
    files.textByFile.set(FILE, "text");
    runner.nextResult = { status: "ok", text: formattedText };

    // Act
    const formattedFiles = await service.formatFiles([FILE], TIMEOUT_MS);

    // Assert
    expect({ formattedFiles, writeRequests: files.writeRequests }).toEqual({ formattedFiles: [], writeRequests: [] });
  });

  it("doesn't overwrite an edit that wrote the file while the formatter ran", async () => {
    // Arrange
    const { files, runner, service } = buildFakeService([{ id: "oxfmt", directory: "/project" }]);
    files.textByFile.set(FILE, "first edit");
    runner.nextResult = { status: "ok", text: "FIRST EDIT" };
    runner.concurrentEdit = { file: FILE, text: "second edit" };

    // Act
    const formattedFiles = await service.formatFiles([FILE], TIMEOUT_MS);

    // Assert
    expect({ formattedFiles, text: files.textByFile.get(FILE) }).toEqual({ formattedFiles: [], text: "second edit" });
  });

  it("reports a failing formatter and leaves the file alone", async () => {
    // Arrange
    const { files, runner, service } = buildFakeService([{ id: "oxfmt", directory: "/project" }]);
    files.textByFile.set(FILE, "const a =");
    runner.nextResult = { status: "failed", reason: "syntax error at 1:10" };

    // Act
    const formattedFiles = await service.formatFiles([FILE], TIMEOUT_MS);

    // Assert
    expect({ formattedFiles, writeRequests: files.writeRequests }).toEqual({
      formattedFiles: [{ file: FILE, formatterID: "oxfmt", status: "failed", reason: "syntax error at 1:10" }],
      writeRequests: [],
    });
  });

  it("reports a file that can't be read and goes on with the next file", async () => {
    // Arrange
    const { files, service } = buildFakeService([{ id: "oxfmt", directory: "/project" }]);
    const nextFile = "/project/src/next.ts";
    files.textByFile.set(nextFile, "text");

    // Act
    const formattedFiles = await service.formatFiles([FILE, nextFile], TIMEOUT_MS);

    // Assert
    expect(formattedFiles).toEqual([
      { file: FILE, formatterID: "oxfmt", status: "failed", reason: `ENOENT: ${FILE}` },
      { file: nextFile, formatterID: "oxfmt", status: "changed" },
    ]);
  });
});
