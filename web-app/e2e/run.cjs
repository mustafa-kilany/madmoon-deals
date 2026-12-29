// npm run e2e: the website's browser tests (Playwright) against their own backend and website, like
// frontend/.maestro/run-all.cjs (PLAN.md W2.3, PATTERNS.md §12).
//
//   npm run e2e                          every spec, on the built website
//   npm run e2e -- home                  specs whose file name matches "home"
//   npm run e2e -- --project=phone-ar    one of the four views
//   npm run e2e -- --dev                 on the development server instead of a build (the kit page, W2.8)
//
// It starts:
// * the API on port 4100, on its own database madmoon_web_e2e_test (emptied, migrated and seeded each run),
//   with fake payments, fake Sanad, the fixed email code 123456 and WEB_ORIGIN = the website below;
// * the website on port 5185 (built into build-e2e/, or the development server with --dev).
// It never touches the development database or the owner's ports 4000 (API) and 5175 (website).
//
// Several runs at once (tasks built side by side, each in its own git worktree) each need their own
// ports and database, set with:
//   E2E_API_PORT (default 4100), E2E_WEB_PORT (default 5185),
//   E2E_DB (default madmoon_web_e2e_test; must end in _test),
//   E2E_BACKEND_DIR (default ../backend: the backend whose code and .env the test API runs from).
const { spawn, execFileSync, execSync } = require('child_process');
const fs = require('fs');
const net = require('net');
const path = require('path');

const web = path.join(__dirname, '..');
const backend = process.env.E2E_BACKEND_DIR ? path.resolve(process.env.E2E_BACKEND_DIR) : path.join(web, '../backend');
const API_PORT = Number(process.env.E2E_API_PORT || 4100);
const WEB_PORT = Number(process.env.E2E_WEB_PORT || 5185);
const DB_NAME = process.env.E2E_DB || 'madmoon_web_e2e_test';
const API_URL = `http://localhost:${API_PORT}/v1`;
const WEB_URL = `http://localhost:${WEB_PORT}`;

// *_test: backend/scripts/empty-db.ts empties no other database.
if (!/^[a-z0-9_]+_test$/.test(DB_NAME)) {
  console.error(`E2E_DB must be a lower-case name ending in _test (got "${DB_NAME}").`);
  process.exit(1);
}

const args = process.argv.slice(2);
const dev = args.includes('--dev');
const playwrightArgs = args.filter(a => a !== '--dev');

const database = new URL(fs.readFileSync(path.join(backend, '.env'), 'utf8').match(/^DATABASE_URL="?([^"\r\n]+)"?/m)[1]);
database.pathname = `/${DB_NAME}`;

const apiEnv = {
  ...process.env,
  NODE_ENV: 'development',
  DATABASE_URL: database.toString(),
  PORT: String(API_PORT),
  WEB_ORIGIN: WEB_URL,
  RATE_LIMIT_MULTIPLIER: '20',
  ADMIN_2FA: 'off',
  PAYMENT_MODE: 'fake',
  SANAD_MODE: 'fake',
  GEOCODER: 'fake',
  OCR_MODE: 'fake',
  PUSH_MODE: 'off',
  MAIL_MODE: 'console',
  DEV_EMAIL_CODE: '123456',
  RFP_MIN_NOTICE_SECONDS: '5', // W10: business.spec.ts watches an RFP's deadline pass
  GOOGLE_CLIENT_IDS: '',
  LOG_LEVEL: 'warn',
};
const webEnv = { ...process.env, API_URL, VITE_API_URL: API_URL, WEB_BUILD_DIR: 'build-e2e', WEB_E2E: '1', VITE_E2E: '1', PORT: String(WEB_PORT) };

const portInUse = port =>
  new Promise(resolve => {
    const socket = net.connect(port, 'localhost');
    socket.once('connect', () => (socket.destroy(), resolve(true)));
    socket.once('error', () => resolve(false));
  });

// Commands are written out whole (no user input goes in them); `shell` finds npx on Windows.
const run = (cwd, env, command) => execSync(command.join(' '), { cwd, env, stdio: ['ignore', 'pipe', 'inherit'] });

const started = [];
const start = (cwd, env, command, log) => {
  const out = fs.openSync(path.join(__dirname, 'results', log), 'w');
  const child = spawn(command.join(' '), { cwd, env, shell: true, stdio: ['ignore', out, out] });
  started.push(child);
  return child;
};
const stopAll = () => {
  for (const child of started) {
    try {
      if (process.platform === 'win32') execFileSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
      else child.kill();
    } catch {
      // already gone
    }
  }
};

async function waitFor(url, what) {
  for (let i = 0; i < 240; i++) {
    if (await fetch(url).then(r => r.status < 500, () => false)) return;
    await new Promise(resolve => setTimeout(resolve, 500));
  }
  throw new Error(`${what} didn't start (${url}); see e2e/results/*.log`);
}

/**
 * The development server prepares the libraries the first time a browser asks for them, then reloads
 * the page; a test arriving first would see that as errors. Open both languages once beforehand.
 */
async function warmUp() {
  const { chromium } = require('@playwright/test');
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    for (const lang of ['ar', 'en']) {
      for (let attempt = 0; attempt < 5; attempt++) {
        await page.goto(`${WEB_URL}/${lang}`).catch(() => {});
        const started = await page.locator('html[data-hydrated="true"]').waitFor({ state: 'attached', timeout: 20_000 }).then(() => true, () => false);
        if (started) break;
      }
    }
  } finally {
    await browser.close();
  }
}

(async () => {
  for (const port of [API_PORT, WEB_PORT]) {
    if (await portInUse(port)) {
      console.error(`Port ${port} is in use: stop whatever runs there (an earlier test run?) and try again.`);
      process.exit(1);
    }
  }
  fs.mkdirSync(path.join(__dirname, 'results'), { recursive: true });

  console.log(`Preparing the test database ${DB_NAME} …`);
  run(backend, apiEnv, ['npx', 'prisma', 'migrate', 'deploy']);
  run(backend, apiEnv, ['npx', 'tsx', 'scripts/empty-db.ts']);
  run(backend, apiEnv, ['npx', 'tsx', 'scripts/seed.ts']);

  if (!dev) {
    console.log('Building the website for the tests (build-e2e/) …');
    run(web, webEnv, ['npx', 'react-router', 'build']);
  }

  let code;
  try {
    start(backend, apiEnv, ['npx', 'tsx', 'src/server.ts'], 'api.log');
    start(
      web,
      webEnv,
      dev ? ['npx', 'react-router', 'dev', '--port', String(WEB_PORT)] : ['npx', 'react-router-serve', './build-e2e/server/index.js'],
      'website.log',
    );
    await waitFor(`${API_URL}/health`, 'The API');
    await waitFor(`${WEB_URL}/ar`, 'The website');
    if (dev) await warmUp();
    console.log(`API ${API_URL} and website ${WEB_URL} (${dev ? 'development server' : 'built'}) are up.`);

    const tests = spawn(['npx', 'playwright', 'test', ...playwrightArgs].join(' '), {
      cwd: web,
      // E2E_DEV: the specs know whether they run on the development server (the kit page, W2.8) or a build.
      env: { ...process.env, E2E_BASE_URL: WEB_URL, E2E_API_URL: API_URL, E2E_DEV: dev ? '1' : '', E2E_RUN_ID: `${API_PORT}-${Date.now()}` },
      shell: true,
      stdio: 'inherit',
    });
    code = await new Promise(resolve => tests.on('exit', c => resolve(c ?? 1)));
  } finally {
    stopAll();
  }
  process.exit(code);
})().catch(error => {
  console.error(error.message ?? error);
  stopAll();
  process.exit(1);
});
