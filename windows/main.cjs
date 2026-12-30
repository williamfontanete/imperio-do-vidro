/* Império do Vidro no Windows: uma janela que abre o mesmo jogo do celular.
   O jogo se atualiza sozinho pelo loader.html, então só é preciso instalador novo quando algo nesta pasta muda. */
const { app, BrowserWindow, protocol, ipcMain, shell, Menu } = require('electron');
const fs = require('node:fs'), path = require('node:path'), http = require('node:http'), crypto = require('node:crypto');
const PORT = 47821, WWW = path.join(__dirname, 'www'), HOME = 'jogo://app/index.html';
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.webp': 'image/webp', '.woff2': 'font/woff2' };

app.setPath('userData', process.env.IV_DADOS || path.join(app.getPath('appData'), 'imperio-do-vidro'));
/* o servidor da conta recusa acento na identificação do programa */
app.userAgentFallback = app.userAgentFallback.replace(/\S*[^\x20-\x7e]\S*/g, 'ImperioDoVidro/' + app.getVersion());
app.setAppUserModelId('br.com.imperiodovidro.windows');
/* outra janela na frente não deve contar como jogo fechado; minimizar conta */
app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
protocol.registerSchemesAsPrivileged([{ scheme: 'jogo', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);

let win = null, closing = 0;
const cfgF = () => path.join(app.getPath('userData'), 'janela.json');
const cfg = () => { try { return JSON.parse(fs.readFileSync(cfgF(), 'utf8')); } catch { return {}; } };
const js = c => win.webContents.executeJavaScript(c), wait = ms => new Promise(r => setTimeout(r, ms));

const open = () => {
  const c = cfg(), num = (v, d, m) => Number.isFinite(v) && v >= m ? v : d;
  win = new BrowserWindow({ width: num(c.w, 1280, 420), height: num(c.h, 800, 600), minWidth: 420, minHeight: 600, fullscreen: !!c.full, show: false, backgroundColor: '#17a7b5', icon: path.join(__dirname, 'build/icon.png'), title: 'Império do Vidro',
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: false } });
  if (c.max) win.maximize();
  win.once('ready-to-show', () => win.show());
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https:\/\//.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('jogo://app/')) { e.preventDefault(); if (/^https:\/\//.test(url)) shell.openExternal(url); } });
  win.webContents.on('before-input-event', (e, i) => {
    if (i.type !== 'keyDown') return;
    if (i.key === 'F11' || (i.key === 'Enter' && i.alt)) { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); }
    else if (i.control && ['+', '-', '=', '0', 'r', 'R', 'w', 'W'].includes(i.key)) e.preventDefault();
  });
  /* antes de fechar: guarda o progresso e solta a conta, para ela abrir na hora no celular */
  win.on('close', async e => {
    if (closing === 2) return;
    e.preventDefault(); if (closing) return; closing = 1;
    const full = win.isFullScreen(), max = win.isMaximized(), [w, h] = win.getNormalBounds ? [win.getNormalBounds().width, win.getNormalBounds().height] : win.getSize();
    try { fs.writeFileSync(cfgF(), JSON.stringify({ w, h, max, full })); } catch {}
    try { await Promise.race([js('dispatchEvent(new Event("pagehide"));self.IVFIM=Promise.resolve(self.GAME?.leave?.()).catch(()=>{});1'), wait(1500)]); win.hide(); await Promise.race([js('self.IVFIM.then(()=>1)'), wait(5000)]); } catch {}
    win.webContents.session.flushStorageData();
    closing = 2; win.destroy();
  });
  win.loadURL(HOME);
};

/* ----- entrar com o Google: abre o navegador do computador, e a resposta volta por um endereço que só existe nesta máquina ----- */
let stop = null;
const page = (t, x) => `<!DOCTYPE html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Império do Vidro</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#17a7b5;font:20px/1.4 system-ui,sans-serif;color:#12343b}main{background:#fff8e6;border-radius:22px;padding:30px 36px;max-width:440px;text-align:center}h1{font-size:28px;margin:0 0 8px}p{margin:0}</style><main><h1 id="t">${t}</h1><p id="p"></p></main><script>${x}</script></html>`;
const BACK = page('Entrando', `const h=location.hash.slice(1);history.replaceState(null,'','/');const T=(a,b)=>{t.textContent=a;p.textContent=b};fetch('/volta',{method:'POST',headers:{'X-IV':'1'},body:h}).then(r=>r.text()).then(r=>r==='ok'?T('Tudo certo!','Pode fechar esta aba e voltar ao jogo.'):r==='nao'?T('Você cancelou','Volte ao jogo e tente de novo quando quiser.'):T('Este endereço não vale mais','Volte ao jogo e toque em Entrar com Google de novo.')).catch(()=>T('O jogo não respondeu','Abra o jogo e tente de novo.'))`);
const login = ({ clientId, nonce }) => new Promise(done => {
  stop?.({ err: 'cancelado' });
  if (!/^[\w.-]+\.apps\.googleusercontent\.com$/.test(clientId) || !/^[0-9a-f]{64}$/.test(nonce)) return done({ err: 'dados', msg: 'Faltam dados.' });
  const state = crypto.randomBytes(24).toString('hex'), servers = []; let over = 0;
  const end = r => { if (over) return; over = 1; clearTimeout(tm); if (stop === end) stop = null; for (const s of servers) { s.close(); setTimeout(() => s.closeAllConnections(), 1500); } done(r); if (r.idToken && win && !win.isDestroyed()) { if (win.isMinimized()) win.restore(); win.show(); win.focus(); } };
  const tm = setTimeout(() => end({ err: 'cancelado' }), 5 * 60e3); stop = end;
  const req = (q, a) => {
    const send = (c, b, t = 'text/plain') => { a.writeHead(c, { 'Content-Type': t + '; charset=utf-8', 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', Connection: 'close' }); a.end(b); };
    if (q.headers.host !== 'localhost:' + PORT) return send(403, '');
    if (q.method === 'GET') return q.url.split('?')[0] === '/' ? send(200, BACK, 'text/html') : send(404, '');
    if (q.method !== 'POST' || q.url !== '/volta' || q.headers['x-iv'] !== '1') return send(404, '');
    let b = ''; q.on('data', d => { b += d; if (b.length > 2e4) q.destroy(); });
    q.on('end', () => { const p = new URLSearchParams(b); if (p.get('state') !== state) return send(200, 'velho');
      if (p.get('id_token')) { send(200, 'ok'); end({ idToken: p.get('id_token') }); } else { send(200, 'nao'); end({ err: 'cancelado' }); } });
  };
  const listen = host => new Promise(r => { const s = http.createServer(req); s.once('error', () => r(0)); s.listen(PORT, host, () => { servers.push(s); r(1); }); });
  Promise.all([listen('127.0.0.1'), listen('::1')]).then(([four]) => {
    if (over) return servers.forEach(s => s.close());
    if (!four) return end({ err: 'porta', msg: 'Reinicie o computador e tente de novo.' });
    const u = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    u.search = new URLSearchParams({ client_id: clientId, redirect_uri: 'http://localhost:' + PORT, response_type: 'id_token', scope: 'openid email profile', nonce, state, prompt: 'select_account' });
    shell.openExternal(u.href).catch(() => end({ err: 'abrir', msg: 'Não encontrei um navegador no computador.' }));
  });
});

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.show(); win.focus(); } });
  app.whenReady().then(() => {
    Menu.setApplicationMenu(null);
    protocol.handle('jogo', async q => {
      const u = new URL(q.url), f = path.normalize(path.join(WWW, decodeURIComponent(u.pathname)));
      if (u.host !== 'app' || !f.startsWith(WWW + path.sep)) return new Response('', { status: 404 });
      try { return new Response(await fs.promises.readFile(f), { headers: { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' } }); } catch { return new Response('', { status: 404 }); }
    });
    ipcMain.handle('login', (e, o) => e.senderFrame?.url.startsWith('jogo://app/') ? login(o) : { err: 'dados' });
    open();
  });
  app.on('window-all-closed', () => app.quit());
}
