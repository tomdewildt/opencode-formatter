import type { FormatResult, FormatterCommand } from "./types.ts";

export class FormatterRunner {
  readonly #environment: Readonly<Record<string, string | undefined>>;

  constructor(environment: Readonly<Record<string, string | undefined>>) {
    this.#environment = environment;
  }

  async sendText(command: FormatterCommand, text: string, directory: string, timeoutMs: number): Promise<FormatResult> {
    let subprocess: Bun.Subprocess<Blob, "pipe", "pipe">;
    try {
      subprocess = Bun.spawn(command.command, {
        cwd: directory,
        env: { ...this.#environment, ...command.env },
        stdin: new Blob([text]),
        stdout: "pipe",
        stderr: "pipe",
      });
    } catch (error) {
      return { status: "failed", reason: error instanceof Error ? error.message : String(error) };
    }

    let isTimedOut = false;
    const timer = setTimeout(() => {
      isTimedOut = true;
      subprocess.kill("SIGKILL");
    }, timeoutMs);
    const [stdout, stderr, exitCode] = await Promise.all([
      new Response(subprocess.stdout).text(),
      new Response(subprocess.stderr).text(),
      subprocess.exited,
    ]);
    clearTimeout(timer);

    if (isTimedOut) {
      return { status: "failed", reason: `timed out after ${timeoutMs / 1000} s` };
    }
    if (exitCode !== 0) {
      return {
        status: "failed",
        reason: this.#findFirstLine(stderr) ?? this.#findFirstLine(stdout) ?? `exited with code ${exitCode}`,
      };
    }
    return { status: "ok", text: stdout };
  }

  #findFirstLine(output: string): string | undefined {
    return output
      .split("\n")
      .map((line) => line.trim())
      .find((line) => line !== "");
  }
}
