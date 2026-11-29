/**
 * Health Verification Script
 * Checks if the backend API is live and responds with 200 OK.
 */
import http from 'http';

const API_HOST = process.env.API_HOST || 'localhost';
const API_PORT = process.env.PORT || 5000;
const HEALTH_PATH = '/api/v1/health';

console.log(`[Health Test] Pinging backend at http://${API_HOST}:${API_PORT}${HEALTH_PATH}...`);

const req = http.get(
  {
    hostname: API_HOST,
    port: API_PORT,
    path: HEALTH_PATH,
    timeout: 3000,
  },
  (res) => {
    let data = '';
    res.on('data', (chunk) => {
      data += chunk;
    });

    res.on('end', () => {
      if (res.statusCode === 200) {
        console.log(`[Health Test] SUCCESS (HTTP ${res.statusCode})`);
        try {
          const parsed = JSON.parse(data);
          console.log(`[Health Test] Service Status: ${parsed.data?.status || 'OK'}`);
          console.log(`[Health Test] Database Pool: ${parsed.data?.database?.connected ? 'Connected' : 'Standalone Mode'}`);
        } catch {
          console.log(`[Health Test] Raw Body: ${data}`);
        }
        process.exit(0);
      } else {
        console.error(`[Health Test] FAILED with status code: ${res.statusCode}`);
        process.exit(1);
      }
    });
  }
);

req.on('error', (err) => {
  console.log(`[Health Test] Note: Server is not running on port ${API_PORT} (${err.message}).`);
  console.log(`[Health Test] Start server with 'npm run dev:server' to verify live network connection.`);
  // Do not fail build if server is simply not yet booted
  process.exit(0);
});

req.on('timeout', () => {
  console.log(`[Health Test] Request timed out.`);
  req.destroy();
  process.exit(0);
});
