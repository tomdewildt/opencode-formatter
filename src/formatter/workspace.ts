import { access, readdir, readFile } from "node:fs/promises";
import path from "node:path";

import { isJsonObject } from "../utils.ts";

const PACKAGE_JSON_DEPENDENCY_FIELDS = ["dependencies", "devDependencies"];

interface PackageJson {
  keys: ReadonlySet<string>;
  dependencyNames: ReadonlySet<string>;
}

export class FormatterWorkspaceFinder {
  readonly directory: string;

  constructor(directory: string) {
    this.directory = directory;
  }

  findMarkerDirectoryForFile(file: string, markers: ReadonlyArray<string>): Promise<string | undefined> {
    return this.findMatchingDirectory(path.dirname(file), (directory) => this.hasAnyMarkerFile(directory, markers));
  }

  async findMatchingDirectory(
    directory: string,
    isMatching: (directory: string) => Promise<boolean>,
  ): Promise<string | undefined> {
    let currentDirectory = directory;
    while (true) {
      if (await isMatching(currentDirectory)) {
        return currentDirectory;
      }

      const parent = path.dirname(currentDirectory);
      if (currentDirectory === this.directory || parent === currentDirectory) {
        return undefined;
      }
      currentDirectory = parent;
    }
  }

  async findWorkspaceDirectoryForFile(file: string, markers: ReadonlyArray<string>): Promise<string> {
    return (await this.findMarkerDirectoryForFile(file, markers)) ?? this.directory;
  }

  async hasAnyMarkerFile(directory: string, markers: ReadonlyArray<string>): Promise<boolean> {
    const results = await Promise.all(markers.map((marker) => this.hasMarkerFile(directory, marker)));
    return results.includes(true);
  }

  async hasMarkerFile(directory: string, marker: string): Promise<boolean> {
    if (!marker.includes("*")) {
      return this.#isFileAccessible(path.join(directory, marker));
    }

    const pattern = new Bun.Glob(marker);
    const entries = await readdir(directory).catch(() => []);
    return entries.some((entry) => pattern.match(entry));
  }

  async hasMarkerFileMatching(directory: string, marker: string, pattern: RegExp): Promise<boolean> {
    const content = await this.readFileText(path.join(directory, marker));
    return pattern.test(content ?? "");
  }

  async hasPackageJsonDependency(directory: string, name: string): Promise<boolean> {
    const packageJson = await this.#readPackageJson(directory);
    return packageJson?.dependencyNames.has(name) ?? false;
  }

  async hasPackageJsonKey(directory: string, key: string): Promise<boolean> {
    const packageJson = await this.#readPackageJson(directory);
    return packageJson?.keys.has(key) ?? false;
  }

  isFileInProjectDirectory(file: string): boolean {
    const relativePath = path.relative(this.directory, file);
    const isOutside = relativePath === ".." || relativePath.startsWith(`..${path.sep}`);
    return relativePath !== "" && !isOutside && !path.isAbsolute(relativePath);
  }

  readFileText(file: string): Promise<string | undefined> {
    return readFile(file, "utf8").catch(() => undefined);
  }

  #isFileAccessible(file: string): Promise<boolean> {
    return access(file).then(
      () => true,
      () => false,
    );
  }

  async #readPackageJson(directory: string): Promise<PackageJson | undefined> {
    const text = await this.readFileText(path.join(directory, "package.json"));
    let packageJson: unknown;
    try {
      packageJson = JSON.parse(text ?? "");
    } catch {
      // A missing or unparsable package.json declares nothing.
      return undefined;
    }
    if (!isJsonObject(packageJson)) {
      return undefined;
    }

    const dependencyNames = PACKAGE_JSON_DEPENDENCY_FIELDS.values()
      .map((field) => packageJson[field])
      .filter((dependencies) => isJsonObject(dependencies))
      .flatMap((dependencies) => Object.keys(dependencies));
    return { keys: new Set(Object.keys(packageJson)), dependencyNames: new Set(dependencyNames) };
  }
}
