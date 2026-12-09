import { describe, expect, it } from "bun:test";

import { registerFakeHooks } from "../fixtures/hooks.ts";
import { buildFakeToolEvent } from "../fixtures/tool-api.ts";

const CHANGED_BLOCK = [
  '<formatting hook="tomdewildt.formatter" file="src/app.ts" formatter="oxfmt">',
  "The formatter changed this file. If you edit the reformatted lines, re-read the file first.",
  "</formatting>",
].join("\n");

describe("registerHooks", () => {
  it.each([
    ["edit", buildFakeToolEvent("edit", { path: "src/app.ts" }), ["/project/src/app.ts"]],
    [
      "write to its target",
      buildFakeToolEvent("write", { path: "app.ts" }, { output: { target: "/project/src/app.ts" } }),
      ["/project/src/app.ts"],
    ],
    ["write without a target", buildFakeToolEvent("write", { path: "src/app.ts" }), ["/project/src/app.ts"]],
    [
      "patch, without deleted files",
      buildFakeToolEvent(
        "patch",
        {},
        {
          metadata: {
            files: [
              { file: "src/a.ts", status: "added" },
              { file: "src/b.ts", status: "modified" },
              { file: "src/c.ts", status: "deleted" },
            ],
          },
        },
      ),
      ["/project/src/a.ts", "/project/src/b.ts"],
    ],
  ] as const)("formats the files changed by %s", async (_case, event, expectedFiles) => {
    // Arrange
    const { sendHookEvent, service } = await registerFakeHooks();

    // Act
    await sendHookEvent(event);

    // Assert
    expect(service.formatRequests).toEqual([{ files: expectedFiles, timeoutMs: 10_000 }]);
  });

  it.each([
    ["a read", buildFakeToolEvent("read", { path: "src/app.ts" }), "completed"],
    ["a failed edit", buildFakeToolEvent("edit", { path: "src/app.ts" }), "error"],
  ] as const)("ignores %s", async (_case, event, status) => {
    // Arrange
    const { sendHookEvent, service } = await registerFakeHooks();

    // Act
    await sendHookEvent(event, status);

    // Assert
    expect(service.formatRequests).toEqual([]);
  });

  it("does nothing when the hook is disabled", async () => {
    // Arrange
    const { sendHookEvent, service } = await registerFakeHooks({ hooks: { edit: { disabled: true } } });

    // Act
    await sendHookEvent(buildFakeToolEvent("edit", { path: "src/app.ts" }));

    // Assert
    expect(service.formatRequests).toEqual([]);
  });

  it.each([
    ["string content", "Edited", `Edited\n\n${CHANGED_BLOCK}`],
    [
      "content parts",
      [{ type: "text", text: "Edited" }],
      [
        { type: "text", text: "Edited" },
        { type: "text", text: CHANGED_BLOCK },
      ],
    ],
  ] as const)("appends a note for a changed file to %s", async (_case, content, expectedContent) => {
    // Arrange
    const { sendHookEvent, service } = await registerFakeHooks();
    service.formattedFiles = [{ file: "/project/src/app.ts", formatterID: "oxfmt", status: "changed" }];

    // Act
    const resultContent = await sendHookEvent(buildFakeToolEvent("edit", { path: "src/app.ts" }, { content }));

    // Assert
    expect(resultContent).toEqual(expectedContent);
  });

  it("appends a note for a failed formatter", async () => {
    // Arrange
    const { sendHookEvent, service } = await registerFakeHooks();
    service.formattedFiles = [
      { file: "/project/src/a&b.ts", formatterID: "prettier", status: "failed", reason: "SyntaxError: ';' expected" },
    ];

    // Act
    const resultContent = await sendHookEvent(buildFakeToolEvent("edit", { path: "src/a&b.ts" }));

    // Assert
    expect(resultContent).toBe(
      [
        "Edited",
        "",
        '<formatting hook="tomdewildt.formatter" file="src/a&amp;b.ts" formatter="prettier">',
        "The formatter failed: SyntaxError: ';' expected",
        "The file is not formatted.",
        "</formatting>",
      ].join("\n"),
    );
  });

  it.each([
    ["nothing changed", undefined],
    ["the service throws", new Error("boom")],
  ] as const)("leaves the tool result alone when %s", async (_case, error) => {
    // Arrange
    const { sendHookEvent, service } = await registerFakeHooks();
    service.error = error;

    // Act
    const resultContent = await sendHookEvent(buildFakeToolEvent("edit", { path: "src/app.ts" }));

    // Assert
    expect(resultContent).toBe("Edited");
  });
});
