import { execFile } from "node:child_process";
import { promisify } from "node:util";

const run = promisify(execFile);

export async function gitStatus(cwd) {
  try {
    const { stdout } = await run(
      "git",
      [
        "--no-optional-locks",
        "-c",
        `safe.directory=${cwd}`,
        "status",
        "--porcelain=v2",
        "--branch",
        "--untracked-files=normal",
      ],
      { cwd, timeout: 8000, windowsHide: true },
    );
    const branch = stdout.match(/^# branch\.head (.+)$/m)?.[1];
    const commit = stdout.match(/^# branch\.oid ([a-f0-9]{7})/m)?.[1];
    return {
      branch: branch === "(detached)" ? "Bez větve" : branch,
      commit,
      dirty: /^[12u?] /m.test(stdout),
    };
  } catch {
    return null;
  }
}
