/**
 * Servidor estático mínimo, só para desenvolver.
 *
 * O site funciona abrindo o index.html direto (file://) — este servidor
 * existe porque abrir por http:// deixa o DevTools mais previsível e evita
 * as restrições que alguns navegadores aplicam a arquivos locais.
 *
 *   npm run serve            → http://localhost:4173
 *   npm run serve -- 8080    → porta escolhida
 */
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, resolve } from 'node:path';

const RAIZ = resolve(import.meta.dirname, '..');
const PORTA = Number(process.argv[2]) || 4173;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

createServer(async (req, res) => {
  // normalize + startsWith barra `../` na URL
  const pedido = decodeURIComponent((req.url ?? '/').split('?')[0]);
  const alvo = join(RAIZ, normalize(pedido === '/' ? '/index.html' : pedido));
  if (!alvo.startsWith(RAIZ)) {
    res.writeHead(403).end('Fora da raiz do projeto');
    return;
  }

  try {
    const corpo = await readFile(alvo);
    res.writeHead(200, {
      'Content-Type': MIME[extname(alvo)] ?? 'application/octet-stream',
      'Cache-Control': 'no-store',
    }).end(corpo);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Não encontrado');
  }
}).listen(PORTA, () => {
  console.log(`Finanças · Behe em http://localhost:${PORTA}`);
});
