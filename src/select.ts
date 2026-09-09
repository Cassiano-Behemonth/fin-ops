/* ============================================================================
   Consultas sobre o estado: expandir recorrências, recortar o período,
   aplicar os filtros e agregar o que cada gráfico precisa.

   Nada aqui grava nada — só lê `store` e `ui`.
   ========================================================================== */

/**
 * Expande um lançamento nas ocorrências que caem em [de, ate].
 *
 * Séries "todo mês" são infinitas por definição, então param no horizonte
 * (36 meses à frente de hoje) ou na data limite, o que vier primeiro.
 */
function ocorrencias(l: Lancamento, de: Date, ate: Date): Ocorrencia[] {
  const out: Ocorrencia[] = [];
  const inicio = parseISO(l.data);
  const total = l.recorrencia === 'nenhuma' ? 1
    : l.recorrencia === 'parcelada' ? (l.parcelas ?? 1)
    : Infinity;
  const limite = l.recorrenciaFim ? parseISO(l.recorrenciaFim) : null;
  const teto = addMonths(hoje(), HORIZONTE_MESES);

  for (let i = 0; i < total; i++) {
    const d = addMonths(inicio, i);
    if (d > teto) break;
    if (limite && d > limite) break;
    if (d > ate) break;
    if (d < de) continue;

    const ov = l.overrides[String(i)] ?? {};
    if (ov.pulado) continue;

    out.push({
      baseId: l.id,
      idx: i,
      key: `${l.id}#${i}`,
      tipo: l.tipo,
      descricao: l.recorrencia === 'parcelada' ? `${l.descricao} (${i + 1}/${l.parcelas})` : l.descricao,
      descricaoBase: l.descricao,
      categoria: l.categoria,
      valor: typeof ov.valor === 'number' && Number.isFinite(ov.valor) ? ov.valor : l.valor,
      data: toISO(d),
      // numa série só a primeira parcela herda o `pago` do lançamento-base;
      // as outras dependem de um override explícito
      pago: typeof ov.pago === 'boolean' ? ov.pago : (i === 0 ? l.pago : false),
      recorrente: l.recorrencia !== 'nenhuma',
      recorrencia: l.recorrencia,
      serieTotal: l.recorrencia === 'parcelada' ? l.parcelas : null,
    });
  }
  return out;
}

/** Todas as ocorrências do intervalo, ordenadas por data. */
function todasOcorrencias(de: Date, ate: Date): Ocorrencia[] {
  const out: Ocorrencia[] = [];
  for (const l of store.lancamentos) out.push(...ocorrencias(l, de, ate));
  out.sort((a, b) => a.data.localeCompare(b.data)
    || a.descricao.localeCompare(b.descricao, 'pt-BR'));
  return out;
}

/* ------------------------------ recorte do período ------------------------------ */

interface Janela { de: Date; ate: Date }

/** O período escolhido nos filtros, sempre terminando no mês âncora. */
function janela(): Janela {
  const [y, m] = ymPartes(ui.mesRef);
  const ancora = new Date(y, m - 1, 1);

  if (ui.periodo === 'ano') {
    return { de: new Date(y, 0, 1), ate: new Date(y, 11, 31) };
  }
  if (ui.periodo === 'mes') {
    return { de: ancora, ate: new Date(y, m, 0) };
  }
  const n = ui.periodo === '3m' ? 3 : ui.periodo === '6m' ? 6 : 12;
  const de = addMonths(ancora, -(n - 1));
  de.setDate(1);
  return { de, ate: new Date(y, m, 0) };
}

/** As chaves `YYYY-MM` que a janela cobre, em ordem. */
function mesesDaJanela(): string[] {
  const { de, ate } = janela();
  const out: string[] = [];
  let c = new Date(de.getFullYear(), de.getMonth(), 1);
  while (c <= ate) { out.push(ym(c)); c = addMonths(c, 1); }
  return out;
}

/* ------------------------------ filtros ------------------------------ */

/**
 * Tipo, status, categoria e busca valem para tudo que está abaixo da barra
 * de filtros. O dia clicado no calendário afeta só a lista de lançamentos,
 * por isso o `ignorarDia`.
 */
function passaFiltros(o: Ocorrencia, opts: { ignorarDia?: boolean } = {}): boolean {
  if (ui.tipo !== 'todos' && o.tipo !== ui.tipo) return false;
  if (ui.status === 'realizado' && !o.pago) return false;
  if (ui.status === 'previsto' && o.pago) return false;
  if (ui.categoria !== 'todas' && o.categoria !== ui.categoria) return false;

  if (ui.busca) {
    const q = ui.busca.toLowerCase();
    if (!o.descricao.toLowerCase().includes(q) && !o.categoria.toLowerCase().includes(q)) return false;
  }
  if (!opts.ignorarDia && ui.diaSel && o.data !== ui.diaSel) return false;
  return true;
}

/** Ocorrências do período que passam nos filtros (menos o dia do calendário). */
function ocorrenciasDoPeriodo(): Ocorrencia[] {
  const { de, ate } = janela();
  return todasOcorrencias(de, ate).filter(o => passaFiltros(o, { ignorarDia: true }));
}

/* ------------------------------ agregações ------------------------------ */

function totais(lista: Ocorrencia[]): Totais {
  const t: Totais = {
    receita: 0, despesa: 0, receitaReal: 0, despesaReal: 0,
    aReceber: 0, aPagar: 0, atrasadoValor: 0, atrasadoN: 0,
  };
  const h = hoje();

  for (const o of lista) {
    if (o.tipo === 'receita') {
      t.receita += o.valor;
      if (o.pago) t.receitaReal += o.valor; else t.aReceber += o.valor;
    } else {
      t.despesa += o.valor;
      if (o.pago) t.despesaReal += o.valor; else t.aPagar += o.valor;
    }
    if (!o.pago && parseISO(o.data) < h) {
      t.atrasadoValor += o.valor;
      t.atrasadoN++;
    }
  }
  return t;
}

/** Uma barra por mês, separando o que já aconteceu do que é previsão. */
function barrasPorMes(lista: Ocorrencia[], meses: string[]): BarraMes[] {
  const mapa = new Map<string, BarraMes>(
    meses.map(m => [m, { mes: m, rR: 0, rP: 0, dR: 0, dP: 0 }]),
  );
  for (const o of lista) {
    const b = mapa.get(o.data.slice(0, 7));
    if (!b) continue;
    if (o.tipo === 'receita') { if (o.pago) b.rR += o.valor; else b.rP += o.valor; }
    else                      { if (o.pago) b.dR += o.valor; else b.dP += o.valor; }
  }
  return meses.map(m => mapa.get(m)!);
}

/** Saldo somado mês após mês, dentro da janela. */
function saldoAcumulado(barras: BarraMes[]): PontoSaldo[] {
  let acum = 0;
  return barras.map(b => {
    const receita = b.rR + b.rP;
    const despesa = b.dR + b.dP;
    acum += receita - despesa;
    return { mes: b.mes, receita, despesa, acum };
  });
}

/**
 * Despesas por categoria, maiores primeiro. Passando de 7 fatias, a cauda
 * vira "Outras": mais que isso e as fatias vizinhas deixam de ser legíveis.
 */
function porCategoria(lista: Ocorrencia[], maxFatias = 7): FatiaCategoria[] {
  const mapa = new Map<string, FatiaCategoria>();
  for (const o of lista) {
    if (o.tipo !== 'despesa') continue;
    const f = mapa.get(o.categoria) ?? { nome: o.categoria, valor: 0, n: 0 };
    f.valor += o.valor;
    f.n++;
    mapa.set(o.categoria, f);
  }
  const todas = Array.from(mapa.values()).sort((a, b) => b.valor - a.valor);
  if (todas.length <= maxFatias) return todas;

  const cabeca = todas.slice(0, maxFatias - 1);
  const cauda = todas.slice(maxFatias - 1);
  cabeca.push({
    nome: `Outras (${cauda.length})`,
    valor: cauda.reduce((s, f) => s + f.valor, 0),
    n: cauda.reduce((s, f) => s + f.n, 0),
  });
  return cabeca;
}

/** Série de 12 meses para as sparklines dos indicadores. */
function serie12Meses(tipo: Tipo): number[] {
  const [y, m] = ymPartes(ui.mesRef);
  const fim = new Date(y, m, 0);
  const de = addMonths(new Date(y, m - 1, 1), -11);
  const meses = mesesDaJanela12(de, fim);
  const soma = new Map<string, number>(meses.map(k => [k, 0]));
  for (const o of todasOcorrencias(de, fim)) {
    if (o.tipo !== tipo) continue;
    const k = o.data.slice(0, 7);
    if (soma.has(k)) soma.set(k, soma.get(k)! + o.valor);
  }
  return meses.map(k => soma.get(k)!);
}

function mesesDaJanela12(de: Date, ate: Date): string[] {
  const out: string[] = [];
  let c = new Date(de.getFullYear(), de.getMonth(), 1);
  while (c <= ate) { out.push(ym(c)); c = addMonths(c, 1); }
  return out;
}

/** Pendências dos próximos N dias (inclui o que já está atrasado). */
function agenda(dias = 45): Ocorrencia[] {
  const h = hoje();
  const de = addMonths(h, -3);           // atrasados de até 3 meses ainda aparecem
  const ate = new Date(h.getFullYear(), h.getMonth(), h.getDate() + dias);
  return todasOcorrencias(de, ate)
    .filter(o => !o.pago)
    .filter(o => ui.tipo === 'todos' || o.tipo === ui.tipo)
    .filter(o => ui.categoria === 'todas' || o.categoria === ui.categoria);
}

/** Todas as categorias em uso, para alimentar o filtro e o datalist. */
function categoriasEmUso(): string[] {
  const s = new Set<string>();
  for (const l of store.lancamentos) s.add(l.categoria);
  return Array.from(s).sort((a, b) => a.localeCompare(b, 'pt-BR'));
}
