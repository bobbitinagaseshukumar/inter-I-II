#!/usr/bin/env node
import { spawn } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

const isProduction =
  process.env.NODE_ENV === 'production' ||
  process.env.RENDER === 'true' ||
  Boolean(process.env.RENDER_SERVICE_ID) ||
  Boolean(process.env.PORT && !process.env.VITE_DEV_PORT);

if (isProduction) {
  console.log('====================================================');
  console.log('  Render / Production Cloud Environment Detected   ');
  console.log('  Launching Apex College Management Server...      ');
  console.log('====================================================');

  const serverProcess = spawn(
    process.execPath,
    [path.join(rootDir, 'server', 'src', 'server.js')],
    {
      stdio: 'inherit',
      cwd: path.join(rootDir, 'server'),
      env: process.env,
    }
  );

  serverProcess.on('exit', (code, signal) => {
    if (signal) process.kill(process.pid, signal);
    else process.exit(code ?? 0);
  });
} else {
  // Local development monorepo runner
  const child = spawn(
    'npx',
    [
      'concurrently',
      '-n',
      'SERVER,CLIENT',
      '-c',
      'blue,green',
      'npm run dev:server',
      'npm run dev:client',
    ],
    {
      stdio: 'inherit',
      shell: true,
      cwd: rootDir,
      env: process.env,
    }
  );

  child.on('exit', (code, signal) => {
    if (signal) process.kill(process.pid, signal);
    else process.exit(code ?? 0);
  });
}
