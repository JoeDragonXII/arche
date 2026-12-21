import { execFileSync } from "node:child_process";
for (const kind of ["react", "vanilla"]) {
  execFileSync(
    process.execPath,
    [
      process.env.npm_execpath!,
      "install",
      "--ignore-workspace",
      "--frozen-lockfile",
    ],
    { cwd: "examples/" + kind, stdio: "inherit" },
  );
}
