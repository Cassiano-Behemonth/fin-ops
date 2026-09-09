/* ============================================================================
   Renderização: indicadores, calendário, agenda e a lista de lançamentos.
   Toda função aqui lê o estado e escreve no DOM; nenhuma altera dados.
   ========================================================================== */

/* ---------- helpers de DOM ---------- */

function elemento(tag: string, cls?: string, texto?: string): HTMLElement {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (texto != null) n.textContent = texto;    // sempre textContent: descrição é dado do usuário
  return n;
}

function pill(texto: string, variante = ''): HTMLElement {
  return elemento('span', 'pill ' + variante, texto);
}

/** Botão de ícone com rótulo acessível. */
function botaoIcone(svgInterno: string, titulo: string, cls = 'btn btn-sm btn-ghost btn-icon'): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = cls;
  b.title = titulo;
  b.setAttribute('aria-label', titulo);
  b.innerHTML = svgInterno;                    // markup fixo, definido aqui no código
  return b;
}

const ICO = {
  check: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6L9 17l-5-5"/></svg>',
  undo:  '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8h11a5 5 0 010 10H8"/><path d="M6 5L3 8l3 3"/></svg>',
  edit:  '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L20 8l-4-4L4 16v4z"/></svg>',
  trash: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>',
  repeat:'<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 2l4 4-4 4"/><path d="M3 11V9a4 4 0 014-4h14"/><path d="M7 22l-4-4 4-4"/><path d="M21 13v2a4 4 0 01-4 4H3"/></svg>',
} as const;

/* ══════════════════════════ indicadores ══════════════════════════ */

/** Mesmo comprimento de janela, deslocado para trás — base da comparação. */
function totaisPeriodoAnterior(): Totais {
  const { de } = janela();
  const n = mesesDaJanela().length;
  const deAnt = addMonths(new Date(de.getFullYear(), de.getMonth(), 1), -n);
  const ateAnt = new Date(de.getFullYear(), de.getMonth(), 0);
  const lista = todasOcorrencias(deAnt, ateAnt).filter(o => passaFiltros(o, { ignorarDia: true }));
  return totais(lista);
}

function renderKPIs(t: Totais): void {
  const saldo = t.receita - t.despesa;

  const elSaldo = $('#kpi-saldo');
  elSaldo.textContent = signed(saldo);
  elSaldo.className = 'hero m-0 mt-2 ' + (saldo > 0 ? 'up' : saldo < 0 ? 'down' : '');

  /* variação contra o período anterior de mesmo tamanho */
  const ant = totaisPeriodoAnterior();
  const saldoAnt = ant.receita - ant.despesa;
  const delta = $('#kpi-saldo-delta');
  if (!saldoAnt) {
    delta.className = 'pill';
    delta.textContent = 'sem base de comparação';
  } else {
    const variacao = (saldo - saldoAnt) / Math.abs(saldoAnt);
    const melhor = saldo > saldoAnt;
    delta.className = 'pill ' + (melhor ? 'pill-up' : 'pill-down');
    delta.textContent = `${melhor ? '▲' : '▼'} ${Math.abs(variacao * 100).toFixed(0)}% vs. período anterior`;
  }

  const nMeses = mesesDaJanela().length;
  $('#kpi-saldo-nota').textContent = nMeses === 1
    ? `${ymTitulo(ui.mesRef)} · ${money(t.receita)} entrando, ${money(t.despesa)} saindo`
    : `${nMeses} meses · ${money(t.receita)} entrando, ${money(t.despesa)} saindo`;

  $('#kpi-receita').textContent = money(t.receita);
  $('#kpi-receita-sub').textContent = t.aReceber
    ? `${money(t.receitaReal)} já caíram · ${money(t.aReceber)} previstos`
    : 'tudo já recebido';

  $('#kpi-despesa').textContent = money(t.despesa);
  $('#kpi-despesa-sub').textContent = t.aPagar
    ? `${money(t.despesaReal)} já pagos · ${money(t.aPagar)} previstos`
    : 'tudo já pago';

  $('#kpi-a-receber').textContent = money(t.aReceber);
  $('#kpi-a-pagar').textContent = money(t.aPagar);

  const atraso = $('#kpi-atraso');
  if (t.atrasadoN) {
    atraso.className = 'm-0 mt-2.5 text-[11.5px] down';
    atraso.textContent = `⚠ ${t.atrasadoN} ${t.atrasadoN === 1 ? 'lançamento vencido' : 'lançamentos vencidos'}`
      + ` · ${money(t.atrasadoValor)}`;
  } else {
    atraso.className = 'm-0 mt-2.5 text-[11.5px] t-mut';
    atraso.textContent = 'nada vencido';
  }

  sparkline($('#spark-receita'), serie12Meses('receita'), C.receita);
  sparkline($('#spark-despesa'), serie12Meses('despesa'), C.despesa);
}

/* ══════════════════════════ tabela do gráfico ══════════════════════════
   O gêmeo em texto do gráfico principal: nenhum valor fica preso no hover. */

function renderTabelaMensal(barras: BarraMes[]): void {
  const host = $('#tbl-mensal');
  host.textContent = '';
  host.hidden = !ui.tabelaMensal;
  $('#btn-tbl-mensal').setAttribute('aria-expanded', String(ui.tabelaMensal));
  $('#btn-tbl-mensal').textContent = ui.tabelaMensal ? 'Esconder tabela' : 'Ver tabela';
  if (!ui.tabelaMensal) return;

  const tbl = elemento('table', 'tbl');
  const thead = elemento('thead');
  const trh = elemento('tr');
  for (const [txt, cls] of [['Mês', ''], ['Receita realizada', 'r'], ['Receita prevista', 'r'],
                            ['Despesa realizada', 'r'], ['Despesa prevista', 'r'], ['Saldo', 'r']] as const) {
    const th = elemento('th', cls, txt);
    trh.appendChild(th);
  }
  thead.appendChild(trh);
  tbl.appendChild(thead);

  const tb = elemento('tbody');
  for (const b of barras) {
    const s = (b.rR + b.rP) - (b.dR + b.dP);
    const tr = elemento('tr');
    tr.appendChild(elemento('td', '', ymLabelLongo(b.mes)));
    for (const v of [b.rR, b.rP, b.dR, b.dP]) tr.appendChild(elemento('td', 'r num', money(v)));
    const td = elemento('td', 'r num ' + (s >= 0 ? 'up' : 'down'), signed(s));
    td.style.fontWeight = '600';
    tr.appendChild(td);
    tb.appendChild(tr);
  }
  tbl.appendChild(tb);
  host.appendChild(tbl);
}

/* ══════════════════════════ calendário ══════════════════════════ */

function renderCalendario(): void {
  const head = $('#cal-head');
  if (!head.childElementCount) {
    for (const d of DIAS_ABR) head.appendChild(elemento('div', 'cal-h', d));
  }

  const grid = $('#cal-grid');
  grid.textContent = '';

  const [ano, mes] = ymPartes(ui.mesRef);
  const primeiro = new Date(ano, mes - 1, 1);
  const nDias = new Date(ano, mes, 0).getDate();
  const offset = primeiro.getDay();                      // 0 = domingo
  const hj = toISO(hoje());

  /* soma por dia, respeitando os filtros de cima */
  const porDia = new Map<string, { r: number; d: number; n: number }>();
  const de = new Date(ano, mes - 1, 1);
  const ate = new Date(ano, mes, 0);
  for (const o of todasOcorrencias(de, ate)) {
    if (!passaFiltros(o, { ignorarDia: true })) continue;
    const acc = porDia.get(o.data) ?? { r: 0, d: 0, n: 0 };
    if (o.tipo === 'receita') acc.r += o.valor; else acc.d += o.valor;
    acc.n++;
    porDia.set(o.data, acc);
  }
  const maxDia = Math.max(1, ...Array.from(porDia.values()).map(v => Math.max(v.r, v.d)));

  const celula = (data: Date, fora: boolean): HTMLElement => {
    const iso = toISO(data);
    const info = porDia.get(iso);
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'cal-d';
    if (fora) b.dataset['out'] = '1';
    if (iso === hj) b.dataset['today'] = '1';
    b.setAttribute('aria-pressed', String(ui.diaSel === iso));
    b.dataset['iso'] = iso;

    b.appendChild(elemento('span', 'cal-n', String(data.getDate())));

    if (info) {
      const bars = elemento('div', 'cal-bars');
      if (info.r) {
        const bar = elemento('div', 'cal-bar');
        bar.style.background = C.receita;
        bar.style.width = Math.max(18, (info.r / maxDia) * 100) + '%';
        bars.appendChild(bar);
      }
      if (info.d) {
        const bar = elemento('div', 'cal-bar');
        bar.style.background = C.despesa;
        bar.style.width = Math.max(18, (info.d / maxDia) * 100) + '%';
        bars.appendChild(bar);
      }
      b.appendChild(bars);
      /* o número nunca depende da cor: vai no rótulo acessível e no title */
      const resumo = [
        info.r ? `${money(info.r)} a favor` : '',
        info.d ? `${money(info.d)} contra` : '',
      ].filter(Boolean).join(', ');
      b.title = `${fmtDataLonga(iso)} — ${resumo}`;
      b.setAttribute('aria-label', `${fmtDataLonga(iso)}: ${resumo}. ${info.n} lançamento(s).`);
    } else {
      b.setAttribute('aria-label', `${fmtDataLonga(iso)}: sem lançamentos`);
    }
    return b;
  };

  for (let i = 0; i < offset; i++) {
    grid.appendChild(celula(new Date(ano, mes - 1, 1 - (offset - i)), true));
  }
  for (let d = 1; d <= nDias; d++) {
    grid.appendChild(celula(new Date(ano, mes - 1, d), false));
  }
  const resto = (7 - ((offset + nDias) % 7)) % 7;
  for (let i = 1; i <= resto; i++) {
    grid.appendChild(celula(new Date(ano, mes, i), true));
  }

  const btnLimpar = $<HTMLButtonElement>('#btn-cal-limpar');
  btnLimpar.hidden = !ui.diaSel;
  $('#cal-sub').textContent = ui.diaSel
    ? `Filtrando por ${fmtDataLonga(ui.diaSel)}.`
    : 'Barra verde é entrada, vermelha é saída. Clique num dia para filtrar a lista.';
}

/* ══════════════════════════ agenda ══════════════════════════ */

function renderAgenda(): void {
  const host = $('#agenda');
  host.textContent = '';
  const lista = agenda(45);

  const cont = $('#ag-contador');
  cont.textContent = lista.length
    ? `${lista.length} ${lista.length === 1 ? 'pendência' : 'pendências'}`
    : 'nada pendente';
  cont.className = 'pill ml-auto' + (lista.some(o => parseISO(o.data) < hoje()) ? ' pill-down' : '');

  if (!lista.length) {
    host.appendChild(elemento('div', 'empty', 'Nada a pagar nem a receber por aqui. 🎉'));
    return;
  }

  let ultimoIso = '';
  for (const o of lista) {
    if (o.data !== ultimoIso) {
      ultimoIso = o.data;
      const q = comoFalta(o.data);
      const cab = elemento('div', 'flex items-center gap-2 pt-3.5 pb-1');
      cab.appendChild(elemento('span', 't-label', fmtDataLonga(o.data)));
      cab.appendChild(pill(q.texto, q.atrasado ? 'pill-down' : q.dias <= 3 ? 'pill-warn' : ''));
      host.appendChild(cab);
    }

    const row = elemento('div', 'ag-row');

    const marca = elemento('div', 'ag-mark');
    marca.style.background = o.tipo === 'receita' ? C.receita : C.despesa;
    row.appendChild(marca);

    const meio = elemento('div', 'min-w-0 flex-1');
    const t1 = elemento('div', 'flex items-center gap-1.5');
    t1.appendChild(elemento('span', 'truncate text-[13px] font-medium', o.descricao));
    if (o.recorrente) {
      const r = elemento('span', 't-mut flex-none');
      r.innerHTML = ICO.repeat;
      r.title = o.recorrencia === 'mensal' ? 'Repete todo mês' : 'Parcelado';
      t1.appendChild(r);
    }
    meio.appendChild(t1);
    meio.appendChild(elemento('div', 'text-[11.5px] t-mut truncate',
      `${o.categoria} · ${o.tipo === 'receita' ? 'a receber' : 'a pagar'}`));
    row.appendChild(meio);

    const val = elemento('div', `num flex-none text-[13.5px] font-semibold ${o.tipo === 'receita' ? 'up' : 'down'}`,
      signed(o.tipo === 'receita' ? o.valor : -o.valor));
    row.appendChild(val);

    const b = botaoIcone(ICO.check, o.tipo === 'receita' ? 'Marcar como recebido' : 'Marcar como pago',
      'btn btn-sm btn-icon flex-none');
    b.dataset['acao'] = 'pagar';
    b.dataset['base'] = o.baseId;
    b.dataset['idx'] = String(o.idx);
    row.appendChild(b);

    host.appendChild(row);
  }
}

/* ══════════════════════════ lista de lançamentos ══════════════════════════ */

function ordenar(lista: Ocorrencia[]): Ocorrencia[] {
  const { campo, dir } = ui.ordem;
  const sinal = dir === 'asc' ? 1 : -1;
  return [...lista].sort((a, b) => {
    let c = 0;
    if (campo === 'valor') c = a.valor - b.valor;
    else if (campo === 'data') c = a.data.localeCompare(b.data);
    else c = String(a[campo]).localeCompare(String(b[campo]), 'pt-BR');
    return c * sinal || a.data.localeCompare(b.data);
  });
}

function renderTabela(lista: Ocorrencia[]): void {
  const body = $('#tbl-body');
  body.textContent = '';

  const visiveis = ordenar(lista.filter(o => (!ui.diaSel || o.data === ui.diaSel)));

  $('#tbl-vazio').hidden = visiveis.length > 0;
  $('#tbl-sub').textContent = ui.diaSel
    ? `${visiveis.length} em ${fmtDataLonga(ui.diaSel)}`
    : `${visiveis.length} no período · ${mesesDaJanela().length === 1 ? ymTitulo(ui.mesRef) : mesesDaJanela().length + ' meses até ' + ymTitulo(ui.mesRef)}`;

  /* setas de ordenação */
  for (const s of $$('[data-arrow]')) {
    s.textContent = s.dataset['arrow'] === ui.ordem.campo ? (ui.ordem.dir === 'asc' ? '↑' : '↓') : '';
  }

  const hj = hoje();
  for (const o of visiveis) {
    const tr = elemento('tr');
    tr.dataset['base'] = o.baseId;
    tr.dataset['idx'] = String(o.idx);

    /* data */
    const tdData = elemento('td', 'num t-sec');
    tdData.appendChild(elemento('span', '', fmtDataCurta(o.data)));
    const ano = parseISO(o.data).getFullYear();
    if (ano !== hj.getFullYear()) tdData.appendChild(elemento('span', 't-mut', '/' + String(ano).slice(2)));
    tr.appendChild(tdData);

    /* descrição */
    const tdDesc = elemento('td');
    const wrap = elemento('div', 'flex items-center gap-1.5');
    const seta = elemento('span', o.tipo === 'receita' ? 'up' : 'down', o.tipo === 'receita' ? '↑' : '↓');
    seta.setAttribute('aria-hidden', 'true');
    seta.style.fontSize = '12px';
    wrap.appendChild(seta);
    wrap.appendChild(elemento('span', 'font-medium', o.descricao));
    if (o.recorrente) {
      const r = elemento('span', 't-mut flex-none');
      r.innerHTML = ICO.repeat;
      r.title = o.recorrencia === 'mensal' ? 'Repete todo mês' : `Parcelado em ${o.serieTotal}x`;
      wrap.appendChild(r);
    }
    tdDesc.appendChild(wrap);
    tr.appendChild(tdDesc);

    /* categoria */
    tr.appendChild(elemento('td', 't-sec', o.categoria));

    /* status: texto + cor, nunca cor sozinha */
    const tdSt = elemento('td');
    const atrasado = !o.pago && parseISO(o.data) < hj;
    tdSt.appendChild(pill(
      o.pago ? (o.tipo === 'receita' ? 'Recebido' : 'Pago') : atrasado ? 'Vencido' : 'Previsto',
      o.pago ? 'pill-up' : atrasado ? 'pill-down' : 'pill-warn',
    ));
    tr.appendChild(tdSt);

    /* valor com sinal */
    const tdVal = elemento('td', `r num font-semibold ${o.tipo === 'receita' ? 'up' : 'down'}`,
      signed(o.tipo === 'receita' ? o.valor : -o.valor));
    tr.appendChild(tdVal);

    /* ações */
    const tdAc = elemento('td', 'r');
    const acoes = elemento('div', 'row-actions');
    const bPagar = botaoIcone(o.pago ? ICO.undo : ICO.check,
      o.pago ? 'Desmarcar' : o.tipo === 'receita' ? 'Marcar como recebido' : 'Marcar como pago');
    bPagar.dataset['acao'] = 'pagar';
    const bEditar = botaoIcone(ICO.edit, 'Editar');
    bEditar.dataset['acao'] = 'editar';
    const bExcluir = botaoIcone(ICO.trash, 'Excluir', 'btn btn-sm btn-ghost btn-icon btn-danger');
    bExcluir.dataset['acao'] = 'excluir';
    acoes.append(bPagar, bEditar, bExcluir);
    tdAc.appendChild(acoes);
    tr.appendChild(tdAc);

    body.appendChild(tr);
  }

  const t = totais(visiveis);
  $('#tot-receita').textContent = money(t.receita);
  $('#tot-despesa').textContent = money(t.despesa);
  const saldo = t.receita - t.despesa;
  const elS = $('#tot-saldo');
  elS.textContent = signed(saldo);
  elS.className = 'num font-semibold ' + (saldo >= 0 ? 'up' : 'down');
}

/* ══════════════════════════ filtros e cabeçalho ══════════════════════════ */

function renderControles(): void {
  $('#lbl-mes').textContent = ymTitulo(ui.mesRef);

  const marcar = (sel: string, valor: string): void => {
    for (const b of $$<HTMLButtonElement>(`${sel} > button`)) {
      b.setAttribute('aria-pressed', String(b.dataset['v'] === valor));
    }
  };
  marcar('#seg-periodo', ui.periodo);
  marcar('#seg-tipo', ui.tipo);
  marcar('#seg-status', ui.status);

  /* select de categorias, preservando a escolha atual */
  const sel = $<HTMLSelectElement>('#f-categoria');
  const usadas = categoriasEmUso();
  const assinatura = usadas.join('|');
  if (sel.dataset['sig'] !== assinatura) {
    sel.dataset['sig'] = assinatura;
    sel.textContent = '';
    sel.appendChild(new Option('Todas', 'todas'));
    for (const c of usadas) sel.appendChild(new Option(c, c));
  }
  if (ui.categoria !== 'todas' && !usadas.includes(ui.categoria)) ui.categoria = 'todas';
  sel.value = ui.categoria;

  /* datalist do formulário */
  const dl = $('#dl-categorias');
  const todas = Array.from(new Set([...CATS.receita, ...CATS.despesa, ...usadas]))
    .sort((a, b) => a.localeCompare(b, 'pt-BR'));
  if (dl.dataset['sig'] !== todas.join('|')) {
    dl.dataset['sig'] = todas.join('|');
    dl.textContent = '';
    for (const c of todas) dl.appendChild(new Option(c, c));
  }

  $('#banner-demo').hidden = !store.demo || store.lancamentos.length === 0;

  const info = $('#dados-info');
  const nOc = store.lancamentos.length;
  info.textContent = nOc
    ? `${nOc} ${nOc === 1 ? 'lançamento cadastrado' : 'lançamentos cadastrados'}`
      + ` (séries recorrentes contam como um).`
    : 'Nenhum lançamento cadastrado ainda.';
}

/* ══════════════════════════ orquestração ══════════════════════════ */

function render(): void {
  renderControles();

  const lista = ocorrenciasDoPeriodo();
  const meses = mesesDaJanela();
  const barras = barrasPorMes(lista, meses);

  renderKPIs(totais(lista));

  legenda($('#leg-mensal'), [
    { nome: 'Receita realizada', cor: C.receita },
    { nome: 'Receita prevista', cor: C.receita, vazado: true },
    { nome: 'Despesa realizada', cor: C.despesa },
    { nome: 'Despesa prevista', cor: C.despesa, vazado: true },
  ]);
  legenda($('#leg-saldo'), [
    { nome: 'Realizado', cor: C.ink, linha: true },
    { nome: 'Projeção', cor: C.ink, linha: true, tracejado: true },
  ]);

  graficoMensal($('#chart-mensal'), barras);
  graficoSaldo($('#chart-saldo'), saldoAcumulado(barras));
  graficoCategoria($('#chart-categoria'), porCategoria(lista));
  renderTabelaMensal(barras);

  renderCalendario();
  renderAgenda();
  renderTabela(lista);
}

/** Redesenha só os gráficos — usado no resize, sem recalcular a tela toda. */
function redesenharGraficos(): void {
  const lista = ocorrenciasDoPeriodo();
  const barras = barrasPorMes(lista, mesesDaJanela());
  graficoMensal($('#chart-mensal'), barras);
  graficoSaldo($('#chart-saldo'), saldoAcumulado(barras));
  graficoCategoria($('#chart-categoria'), porCategoria(lista));
  sparkline($('#spark-receita'), serie12Meses('receita'), C.receita);
  sparkline($('#spark-despesa'), serie12Meses('despesa'), C.despesa);
}
