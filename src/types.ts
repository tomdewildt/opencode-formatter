// The plugin package does not export these types, so they are derived from the plugin context.
import type { Plugin as ServerPlugin } from "@opencode/plugin";

export type OpencodeToolApi = ServerPlugin.Context["tool"];

export type OpencodeToolEvent = Extract<Parameters<Parameters<OpencodeToolApi["hook"]>[1]>[0], { status: "completed" }>;

export type OpencodeToolResult = OpencodeToolEvent["result"];
