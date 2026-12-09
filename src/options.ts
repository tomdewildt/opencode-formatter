// oxlint-disable quality/no-unsafe-dictionary-type
import { isJsonObject } from "./utils.ts";

const DEFAULT_TIMEOUT_MS = 10_000;

export interface OpencodeFormatterOverride {
  disabled?: boolean;
  command?: Array<string>;
  extensions?: Array<string>;
  env?: Record<string, string>;
}

export interface OpencodeFormatterHookOverride {
  disabled?: boolean;
}

export interface OpencodeFormatterOptions {
  enabled: boolean;
  timeoutMs: number;
  formatters: Record<string, OpencodeFormatterOverride>;
  hooks: Record<string, OpencodeFormatterHookOverride>;
}

export function parseOptions(raw: unknown): OpencodeFormatterOptions {
  const options = isJsonObject(raw) ? raw : {};

  return {
    enabled: options.enabled !== false,
    timeoutMs: parseNonNegativeNumber(options.timeout, DEFAULT_TIMEOUT_MS),
    formatters: parseFormatterOverrides(options.formatters),
    hooks: parseHookOverrides(options.hooks),
  };
}

function isStringArray(value: unknown): value is Array<string> {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

function isStringRecord(value: unknown): value is Record<string, string> {
  return isJsonObject(value) && Object.values(value).every((item) => typeof item === "string");
}

function parseFormatterOverride(value: Record<string, unknown>): OpencodeFormatterOverride {
  const override: OpencodeFormatterOverride = {};
  if (value.disabled === true) {
    override.disabled = true;
  }
  if (isStringArray(value.command) && value.command.length > 0) {
    override.command = value.command;
  }
  if (isStringArray(value.extensions)) {
    override.extensions = value.extensions;
  }
  if (isStringRecord(value.env)) {
    override.env = value.env;
  }

  return override;
}

function parseFormatterOverrides(value: unknown): Record<string, OpencodeFormatterOverride> {
  const overrides = new Map<string, OpencodeFormatterOverride>();
  for (const [formatterID, entry] of Object.entries(isJsonObject(value) ? value : {})) {
    if (isJsonObject(entry)) {
      overrides.set(formatterID, parseFormatterOverride(entry));
    }
  }
  return Object.fromEntries(overrides);
}

function parseHookOverrides(value: unknown): Record<string, OpencodeFormatterHookOverride> {
  const overrides = new Map<string, OpencodeFormatterHookOverride>();
  for (const [name, entry] of Object.entries(isJsonObject(value) ? value : {})) {
    if (isJsonObject(entry)) {
      overrides.set(name, { disabled: entry.disabled === true });
    }
  }
  return Object.fromEntries(overrides);
}

function parseNonNegativeNumber(value: unknown, fallback: number): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
    return fallback;
  }
  return value;
}
