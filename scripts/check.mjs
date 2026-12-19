// Runs every quality gate at once and fails if any of them does.
import { spawn } from "node:child_process";

const gates = ["typecheck", "test", "test:e2e"];

const results = await Promise.all(
  gates.map(
    (gate) =>
      new Promise((resolve) => {
        const child = spawn(`npm run ${gate}`, { shell: true });
        let output = "";
        child.stdout.on("data", (chunk) => (output += chunk));
        child.stderr.on("data", (chunk) => (output += chunk));
        child.on("close", (code) => {
          console.log(`\n=== ${gate}: ${code === 0 ? "ok" : "FEHLER"} ===\n${output.trim()}`);
          resolve(code === 0);
        });
      })
  )
);

process.exit(results.every(Boolean) ? 0 : 1);
