await Bun.build({
  entrypoints: ["src/server.ts"],
  outdir: "dist",
  target: "bun",
  format: "esm",
  packages: "external",
});

export {};
