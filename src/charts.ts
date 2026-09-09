/* ============================================================================
   Os quatro gráficos do painel.
   ========================================================================== */

/* ══════════════════════════════════════════════════════════════════════════
   1) Quanto entrou × quanto saiu — colunas agrupadas por mês.
      Cada mês tem duas colunas; cada coluna empilha "realizado" (cheia) e
      "previsto" (vazada). O cheio/vazado é o segundo canal de codificação:
      quem não distingue verde de vermelho ainda lê a posição, o rótulo do
      eixo, a legenda e a tabela.
   ══════════════════════════════════════════════════════════════════════════ */
function graficoMensal(host: HTMLElement, dados: BarraMes[]): void {
  limparGrafico(host);
  const W = host.clientWidth || 720;
  const H = 288;

  if (!dados.length || dados.every(d => !(d.rR + d.rP + d.dR + d.dP))) {
    vazio(host, H - 40, 'Sem movimentação neste período.');
    return;
  }

  const pad = { t: 20, r: 10, b: 34, l: 58 };
  const pw = Math.max(60, W - pad.l - pad.r);
  const ph = H - pad.t - pad.b;

  const maxV = Math.max(...dados.map(d => Math.max(d.rR + d.rP, d.dR + d.dP)), 1);
  const tk = ticks(maxV);
  const topo = tk[tk.length - 1]!;
  const yEsc = (v: number): number => pad.t + ph - (v / topo) * ph;

  const svg = el('svg', {
    viewBox: `0 0 ${W} ${H}`, height: H, role: 'img',
    'aria-label': 'Colunas de receitas e despesas por mês, separando realizado de previsto',
  });

  /* grade e eixo Y: fio de 1px sólido, um passo fora do fundo, recessivo */
  for (const v of tk) {
    const y = yEsc(v);
    svg.appendChild(el('line', {
      x1: pad.l, x2: pad.l + pw, y1: y, y2: y,
      stroke: v === 0 ? C.axis : C.grid, 'stroke-width': 1, 'shape-rendering': 'crispEdges',
    }));
    svg.appendChild(el('text', {
      x: pad.l - 10, y: y + 4, fill: C.ink3, 'font-size': 10.5,
      'text-anchor': 'end', 'font-variant-numeric': 'tabular-nums',
    }, axisMoney(v)));
  }

  const bandaW = pw / dados.length;
  const gapPar = 4;                                            // ar entre as duas colunas
  const barW = clamp((bandaW - gapPar - 14) / 2, 5, 24);       // marca fina: teto de 24px
  const rotular = bandaW >= 78;                                // rótulo direto só se couber

  /* realce da faixa sob o cursor, atrás de tudo */
  const faixa = el('rect', {
    x: 0, y: pad.t, width: bandaW, height: ph, rx: 6,
    fill: 'rgba(255,255,255,.035)', opacity: 0, 'pointer-events': 'none',
  });
  svg.appendChild(faixa);

  dados.forEach((d, i) => {
    const cx = pad.l + bandaW * i + bandaW / 2;
    const colunas: Array<[number, number, number, string]> = [
      [cx - barW - gapPar / 2, d.rR, d.rP, C.receita],
      [cx + gapPar / 2, d.dR, d.dP, C.despesa],
    ];

    for (const [x, real, prev, cor] of colunas) {
      const hReal = (real / topo) * ph;
      const hPrev = (prev / topo) * ph;
      const temReal = hReal > 0.6;
      const temPrev = hPrev > 0.6;

      if (temReal) {
        const y = pad.t + ph - hReal;
        svg.appendChild(el('path', {
          // a ponta só arredonda se nada estiver empilhado acima
          d: temPrev ? pathReto(x, y, barW, hReal) : pathColuna(x, y, barW, hReal),
          fill: cor,
        }));
      }

      if (temPrev) {
        const respiro = temReal ? 2 : 0;      // 2px na cor do fundo separam os segmentos
        const h = Math.max(2, hPrev - respiro);
        const y = pad.t + ph - hReal - respiro - h;
        svg.appendChild(el('path', { d: pathColuna(x, y, barW, h), fill: cor, 'fill-opacity': 0.16 }));
        svg.appendChild(el('path', {
          d: pathColuna(x + 0.75, y + 0.75, barW - 1.5, Math.max(1, h - 1.5), 3.5),
          fill: 'none', stroke: cor, 'stroke-width': 1.5,
        }));
      }

      if (rotular && real + prev > 0) {
        const y = pad.t + ph - hReal - hPrev - (temReal && temPrev ? 2 : 0) - 7;
        svg.appendChild(el('text', {
          x: x + barW / 2, y, fill: C.ink2, 'font-size': 10.5,
          'text-anchor': 'middle', 'font-variant-numeric': 'tabular-nums',
        }, money0(real + prev)));
      }
    }

    svg.appendChild(el('text', {
      x: cx, y: H - 12, fill: C.ink3, 'font-size': 11, 'text-anchor': 'middle',
    }, dados.length > 13 ? ymLabel(d.mes).split(' ')[0]! : ymLabel(d.mes)));

    /* alvo de hover ocupando a faixa inteira — ninguém precisa acertar a coluna */
    const saldo = (d.rR + d.rP) - (d.dR + d.dP);
    const hit = el('rect', {
      x: pad.l + bandaW * i, y: pad.t, width: bandaW, height: ph,
      fill: 'transparent', tabindex: 0, role: 'button',
      'aria-label': `${ymLabelLongo(d.mes)}: receitas ${money(d.rR + d.rP)}, `
        + `despesas ${money(d.dR + d.dP)}, saldo ${signed(saldo)}`,
    });

    const mostrar = (ev: { clientX?: number; clientY?: number }): void => {
      const r = host.getBoundingClientRect();
      const px = ev.clientX != null ? ev.clientX - r.left : (pad.l + bandaW * (i + 0.5)) * (r.width / W);
      const py = ev.clientY != null ? ev.clientY - r.top : pad.t + ph / 2;
      mostrarTip(host, px, py, ymLabelLongo(d.mes), [
        { cor: C.receita, nome: 'Receita realizada', valor: money(d.rR) },
        ...(d.rP ? [{ cor: C.receita, vazado: true, nome: 'Receita prevista', valor: money(d.rP) }] : []),
        { cor: C.despesa, nome: 'Despesa realizada', valor: money(d.dR) },
        ...(d.dP ? [{ cor: C.despesa, vazado: true, nome: 'Despesa prevista', valor: money(d.dP) }] : []),
        { sep: true },
        { nome: 'Saldo do mês', valor: signed(saldo), corValor: saldo >= 0 ? C.receita : C.despesa },
      ]);
      faixa.setAttribute('x', String(pad.l + bandaW * i));
      faixa.setAttribute('opacity', '1');
    };
    const sair = (): void => { esconderTip(host); faixa.setAttribute('opacity', '0'); };

    hit.addEventListener('pointermove', mostrar);
    hit.addEventListener('pointerenter', mostrar);
    hit.addEventListener('focus', () => mostrar({}));
    hit.addEventListener('pointerleave', sair);
    hit.addEventListener('blur', sair);
    svg.appendChild(hit);
  });

  host.appendChild(svg);
}

/* ══════════════════════════════════════════════════════════════════════════
   2) Saldo acumulado — linha de 2px, contínua no que já aconteceu e
      tracejada na projeção (convenção de previsão, com item na legenda).
   ══════════════════════════════════════════════════════════════════════════ */
function graficoSaldo(host: HTMLElement, dados: PontoSaldo[]): void {
  limparGrafico(host);
  const W = host.clientWidth || 560;
  const H = 246;

  if (!dados.length) { vazio(host, H - 40, 'Sem movimentação neste período.'); return; }
  if (dados.length < 2) {
    // um mês sozinho renderiza um ponto solto, que não é uma curva
    vazio(host, H - 40, 'Escolha 3 meses ou mais no filtro de período para ver a curva.');
    return;
  }

  const pad = { t: 22, r: 64, b: 34, l: 58 };   // r: cabe o rótulo na ponta da linha
  const pw = Math.max(60, W - pad.l - pad.r);
  const ph = H - pad.t - pad.b;

  const vals = dados.map(d => d.acum);
  const tk = ticks(Math.max(...vals, 0), Math.min(...vals, 0));
  const lo = tk[0]!;
  const hi = tk[tk.length - 1]!;
  const yEsc = (v: number): number => pad.t + ph - ((v - lo) / (hi - lo || 1)) * ph;
  const xEsc = (i: number): number => dados.length === 1
    ? pad.l + pw / 2
    : pad.l + (i / (dados.length - 1)) * pw;

  const svg = el('svg', {
    viewBox: `0 0 ${W} ${H}`, height: H, role: 'img',
    'aria-label': 'Linha do saldo acumulado mês a mês',
  });

  for (const v of tk) {
    const y = yEsc(v);
    svg.appendChild(el('line', {
      x1: pad.l, x2: pad.l + pw, y1: y, y2: y,
      stroke: v === 0 ? C.axis : C.grid, 'stroke-width': 1, 'shape-rendering': 'crispEdges',
    }));
    svg.appendChild(el('text', {
      x: pad.l - 10, y: y + 4, fill: C.ink3, 'font-size': 10.5,
      'text-anchor': 'end', 'font-variant-numeric': 'tabular-nums',
    }, axisMoney(v)));
  }

  const pts: Array<[number, number]> = dados.map((d, i) => [xEsc(i), yEsc(d.acum)]);
  const linha = (arr: Array<[number, number]>): string =>
    arr.map((p, i) => (i ? 'L' : 'M') + p[0] + ',' + p[1]).join('');

  /* área de apoio: só um véu de 9%, nunca um bloco saturado */
  const ultimo = dados[dados.length - 1]!;
  if (pts.length > 1) {
    const y0 = yEsc(clamp(0, lo, hi));
    svg.appendChild(el('path', {
      d: `${linha(pts)}L${pts[pts.length - 1]![0]},${y0}L${pts[0]![0]},${y0}Z`,
      fill: ultimo.acum >= 0 ? C.receita : C.despesa, 'fill-opacity': 0.09,
    }));
  }

  /* onde o realizado termina e a projeção começa */
  const mesAtual = ym(hoje());
  const primeiroFuturo = dados.findIndex(d => d.mes > mesAtual);
  const iCorte = primeiroFuturo === -1 ? dados.length - 1 : Math.max(0, primeiroFuturo - 1);

  const passado = pts.slice(0, iCorte + 1);
  const futuro = pts.slice(iCorte);
  if (passado.length > 1) {
    svg.appendChild(el('path', {
      d: linha(passado), fill: 'none', stroke: C.ink, 'stroke-width': 2,
      'stroke-linejoin': 'round', 'stroke-linecap': 'round',
    }));
  }
  if (futuro.length > 1) {
    svg.appendChild(el('path', {
      d: linha(futuro), fill: 'none', stroke: C.ink, 'stroke-width': 2, 'stroke-opacity': 0.5,
      'stroke-dasharray': '5 4', 'stroke-linejoin': 'round', 'stroke-linecap': 'round',
    }));
  }

  /* marcador final + rótulo direto só nele (nunca um número em todo ponto) */
  const fim = pts[pts.length - 1]!;
  svg.appendChild(el('circle', {
    cx: fim[0], cy: fim[1], r: 5.5,
    fill: ultimo.acum >= 0 ? C.receita : C.despesa,
    stroke: C.surface, 'stroke-width': 2,           // anel na cor do fundo
  }));
  svg.appendChild(el('text', {
    x: Math.min(fim[0] + 11, W - 2), y: fim[1] + 4, fill: C.ink2, 'font-size': 11,
    'font-variant-numeric': 'tabular-nums',
  }, money0(ultimo.acum)));

  /* eixo X, ralo o suficiente para os rótulos não colidirem */
  const passoRot = Math.max(1, Math.ceil(dados.length / Math.max(2, Math.floor(pw / 54))));
  dados.forEach((d, i) => {
    if (i % passoRot !== 0 && i !== dados.length - 1) return;
    svg.appendChild(el('text', {
      x: xEsc(i), y: H - 12, fill: C.ink3, 'font-size': 11,
      'text-anchor': i === dados.length - 1 && dados.length > 1 ? 'end' : 'middle',
    }, ymLabel(d.mes)));
  });

  /* crosshair: o leitor mira um mês, não um traço de 2px */
  const cross = el('line', {
    y1: pad.t, y2: pad.t + ph, stroke: C.axis, 'stroke-width': 1, opacity: 0, 'pointer-events': 'none',
  });
  const foco = el('circle', {
    r: 4.5, fill: C.ink, stroke: C.surface, 'stroke-width': 2, opacity: 0, 'pointer-events': 'none',
  });
  svg.appendChild(cross);
  svg.appendChild(foco);

  const meia = dados.length > 1 ? pw / (dados.length - 1) / 2 : pw / 2;
  const capa = el('rect', {
    x: pad.l - meia, y: pad.t, width: pw + meia * 2, height: ph,
    fill: 'transparent', tabindex: 0, role: 'button',
    'aria-label': 'Saldo acumulado: use as setas para percorrer os meses',
  });

  let iFoco = dados.length - 1;
  const aoMover = (ev: { clientX?: number; clientY?: number }): void => {
    const r = host.getBoundingClientRect();
    if (ev.clientX != null) {
      const px = (ev.clientX - r.left) * (W / (r.width || W));
      iFoco = dados.length === 1 ? 0
        : clamp(Math.round(((px - pad.l) / pw) * (dados.length - 1)), 0, dados.length - 1);
    }
    const d = dados[iFoco]!;
    const x = xEsc(iFoco);
    cross.setAttribute('x1', String(x));
    cross.setAttribute('x2', String(x));
    cross.setAttribute('opacity', '1');
    foco.setAttribute('cx', String(x));
    foco.setAttribute('cy', String(yEsc(d.acum)));
    foco.setAttribute('opacity', '1');

    const saldoMes = d.receita - d.despesa;
    mostrarTip(host, x * ((r.width || W) / W),
      ev.clientY != null ? ev.clientY - r.top : yEsc(d.acum),
      ymLabelLongo(d.mes), [
        { cor: C.receita, nome: 'Entrou no mês', valor: money(d.receita) },
        { cor: C.despesa, nome: 'Saiu no mês', valor: money(d.despesa) },
        { sep: true },
        { nome: 'Saldo do mês', valor: signed(saldoMes), corValor: saldoMes >= 0 ? C.receita : C.despesa },
        { nome: 'Acumulado', valor: signed(d.acum), corValor: d.acum >= 0 ? C.receita : C.despesa },
      ]);
  };
  const sair = (): void => {
    esconderTip(host);
    cross.setAttribute('opacity', '0');
    foco.setAttribute('opacity', '0');
  };

  capa.addEventListener('pointermove', aoMover);
  capa.addEventListener('focus', () => aoMover({}));
  capa.addEventListener('keydown', ev => {
    if (ev.key !== 'ArrowLeft' && ev.key !== 'ArrowRight') return;
    ev.preventDefault();
    iFoco = clamp(iFoco + (ev.key === 'ArrowRight' ? 1 : -1), 0, dados.length - 1);
    aoMover({});
  });
  capa.addEventListener('pointerleave', sair);
  capa.addEventListener('blur', sair);
  svg.appendChild(capa);

  host.appendChild(svg);
}

/* ══════════════════════════════════════════════════════════════════════════
   3) Para onde vai o dinheiro — barras horizontais por categoria.
      Uma série, uma cor: o comprimento já diz o valor, então escurecer a
      barra maior gastaria o único canal livre repetindo informação.
   ══════════════════════════════════════════════════════════════════════════ */
function graficoCategoria(host: HTMLElement, itens: FatiaCategoria[]): void {
  limparGrafico(host);
  if (!itens.length) { vazio(host, 206, 'Nenhuma despesa no período.'); return; }

  const total = itens.reduce((s, i) => s + i.valor, 0);
  const W = host.clientWidth || 380;
  const rowH = 32;
  const labelW = clamp(W * 0.34, 82, 130);
  const valW = 82;
  const H = itens.length * rowH + 6;
  const pw = Math.max(36, W - labelW - valW);
  const max = Math.max(...itens.map(i => i.valor), 1);

  const svg = el('svg', {
    viewBox: `0 0 ${W} ${H}`, height: H, role: 'img',
    'aria-label': 'Barras de despesas por categoria',
  });

  itens.forEach((it, i) => {
    const y = i * rowH + 3;
    const bh = 18;
    const by = y + (rowH - 6 - bh) / 2;
    const bw = (it.valor / max) * pw;
    const nome = it.nome.length > 18 ? it.nome.slice(0, 17) + '…' : it.nome;

    // rótulo em tinta de texto, nunca na cor da série: a identidade vem da barra ao lado
    svg.appendChild(el('text', {
      x: 0, y: by + bh / 2 + 4, fill: C.ink2, 'font-size': 12,
    }, nome));
    svg.appendChild(el('rect', {
      x: labelW, y: by, width: pw, height: bh, rx: 4, fill: 'rgba(255,255,255,.035)',
    }));
    svg.appendChild(el('path', { d: pathBarraH(labelW, by, Math.max(2, bw), bh), fill: C.despesa }));
    svg.appendChild(el('text', {
      x: W, y: by + bh / 2 + 4, fill: C.ink, 'font-size': 12,
      'text-anchor': 'end', 'font-variant-numeric': 'tabular-nums',
    }, money0(it.valor)));

    const hit = el('rect', {
      x: 0, y, width: W, height: rowH, fill: 'transparent', tabindex: 0, role: 'button',
      'aria-label': `${it.nome}: ${money(it.valor)}, ${pct(it.valor, total)} das despesas`,
    });
    const mostrar = (ev: { clientX?: number; clientY?: number }): void => {
      const r = host.getBoundingClientRect();
      mostrarTip(host,
        ev.clientX != null ? ev.clientX - r.left : labelW,
        ev.clientY != null ? ev.clientY - r.top : y + rowH,
        it.nome, [
          { cor: C.despesa, nome: 'Despesa', valor: money(it.valor) },
          { nome: 'Fatia do total', valor: pct(it.valor, total), corValor: C.ink2 },
          { nome: 'Lançamentos', valor: String(it.n), corValor: C.ink2 },
        ]);
    };
    hit.addEventListener('pointermove', mostrar);
    hit.addEventListener('focus', () => mostrar({}));
    hit.addEventListener('pointerleave', () => esconderTip(host));
    hit.addEventListener('blur', () => esconderTip(host));
    svg.appendChild(hit);
  });

  host.appendChild(svg);
}

/* ══════════════════════════════════════════════════════════════════════════
   4) Sparkline dos indicadores — 12 meses, mês corrente em destaque.
   ══════════════════════════════════════════════════════════════════════════ */
function sparkline(host: HTMLElement, valores: number[], cor: string): void {
  limparGrafico(host);
  if (!valores.length || valores.every(v => !v)) return;

  const W = host.clientWidth || 160;
  const H = 26;
  const n = valores.length;
  const max = Math.max(...valores, 1);
  const bw = clamp((W - (n - 1) * 2) / n, 2, 7);
  const passo = n > 1 ? (W - bw) / (n - 1) : 0;

  const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, height: H, 'aria-hidden': 'true', focusable: 'false' });
  valores.forEach((v, i) => {
    const h = Math.max(1.5, (v / max) * (H - 2));
    svg.appendChild(el('path', {
      d: pathColuna(i * passo, H - h, bw, h, 2), fill: cor,
      'fill-opacity': i === n - 1 ? 1 : 0.34,
    }));
  });
  host.appendChild(svg);
}
