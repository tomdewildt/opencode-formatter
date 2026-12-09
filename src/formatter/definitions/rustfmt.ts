import path from "node:path";

import { isJsonObject } from "../../utils.ts";
import type { FormatterDefinition } from "../types.ts";
import type { FormatterWorkspaceFinder } from "../workspace.ts";

const RUSTFMT_EXTENSIONS = [".rs"];
const RUSTFMT_WORKSPACE_FILES = ["Cargo.toml"];
const RUSTFMT_CONFIG_FILES = ["rustfmt.toml", ".rustfmt.toml"];
// Matches an 'edition = ...' line in rustfmt.toml.
const RUSTFMT_CONFIG_EDITION = /^\s*edition\s*=/m;
// Cargo's default when a package sets no edition.
const RUSTFMT_DEFAULT_EDITION = "2015";
// Matches the '[workspace]' table header in Cargo.toml (not '[workspace.package]').
const RUSTFMT_CARGO_WORKSPACE_SECTION = /^\s*\[workspace\]/m;

type TomlValue = string | boolean | undefined;

interface CargoToml {
  packageEdition: string | undefined;
  isPackageEditionInherited: boolean;
  workspaceEdition: string | undefined;
}

export const rustfmt: FormatterDefinition = {
  id: "rustfmt",
  extensions: RUSTFMT_EXTENSIONS,
  findWorkspaceDirectory: (file, workspaceFinder) =>
    workspaceFinder.findWorkspaceDirectoryForFile(file, RUSTFMT_WORKSPACE_FILES),
  // Without --edition rustfmt assumes 2015 and fails on newer syntax such as 'async fn'. A rustfmt.toml that sets the
  // edition itself wins, so the flag is left out then.
  async findCommand(_file, directory, binaryFinder, workspaceFinder) {
    const isEditionConfigured = await isEditionInRustfmtConfig(directory, workspaceFinder);
    const editionArgs = isEditionConfigured ? [] : ["--edition", await findCargoEdition(directory, workspaceFinder)];
    return binaryFinder.findCommand("rustfmt", directory, [...editionArgs, "--emit", "stdout"]);
  },
};

// rustfmt reads only the nearest config file, so only that one can set the edition.
async function isEditionInRustfmtConfig(
  directory: string,
  workspaceFinder: FormatterWorkspaceFinder,
): Promise<boolean> {
  const configDirectory = await workspaceFinder.findMatchingDirectory(directory, (candidate) =>
    workspaceFinder.hasAnyMarkerFile(candidate, RUSTFMT_CONFIG_FILES),
  );
  if (!configDirectory) {
    return false;
  }

  const editionResults = await Promise.all(
    RUSTFMT_CONFIG_FILES.map((file) =>
      workspaceFinder.hasMarkerFileMatching(configDirectory, file, RUSTFMT_CONFIG_EDITION),
    ),
  );
  return editionResults.includes(true);
}

async function findCargoEdition(directory: string, workspaceFinder: FormatterWorkspaceFinder): Promise<string> {
  const cargoToml = await readCargoToml(directory, workspaceFinder);
  if (!cargoToml.isPackageEditionInherited) {
    return cargoToml.packageEdition ?? RUSTFMT_DEFAULT_EDITION;
  }

  const workspaceDirectory = await workspaceFinder.findMatchingDirectory(directory, (candidate) =>
    workspaceFinder.hasMarkerFileMatching(candidate, "Cargo.toml", RUSTFMT_CARGO_WORKSPACE_SECTION),
  );
  if (!workspaceDirectory) {
    return RUSTFMT_DEFAULT_EDITION;
  }
  const workspaceToml = await readCargoToml(workspaceDirectory, workspaceFinder);
  return workspaceToml.workspaceEdition ?? RUSTFMT_DEFAULT_EDITION;
}

async function readCargoToml(directory: string, workspaceFinder: FormatterWorkspaceFinder): Promise<CargoToml> {
  const text = await workspaceFinder.readFileText(path.join(directory, "Cargo.toml"));
  let toml: unknown;
  try {
    toml = Bun.TOML.parse(text ?? "");
  } catch {
    // An unparsable Cargo.toml sets no edition.
    toml = undefined;
  }

  const packageEdition = findTomlValue(toml, ["package", "edition"]);
  const workspaceEdition = findTomlValue(toml, ["workspace", "package", "edition"]);
  return {
    packageEdition: typeof packageEdition === "string" ? packageEdition : undefined,
    isPackageEditionInherited: findTomlValue(toml, ["package", "edition", "workspace"]) === true,
    workspaceEdition: typeof workspaceEdition === "string" ? workspaceEdition : undefined,
  };
}

function findTomlValue(toml: unknown, keys: ReadonlyArray<string>): TomlValue {
  let value = toml;
  for (const key of keys) {
    value = isJsonObject(value) ? value[key] : undefined;
  }
  return typeof value === "string" || typeof value === "boolean" ? value : undefined;
}
