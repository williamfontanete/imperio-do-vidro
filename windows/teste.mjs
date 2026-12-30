/* Abre o jogo já instalado e confere se ele carrega, reage ao teclado, entra em tela cheia e guarda o progresso ao fechar */
import { spawn, execSync } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path';
const find = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => { try { return e.isDirectory() ? find(path.join(d, e.name)) : e.name === 'Imperio do Vidro.exe' ? [path.join(d, e.name)] : []; } catch { return []; } });
const exe = find(path.join(process.env.LOCALAPPDATA, 'Programs'))[0]; if (!exe) throw Error('não instalou'); console.log('instalado em', exe);
const wait = ms => new Promise(r => setTimeout(r, ms));
const start = async () => {
  const p = spawn(exe, ['--remote-debugging-port=9333', '--enable-unsafe-swiftshader'], { stdio: 'ignore' }); let t;
  for (let i = 0; i < 60 && !t; i++) { await wait(1000); try { t = (await (await fetch('http://127.0.0.1:9333/json')).json()).find(x => x.type === 'page'); } catch {} }
  if (!t) throw Error('não abriu'); const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r); let n = 0; const w = {};
  ws.onmessage = m => { const d = JSON.parse(m.data); w[d.id]?.(d.result); }; const cmd = (method, params = {}) => new Promise(r => { w[++n] = r; ws.send(JSON.stringify({ id: n, method, params })); });
  const js = async e => (await cmd('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true })).result?.value;
  for (let i = 0; i < 60 && !await js('!!self.GAME'); i++) await wait(1000);
  return { p, cmd, js };
};
const ok = (n, c) => { console.log(c ? 'OK' : 'FALHOU', n); if (!c) process.exitCode = 1; };
let a = await start(); await wait(3000); ok('jogo abriu, versão ' + await a.js('self.IV?.v'), await a.js('!!self.GAME'));
const srv = (await import('node:http')).createServer((q, r) => { srv.ua = q.headers['user-agent']; r.writeHead(200, { 'Access-Control-Allow-Origin': '*' }); r.end('ok'); }); await new Promise(r => srv.listen(47999, '127.0.0.1', r));
await a.js("fetch('http://127.0.0.1:47999/').then(r=>r.text())"); console.log(srv.ua); ok('identificação sem acento', !!srv.ua && /^[\x20-\x7e]+$/.test(srv.ua) && /ImperioDoVidro/.test(srv.ua)); srv.close();
await a.js('GAME.go();GAME.S.look=GAME.S.look||{};GAME.S.coins=5555;GAME.close();1'); await wait(3000);
const shot = async f => fs.writeFileSync('windows/' + f, Buffer.from((await a.cmd('Page.captureScreenshot')).data, 'base64')); await shot('tela1.png');
const s0 = await a.js('innerWidth+"x"+innerHeight'), key = async (k, c) => { for (const type of ['keyDown', 'keyUp']) await a.cmd('Input.dispatchKeyEvent', { type, key: k, code: k, windowsVirtualKeyCode: c }); };
execSync(`powershell -c "$w = New-Object -ComObject WScript.Shell; $w.AppActivate(${a.p.pid}); Start-Sleep 1; $w.SendKeys('{F11}')"`); await wait(2500); const s1 = await a.js('innerWidth+"x"+innerHeight'); ok('F11 tela cheia ' + s0 + ' -> ' + s1, s0 !== s1); ok('atualizações ligadas', (await a.js('IV_CONFIG.base')).endsWith('/main/update/')); await shot('tela2.png');
await key('Escape', 27); await wait(800); ok('Esc pausa', await a.js('GAME.paused'));
execSync(`powershell -c "(Get-Process -Id ${a.p.pid}).CloseMainWindow()"`); for (let i = 0; i < 12 && a.p.exitCode === null; i++) await wait(1000);
ok('fechou pelo X', a.p.exitCode !== null); if (a.p.exitCode === null) a.p.kill(); await wait(2000);
a = await start(); await wait(1500); ok('progresso guardado', await a.js('GAME.S.coins') === 5555); a.p.kill(); process.exit();
