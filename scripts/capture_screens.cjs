const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

function getJson(url) {
  return new Promise((resolve, reject) => {
    http.get(url, (res) => {
      let data = '';
      res.on('data', (c) => (data += c));
      res.on('end', () => {
        try {
          resolve(JSON.parse(data));
        } catch (e) {
          reject(e);
        }
      });
    }).on('error', reject);
  });
}

function sendCDP(ws, method, params = {}) {
  return new Promise((resolve, reject) => {
    const id = Math.floor(Math.random() * 100000);
    const handler = (event) => {
      try {
        const raw = typeof event.data === 'string' ? event.data : event.data.toString();
        const msg = JSON.parse(raw);
        if (msg.id === id) {
          ws.removeEventListener('message', handler);
          if (msg.error) reject(msg.error);
          else resolve(msg.result);
        }
      } catch (e) {
        console.error('CDP parse error:', e);
      }
    };
    ws.addEventListener('message', handler);
    ws.send(JSON.stringify({ id, method, params }));
  });
}

async function capture() {
  const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
  const userDataDir = path.join(__dirname, '..', 'chrome-cdp-profile');

  // Spawn Chrome with debugging port
  const chrome = spawn(chromePath, [
    '--headless=new',
    `--user-data-dir=${userDataDir}`,
    '--remote-debugging-port=9222',
    '--no-first-run',
    '--disable-gpu',
    'about:blank',
  ]);

  await new Promise((r) => setTimeout(r, 1500));

  try {
    const list = await getJson('http://127.0.0.1:9222/json/list');
    const target = list[0];
    if (!target) throw new Error('No targets found');

    const ws = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((r) => (ws.onopen = r));

    await sendCDP(ws, 'Page.enable');

    const pages = [
      { name: 'dashboard', url: 'http://127.0.0.1:5173/dashboard' },
      { name: 'analytics', url: 'http://127.0.0.1:5173/analytics' },
      { name: 'admin', url: 'http://127.0.0.1:5173/admin' },
      { name: 'login', url: 'http://127.0.0.1:5173/login' },
    ];

    for (const p of pages) {
      console.log(`Navigating to ${p.url}...`);
      await sendCDP(ws, 'Page.navigate', { url: p.url });
      await new Promise((r) => setTimeout(r, 1200));

      // 1. Desktop 1440x900
      await sendCDP(ws, 'Emulation.setDeviceMetricsOverride', {
        width: 1440,
        height: 900,
        deviceScaleFactor: 1,
        mobile: false,
      });
      await new Promise((r) => setTimeout(r, 300));
      const deskShot = await sendCDP(ws, 'Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(path.join(__dirname, '..', `desktop_1440_${p.name}.png`), Buffer.from(deskShot.data, 'base64'));
      console.log(`Saved desktop_1440_${p.name}.png`);

      // 2. Mobile 390x844
      await sendCDP(ws, 'Emulation.setDeviceMetricsOverride', {
        width: 390,
        height: 844,
        deviceScaleFactor: 1,
        mobile: true,
      });
      await new Promise((r) => setTimeout(r, 300));
      const mobShot = await sendCDP(ws, 'Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(path.join(__dirname, '..', `mobile_390_${p.name}.png`), Buffer.from(mobShot.data, 'base64'));
      console.log(`Saved mobile_390_${p.name}.png`);
    }

    ws.close();
  } finally {
    chrome.kill();
  }
}

capture().catch((e) => {
  console.error('Capture error:', e);
  process.exit(1);
});
