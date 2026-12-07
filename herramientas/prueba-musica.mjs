import { chromium } from 'playwright-core';
const nav = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] }); const pag = await nav.newPage({ viewport: { width: 1280, height: 800 } });
pag.on('console', (m) => { if (m.type() === 'error') console.log('ERR', m.text()); });
await pag.goto('http://localhost:4188/'); await pag.waitForFunction('window.__fdm && window.__fdm.modo==="titulo"', null, { timeout: 60000 });
await pag.mouse.click(40, 700); await pag.waitForTimeout(4000);
console.log('titulo', await pag.evaluate('[window.__fdm.audio.tema, !!window.__fdm.audio.fuente, window.__fdm.audio.fuente?.n.buffer.duration, window.__fdm.audio.ctx.state]'));
await pag.mouse.click(222 * 4, 102 * 4); await pag.waitForTimeout(5000);
console.log('juego', await pag.evaluate('[window.__fdm.modo, window.__fdm.audio.tema, !!window.__fdm.audio.fuente, window.__fdm.audio.fuente?.n.buffer.duration]'));
await nav.close();
