import { spawn } from 'child_process';
import http from 'http';

console.log('Starting Express server for Fee Accounting test execution...');
const serverProcess = spawn('node', ['--env-file=server/.env', 'server/src/server.js'], {
  stdio: ['ignore', 'pipe', 'pipe'],
  shell: true,
});

serverProcess.stdout.on('data', (d) => process.stdout.write(`[SERVER]: ${d}`));
serverProcess.stderr.on('data', (d) => process.stderr.write(`[SERVER ERR]: ${d}`));

function waitForServer(port, maxRetries = 30) {
  return new Promise((resolve, reject) => {
    let retries = 0;
    const interval = setInterval(() => {
      const req = http.get(`http://127.0.0.1:${port}/api/v1/health`, (res) => {
        let body = '';
        res.on('data', d => body += d);
        res.on('end', () => {
          try {
            const json = JSON.parse(body);
            if (res.statusCode === 200 && json.data?.database?.status === 'connected') {
              clearInterval(interval);
              resolve();
            }
          } catch {
            // Wait for next retry
          }
        });
      });
      req.on('error', () => {
        retries++;
        if (retries >= maxRetries) {
          clearInterval(interval);
          reject(new Error('Server failed to start in time'));
        }
      });
    }, 1500);
  });
}

async function main() {
  try {
    await waitForServer(5000);
    console.log('Server is up and connected to DB on port 5000! Running test suite...');

    const testProcess = spawn('node', ['--env-file=server/.env', 'scripts/test-advanced-fee-accounting.js'], {
      stdio: 'inherit',
      shell: true,
    });

    testProcess.on('exit', (code) => {
      serverProcess.kill('SIGTERM');
      process.exit(code || 0);
    });
  } catch (err) {
    console.error('Failed to run test runner:', err);
    serverProcess.kill('SIGTERM');
    process.exit(1);
  }
}

main();
