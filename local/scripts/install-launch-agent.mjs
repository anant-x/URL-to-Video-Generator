import { execFile } from "node:child_process";
import { access, mkdir, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);
const label = "com.url-to-video-generator.server";
const projectDir = process.cwd();
const codexRuntimeDir = path.join(os.homedir(), ".cache", "codex-runtimes", "codex-primary-runtime", "dependencies");
const bundledNodePath = path.join(codexRuntimeDir, "node", "bin", "node");
const fallbackBinPath = path.join(codexRuntimeDir, "bin", "fallback");
const nodePath = await pickNodePath();
const nodeBinPath = path.dirname(nodePath);
const plistPath = path.join(os.homedir(), "Library", "LaunchAgents", `${label}.plist`);
const logDir = path.join(projectDir, ".server-logs");
const uid = process.getuid?.();

if (typeof uid !== "number") {
  throw new Error("Could not determine user id for launchctl.");
}

const plist = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key>
  <string>${label}</string>
  <key>WorkingDirectory</key>
  <string>${projectDir}</string>
  <key>ProgramArguments</key>
  <array>
    <string>${nodePath}</string>
    <string>${path.join(projectDir, "scripts", "dev-server.mjs")}</string>
  </array>
  <key>EnvironmentVariables</key>
  <dict>
    <key>APP_HOST</key>
    <string>127.0.0.1</string>
    <key>APP_PORT</key>
    <string>3100</string>
    <key>NEXT_TELEMETRY_DISABLED</key>
    <string>1</string>
    <key>PATH</key>
    <string>${nodeBinPath}:${fallbackBinPath}:/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin</string>
  </dict>
  <key>RunAtLoad</key>
  <true/>
  <key>KeepAlive</key>
  <true/>
  <key>StandardOutPath</key>
  <string>${path.join(logDir, "server.out.log")}</string>
  <key>StandardErrorPath</key>
  <string>${path.join(logDir, "server.err.log")}</string>
</dict>
</plist>
`;

await mkdir(path.dirname(plistPath), { recursive: true });
await mkdir(logDir, { recursive: true });
await writeFile(plistPath, plist, "utf8");

await execFileAsync("/bin/launchctl", ["bootout", `gui/${uid}`, plistPath]).catch(() => {});
await execFileAsync("/bin/launchctl", ["bootstrap", `gui/${uid}`, plistPath]);
await execFileAsync("/bin/launchctl", ["enable", `gui/${uid}/${label}`]);
await execFileAsync("/bin/launchctl", ["kickstart", "-k", `gui/${uid}/${label}`]);

console.log(`Installed ${label}`);
console.log(`LaunchAgent: ${plistPath}`);
console.log("App URL: http://127.0.0.1:3100");

async function pickNodePath() {
  if (process.env.SERVER_NODE_PATH) {
    return process.env.SERVER_NODE_PATH;
  }

  try {
    await access(bundledNodePath);
    return bundledNodePath;
  } catch {
    return process.execPath;
  }
}
