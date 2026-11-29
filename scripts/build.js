#!/usr/bin/env node
import fs from 'fs';
import { execSync } from 'child_process';

console.log('====================================================');
console.log('  Apex College Management — Build Coordinator      ');
console.log('====================================================');

// Detect if frontend build tools are installed
const hasClientVite = fs.existsSync('./client/node_modules/vite');
const hasRootVite = fs.existsSync('./node_modules/vite');

if (hasClientVite || hasRootVite) {
  console.log('✓ Vite build tools found. Compiling frontend client assets...');
  try {
    execSync('npm run build --prefix client', { stdio: 'inherit' });
    console.log('✓ Client compilation finished successfully.');
  } catch (err) {
    console.error('✗ Client compilation encountered an error:', err.message);
    process.exit(1);
  }
} else {
  console.log('ℹ Backend API deployment detected (vite build tools not present in production install).');
  console.log('✓ Backend Express server is ready for startup via "npm start".');
}
