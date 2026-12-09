import { existsSync } from "node:fs";
import { mkdir, rm } from "node:fs/promises";
import path from "node:path";

import { E2E_DIRECTORY } from "../environment.ts";

interface InstallStep {
  label: string;
  requiredCommands: Array<string>;
  binaryName?: string;
  install: () => Promise<void>;
}

interface CommandOptions {
  workingDirectory?: string;
  environment?: Record<string, string>;
}

interface HashicorpRelease {
  builds: Array<{ os: string; arch: string; url: string }>;
}

const IS_UPDATE_REQUESTED = process.argv.includes("--update");

const BIN_DIRECTORY = path.join(E2E_DIRECTORY, "bin");
const CACHE_DIRECTORY = path.join(E2E_DIRECTORY, "cache");
const LEGACY_NODE_DIRECTORY = path.join(E2E_DIRECTORY, "legacy");
const VIRTUAL_ENVIRONMENT_DIRECTORY = path.join(E2E_DIRECTORY, "venv");

const CACHE_ENVIRONMENT = {
  npm_config_cache: path.join(CACHE_DIRECTORY, "npm"),
  UV_CACHE_DIR: path.join(CACHE_DIRECTORY, "uv"),
};

const RELEASE_PLATFORM = process.platform;
const RELEASE_ARCHITECTURE = process.arch === "arm64" ? "arm64" : "amd64";
const CLJFMT_RELEASE_ARCHITECTURE = process.arch === "arm64" ? "aarch64" : "amd64";

// The release asset names carry the version, so cljfmt is pinned.
const CLJFMT_VERSION = "0.16.6";
const CLJFMT_RELEASE_URL = `https://github.com/weavejester/cljfmt/releases/download/${CLJFMT_VERSION}/cljfmt-${CLJFMT_VERSION}-${RELEASE_PLATFORM}-${CLJFMT_RELEASE_ARCHITECTURE}.tar.gz`;
const TERRAFORM_RELEASE_LOOKUP_URL = "https://api.releases.hashicorp.com/v1/releases/terraform/latest";

const NODE_PACKAGE_VERSIONS = { oxfmt: "^0", prettier: "^3" };
const LEGACY_NODE_PACKAGE_VERSIONS = { prettier: "^2" };
const PYTHON_PACKAGES = ["ruff"];

const INSTALL_STEPS: Array<InstallStep> = [
  {
    label: "oxfmt and prettier",
    requiredCommands: ["npm"],
    install: () => installNodePackages(E2E_DIRECTORY, NODE_PACKAGE_VERSIONS),
  },
  {
    label: "prettier 2",
    requiredCommands: ["npm"],
    install: () => installNodePackages(LEGACY_NODE_DIRECTORY, LEGACY_NODE_PACKAGE_VERSIONS),
  },
  {
    label: "ruff",
    requiredCommands: ["uv"],
    install: installPythonPackages,
  },
  {
    label: "terraform",
    requiredCommands: ["unzip"],
    binaryName: "terraform",
    install: async () => installZipRelease(await findTerraformReleaseUrl(), "terraform"),
  },
  {
    label: "cljfmt",
    requiredCommands: ["tar"],
    binaryName: "cljfmt",
    install: () => installTarRelease(CLJFMT_RELEASE_URL, "cljfmt"),
  },
];

await mkdir(BIN_DIRECTORY, { recursive: true });
for (const step of INSTALL_STEPS) {
  await runInstallStep(step);
}
console.log("skip     gofmt (comes with Go)");
console.log("skip     rustfmt (install with `rustup component add rustfmt`)");

async function runInstallStep(step: InstallStep): Promise<void> {
  const missingCommands = step.requiredCommands.filter((command) => Bun.which(command) === null);
  if (missingCommands.length > 0) {
    console.log(`skip     ${step.label} (needs ${missingCommands.join(", ")})`);
    return;
  }
  if (step.binaryName && !IS_UPDATE_REQUESTED && existsSync(path.join(BIN_DIRECTORY, step.binaryName))) {
    console.log(`skip     ${step.label} (already installed, pass --update to reinstall)`);
    return;
  }

  try {
    await step.install();
    console.log(`ok       ${step.label}`);
  } catch (error) {
    console.log(`failed   ${step.label}: ${error instanceof Error ? error.message : String(error)}`);
  }
}

async function runCommand(command: Array<string>, options: CommandOptions = {}): Promise<void> {
  const subprocess = Bun.spawn(command, {
    cwd: options.workingDirectory,
    env: { ...process.env, ...CACHE_ENVIRONMENT, ...options.environment },
    stdout: "ignore",
  });
  if ((await subprocess.exited) !== 0) {
    throw new Error(`${command.join(" ")} failed`);
  }
}

async function installNodePackages(packageDirectory: string, packageVersions: Record<string, string>): Promise<void> {
  const packageJson = { private: true, dependencies: packageVersions };
  await mkdir(packageDirectory, { recursive: true });
  await Bun.write(path.join(packageDirectory, "package.json"), JSON.stringify(packageJson, null, 2));
  await runCommand(["npm", "install", "--no-audit", "--no-fund", "--loglevel=error"], {
    workingDirectory: packageDirectory,
  });
}

async function installPythonPackages(): Promise<void> {
  const pythonExecutable = path.join(VIRTUAL_ENVIRONMENT_DIRECTORY, "bin", "python");
  await runCommand(["uv", "venv", "--quiet", "--allow-existing", VIRTUAL_ENVIRONMENT_DIRECTORY]);
  await runCommand(["uv", "pip", "install", "--quiet", "--python", pythonExecutable, ...PYTHON_PACKAGES]);
}

async function findTerraformReleaseUrl(): Promise<string> {
  const response = await fetch(TERRAFORM_RELEASE_LOOKUP_URL);
  if (!response.ok) {
    throw new Error(`terraform release lookup returned ${response.status}`);
  }

  const latestRelease = (await response.json()) as HashicorpRelease;
  const platformBuild = latestRelease.builds.find(
    (build) => build.os === RELEASE_PLATFORM && build.arch === RELEASE_ARCHITECTURE,
  );
  if (!platformBuild) {
    throw new Error(`no terraform build for ${RELEASE_PLATFORM}/${RELEASE_ARCHITECTURE}`);
  }
  return platformBuild.url;
}

async function downloadRelease(releaseUrl: string, file: string): Promise<void> {
  const response = await fetch(releaseUrl);
  if (!response.ok) {
    throw new Error(`${releaseUrl} returned ${response.status}`);
  }
  await Bun.write(file, response);
}

async function installTarRelease(releaseUrl: string, binaryName: string): Promise<void> {
  const tarFile = path.join(BIN_DIRECTORY, `${binaryName}.tar.gz`);
  await downloadRelease(releaseUrl, tarFile);
  await runCommand(["tar", "-xzf", tarFile, "-C", BIN_DIRECTORY]);
  await rm(tarFile);
}

async function installZipRelease(releaseUrl: string, binaryName: string): Promise<void> {
  const zipFile = path.join(BIN_DIRECTORY, `${binaryName}.zip`);
  await downloadRelease(releaseUrl, zipFile);
  await runCommand(["unzip", "-o", "-q", zipFile, "-d", BIN_DIRECTORY]);
  await rm(zipFile);
}
