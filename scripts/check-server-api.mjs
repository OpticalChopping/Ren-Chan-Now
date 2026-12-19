import assert from 'node:assert/strict';

// Smoke test for the local launcher API. Start the launcher first:
//   npm run preview   (or StageLab.bat)
// Then run:
//   node scripts/check-server-api.mjs
const base = process.env.E2E_BASE_URL || 'http://127.0.0.1:4173';
const sessionRes = await fetch(`${base}/api/session`);
assert.equal(sessionRes.status, 200);
const session = await sessionRes.json();
assert.equal(session.app, 'renpy-stagelab');
assert.ok(session.token);
console.log('session:', { app: session.app, platform: session.platform, node: session.node, port: session.port, cwd: session.cwd });

const noAuth = await fetch(`${base}/api/server-logs`);
assert.equal(noAuth.status, 401);
const crossSite = await fetch(`${base}/api/terminal/exec`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', 'X-StageLab-Token': session.token, Origin: 'http://evil.example' },
  body: JSON.stringify({ command: 'node -v' }),
});
assert.equal(crossSite.status, 403);
console.log('auth / origin checks: ok');

const headers = { 'Content-Type': 'application/json', 'X-StageLab-Token': session.token };
const exec = async (command) => {
  const res = await fetch(`${base}/api/terminal/exec`, { method: 'POST', headers, body: JSON.stringify({ command }) });
  return { status: res.status, text: await res.text() };
};

const version = await exec('node -v');
assert.equal(version.status, 200);
assert.match(version.text, /"type":"stdout"/);
assert.match(version.text, /"type":"exit"/);
assert.match(version.text, /"code":0/);
console.log('exec node -v: ok ->', version.text.split('\n').filter(Boolean).map((l) => JSON.parse(l)).map((e) => e.type === 'stdout' ? e.data.trim() : e.type === 'exit' ? `exit ${e.code}` : '').join(' / '));

// concurrency + stop
const longRes = await fetch(`${base}/api/terminal/exec`, { method: 'POST', headers, body: JSON.stringify({ command: 'node -e "setTimeout(()=>{}, 8000)"' }) });
assert.equal(longRes.status, 200);
await new Promise((r) => setTimeout(r, 500));
const second = await exec('node -v');
assert.equal(second.status, 409);
const stopRes = await fetch(`${base}/api/terminal/stop`, { method: 'POST', headers, body: '{}' });
assert.equal(stopRes.status, 200);
const stopData = await stopRes.json();
assert.equal(stopData.stopped, true);
const longText = await longRes.text();
assert.match(longText, /"killed":true/);
console.log('concurrency guard (409) + stop: ok');

const serverLogs = await fetch(`${base}/api/server-logs`, { headers }).then((r) => r.json());
assert.ok(Array.isArray(serverLogs.entries) && serverLogs.entries.length > 0);
console.log('server logs:', serverLogs.entries.length, 'entries');
console.log('API CHECK PASSED');
