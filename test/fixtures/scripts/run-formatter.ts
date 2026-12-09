/**
 * - `uppercase`: writes stdin back in upper case
 * - `fail`: writes two lines to stderr and exits with code 2
 * - `silent-fail`: exits with code 3 without output
 * - `hang`: never exits, so it has to be killed
 * - `cwd`: writes its working directory
 * - `env`: writes the FAKE_VALUE environment variable
 */
export type FakeMode = "uppercase" | "fail" | "silent-fail" | "hang" | "cwd" | "env";

const mode = (process.env.FAKE_MODE ?? "uppercase") as FakeMode;
const input = await new Response(Bun.stdin.stream()).text();

if (mode === "uppercase") {
  process.stdout.write(input.toUpperCase());
}
if (mode === "fail") {
  process.stderr.write("\nsyntax error at 1:1\nunexpected token\n");
  process.exit(2);
}
if (mode === "silent-fail") {
  process.exit(3);
}
if (mode === "hang") {
  setInterval(() => undefined, 1000);
}
if (mode === "cwd") {
  process.stdout.write(process.cwd());
}
if (mode === "env") {
  process.stdout.write(process.env.FAKE_VALUE ?? "");
}
