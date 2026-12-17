// Capturas de página completa, móvil y escritorio.
// Uso: node capturas.js <dir-web> <dir-salida> <sufijo>
const http = require('http');
const fs = require('fs');
const path = require('path');
const puppeteer = require('/usr/local/lib/node_modules/hyperframes/node_modules/puppeteer-core');

const [root, out, sufijo] = process.argv.slice(2);
const tipos = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.txt': 'text/plain' };

const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p.endsWith('/')) p += 'index.html';
  let f = path.join(root, p);
  if (!fs.existsSync(f) && fs.existsSync(f + '.html')) f += '.html';
  if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': tipos[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});

const paginas = ['index', 'barberia', 'precios', 'faq', 'contacto', 'recepcionista-virtual', 'recepzia-vs-recepcia',
  'clinica-dental', 'fisioterapia', 'guias', 'guias/citas-canceladas-lista-de-espera', 'guias/dejar-de-perder-llamadas-barberia',
  'guias/whatsapp-para-negocios-de-citas', 'privacidad', 'aviso-legal', 'cookies', '404'];
const vistas = { escritorio: { width: 1440, height: 900, deviceScaleFactor: 1 }, movil: { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true } };

(async () => {
  await new Promise(r => server.listen(8099, r));
  const browser = await puppeteer.launch({ executablePath: '/pw/chromium-1217/chrome-linux64/chrome', args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  fs.mkdirSync(out, { recursive: true });
  for (const [nombre, vp] of Object.entries(vistas)) {
    for (const pg of paginas) {
      const page = await browser.newPage();
      await page.setViewport(vp);
      await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
      await page.goto(`http://127.0.0.1:8099/${pg}.html`, { waitUntil: 'networkidle0' });
      await page.evaluate(async () => {
        await document.fonts.ready;
        for (let y = 0; y < document.body.scrollHeight; y += 400) { window.scrollTo(0, y); await new Promise(r => setTimeout(r, 60)); }
        window.scrollTo(0, 0);
        document.querySelectorAll('.reveal, [data-reveal]').forEach(e => e.classList.add('is-in', 'visible', 'in'));
      });
      await new Promise(r => setTimeout(r, 400));
      const fichero = path.join(out, `${pg.replace('/', '_')}-${nombre}-${sufijo}.png`);
      await page.screenshot({ path: fichero, fullPage: true });
      console.log(fichero);
      await page.close();
    }
  }
  await browser.close();
  server.close();
})().catch(e => { console.error(e); process.exit(1); });
