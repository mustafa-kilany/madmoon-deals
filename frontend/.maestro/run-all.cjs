// npm run e2e:backend: every Maestro flow against a fresh backend (its own madmoon_e2e_test database, re-seeded), with
// the auction's end between its two parts. Needs the emulator, Metro and nothing else on the port.
//   node .maestro/run-all.cjs                 all flows
//   node .maestro/run-all.cjs 08-bank-account-and-data
//   node .maestro/run-all.cjs OLD_APP 13-update-required   (OLD_APP: restart the backend with MIN_APP_BUILD above the app's)
// Port 4000 is what debug builds call, so stop any other backend first.

const { spawn, spawnSync, execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const front = path.join(__dirname, '..');
const backend = path.join(front, '../backend');
const url = new URL(fs.readFileSync(path.join(backend, '.env'), 'utf8').match(/^DATABASE_URL="?([^"\r\n]+)"?/m)[1]);
url.pathname = '/madmoon_e2e_test';
const PORT = process.env.E2E_PORT ?? '4000';
const env = {
  ...process.env,
  NODE_ENV: 'development',
  DATABASE_URL: url.toString(),
  PORT,
  RATE_LIMIT_MULTIPLIER: '20',
  ADMIN_2FA: 'off',
  PAYMENT_MODE: 'fake',
  SANAD_MODE: 'fake',
  GEOCODER: 'fake',
  OCR_MODE: 'fake',
  PUSH_MODE: 'off',
  MAIL_MODE: 'console',
  DEV_EMAIL_CODE: '123456',
  GOOGLE_CLIENT_IDS: '',
  LOG_LEVEL: process.env.SERVER_LOG ? 'info' : 'warn',
};
const inBackend = args => execFileSync('npx', args, { cwd: backend, env, shell: true, stdio: ['ignore', 'pipe', 'inherit'] }).toString();
inBackend(['prisma', 'migrate', 'deploy']);
inBackend(['tsx', 'scripts/empty-db.ts']);
inBackend(['tsx', 'scripts/seed.ts']);

const serverLog = process.env.SERVER_LOG ? fs.openSync(process.env.SERVER_LOG, 'a') : 'ignore';
let server = spawn('npx', ['tsx', 'src/server.ts'], { cwd: backend, env, shell: true, stdio: ['ignore', serverLog, serverLog] });
const stop = () => {
  try {
    if (process.platform === 'win32') execFileSync('taskkill', ['/PID', String(server.pid), '/T', '/F'], { stdio: 'ignore' });
    else execFileSync("pkill", ["-f", "src/server.ts"]);
  } catch {
    /* already gone */
  }
};

const FLOWS = ['01-browse-as-guest', '02-buy-and-deliver', '03-sell-an-item', '04-cancel-problems-support', '05-offer-counter-chat', '06-auction-bid', 'END', '07-auction-win-pay', '08-bank-account-and-data', '09-live-chat-unread', '10-late-bid-open', 'SOON', '11-late-bid-extends', '12-notification-inbox', '14-saved-location', 'OLD_APP', '13-update-required'];
const flows = process.argv.length > 2 ? process.argv.slice(2) : FLOWS;
const maestroPath = `${process.env.PATH}${path.delimiter}${path.join(os.homedir(), 'maestro/bin')}`;

const healthy = async () => {
  for (let i = 0; i < 120; i++) {
    if (await fetch(`http://localhost:${PORT}/v1/health`).then(r => r.ok, () => false)) return;
    await new Promise(resolve => setTimeout(resolve, 500));
  }
};

(async () => {
  await healthy();
  const results = [];
  for (const flow of flows) {
    if (flow === 'OLD_APP') {
      // 13: the app's build (config.ts appBuild) is now below the minimum.
      stop();
      while (await fetch(`http://localhost:${PORT}/v1/health`).then(() => true, () => false)) await new Promise(resolve => setTimeout(resolve, 300));
      server = spawn('npx', ['tsx', 'src/server.ts'], { cwd: backend, env: { ...env, MIN_APP_BUILD: '999999' }, shell: true, stdio: 'ignore' });
      await healthy();
      console.log('backend restarted with MIN_APP_BUILD=999999');
      continue;
    }
    if (flow === 'SOON') {
      console.log(inBackend(['tsx', 'scripts/e2e-end-auction.ts', 'auction-hobbies', process.env.SOON_SECONDS ?? '44']).trim().split('\n').pop());
      continue;
    }
    if (flow === 'END') {
      console.log(inBackend(['tsx', 'scripts/e2e-end-auction.ts', 'auction-fashion']).trim().split('\n').pop());
      continue;
    }
    const started = Date.now();
    const run = () => spawnSync('maestro', ['test', '-e', `API=http://localhost:${PORT}`, `${process.env.MAESTRO_DIR ?? ".maestro"}/${flow}.yaml`], { cwd: front, shell: true, encoding: 'utf8', env: { ...process.env, PATH: maestroPath }, maxBuffer: 64 * 1024 * 1024 });
    let r = run();
    // The test tool itself can die on GitHub's Mac, without a failed step. Only then: once more, and it says so.
    if (process.env.SERVER_LOG && r.status !== 0 && !/FAILED|Assertion is/.test(r.stdout + r.stderr)) {
      console.log(`the test tool stopped during ${flow}, once more: ${(r.stdout + r.stderr).trim().split('\n').slice(-3).join(' | ').slice(0, 300)}`);
      r = run();
    }
    results.push(r.status === 0);
    console.log(`${r.status === 0 ? 'PASS' : 'FAIL'}  ${flow}  ${Math.round((Date.now() - started) / 1000)} s`);
    if (r.status !== 0) console.log((r.stdout + r.stderr).split('\n').filter(line => /FAILED|Assertion is|Error:|\.maestro.tests/.test(line)).slice(0, 8).join('\n'));
  }
  stop();
  const failed = results.filter(ok => !ok).length;
  console.log(`${results.length - failed} of ${results.length} flows passed.`);
  process.exit(failed ? 1 : 0);
})();
