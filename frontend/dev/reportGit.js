import { writeFile, rename } from "node:fs/promises";
import { setTimeout as wait } from "node:timers/promises";
import { gitStatus } from "./gitStatus.js";

// Sdílený svazek obsahuje pouze výsledek kontroly. Web nemá přístup do .git.
while (true) {
  const git = await gitStatus("/repo");
  await writeFile("/version/status.tmp", JSON.stringify({ git, checked: Date.now() }));
  await rename("/version/status.tmp", "/version/status.json");
  await wait(10000);
}
