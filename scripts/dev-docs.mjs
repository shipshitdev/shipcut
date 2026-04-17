import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { spawn } from 'node:child_process';

const DOCS_DIR = process.cwd();
const ROOT_DIR = path.resolve(DOCS_DIR, '../..');
const DEFAULT_PORT = 3101;
const MAX_PORT = 3199;

function resolveNextBinary() {
  const candidates = [
    path.join(DOCS_DIR, 'node_modules', '.bin', 'next'),
    path.join(ROOT_DIR, 'node_modules', '.bin', 'next'),
  ];

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }

  throw new Error('Unable to locate the local next binary.');
}

function isPortAvailable(port) {
  return new Promise((resolve, reject) => {
    const server = net.createServer();

    server.once('error', (error) => {
      if (error.code === 'EADDRINUSE') {
        resolve(false);
        return;
      }
      reject(error);
    });

    server.once('listening', () => {
      server.close(() => resolve(true));
    });

    server.listen(port, '::');
  });
}

async function findAvailablePort(startPort) {
  for (let port = startPort; port <= MAX_PORT; port += 1) {
    if (await isPortAvailable(port)) return port;
  }

  throw new Error(`No free port found between ${startPort} and ${MAX_PORT}.`);
}

async function main() {
  const explicitPort = process.env.PORT;
  const port = explicitPort ? Number(explicitPort) : await findAvailablePort(DEFAULT_PORT);

  if (!Number.isInteger(port) || port <= 0) {
    throw new Error(`Invalid PORT value: ${explicitPort}`);
  }

  if (!explicitPort && port !== DEFAULT_PORT) {
    console.log(`Port ${DEFAULT_PORT} is busy, starting docs on ${port} instead.`);
  }

  const nextBinary = resolveNextBinary();
  const child = spawn(nextBinary, ['dev', '-p', String(port)], {
    cwd: DOCS_DIR,
    stdio: 'inherit',
    env: { ...process.env, PORT: String(port) },
  });

  child.on('exit', (code, signal) => {
    if (signal) {
      process.kill(process.pid, signal);
      return;
    }
    process.exit(code ?? 0);
  });
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
