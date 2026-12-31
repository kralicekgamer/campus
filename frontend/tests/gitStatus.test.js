import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { gitStatus } from "../dev/gitStatus.js";

test("Status z Gitu zahrnuje nové, připravené i nepřipravené soubory a respektuje .gitignore", async (t) => {
  const cwd = mkdtempSync(join(tmpdir(), "campus-status-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const git = (...args) => execFileSync("git", args, { cwd, encoding: "utf8" }).trim();
  assert.equal(await gitStatus(cwd), null);
  git("init", "-q", "-b", "vyvoj");
  writeFileSync(join(cwd, ".gitignore"), "lokalni\n");
  writeFileSync(join(cwd, "lokalni"), "test");
  git("add", ".gitignore");
  git(
    "-c",
    "user.name=Test",
    "-c",
    "user.email=test@example.invalid",
    "commit",
    "--no-gpg-sign",
    "-qm",
    "Start",
  );
  const clean = { branch: "vyvoj", commit: git("rev-parse", "HEAD").slice(0, 7), dirty: false };
  assert.deepEqual(await gitStatus(cwd), clean);
  writeFileSync(join(cwd, "novy"), "test");
  assert.deepEqual(await gitStatus(cwd), { ...clean, dirty: true });
  git("add", "novy");
  assert.deepEqual(await gitStatus(cwd), { ...clean, dirty: true });
  git("restore", "--staged", "novy");
  rmSync(join(cwd, "novy"));
  assert.deepEqual(await gitStatus(cwd), clean);
  writeFileSync(join(cwd, ".gitignore"), "lokalni\ndalsi\n");
  assert.deepEqual(await gitStatus(cwd), { ...clean, dirty: true });
});
