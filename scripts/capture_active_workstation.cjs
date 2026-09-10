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

async function run() {
  const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
  const userDataDir = path.join(__dirname, '..', 'chrome-cdp-profile');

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
    const ws = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((r) => (ws.onopen = r));

    await sendCDP(ws, 'Page.enable');
    await sendCDP(ws, 'Runtime.enable');

    console.log('Navigating to screening workstation...');
    await sendCDP(ws, 'Page.navigate', { url: 'http://127.0.0.1:5173/screening' });
    await new Promise((r) => setTimeout(r, 1500));

    // Click first scenario (Genuine Passport)
    console.log('Selecting Genuine Passport scenario...');
    await sendCDP(ws, 'Runtime.evaluate', {
      expression: `
        (() => {
          const btn = Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Genuine Passport'));
          if (btn) btn.click();
          return Boolean(btn);
        })()
      `,
    });
    await new Promise((r) => setTimeout(r, 800));

    // Click EXECUTE SCREENING WORKFLOW
    console.log('Clicking Execute Screening Workflow...');
    await sendCDP(ws, 'Runtime.evaluate', {
      expression: `
        (() => {
          const execBtn = Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('EXECUTE SCREENING WORKFLOW'));
          if (execBtn) execBtn.click();
          return Boolean(execBtn);
        })()
      `,
    });

    // Wait for screening execution pipeline animation and backend scan response
    console.log('Waiting for backend screening pipeline execution to complete...');
    await sendCDP(ws, 'Runtime.evaluate', {
      awaitPromise: true,
      expression: `
        new Promise((resolve, reject) => {
          const start = Date.now();
          const check = () => {
            const hasHero = Array.from(document.querySelectorAll('div')).some(d => d.textContent.includes('01 Document Evidence Inspection'));
            if (hasHero) return resolve(true);
            if (Date.now() - start > 20000) return resolve(false);
            setTimeout(check, 500);
          };
          check();
        })
      `,
    });
    await new Promise((r) => setTimeout(r, 1000));

    // Desktop 1440x900 full page capture of Active Workstation
    await sendCDP(ws, 'Emulation.setDeviceMetricsOverride', {
      width: 1440,
      height: 900,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await new Promise((r) => setTimeout(r, 500));
    let shot = await sendCDP(ws, 'Page.captureScreenshot', { format: 'png', captureBeyondViewport: true });
    fs.writeFileSync(path.join(__dirname, '..', 'desktop_1440_workstation_active_full.png'), Buffer.from(shot.data, 'base64'));
    console.log('Saved desktop_1440_workstation_active_full.png');

    // Test Officer Adjudication: Click "CLEAR DOCUMENT"
    console.log('Clicking CLEAR DOCUMENT button...');
    await sendCDP(ws, 'Runtime.evaluate', {
      expression: `
        (() => {
          const btn = Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('CLEAR DOCUMENT'));
          if (btn) btn.click();
          return Boolean(btn);
        })()
      `,
    });
    await new Promise((r) => setTimeout(r, 600));

    // Confirm Decision Modal
    console.log('Confirming determination in modal...');
    await sendCDP(ws, 'Runtime.evaluate', {
      expression: `
        (() => {
          const btn = Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Confirm APPROVE'));
          if (btn) btn.click();
          return Boolean(btn);
        })()
      `,
    });
    await new Promise((r) => setTimeout(r, 1200));

    // Desktop capture of Adjudicated state
    await sendCDP(ws, 'Emulation.setDeviceMetricsOverride', {
      width: 1440,
      height: 900,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await new Promise((r) => setTimeout(r, 500));
    shot = await sendCDP(ws, 'Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(__dirname, '..', 'desktop_1440_workstation_adjudicated.png'), Buffer.from(shot.data, 'base64'));
    console.log('Saved desktop_1440_workstation_adjudicated.png');

    ws.close();
  } finally {
    chrome.kill();
  }
}

run().catch((err) => {
  console.error('Workstation run error:', err);
  process.exit(1);
});
