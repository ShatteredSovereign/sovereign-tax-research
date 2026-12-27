#!/usr/bin/env node
/**
 * Executable CLI wrapper for sovereign-tax-research (str).
 */
import { runCli } from './main.ts';

try {
  const exitCode = await runCli(process.argv.slice(2), {
    stdout: (t) => { process.stdout.write(t); },
    stderr: (t) => { process.stderr.write(t); },
    isStderrTty: process.stderr.isTTY ? true : false,
    env: process.env,
  });
  process.exitCode = exitCode;
} catch (err) {
  process.stderr.write(`Error: ${err instanceof Error ? err.message : String(err)}\n`);
  process.exitCode = 1;
}
