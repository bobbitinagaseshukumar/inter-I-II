#!/usr/bin/env node
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { spawn } from 'child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Check possible locations of vite.js across hoisted monorepo and local setups
const possiblePaths = [
  path.join(__dirname, 'node_modules', 'vite', 'bin', 'vite.js'),
  path.join(__dirname, '..', 'node_modules', 'vite', 'bin', 'vite.js'),
  path.join(process.cwd(), 'node_modules', 'vite', 'bin', 'vite.js'),
  path.join(process.cwd(), 'client', 'node_modules', 'vite', 'bin', 'vite.js'),
];

let vitePath = possiblePaths.find((candidate) => fs.existsSync(candidate));

if (!vitePath) {
  try {
    const resolved = import.meta.resolve('vite/bin/vite.js');
    if (resolved.startsWith('file://')) {
      vitePath = fileURLToPath(resolved);
    }
  } catch {
    // ignore resolution error
  }
}

if (!vitePath) {
  console.error('Error: Could not locate vite binary in client/node_modules, root node_modules, or cwd.');
  process.exit(1);
}

const args = process.argv.slice(2);
const child = spawn(process.execPath, [vitePath, ...args], {
  stdio: 'inherit',
  cwd: __dirname,
  env: process.env,
});

child.on('exit', (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
  } else {
    process.exit(code ?? 0);
  }
});
