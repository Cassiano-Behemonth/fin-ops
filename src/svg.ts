/* ============================================================================
   Primitivas de SVG.

   Os gráficos são desenhados à mão em vez de virem de uma biblioteca porque
   cada detalhe importa: marca fina, ponta arredondada em 4px com a base reta
   no eixo, grade em fio de 1px sólido e 2px de respiro na cor do fundo
   separando segmentos empilhados — nada de contorno para separar marcas.
   ========================================================================== */

const NS = 'http://www.w3.org/2000/svg';

type Attrs = Record<string, string | number | null | undefined>;

function el<K extends keyof SVGElementTagNameMap>(
  tag: K, attrs: Attrs = {}, texto?: string,
): SVGElementTagNameMap[K] {
  const n = document.createElementNS(NS, tag);
  for (const k in attrs) {
    const v = attrs[k];
    if (v != null) n.setAttribute(k, String(v));
  }
  if (texto != null) n.appendChild(document.createTextNode(texto));
  return n;
}

/** Coluna: cantos arredondados só na ponta de cima, reta na base. */
function pathColuna(x: number, y: number, w: number, h: number, r = 4): string {
  if (h <= 0 || w <= 0) return '';
  const rr = Math.min(r, w / 2, h);
  return `M${x},${y + h}L${x},${y + rr}Q${x},${y} ${x + rr},${y}`
       + `L${x + w - rr},${y}Q${x + w},${y} ${x + w},${y + rr}L${x + w},${y + h}Z`;
}

/** Segmento do meio de uma pilha: sem arredondar, a ponta não é dele. */
function pathReto(x: number, y: number, w: number, h: number): string {
  return h <= 0 || w <= 0 ? '' : `M${x},${y}h${w}v${h}h${-w}Z`;
}

/** Barra horizontal: ponta arredondada à direita, reta encostada no eixo. */
function pathBarraH(x: number, y: number, w: number, h: number, r = 4): string {
  if (w <= 0 || h <= 0) return '';
  const rr = Math.min(r, h / 2, w);
  return `M${x},${y}L${x + w - rr},${y}Q${x + w},${y} ${x + w},${y + rr}`
       + `L${x + w},${y + h - rr}Q${x + w},${y + h} ${x + w - rr},${y + h}L${x},${y + h}Z`;
}

/** Marcas de eixo em números redondos (0 / 2 mil / 4 mil), cobrindo min..max. */
function ticks(max: number, min = 0, alvo = 4): number[] {
  let hiRef = max;
  if (hiRef === min) hiRef = min + 1;
  const bruto = (hiRef - min) / alvo;
  const mag = Math.pow(10, Math.floor(Math.log10(Math.abs(bruto) || 1)));
  const norm = bruto / mag;
  const passo = (norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 2.5 ? 2.5 : norm <= 5 ? 5 : 10) * mag;

  const lo = Math.floor(min / passo) * passo;
  const hi = Math.ceil(hiRef / passo) * passo;
  const out: number[] = [];
  for (let v = lo; v <= hi + passo * 1e-9; v += passo) out.push(Math.round(v * 1e6) / 1e6);
  return out.length ? out : [0, 1];
}

/* ------------------------------ tooltip ------------------------------ */
/* O tooltip enriquece, nunca é o único caminho: todo valor que ele mostra
   também está num rótulo direto, na tabela do gráfico ou na lista embaixo.
   Foco pelo teclado mostra exatamente o mesmo que o mouse.                */

function tooltipDe(host: HTMLElement): HTMLElement {
  let t = host.querySelector<HTMLElement>(':scope > .tip');
  if (!t) {
    t = document.createElement('div');
    t.className = 'tip';
    t.setAttribute('role', 'status');
    host.appendChild(t);
  }
  return t;
}

function mostrarTip(host: HTMLElement, x: number, y: number, titulo: string, linhas: LinhaTip[]): void {
  const t = tooltipDe(host);
  t.textContent = '';

  const h = document.createElement('div');
  h.className = 'tip-title';
  h.textContent = titulo;                    // textContent: rótulo é dado, não HTML
  t.appendChild(h);

  for (const l of linhas) {
    if (l.sep) {
      const hr = document.createElement('div');
      hr.style.cssText = 'height:1px;background:rgba(255,255,255,.09);margin:7px 0 5px';
      t.appendChild(hr);
      continue;
    }
    const row = document.createElement('div');
    row.className = 'tip-row';

    if (l.cor) {
      const k = document.createElement('span');
      k.className = 'tip-key';
      // traço curto em vez de quadrado cheio: na densidade do tooltip,
      // um bloco de cor é tinta com peso de dado fazendo papel de rótulo
      k.style.background = l.vazado
        ? `repeating-linear-gradient(90deg,${l.cor} 0 3px,transparent 3px 6px)`
        : l.cor;
      row.appendChild(k);
    }

    const nm = document.createElement('span');
    nm.className = 'tip-name';
    nm.textContent = l.nome ?? '';
    row.appendChild(nm);

    const vl = document.createElement('span');
    vl.className = 'tip-val';
    vl.style.color = l.corValor ?? C.ink;
    vl.textContent = l.valor ?? '';
    row.appendChild(vl);

    t.appendChild(row);
  }

  t.dataset['on'] = '1';
  const r = host.getBoundingClientRect();
  const w = t.offsetWidth;
  const hh = t.offsetHeight;
  t.style.left = clamp(x + 14, 6, Math.max(6, r.width - w - 6)) + 'px';
  t.style.top = clamp(y - hh - 12, 6, Math.max(6, r.height - hh - 6)) + 'px';
}

function esconderTip(host: HTMLElement): void {
  const t = host.querySelector<HTMLElement>(':scope > .tip');
  if (t) t.dataset['on'] = '0';
}

/* ------------------------------ legenda ------------------------------ */
/* Sempre presente a partir de duas séries: identidade nunca depende só de
   comparar cores. Uma série só dispensa legenda — o título já diz o que é. */

function legenda(host: HTMLElement, itens: ItemLegenda[]): void {
  host.textContent = '';
  for (const it of itens) {
    const w = document.createElement('span');
    w.className = 'legend-item';

    const s = document.createElement('span');
    s.className = it.linha ? 'legend-line' : 'legend-swatch';
    if (it.vazado) {
      s.style.background = 'transparent';
      s.style.boxShadow = `inset 0 0 0 1.5px ${it.cor}`;
    } else if (it.tracejado) {
      s.style.background = `repeating-linear-gradient(90deg,${it.cor} 0 4px,transparent 4px 7px)`;
    } else {
      s.style.background = it.cor;
    }
    w.appendChild(s);

    const t = document.createElement('span');
    t.textContent = it.nome;
    w.appendChild(t);
    host.appendChild(w);
  }
}

/* ------------------------------ estado vazio ------------------------------ */

function vazio(host: HTMLElement, altura: number, msg: string): void {
  const d = document.createElement('div');
  d.className = 'empty';
  d.style.height = altura + 'px';
  d.style.display = 'grid';
  d.style.placeItems = 'center';
  d.textContent = msg;
  host.appendChild(d);
}

function limparGrafico(host: HTMLElement): void {
  host.querySelectorAll('svg, .empty').forEach(n => n.remove());
  esconderTip(host);
}
