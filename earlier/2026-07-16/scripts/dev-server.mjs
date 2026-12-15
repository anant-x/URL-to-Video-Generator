import { spawn } from "node:child_process";
import { access } from "node:fs/promises";
import net from "node:net";
import path from "node:path";

const preferredPort = Number.parseInt(process.env.APP_PORT ?? "3100", 10);
const hostname = process.env.APP_HOST ?? "127.0.0.1";
const nextBin = path.join(process.cwd(), "node_modules", "next", "dist", "bin", "next");
const distDir = process.env.NEXT_DIST_DIR ?? ".next-build";

let child = null;
let stopping = false;

async function findOpenPort(startPort) {
  for (let port = startPort; port < startPort + 20; port += 1) {
    if (await isPortOpen(port)) {
      return port;
    }
  }

  throw new Error(`No open port found from ${startPort} to ${startPort + 19}.`);
}

function isPortOpen(port) {
  return new Promise((resolve) => {
    const server = net.createServer();

    server.once("error", () => resolve(false));
    server.once("listening", () => {
      server.close(() => resolve(true));
    });
    server.listen(port, hostname);
  });
}

async function start() {
  await ensureBuild();

  const port = await findOpenPort(preferredPort);

  console.log(`Starting URL-to-Video Generator on http://${hostname}:${port}`);
  console.log(`Serving production build from: ${distDir}`);

  child = spawn(
    process.execPath,
    [nextBin, "start", "--hostname", hostname, "--port", String(port)],
    {
      env: {
        ...process.env,
        NEXT_DIST_DIR: distDir,
        PATH: `/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:${process.env.PATH ?? ""}`
      },
      stdio: "inherit"
    }
  );

  child.on("exit", (code, signal) => {
    child = null;

    if (stopping) {
      process.exit(0);
    }

    console.log(`Next dev exited (${signal ?? code}). Restarting in 1500ms...`);
    setTimeout(() => {
      start().catch((error) => {
        console.error(error);
        process.exit(1);
      });
    }, 1500);
  });
}

async function ensureBuild() {
  try {
    await access(path.join(process.cwd(), distDir, "BUILD_ID"));
    return;
  } catch {
    // Build below.
  }

  console.log(`No ${distDir} production build found. Building first...`);

  await new Promise((resolve, reject) => {
    const build = spawn(process.execPath, [nextBin, "build"], {
      env: {
        ...process.env,
        NEXT_DIST_DIR: distDir,
        PATH: `/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:${process.env.PATH ?? ""}`
      },
      stdio: "inherit"
    });

    build.on("error", reject);
    build.on("close", (code) => {
      if (code === 0) {
        resolve(undefined);
        return;
      }

      reject(new Error(`next build exited with code ${code}`));
    });
  });
}

function stop() {
  stopping = true;

  if (child) {
    child.kill("SIGINT");
    return;
  }

  process.exit(0);
}

process.on("SIGINT", stop);
process.on("SIGTERM", stop);

start().catch((error) => {
  console.error(error);
  process.exit(1);
});
