import { execFile } from "node:child_process";
import { rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);
const label = "com.url-to-video-generator.server";
const plistPath = path.join(os.homedir(), "Library", "LaunchAgents", `${label}.plist`);
const uid = process.getuid?.();

if (typeof uid !== "number") {
  throw new Error("Could not determine user id for launchctl.");
}

await execFileAsync("/bin/launchctl", ["bootout", `gui/${uid}`, plistPath]).catch(() => {});
await rm(plistPath, { force: true });

console.log(`Uninstalled ${label}`);
