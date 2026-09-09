"use strict";
/* ============================================================================
   Finanças · Behe — tipos do domínio.

   Um "lançamento" é o registro que você cadastra. Se ele repete, não são
   gravadas várias linhas: cada repetição é derivada na hora como uma
   "Ocorrencia". O que muda numa repetição específica (paguei essa, pulei
   aquela) fica em `overrides`, indexado pelo número da parcela.
   ========================================================================== */
/* ============================================================================
   Cores, seletores e formatação.
   ========================================================================== */
/* --- tokens de cor usados dentro do SVG (o CSS tem os mesmos em :root) ---
   O par verde/vermelho foi validado contra o fundo escuro #141414:
   ΔE 9,1 em deuteranopia e 34,4 em visão normal — passa a régua de daltonismo.
   A diferença de luminosidade entre os dois é de propósito: é ela que separa
   verde de vermelho para quem não distingue matiz. Mesmo assim, cor nunca
   carrega sentido sozinha aqui — todo valor tem sinal, rótulo e linha na tabela. */
const C = {
    receita: '#19c37d',
    despesa: '#e5484d',
    grid: '#202020',
    axis: '#2f2f2c',
    surface: '#141414',
    ink: '#f4f4f2',
    ink2: '#a6a6a1',
    ink3: '#78786f',
};
/* ------------------------------ DOM ------------------------------ */
/** Como todo id abaixo existe no index.html, o não-nulo é assumido. */
function $(sel, raiz = document) {
    const n = raiz.querySelector(sel);
    if (!n)
        throw new Error(`Elemento não encontrado: ${sel}`);
    return n;
}
function $$(sel, raiz = document) {
    return Array.from(raiz.querySelectorAll(sel));
}
/* ------------------------------ números ------------------------------ */
const fmtBRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const fmtBRL0 = new Intl.NumberFormat('pt-BR', {
    style: 'currency', currency: 'BRL', maximumFractionDigits: 0,
});
const money = (v) => fmtBRL.format(v || 0);
const money0 = (v) => fmtBRL0.format(v || 0);
/** Valor com sinal explícito na frente — a cor nunca é o único indicador. */
function signed(v) {
    const s = v > 0 ? '+' : v < 0 ? '−' : '';
    return s + fmtBRL.format(Math.abs(v || 0));
}
/** Rótulo curto de eixo: `12,4 mil`, `1,2 mi`. */
function axisMoney(v) {
    const a = Math.abs(v);
    if (a >= 1e6)
        return (v / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' mi';
    if (a >= 1000)
        return (v / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' mil';
    return v.toLocaleString('pt-BR');
}
const pct = (parte, total) => total ? (parte / total * 100).toFixed(1).replace('.', ',') + '%' : '—';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
/* ------------------------------ categorias ------------------------------ */
const CATS = {
    receita: ['Salário', 'Freelance', 'Investimentos', 'Aluguel recebido', 'Reembolso', 'Bônus', 'Outros'],
    despesa: ['Moradia', 'Alimentação', 'Transporte', 'Saúde', 'Educação', 'Lazer', 'Assinaturas',
        'Cartão de crédito', 'Impostos', 'Compras', 'Outros'],
};
/* ============================================================================
   Datas. Tudo em horário local e no formato ISO `YYYY-MM-DD`.

   Nunca use `new Date('2026-01-01')`: essa forma é interpretada como UTC e,
   em fuso negativo como o do Brasil, volta o dia anterior. Daí `parseISO`.
   ========================================================================== */
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
    'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const MES_ABR = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun',
    'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const DIAS_ABR = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const RE_ISO = /^\d{4}-\d{2}-\d{2}$/;
function parseISO(s) {
    const [y, m, d] = s.split('-').map(Number);
    return new Date(y, m - 1, d);
}
function toISO(d) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
/** Hoje, zerado na meia-noite local. */
function hoje() {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
}
/** Chave de mês `YYYY-MM` (ordenável como string). */
const ym = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
const ymPartes = (k) => {
    const [y, m] = k.split('-').map(Number);
    return [y, m];
};
/** `set 26` */
function ymLabel(k) {
    const [y, m] = ymPartes(k);
    return `${MES_ABR[m - 1]} ${String(y).slice(2)}`;
}
/** `setembro de 2026` */
function ymLabelLongo(k) {
    const [y, m] = ymPartes(k);
    return `${MESES[m - 1]} de ${y}`;
}
/** Título do seletor de mês: `Setembro 2026`. */
function ymTitulo(k) {
    const [y, m] = ymPartes(k);
    const nome = MESES[m - 1];
    return nome.charAt(0).toUpperCase() + nome.slice(1) + ' ' + y;
}
/**
 * Soma meses grudando no fim do mês quando o dia não existe:
 * 31/jan + 1 mês = 28/fev (e não 03/mar, como faria setMonth).
 */
function addMonths(d, n) {
    const alvo = new Date(d.getFullYear(), d.getMonth() + n, 1);
    const ultimoDia = new Date(alvo.getFullYear(), alvo.getMonth() + 1, 0).getDate();
    alvo.setDate(Math.min(d.getDate(), ultimoDia));
    return alvo;
}
const diffDias = (a, b) => Math.round((a.getTime() - b.getTime()) / 86400000);
/** `09/09` */
function fmtDataCurta(iso) {
    const d = parseISO(iso);
    return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
}
/** `09/09/2026` */
function fmtDataLonga(iso) {
    const d = parseISO(iso);
    return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
}
/** "hoje", "amanhã", "em 5 dias", "atrasado 3 dias". */
function comoFalta(iso) {
    const dias = diffDias(parseISO(iso), hoje());
    if (dias < 0) {
        const n = Math.abs(dias);
        return { texto: `atrasado ${n} ${n === 1 ? 'dia' : 'dias'}`, dias, atrasado: true };
    }
    if (dias === 0)
        return { texto: 'hoje', dias, atrasado: false };
    if (dias === 1)
        return { texto: 'amanhã', dias, atrasado: false };
    return { texto: `em ${dias} dias`, dias, atrasado: false };
}
/* ============================================================================
   Persistência e mutações.

   Os dados moram no localStorage deste navegador. Não existe servidor, não
   existe requisição de rede: o site é um arquivo que você abre.
   ========================================================================== */
const CHAVE = 'financeiro-behe:v1';
const HORIZONTE_MESES = 36; // até onde uma série "todo mês" é projetada
const store = { lancamentos: [], demo: false };
const ui = {
    mesRef: ym(hoje()),
    periodo: '6m',
    tipo: 'todos',
    status: 'todos',
    categoria: 'todas',
    busca: '',
    diaSel: null,
    ordem: { campo: 'data', dir: 'asc' },
    tabelaMensal: false,
};
function salvar() {
    try {
        const dados = { v: 1, demo: store.demo, lancamentos: store.lancamentos };
        localStorage.setItem(CHAVE, JSON.stringify(dados));
    }
    catch (e) {
        // aba privada, storage cheio ou bloqueado: a sessão segue, só não persiste
        console.warn('Não foi possível gravar no localStorage.', e);
    }
}
function carregar() {
    let bruto = null;
    try {
        bruto = localStorage.getItem(CHAVE);
    }
    catch (e) {
        console.warn('localStorage indisponível.', e);
    }
    if (!bruto) {
        store.lancamentos = dadosExemplo();
        store.demo = true;
        salvar();
        return;
    }
    try {
        const d = JSON.parse(bruto);
        store.lancamentos = Array.isArray(d.lancamentos)
            ? d.lancamentos.map(normalizar).filter((l) => l !== null)
            : [];
        store.demo = d.demo === true;
    }
    catch (e) {
        console.warn('Dados salvos ilegíveis; começando vazio.', e);
        store.lancamentos = [];
        store.demo = false;
    }
}
/**
 * Aceita registro de qualquer procedência (backup antigo, JSON editado à mão)
 * e devolve um Lancamento válido — ou null, se não houver como salvar.
 */
function normalizar(bruto) {
    if (!bruto || typeof bruto !== 'object')
        return null;
    const l = bruto;
    const valor = Math.abs(Number(l['valor']));
    if (!Number.isFinite(valor) || valor <= 0)
        return null;
    const data = String(l['data'] ?? '');
    if (!RE_ISO.test(data))
        return null;
    const rec = l['recorrencia'] === 'mensal' ? 'mensal'
        : l['recorrencia'] === 'parcelada' ? 'parcelada' : 'nenhuma';
    const fim = String(l['recorrenciaFim'] ?? '');
    return {
        id: typeof l['id'] === 'string' && l['id'] ? l['id'] : uid(),
        tipo: l['tipo'] === 'receita' ? 'receita' : 'despesa',
        descricao: String(l['descricao'] ?? '').trim().slice(0, 120) || '(sem descrição)',
        categoria: String(l['categoria'] ?? '').trim().slice(0, 60) || 'Outros',
        valor: Math.round(valor * 100) / 100,
        data,
        pago: l['pago'] === true,
        recorrencia: rec,
        parcelas: rec === 'parcelada' ? clamp(Math.round(Number(l['parcelas']) || 2), 2, 120) : null,
        recorrenciaFim: rec === 'mensal' && RE_ISO.test(fim) ? fim : null,
        overrides: (l['overrides'] && typeof l['overrides'] === 'object')
            ? l['overrides']
            : {},
    };
}
function upsertLancamento(dados, id) {
    if (id) {
        const i = store.lancamentos.findIndex(l => l.id === id);
        if (i >= 0) {
            const antes = store.lancamentos[i];
            // se a forma da série mudou, os overrides antigos apontam para
            // parcelas que já não existem — melhor descartá-los que mentir
            const mudouSerie = antes.data !== dados.data
                || antes.recorrencia !== dados.recorrencia
                || antes.parcelas !== dados.parcelas;
            const novo = normalizar({ ...dados, id, overrides: mudouSerie ? {} : antes.overrides });
            if (novo)
                store.lancamentos[i] = novo;
        }
    }
    else {
        const novo = normalizar({ ...dados, id: uid(), overrides: {} });
        if (novo)
            store.lancamentos.push(novo);
    }
    store.demo = false;
    salvar();
}
function setPago(baseId, idx, pago) {
    const l = store.lancamentos.find(x => x.id === baseId);
    if (!l)
        return;
    if (l.recorrencia === 'nenhuma')
        l.pago = pago;
    l.overrides[String(idx)] = { ...l.overrides[String(idx)], pago };
    salvar();
}
function excluirSerie(baseId) {
    store.lancamentos = store.lancamentos.filter(l => l.id !== baseId);
    salvar();
}
/** Numa série, "excluir" uma parcela só a marca como pulada. */
function excluirOcorrencia(baseId, idx) {
    const l = store.lancamentos.find(x => x.id === baseId);
    if (!l)
        return;
    if (l.recorrencia === 'nenhuma') {
        excluirSerie(baseId);
        return;
    }
    l.overrides[String(idx)] = { ...l.overrides[String(idx)], pulado: true };
    salvar();
}
function apagarTudo() {
    store.lancamentos = [];
    store.demo = false;
    salvar();
}
/* ------------------------------ backup ------------------------------ */
function exportar() {
    const blob = new Blob([JSON.stringify({ v: 1, demo: false, lancamentos: store.lancamentos }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `financas-behe-${toISO(hoje())}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
/** Devolve quantos lançamentos entraram, ou null se o arquivo não servir. */
function importar(texto) {
    try {
        const d = JSON.parse(texto);
        const lista = Array.isArray(d) ? d
            : (d && typeof d === 'object' && Array.isArray(d.lancamentos))
                ? d.lancamentos
                : null;
        if (!lista)
            return null;
        const ok = lista.map(normalizar).filter((l) => l !== null);
        store.lancamentos = ok;
        store.demo = false;
        salvar();
        return ok.length;
    }
    catch {
        return null;
    }
}
/* ------------------------------ dados de exemplo ------------------------------ */
/**
 * Um mês de exemplo só para o painel não nascer vazio. As datas são relativas
 * a hoje, então o exemplo faz sentido em qualquer mês que você abrir.
 */
function dadosExemplo() {
    const h = hoje();
    const dia = (n, offMes = 0) => {
        const base = new Date(h.getFullYear(), h.getMonth() + offMes, 1);
        const ultimo = new Date(base.getFullYear(), base.getMonth() + 1, 0).getDate();
        base.setDate(Math.min(n, ultimo));
        return toISO(base);
    };
    const bruto = [
        // entradas fixas
        { tipo: 'receita', descricao: 'Salário', categoria: 'Salário', valor: 9800, data: dia(5, -5), pago: true, recorrencia: 'mensal' },
        { tipo: 'receita', descricao: 'Aluguel do kitnet', categoria: 'Aluguel recebido', valor: 1450, data: dia(10, -5), pago: true, recorrencia: 'mensal' },
        // entradas pontuais
        { tipo: 'receita', descricao: 'Freela landing page', categoria: 'Freelance', valor: 2600, data: dia(18, -2), pago: true },
        { tipo: 'receita', descricao: 'Dividendos', categoria: 'Investimentos', valor: 312.4, data: dia(15, -1), pago: true },
        { tipo: 'receita', descricao: 'Freela dashboard', categoria: 'Freelance', valor: 3200, data: dia(22), pago: false },
        // saídas fixas
        { tipo: 'despesa', descricao: 'Aluguel', categoria: 'Moradia', valor: 2350, data: dia(8, -5), pago: true, recorrencia: 'mensal' },
        { tipo: 'despesa', descricao: 'Condomínio', categoria: 'Moradia', valor: 620, data: dia(8, -5), pago: true, recorrencia: 'mensal' },
        { tipo: 'despesa', descricao: 'Plano de saúde', categoria: 'Saúde', valor: 489.9, data: dia(12, -5), pago: true, recorrencia: 'mensal' },
        { tipo: 'despesa', descricao: 'Internet 600MB', categoria: 'Moradia', valor: 119.9, data: dia(20, -5), pago: true, recorrencia: 'mensal' },
        { tipo: 'despesa', descricao: 'Academia', categoria: 'Saúde', valor: 129, data: dia(15, -5), pago: true, recorrencia: 'mensal' },
        { tipo: 'despesa', descricao: 'Spotify + Netflix', categoria: 'Assinaturas', valor: 76.8, data: dia(3, -5), pago: true, recorrencia: 'mensal' },
        { tipo: 'despesa', descricao: 'Fatura do cartão', categoria: 'Cartão de crédito', valor: 2180, data: dia(14, -5), pago: true, recorrencia: 'mensal' },
        // saídas do mês corrente
        { tipo: 'despesa', descricao: 'Mercado', categoria: 'Alimentação', valor: 742.3, data: dia(6), pago: true },
        { tipo: 'despesa', descricao: 'Combustível', categoria: 'Transporte', valor: 310, data: dia(4), pago: true },
        { tipo: 'despesa', descricao: 'Restaurantes', categoria: 'Alimentação', valor: 268.5, data: dia(9), pago: true },
        { tipo: 'despesa', descricao: 'Cinema e bar', categoria: 'Lazer', valor: 184, data: dia(21), pago: false },
        { tipo: 'despesa', descricao: 'IPVA', categoria: 'Impostos', valor: 1240, data: dia(28), pago: false },
        // parcelamento em andamento
        { tipo: 'despesa', descricao: 'Notebook', categoria: 'Compras', valor: 583.25, data: dia(16, -3), pago: false, recorrencia: 'parcelada', parcelas: 12 },
    ];
    return bruto
        .map(l => normalizar(l))
        .filter((l) => l !== null)
        .map(l => {
        // No exemplo, tudo que já venceu está quitado. Sem isso o painel abriria
        // com meses de "vencido" acumulado e a demonstração ficaria confusa.
        // (Nos seus dados de verdade é o contrário: cada parcela só fica paga
        // quando você marca — é assim que a agenda cobra o que você esqueceu.)
        if (l.recorrencia === 'nenhuma')
            return l;
        const maxParcelas = l.recorrencia === 'parcelada' ? (l.parcelas ?? 0) : 60;
        for (let i = 0; i < maxParcelas; i++) {
            if (addMonths(parseISO(l.data), i) >= h)
                break;
            l.overrides[String(i)] = { pago: true };
        }
        return l;
    });
}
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
function ocorrencias(l, de, ate) {
    const out = [];
    const inicio = parseISO(l.data);
    const total = l.recorrencia === 'nenhuma' ? 1
        : l.recorrencia === 'parcelada' ? (l.parcelas ?? 1)
            : Infinity;
    const limite = l.recorrenciaFim ? parseISO(l.recorrenciaFim) : null;
    const teto = addMonths(hoje(), HORIZONTE_MESES);
    for (let i = 0; i < total; i++) {
        const d = addMonths(inicio, i);
        if (d > teto)
            break;
        if (limite && d > limite)
            break;
        if (d > ate)
            break;
        if (d < de)
            continue;
        const ov = l.overrides[String(i)] ?? {};
        if (ov.pulado)
            continue;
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
function todasOcorrencias(de, ate) {
    const out = [];
    for (const l of store.lancamentos)
        out.push(...ocorrencias(l, de, ate));
    out.sort((a, b) => a.data.localeCompare(b.data)
        || a.descricao.localeCompare(b.descricao, 'pt-BR'));
    return out;
}
/** O período escolhido nos filtros, sempre terminando no mês âncora. */
function janela() {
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
function mesesDaJanela() {
    const { de, ate } = janela();
    const out = [];
    let c = new Date(de.getFullYear(), de.getMonth(), 1);
    while (c <= ate) {
        out.push(ym(c));
        c = addMonths(c, 1);
    }
    return out;
}
/* ------------------------------ filtros ------------------------------ */
/**
 * Tipo, status, categoria e busca valem para tudo que está abaixo da barra
 * de filtros. O dia clicado no calendário afeta só a lista de lançamentos,
 * por isso o `ignorarDia`.
 */
function passaFiltros(o, opts = {}) {
    if (ui.tipo !== 'todos' && o.tipo !== ui.tipo)
        return false;
    if (ui.status === 'realizado' && !o.pago)
        return false;
    if (ui.status === 'previsto' && o.pago)
        return false;
    if (ui.categoria !== 'todas' && o.categoria !== ui.categoria)
        return false;
    if (ui.busca) {
        const q = ui.busca.toLowerCase();
        if (!o.descricao.toLowerCase().includes(q) && !o.categoria.toLowerCase().includes(q))
            return false;
    }
    if (!opts.ignorarDia && ui.diaSel && o.data !== ui.diaSel)
        return false;
    return true;
}
/** Ocorrências do período que passam nos filtros (menos o dia do calendário). */
function ocorrenciasDoPeriodo() {
    const { de, ate } = janela();
    return todasOcorrencias(de, ate).filter(o => passaFiltros(o, { ignorarDia: true }));
}
/* ------------------------------ agregações ------------------------------ */
function totais(lista) {
    const t = {
        receita: 0, despesa: 0, receitaReal: 0, despesaReal: 0,
        aReceber: 0, aPagar: 0, atrasadoValor: 0, atrasadoN: 0,
    };
    const h = hoje();
    for (const o of lista) {
        if (o.tipo === 'receita') {
            t.receita += o.valor;
            if (o.pago)
                t.receitaReal += o.valor;
            else
                t.aReceber += o.valor;
        }
        else {
            t.despesa += o.valor;
            if (o.pago)
                t.despesaReal += o.valor;
            else
                t.aPagar += o.valor;
        }
        if (!o.pago && parseISO(o.data) < h) {
            t.atrasadoValor += o.valor;
            t.atrasadoN++;
        }
    }
    return t;
}
/** Uma barra por mês, separando o que já aconteceu do que é previsão. */
function barrasPorMes(lista, meses) {
    const mapa = new Map(meses.map(m => [m, { mes: m, rR: 0, rP: 0, dR: 0, dP: 0 }]));
    for (const o of lista) {
        const b = mapa.get(o.data.slice(0, 7));
        if (!b)
            continue;
        if (o.tipo === 'receita') {
            if (o.pago)
                b.rR += o.valor;
            else
                b.rP += o.valor;
        }
        else {
            if (o.pago)
                b.dR += o.valor;
            else
                b.dP += o.valor;
        }
    }
    return meses.map(m => mapa.get(m));
}
/** Saldo somado mês após mês, dentro da janela. */
function saldoAcumulado(barras) {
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
function porCategoria(lista, maxFatias = 7) {
    const mapa = new Map();
    for (const o of lista) {
        if (o.tipo !== 'despesa')
            continue;
        const f = mapa.get(o.categoria) ?? { nome: o.categoria, valor: 0, n: 0 };
        f.valor += o.valor;
        f.n++;
        mapa.set(o.categoria, f);
    }
    const todas = Array.from(mapa.values()).sort((a, b) => b.valor - a.valor);
    if (todas.length <= maxFatias)
        return todas;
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
function serie12Meses(tipo) {
    const [y, m] = ymPartes(ui.mesRef);
    const fim = new Date(y, m, 0);
    const de = addMonths(new Date(y, m - 1, 1), -11);
    const meses = mesesDaJanela12(de, fim);
    const soma = new Map(meses.map(k => [k, 0]));
    for (const o of todasOcorrencias(de, fim)) {
        if (o.tipo !== tipo)
            continue;
        const k = o.data.slice(0, 7);
        if (soma.has(k))
            soma.set(k, soma.get(k) + o.valor);
    }
    return meses.map(k => soma.get(k));
}
function mesesDaJanela12(de, ate) {
    const out = [];
    let c = new Date(de.getFullYear(), de.getMonth(), 1);
    while (c <= ate) {
        out.push(ym(c));
        c = addMonths(c, 1);
    }
    return out;
}
/** Pendências dos próximos N dias (inclui o que já está atrasado). */
function agenda(dias = 45) {
    const h = hoje();
    const de = addMonths(h, -3); // atrasados de até 3 meses ainda aparecem
    const ate = new Date(h.getFullYear(), h.getMonth(), h.getDate() + dias);
    return todasOcorrencias(de, ate)
        .filter(o => !o.pago)
        .filter(o => ui.tipo === 'todos' || o.tipo === ui.tipo)
        .filter(o => ui.categoria === 'todas' || o.categoria === ui.categoria);
}
/** Todas as categorias em uso, para alimentar o filtro e o datalist. */
function categoriasEmUso() {
    const s = new Set();
    for (const l of store.lancamentos)
        s.add(l.categoria);
    return Array.from(s).sort((a, b) => a.localeCompare(b, 'pt-BR'));
}
/* ============================================================================
   Primitivas de SVG.

   Os gráficos são desenhados à mão em vez de virem de uma biblioteca porque
   cada detalhe importa: marca fina, ponta arredondada em 4px com a base reta
   no eixo, grade em fio de 1px sólido e 2px de respiro na cor do fundo
   separando segmentos empilhados — nada de contorno para separar marcas.
   ========================================================================== */
const NS = 'http://www.w3.org/2000/svg';
function el(tag, attrs = {}, texto) {
    const n = document.createElementNS(NS, tag);
    for (const k in attrs) {
        const v = attrs[k];
        if (v != null)
            n.setAttribute(k, String(v));
    }
    if (texto != null)
        n.appendChild(document.createTextNode(texto));
    return n;
}
/** Coluna: cantos arredondados só na ponta de cima, reta na base. */
function pathColuna(x, y, w, h, r = 4) {
    if (h <= 0 || w <= 0)
        return '';
    const rr = Math.min(r, w / 2, h);
    return `M${x},${y + h}L${x},${y + rr}Q${x},${y} ${x + rr},${y}`
        + `L${x + w - rr},${y}Q${x + w},${y} ${x + w},${y + rr}L${x + w},${y + h}Z`;
}
/** Segmento do meio de uma pilha: sem arredondar, a ponta não é dele. */
function pathReto(x, y, w, h) {
    return h <= 0 || w <= 0 ? '' : `M${x},${y}h${w}v${h}h${-w}Z`;
}
/** Barra horizontal: ponta arredondada à direita, reta encostada no eixo. */
function pathBarraH(x, y, w, h, r = 4) {
    if (w <= 0 || h <= 0)
        return '';
    const rr = Math.min(r, h / 2, w);
    return `M${x},${y}L${x + w - rr},${y}Q${x + w},${y} ${x + w},${y + rr}`
        + `L${x + w},${y + h - rr}Q${x + w},${y + h} ${x + w - rr},${y + h}L${x},${y + h}Z`;
}
/** Marcas de eixo em números redondos (0 / 2 mil / 4 mil), cobrindo min..max. */
function ticks(max, min = 0, alvo = 4) {
    let hiRef = max;
    if (hiRef === min)
        hiRef = min + 1;
    const bruto = (hiRef - min) / alvo;
    const mag = Math.pow(10, Math.floor(Math.log10(Math.abs(bruto) || 1)));
    const norm = bruto / mag;
    const passo = (norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 2.5 ? 2.5 : norm <= 5 ? 5 : 10) * mag;
    const lo = Math.floor(min / passo) * passo;
    const hi = Math.ceil(hiRef / passo) * passo;
    const out = [];
    for (let v = lo; v <= hi + passo * 1e-9; v += passo)
        out.push(Math.round(v * 1e6) / 1e6);
    return out.length ? out : [0, 1];
}
/* ------------------------------ tooltip ------------------------------ */
/* O tooltip enriquece, nunca é o único caminho: todo valor que ele mostra
   também está num rótulo direto, na tabela do gráfico ou na lista embaixo.
   Foco pelo teclado mostra exatamente o mesmo que o mouse.                */
function tooltipDe(host) {
    let t = host.querySelector(':scope > .tip');
    if (!t) {
        t = document.createElement('div');
        t.className = 'tip';
        t.setAttribute('role', 'status');
        host.appendChild(t);
    }
    return t;
}
function mostrarTip(host, x, y, titulo, linhas) {
    const t = tooltipDe(host);
    t.textContent = '';
    const h = document.createElement('div');
    h.className = 'tip-title';
    h.textContent = titulo; // textContent: rótulo é dado, não HTML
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
function esconderTip(host) {
    const t = host.querySelector(':scope > .tip');
    if (t)
        t.dataset['on'] = '0';
}
/* ------------------------------ legenda ------------------------------ */
/* Sempre presente a partir de duas séries: identidade nunca depende só de
   comparar cores. Uma série só dispensa legenda — o título já diz o que é. */
function legenda(host, itens) {
    host.textContent = '';
    for (const it of itens) {
        const w = document.createElement('span');
        w.className = 'legend-item';
        const s = document.createElement('span');
        s.className = it.linha ? 'legend-line' : 'legend-swatch';
        if (it.vazado) {
            s.style.background = 'transparent';
            s.style.boxShadow = `inset 0 0 0 1.5px ${it.cor}`;
        }
        else if (it.tracejado) {
            s.style.background = `repeating-linear-gradient(90deg,${it.cor} 0 4px,transparent 4px 7px)`;
        }
        else {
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
function vazio(host, altura, msg) {
    const d = document.createElement('div');
    d.className = 'empty';
    d.style.height = altura + 'px';
    d.style.display = 'grid';
    d.style.placeItems = 'center';
    d.textContent = msg;
    host.appendChild(d);
}
function limparGrafico(host) {
    host.querySelectorAll('svg, .empty').forEach(n => n.remove());
    esconderTip(host);
}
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
function graficoMensal(host, dados) {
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
    const topo = tk[tk.length - 1];
    const yEsc = (v) => pad.t + ph - (v / topo) * ph;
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
    const gapPar = 4; // ar entre as duas colunas
    const barW = clamp((bandaW - gapPar - 14) / 2, 5, 24); // marca fina: teto de 24px
    const rotular = bandaW >= 78; // rótulo direto só se couber
    /* realce da faixa sob o cursor, atrás de tudo */
    const faixa = el('rect', {
        x: 0, y: pad.t, width: bandaW, height: ph, rx: 6,
        fill: 'rgba(255,255,255,.035)', opacity: 0, 'pointer-events': 'none',
    });
    svg.appendChild(faixa);
    dados.forEach((d, i) => {
        const cx = pad.l + bandaW * i + bandaW / 2;
        const colunas = [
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
                const respiro = temReal ? 2 : 0; // 2px na cor do fundo separam os segmentos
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
        }, dados.length > 13 ? ymLabel(d.mes).split(' ')[0] : ymLabel(d.mes)));
        /* alvo de hover ocupando a faixa inteira — ninguém precisa acertar a coluna */
        const saldo = (d.rR + d.rP) - (d.dR + d.dP);
        const hit = el('rect', {
            x: pad.l + bandaW * i, y: pad.t, width: bandaW, height: ph,
            fill: 'transparent', tabindex: 0, role: 'button',
            'aria-label': `${ymLabelLongo(d.mes)}: receitas ${money(d.rR + d.rP)}, `
                + `despesas ${money(d.dR + d.dP)}, saldo ${signed(saldo)}`,
        });
        const mostrar = (ev) => {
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
        const sair = () => { esconderTip(host); faixa.setAttribute('opacity', '0'); };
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
function graficoSaldo(host, dados) {
    limparGrafico(host);
    const W = host.clientWidth || 560;
    const H = 246;
    if (!dados.length) {
        vazio(host, H - 40, 'Sem movimentação neste período.');
        return;
    }
    if (dados.length < 2) {
        // um mês sozinho renderiza um ponto solto, que não é uma curva
        vazio(host, H - 40, 'Escolha 3 meses ou mais no filtro de período para ver a curva.');
        return;
    }
    const pad = { t: 22, r: 64, b: 34, l: 58 }; // r: cabe o rótulo na ponta da linha
    const pw = Math.max(60, W - pad.l - pad.r);
    const ph = H - pad.t - pad.b;
    const vals = dados.map(d => d.acum);
    const tk = ticks(Math.max(...vals, 0), Math.min(...vals, 0));
    const lo = tk[0];
    const hi = tk[tk.length - 1];
    const yEsc = (v) => pad.t + ph - ((v - lo) / (hi - lo || 1)) * ph;
    const xEsc = (i) => dados.length === 1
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
    const pts = dados.map((d, i) => [xEsc(i), yEsc(d.acum)]);
    const linha = (arr) => arr.map((p, i) => (i ? 'L' : 'M') + p[0] + ',' + p[1]).join('');
    /* área de apoio: só um véu de 9%, nunca um bloco saturado */
    const ultimo = dados[dados.length - 1];
    if (pts.length > 1) {
        const y0 = yEsc(clamp(0, lo, hi));
        svg.appendChild(el('path', {
            d: `${linha(pts)}L${pts[pts.length - 1][0]},${y0}L${pts[0][0]},${y0}Z`,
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
    const fim = pts[pts.length - 1];
    svg.appendChild(el('circle', {
        cx: fim[0], cy: fim[1], r: 5.5,
        fill: ultimo.acum >= 0 ? C.receita : C.despesa,
        stroke: C.surface, 'stroke-width': 2, // anel na cor do fundo
    }));
    svg.appendChild(el('text', {
        x: Math.min(fim[0] + 11, W - 2), y: fim[1] + 4, fill: C.ink2, 'font-size': 11,
        'font-variant-numeric': 'tabular-nums',
    }, money0(ultimo.acum)));
    /* eixo X, ralo o suficiente para os rótulos não colidirem */
    const passoRot = Math.max(1, Math.ceil(dados.length / Math.max(2, Math.floor(pw / 54))));
    dados.forEach((d, i) => {
        if (i % passoRot !== 0 && i !== dados.length - 1)
            return;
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
    const aoMover = (ev) => {
        const r = host.getBoundingClientRect();
        if (ev.clientX != null) {
            const px = (ev.clientX - r.left) * (W / (r.width || W));
            iFoco = dados.length === 1 ? 0
                : clamp(Math.round(((px - pad.l) / pw) * (dados.length - 1)), 0, dados.length - 1);
        }
        const d = dados[iFoco];
        const x = xEsc(iFoco);
        cross.setAttribute('x1', String(x));
        cross.setAttribute('x2', String(x));
        cross.setAttribute('opacity', '1');
        foco.setAttribute('cx', String(x));
        foco.setAttribute('cy', String(yEsc(d.acum)));
        foco.setAttribute('opacity', '1');
        const saldoMes = d.receita - d.despesa;
        mostrarTip(host, x * ((r.width || W) / W), ev.clientY != null ? ev.clientY - r.top : yEsc(d.acum), ymLabelLongo(d.mes), [
            { cor: C.receita, nome: 'Entrou no mês', valor: money(d.receita) },
            { cor: C.despesa, nome: 'Saiu no mês', valor: money(d.despesa) },
            { sep: true },
            { nome: 'Saldo do mês', valor: signed(saldoMes), corValor: saldoMes >= 0 ? C.receita : C.despesa },
            { nome: 'Acumulado', valor: signed(d.acum), corValor: d.acum >= 0 ? C.receita : C.despesa },
        ]);
    };
    const sair = () => {
        esconderTip(host);
        cross.setAttribute('opacity', '0');
        foco.setAttribute('opacity', '0');
    };
    capa.addEventListener('pointermove', aoMover);
    capa.addEventListener('focus', () => aoMover({}));
    capa.addEventListener('keydown', ev => {
        if (ev.key !== 'ArrowLeft' && ev.key !== 'ArrowRight')
            return;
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
function graficoCategoria(host, itens) {
    limparGrafico(host);
    if (!itens.length) {
        vazio(host, 206, 'Nenhuma despesa no período.');
        return;
    }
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
        const mostrar = (ev) => {
            const r = host.getBoundingClientRect();
            mostrarTip(host, ev.clientX != null ? ev.clientX - r.left : labelW, ev.clientY != null ? ev.clientY - r.top : y + rowH, it.nome, [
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
function sparkline(host, valores, cor) {
    limparGrafico(host);
    if (!valores.length || valores.every(v => !v))
        return;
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
/* ============================================================================
   Renderização: indicadores, calendário, agenda e a lista de lançamentos.
   Toda função aqui lê o estado e escreve no DOM; nenhuma altera dados.
   ========================================================================== */
/* ---------- helpers de DOM ---------- */
function elemento(tag, cls, texto) {
    const n = document.createElement(tag);
    if (cls)
        n.className = cls;
    if (texto != null)
        n.textContent = texto; // sempre textContent: descrição é dado do usuário
    return n;
}
function pill(texto, variante = '') {
    return elemento('span', 'pill ' + variante, texto);
}
/** Botão de ícone com rótulo acessível. */
function botaoIcone(svgInterno, titulo, cls = 'btn btn-sm btn-ghost btn-icon') {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = cls;
    b.title = titulo;
    b.setAttribute('aria-label', titulo);
    b.innerHTML = svgInterno; // markup fixo, definido aqui no código
    return b;
}
const ICO = {
    check: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6L9 17l-5-5"/></svg>',
    undo: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8h11a5 5 0 010 10H8"/><path d="M6 5L3 8l3 3"/></svg>',
    edit: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L20 8l-4-4L4 16v4z"/></svg>',
    trash: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>',
    repeat: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 2l4 4-4 4"/><path d="M3 11V9a4 4 0 014-4h14"/><path d="M7 22l-4-4 4-4"/><path d="M21 13v2a4 4 0 01-4 4H3"/></svg>',
};
/* ══════════════════════════ indicadores ══════════════════════════ */
/** Mesmo comprimento de janela, deslocado para trás — base da comparação. */
function totaisPeriodoAnterior() {
    const { de } = janela();
    const n = mesesDaJanela().length;
    const deAnt = addMonths(new Date(de.getFullYear(), de.getMonth(), 1), -n);
    const ateAnt = new Date(de.getFullYear(), de.getMonth(), 0);
    const lista = todasOcorrencias(deAnt, ateAnt).filter(o => passaFiltros(o, { ignorarDia: true }));
    return totais(lista);
}
function renderKPIs(t) {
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
    }
    else {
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
    }
    else {
        atraso.className = 'm-0 mt-2.5 text-[11.5px] t-mut';
        atraso.textContent = 'nada vencido';
    }
    sparkline($('#spark-receita'), serie12Meses('receita'), C.receita);
    sparkline($('#spark-despesa'), serie12Meses('despesa'), C.despesa);
}
/* ══════════════════════════ tabela do gráfico ══════════════════════════
   O gêmeo em texto do gráfico principal: nenhum valor fica preso no hover. */
function renderTabelaMensal(barras) {
    const host = $('#tbl-mensal');
    host.textContent = '';
    host.hidden = !ui.tabelaMensal;
    $('#btn-tbl-mensal').setAttribute('aria-expanded', String(ui.tabelaMensal));
    $('#btn-tbl-mensal').textContent = ui.tabelaMensal ? 'Esconder tabela' : 'Ver tabela';
    if (!ui.tabelaMensal)
        return;
    const tbl = elemento('table', 'tbl');
    const thead = elemento('thead');
    const trh = elemento('tr');
    for (const [txt, cls] of [['Mês', ''], ['Receita realizada', 'r'], ['Receita prevista', 'r'],
        ['Despesa realizada', 'r'], ['Despesa prevista', 'r'], ['Saldo', 'r']]) {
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
        for (const v of [b.rR, b.rP, b.dR, b.dP])
            tr.appendChild(elemento('td', 'r num', money(v)));
        const td = elemento('td', 'r num ' + (s >= 0 ? 'up' : 'down'), signed(s));
        td.style.fontWeight = '600';
        tr.appendChild(td);
        tb.appendChild(tr);
    }
    tbl.appendChild(tb);
    host.appendChild(tbl);
}
/* ══════════════════════════ calendário ══════════════════════════ */
function renderCalendario() {
    const head = $('#cal-head');
    if (!head.childElementCount) {
        for (const d of DIAS_ABR)
            head.appendChild(elemento('div', 'cal-h', d));
    }
    const grid = $('#cal-grid');
    grid.textContent = '';
    const [ano, mes] = ymPartes(ui.mesRef);
    const primeiro = new Date(ano, mes - 1, 1);
    const nDias = new Date(ano, mes, 0).getDate();
    const offset = primeiro.getDay(); // 0 = domingo
    const hj = toISO(hoje());
    /* soma por dia, respeitando os filtros de cima */
    const porDia = new Map();
    const de = new Date(ano, mes - 1, 1);
    const ate = new Date(ano, mes, 0);
    for (const o of todasOcorrencias(de, ate)) {
        if (!passaFiltros(o, { ignorarDia: true }))
            continue;
        const acc = porDia.get(o.data) ?? { r: 0, d: 0, n: 0 };
        if (o.tipo === 'receita')
            acc.r += o.valor;
        else
            acc.d += o.valor;
        acc.n++;
        porDia.set(o.data, acc);
    }
    const maxDia = Math.max(1, ...Array.from(porDia.values()).map(v => Math.max(v.r, v.d)));
    const celula = (data, fora) => {
        const iso = toISO(data);
        const info = porDia.get(iso);
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'cal-d';
        if (fora)
            b.dataset['out'] = '1';
        if (iso === hj)
            b.dataset['today'] = '1';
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
        }
        else {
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
    const btnLimpar = $('#btn-cal-limpar');
    btnLimpar.hidden = !ui.diaSel;
    $('#cal-sub').textContent = ui.diaSel
        ? `Filtrando por ${fmtDataLonga(ui.diaSel)}.`
        : 'Barra verde é entrada, vermelha é saída. Clique num dia para filtrar a lista.';
}
/* ══════════════════════════ agenda ══════════════════════════ */
function renderAgenda() {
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
        meio.appendChild(elemento('div', 'text-[11.5px] t-mut truncate', `${o.categoria} · ${o.tipo === 'receita' ? 'a receber' : 'a pagar'}`));
        row.appendChild(meio);
        const val = elemento('div', `num flex-none text-[13.5px] font-semibold ${o.tipo === 'receita' ? 'up' : 'down'}`, signed(o.tipo === 'receita' ? o.valor : -o.valor));
        row.appendChild(val);
        const b = botaoIcone(ICO.check, o.tipo === 'receita' ? 'Marcar como recebido' : 'Marcar como pago', 'btn btn-sm btn-icon flex-none');
        b.dataset['acao'] = 'pagar';
        b.dataset['base'] = o.baseId;
        b.dataset['idx'] = String(o.idx);
        row.appendChild(b);
        host.appendChild(row);
    }
}
/* ══════════════════════════ lista de lançamentos ══════════════════════════ */
function ordenar(lista) {
    const { campo, dir } = ui.ordem;
    const sinal = dir === 'asc' ? 1 : -1;
    return [...lista].sort((a, b) => {
        let c = 0;
        if (campo === 'valor')
            c = a.valor - b.valor;
        else if (campo === 'data')
            c = a.data.localeCompare(b.data);
        else
            c = String(a[campo]).localeCompare(String(b[campo]), 'pt-BR');
        return c * sinal || a.data.localeCompare(b.data);
    });
}
function renderTabela(lista) {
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
        if (ano !== hj.getFullYear())
            tdData.appendChild(elemento('span', 't-mut', '/' + String(ano).slice(2)));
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
        tdSt.appendChild(pill(o.pago ? (o.tipo === 'receita' ? 'Recebido' : 'Pago') : atrasado ? 'Vencido' : 'Previsto', o.pago ? 'pill-up' : atrasado ? 'pill-down' : 'pill-warn'));
        tr.appendChild(tdSt);
        /* valor com sinal */
        const tdVal = elemento('td', `r num font-semibold ${o.tipo === 'receita' ? 'up' : 'down'}`, signed(o.tipo === 'receita' ? o.valor : -o.valor));
        tr.appendChild(tdVal);
        /* ações */
        const tdAc = elemento('td', 'r');
        const acoes = elemento('div', 'row-actions');
        const bPagar = botaoIcone(o.pago ? ICO.undo : ICO.check, o.pago ? 'Desmarcar' : o.tipo === 'receita' ? 'Marcar como recebido' : 'Marcar como pago');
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
function renderControles() {
    $('#lbl-mes').textContent = ymTitulo(ui.mesRef);
    const marcar = (sel, valor) => {
        for (const b of $$(`${sel} > button`)) {
            b.setAttribute('aria-pressed', String(b.dataset['v'] === valor));
        }
    };
    marcar('#seg-periodo', ui.periodo);
    marcar('#seg-tipo', ui.tipo);
    marcar('#seg-status', ui.status);
    /* select de categorias, preservando a escolha atual */
    const sel = $('#f-categoria');
    const usadas = categoriasEmUso();
    const assinatura = usadas.join('|');
    if (sel.dataset['sig'] !== assinatura) {
        sel.dataset['sig'] = assinatura;
        sel.textContent = '';
        sel.appendChild(new Option('Todas', 'todas'));
        for (const c of usadas)
            sel.appendChild(new Option(c, c));
    }
    if (ui.categoria !== 'todas' && !usadas.includes(ui.categoria))
        ui.categoria = 'todas';
    sel.value = ui.categoria;
    /* datalist do formulário */
    const dl = $('#dl-categorias');
    const todas = Array.from(new Set([...CATS.receita, ...CATS.despesa, ...usadas]))
        .sort((a, b) => a.localeCompare(b, 'pt-BR'));
    if (dl.dataset['sig'] !== todas.join('|')) {
        dl.dataset['sig'] = todas.join('|');
        dl.textContent = '';
        for (const c of todas)
            dl.appendChild(new Option(c, c));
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
function render() {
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
function redesenharGraficos() {
    const lista = ocorrenciasDoPeriodo();
    const barras = barrasPorMes(lista, mesesDaJanela());
    graficoMensal($('#chart-mensal'), barras);
    graficoSaldo($('#chart-saldo'), saldoAcumulado(barras));
    graficoCategoria($('#chart-categoria'), porCategoria(lista));
    sparkline($('#spark-receita'), serie12Meses('receita'), C.receita);
    sparkline($('#spark-despesa'), serie12Meses('despesa'), C.despesa);
}
/* ============================================================================
   Diálogos: cadastro/edição de lançamento, gestão de dados e confirmação.
   ========================================================================== */
let editandoId = null;
let tipoForm = 'despesa';
/** Diálogo de confirmação com botões sob medida (usado nas séries). */
function confirmar(titulo, msg, opcoes) {
    const dlg = $('#dlg-confirm');
    $('#dlg-confirm-title').textContent = titulo;
    $('#dlg-confirm-msg').textContent = msg;
    const acoes = $('#dlg-confirm-actions');
    acoes.textContent = '';
    const cancelar = document.createElement('button');
    cancelar.type = 'button';
    cancelar.className = 'btn';
    cancelar.textContent = 'Cancelar';
    cancelar.addEventListener('click', () => dlg.close());
    acoes.appendChild(cancelar);
    const dir = elemento('div', 'ml-auto flex flex-wrap gap-2');
    for (const op of opcoes) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'btn ' + (op.cls ?? '');
        b.textContent = op.texto;
        b.addEventListener('click', () => { dlg.close(); op.onEscolher(); });
        dir.appendChild(b);
    }
    acoes.appendChild(dir);
    dlg.showModal();
}
/* ------------------------------ formulário ------------------------------ */
function aplicarTipoForm(t) {
    tipoForm = t;
    for (const b of $$('#seg-form-tipo > button')) {
        b.setAttribute('aria-pressed', String(b.dataset['v'] === t));
    }
    const seg = $('#seg-form-tipo');
    seg.classList.toggle('seg-r', t === 'receita');
    seg.classList.toggle('seg-d', t === 'despesa');
    $('#i-data-hint').textContent = t === 'receita' ? 'em que recebo' : 'de vencimento';
    $('#i-pago-lbl').textContent = t === 'receita' ? 'Já recebi' : 'Já paguei';
    $('#i-descricao').placeholder = t === 'receita' ? 'Ex.: Salário' : 'Ex.: Fatura Nubank';
}
function atualizarCamposRecorrencia() {
    const v = $('#i-recorrencia').value;
    $('#wrap-parcelas').hidden = v !== 'parcelada';
    $('#wrap-fim').hidden = v !== 'mensal';
}
/** `o` ausente = novo lançamento. */
function abrirFormulario(o) {
    const dlg = $('#dlg-lanc');
    const form = $('#form-lanc');
    form.reset();
    $('#form-erro').hidden = true;
    if (o) {
        const base = store.lancamentos.find(l => l.id === o.baseId);
        if (!base)
            return;
        editandoId = base.id;
        $('#dlg-lanc-title').textContent = base.recorrencia === 'nenhuma'
            ? 'Editar lançamento'
            : 'Editar a série toda';
        aplicarTipoForm(base.tipo);
        $('#i-descricao').value = base.descricao;
        $('#i-valor').value = String(base.valor);
        $('#i-data').value = base.data;
        $('#i-categoria').value = base.categoria;
        $('#i-recorrencia').value = base.recorrencia;
        $('#i-parcelas').value = String(base.parcelas ?? 12);
        $('#i-fim').value = base.recorrenciaFim ?? '';
        $('#i-pago').checked = base.recorrencia === 'nenhuma' ? base.pago : false;
        $('#btn-excluir').hidden = false;
    }
    else {
        editandoId = null;
        $('#dlg-lanc-title').textContent = 'Novo lançamento';
        aplicarTipoForm('despesa');
        $('#i-data').value = toISO(hoje());
        $('#i-recorrencia').value = 'nenhuma';
        $('#i-parcelas').value = '12';
        $('#btn-excluir').hidden = true;
    }
    atualizarCamposRecorrencia();
    dlg.showModal();
    setTimeout(() => $('#i-descricao').focus(), 30);
}
function salvarFormulario() {
    const erro = $('#form-erro');
    const descricao = $('#i-descricao').value.trim();
    const valorTxt = $('#i-valor').value.replace(',', '.');
    const valor = Number(valorTxt);
    const data = $('#i-data').value;
    const categoria = $('#i-categoria').value.trim()
        || (tipoForm === 'receita' ? 'Outros' : 'Outros');
    const recorrencia = $('#i-recorrencia').value;
    const falhar = (msg, foco) => {
        erro.textContent = msg;
        erro.hidden = false;
        $(foco).focus();
        return false;
    };
    if (!descricao)
        return falhar('Dá um nome pro lançamento.', '#i-descricao');
    if (!Number.isFinite(valor) || valor <= 0)
        return falhar('O valor precisa ser maior que zero.', '#i-valor');
    if (!RE_ISO.test(data))
        return falhar('Escolhe uma data.', '#i-data');
    const parcelas = recorrencia === 'parcelada'
        ? clamp(Math.round(Number($('#i-parcelas').value) || 2), 2, 120)
        : null;
    const fim = $('#i-fim').value;
    if (recorrencia === 'mensal' && fim && fim < data) {
        return falhar('A data limite é anterior ao início da série.', '#i-fim');
    }
    upsertLancamento({
        tipo: tipoForm,
        descricao,
        categoria,
        valor,
        data,
        pago: $('#i-pago').checked,
        recorrencia,
        parcelas,
        recorrenciaFim: recorrencia === 'mensal' && RE_ISO.test(fim) ? fim : null,
    }, editandoId);
    erro.hidden = true;
    return true;
}
/* ------------------------------ ações de linha ------------------------------ */
function acaoExcluir(o) {
    if (!o.recorrente) {
        confirmar('Excluir lançamento', `"${o.descricao}" será apagado. Não tem como desfazer.`, [
            { texto: 'Excluir', cls: 'btn-danger', onEscolher: () => { excluirSerie(o.baseId); render(); } },
        ]);
        return;
    }
    confirmar('Este é um lançamento que repete', `"${o.descricaoBase}" faz parte de uma série. Você quer tirar só esta ocorrência de `
        + `${fmtDataLonga(o.data)} ou apagar a série inteira?`, [
        { texto: 'Só esta', onEscolher: () => { excluirOcorrencia(o.baseId, o.idx); render(); } },
        { texto: 'A série toda', cls: 'btn-danger', onEscolher: () => { excluirSerie(o.baseId); render(); } },
    ]);
}
/** Localiza a ocorrência a partir dos data-attributes de uma linha/botão. */
function acharOcorrencia(baseId, idx) {
    const l = store.lancamentos.find(x => x.id === baseId);
    if (!l)
        return null;
    const d = addMonths(parseISO(l.data), idx);
    const lista = ocorrencias(l, d, d);
    return lista.find(o => o.idx === idx) ?? null;
}
/* ============================================================================
   Ligação dos eventos e arranque.
   ========================================================================== */
/** Um clique num controle segmentado devolve o valor escolhido. */
function ligarSegmento(sel, ao) {
    $(sel).addEventListener('click', ev => {
        const b = ev.target.closest('button[data-v]');
        if (!b)
            return;
        const v = b.dataset['v'];
        if (v)
            ao(v);
    });
}
function deslocarMes(n) {
    const [y, m] = ymPartes(ui.mesRef);
    ui.mesRef = ym(addMonths(new Date(y, m - 1, 1), n));
    ui.diaSel = null;
    render();
}
function ligarEventos() {
    /* ---------- cabeçalho ---------- */
    $('#btn-prev').addEventListener('click', () => deslocarMes(-1));
    $('#btn-next').addEventListener('click', () => deslocarMes(1));
    $('#btn-mes').addEventListener('click', () => {
        ui.mesRef = ym(hoje());
        ui.diaSel = null;
        render();
    });
    $('#btn-novo').addEventListener('click', () => abrirFormulario());
    $('#btn-dados').addEventListener('click', () => $('#dlg-dados').showModal());
    /* ---------- filtros ---------- */
    ligarSegmento('#seg-periodo', v => { ui.periodo = v; ui.diaSel = null; render(); });
    ligarSegmento('#seg-tipo', v => { ui.tipo = v; render(); });
    ligarSegmento('#seg-status', v => { ui.status = v; render(); });
    $('#f-categoria').addEventListener('change', ev => {
        ui.categoria = ev.target.value;
        render();
    });
    let debounce = 0;
    $('#f-busca').addEventListener('input', ev => {
        const v = ev.target.value;
        clearTimeout(debounce);
        debounce = window.setTimeout(() => {
            ui.busca = v.trim();
            render();
        }, 140);
    });
    $('#btn-reset-filtros').addEventListener('click', () => {
        ui.periodo = 'mes';
        ui.tipo = 'todos';
        ui.status = 'todos';
        ui.categoria = 'todas';
        ui.busca = '';
        ui.diaSel = null;
        $('#f-busca').value = '';
        render();
    });
    /* ---------- tabela gêmea do gráfico ---------- */
    $('#btn-tbl-mensal').addEventListener('click', () => {
        ui.tabelaMensal = !ui.tabelaMensal;
        renderTabelaMensal(barrasPorMes(ocorrenciasDoPeriodo(), mesesDaJanela()));
    });
    /* ---------- calendário ---------- */
    $('#cal-grid').addEventListener('click', ev => {
        const b = ev.target.closest('.cal-d');
        const iso = b?.dataset['iso'];
        if (!iso)
            return;
        ui.diaSel = ui.diaSel === iso ? null : iso;
        render();
    });
    $('#btn-cal-limpar').addEventListener('click', () => { ui.diaSel = null; render(); });
    /* ---------- ações de agenda e tabela (delegadas) ---------- */
    const aoAgir = (ev) => {
        const alvo = ev.target;
        const b = alvo.closest('button[data-acao]');
        if (!b)
            return;
        const linha = b.closest('[data-base]');
        const baseId = b.dataset['base'] ?? linha?.dataset['base'];
        const idxTxt = b.dataset['idx'] ?? linha?.dataset['idx'];
        if (!baseId || idxTxt == null)
            return;
        const idx = Number(idxTxt);
        const o = acharOcorrencia(baseId, idx);
        if (!o)
            return;
        switch (b.dataset['acao']) {
            case 'pagar':
                setPago(baseId, idx, !o.pago);
                render();
                break;
            case 'editar':
                abrirFormulario(o);
                break;
            case 'excluir':
                acaoExcluir(o);
                break;
        }
    };
    $('#agenda').addEventListener('click', aoAgir);
    $('#tbl-body').addEventListener('click', aoAgir);
    /* duplo clique na linha abre a edição */
    $('#tbl-body').addEventListener('dblclick', ev => {
        const tr = ev.target.closest('tr[data-base]');
        if (!tr)
            return;
        const o = acharOcorrencia(tr.dataset['base'], Number(tr.dataset['idx']));
        if (o)
            abrirFormulario(o);
    });
    /* ---------- ordenação ---------- */
    $('#tbl-lanc').addEventListener('click', ev => {
        const b = ev.target.closest('[data-sort]');
        if (!b)
            return;
        const campo = b.dataset['sort'];
        if (ui.ordem.campo === campo) {
            ui.ordem.dir = ui.ordem.dir === 'asc' ? 'desc' : 'asc';
        }
        else {
            ui.ordem = { campo, dir: campo === 'valor' ? 'desc' : 'asc' };
        }
        renderTabela(ocorrenciasDoPeriodo());
    });
    /* ---------- formulário ---------- */
    ligarSegmento('#seg-form-tipo', v => aplicarTipoForm(v));
    $('#i-recorrencia').addEventListener('change', atualizarCamposRecorrencia);
    $('#form-lanc').addEventListener('submit', ev => {
        ev.preventDefault();
        if (!salvarFormulario())
            return;
        $('#dlg-lanc').close();
        render();
    });
    $('#btn-excluir').addEventListener('click', () => {
        if (!editandoId)
            return;
        const id = editandoId;
        const base = store.lancamentos.find(l => l.id === id);
        $('#dlg-lanc').close();
        confirmar('Excluir lançamento', base?.recorrencia === 'nenhuma'
            ? `"${base.descricao}" será apagado. Não tem como desfazer.`
            : 'A série inteira será apagada, com todas as parcelas. Não tem como desfazer.', [{ texto: 'Excluir', cls: 'btn-danger', onEscolher: () => { excluirSerie(id); render(); } }]);
    });
    /* fecha qualquer diálogo pelos botões marcados */
    for (const b of $$('[data-close]')) {
        b.addEventListener('click', () => b.closest('dialog')?.close());
    }
    /* ---------- dados ---------- */
    $('#btn-exportar').addEventListener('click', exportar);
    $('#btn-exportar-2').addEventListener('click', exportar);
    $('#btn-importar').addEventListener('click', () => $('#file-importar').click());
    $('#file-importar').addEventListener('change', async (ev) => {
        const input = ev.target;
        const f = input.files?.[0];
        if (!f)
            return;
        const texto = await f.text();
        input.value = '';
        const n = importar(texto);
        $('#dlg-dados').close();
        if (n === null) {
            confirmar('Não deu', 'Esse arquivo não parece ser um backup deste site.', []);
            return;
        }
        render();
        confirmar('Backup restaurado', `${n} ${n === 1 ? 'lançamento' : 'lançamentos'} carregados.`, []);
    });
    $('#btn-apagar').addEventListener('click', () => {
        $('#dlg-dados').close();
        confirmar('Apagar tudo', 'Todos os lançamentos deste navegador serão apagados. Se ainda não baixou um backup, '
            + 'cancele e baixe primeiro.', [
            { texto: 'Apagar tudo', cls: 'btn-danger', onEscolher: () => { apagarTudo(); render(); } },
        ]);
    });
    $('#btn-limpar-demo').addEventListener('click', () => {
        apagarTudo();
        render();
    });
    /* ---------- atalhos ---------- */
    document.addEventListener('keydown', ev => {
        const emCampo = ev.target instanceof HTMLElement
            && /^(INPUT|SELECT|TEXTAREA)$/.test(ev.target.tagName);
        if (emCampo || ev.metaKey || ev.ctrlKey || ev.altKey)
            return;
        if ($$('dialog').some(d => d.open))
            return;
        if (ev.key === 'n') {
            ev.preventDefault();
            abrirFormulario();
        }
        else if (ev.key === 'ArrowLeft') {
            ev.preventDefault();
            deslocarMes(-1);
        }
        else if (ev.key === 'ArrowRight') {
            ev.preventDefault();
            deslocarMes(1);
        }
        else if (ev.key === 't') {
            ev.preventDefault();
            ui.mesRef = ym(hoje());
            ui.diaSel = null;
            render();
        }
        else if (ev.key === '/') {
            ev.preventDefault();
            $('#f-busca').focus();
        }
    });
    /* ---------- responsividade dos gráficos ----------
       O SVG é redesenhado no tamanho real em px (em vez de esticado pelo
       viewBox) para o texto não distorcer. */
    let raf = 0;
    const alvos = ['#chart-mensal', '#chart-saldo', '#chart-categoria'].map(s => $(s));
    const ro = new ResizeObserver(() => {
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(redesenharGraficos);
    });
    for (const a of alvos)
        ro.observe(a);
}
/* ------------------------------ arranque ------------------------------ */
function iniciar() {
    carregar();
    ligarEventos();
    render();
}
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', iniciar);
}
else {
    iniciar();
}
//# sourceMappingURL=app.js.map