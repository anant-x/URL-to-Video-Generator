import { spawn } from "node:child_process";
import http from "node:http";
import net from "node:net";
import path from "node:path";

const preferredPort = Number.parseInt(process.env.APP_PORT ?? "3100", 10);
const hostname = process.env.APP_HOST ?? "127.0.0.1";
const nextBin = path.join(process.cwd(), "node_modules", "next", "dist", "bin", "next");
const fallbackPath = "/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin";
const pathEnv = process.env.PATH ? `${process.env.PATH}:${fallbackPath}` : fallbackPath;

let child = null;
let stopping = false;
let watchingExistingServer = false;

function isPortAvailable(port) {
  return new Promise((resolve) => {
    const server = net.createServer();

    server.once("error", () => resolve(false));
    server.once("listening", () => {
      server.close(() => resolve(true));
    });
    server.listen(port, hostname);
  });
}

function isHttpReachable(port) {
  return new Promise((resolve) => {
    const req = http.get({ hostname, port, path: "/", timeout: 2000 }, (res) => {
      res.resume();
      resolve(true);
    });

    req.once("timeout", () => {
      req.destroy();
      resolve(false);
    });
    req.once("error", () => resolve(false));
  });
}

async function start() {
  if (!(await isPortAvailable(preferredPort))) {
    await watchExistingServer();
    return;
  }

  console.log(`Starting URL-to-Video Generator on http://${hostname}:${preferredPort}`);

  child = spawn(
    process.execPath,
    [nextBin, "dev", "--hostname", hostname, "--port", String(preferredPort)],
    {
      env: {
        ...process.env,
        NEXT_TELEMETRY_DISABLED: "1",
        PATH: pathEnv
      },
      stdio: "inherit"
    }
  );

  child.on("exit", (code, signal) => {
    child = null;

    if (stopping) {
      process.exit(0);
    }

    console.log(`Next server exited (${signal ?? code}). Restarting in 1500ms...`);
    setTimeout(() => {
      start().catch((error) => {
        console.error(error);
        process.exit(1);
      });
    }, 1500);
  });
}

async function watchExistingServer() {
  if (watchingExistingServer) {
    return;
  }

  watchingExistingServer = true;

  if (await isHttpReachable(preferredPort)) {
    console.log(`Port ${preferredPort} is already serving HTTP. Keeping watcher alive.`);
  } else {
    console.warn(`Port ${preferredPort} is in use but did not answer HTTP. Waiting for it to clear.`);
  }

  const interval = setInterval(async () => {
    if (!(await isPortAvailable(preferredPort))) {
      return;
    }

    clearInterval(interval);
    watchingExistingServer = false;

    start().catch((error) => {
      console.error(error);
      process.exit(1);
    });
  }, 5000);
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
