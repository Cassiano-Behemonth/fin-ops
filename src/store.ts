/* ============================================================================
   Persistência e mutações.

   Os dados moram no localStorage deste navegador. Não existe servidor, não
   existe requisição de rede: o site é um arquivo que você abre.
   ========================================================================== */

const CHAVE = 'financeiro-behe:v1';
const HORIZONTE_MESES = 36;   // até onde uma série "todo mês" é projetada

const store: Store = { lancamentos: [], demo: false };

const ui: EstadoUI = {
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

/* ------------------------------ ler e gravar ------------------------------ */

interface Arquivo {
  v: number;
  demo: boolean;
  lancamentos: unknown[];
}

function salvar(): void {
  try {
    const dados: Arquivo = { v: 1, demo: store.demo, lancamentos: store.lancamentos };
    localStorage.setItem(CHAVE, JSON.stringify(dados));
  } catch (e) {
    // aba privada, storage cheio ou bloqueado: a sessão segue, só não persiste
    console.warn('Não foi possível gravar no localStorage.', e);
  }
}

function carregar(): void {
  let bruto: string | null = null;
  try {
    bruto = localStorage.getItem(CHAVE);
  } catch (e) {
    console.warn('localStorage indisponível.', e);
  }

  if (!bruto) {
    store.lancamentos = dadosExemplo();
    store.demo = true;
    salvar();
    return;
  }

  try {
    const d = JSON.parse(bruto) as Partial<Arquivo>;
    store.lancamentos = Array.isArray(d.lancamentos)
      ? d.lancamentos.map(normalizar).filter((l): l is Lancamento => l !== null)
      : [];
    store.demo = d.demo === true;
  } catch (e) {
    console.warn('Dados salvos ilegíveis; começando vazio.', e);
    store.lancamentos = [];
    store.demo = false;
  }
}

/**
 * Aceita registro de qualquer procedência (backup antigo, JSON editado à mão)
 * e devolve um Lancamento válido — ou null, se não houver como salvar.
 */
function normalizar(bruto: unknown): Lancamento | null {
  if (!bruto || typeof bruto !== 'object') return null;
  const l = bruto as Record<string, unknown>;

  const valor = Math.abs(Number(l['valor']));
  if (!Number.isFinite(valor) || valor <= 0) return null;

  const data = String(l['data'] ?? '');
  if (!RE_ISO.test(data)) return null;

  const rec: Recorrencia = l['recorrencia'] === 'mensal' ? 'mensal'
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
      ? l['overrides'] as Record<string, Override>
      : {},
  };
}

/* ------------------------------ mutações ------------------------------ */

type Rascunho = Omit<Lancamento, 'id' | 'overrides'>;

function upsertLancamento(dados: Rascunho, id?: string | null): void {
  if (id) {
    const i = store.lancamentos.findIndex(l => l.id === id);
    if (i >= 0) {
      const antes = store.lancamentos[i]!;
      // se a forma da série mudou, os overrides antigos apontam para
      // parcelas que já não existem — melhor descartá-los que mentir
      const mudouSerie = antes.data !== dados.data
        || antes.recorrencia !== dados.recorrencia
        || antes.parcelas !== dados.parcelas;
      const novo = normalizar({ ...dados, id, overrides: mudouSerie ? {} : antes.overrides });
      if (novo) store.lancamentos[i] = novo;
    }
  } else {
    const novo = normalizar({ ...dados, id: uid(), overrides: {} });
    if (novo) store.lancamentos.push(novo);
  }
  store.demo = false;
  salvar();
}

function setPago(baseId: string, idx: number, pago: boolean): void {
  const l = store.lancamentos.find(x => x.id === baseId);
  if (!l) return;
  if (l.recorrencia === 'nenhuma') l.pago = pago;
  l.overrides[String(idx)] = { ...l.overrides[String(idx)], pago };
  salvar();
}

function excluirSerie(baseId: string): void {
  store.lancamentos = store.lancamentos.filter(l => l.id !== baseId);
  salvar();
}

/** Numa série, "excluir" uma parcela só a marca como pulada. */
function excluirOcorrencia(baseId: string, idx: number): void {
  const l = store.lancamentos.find(x => x.id === baseId);
  if (!l) return;
  if (l.recorrencia === 'nenhuma') { excluirSerie(baseId); return; }
  l.overrides[String(idx)] = { ...l.overrides[String(idx)], pulado: true };
  salvar();
}

function apagarTudo(): void {
  store.lancamentos = [];
  store.demo = false;
  salvar();
}

/* ------------------------------ backup ------------------------------ */

function exportar(): void {
  const blob = new Blob([JSON.stringify({ v: 1, demo: false, lancamentos: store.lancamentos }, null, 2)],
    { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `financas-behe-${toISO(hoje())}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

/** Devolve quantos lançamentos entraram, ou null se o arquivo não servir. */
function importar(texto: string): number | null {
  try {
    const d = JSON.parse(texto) as unknown;
    const lista = Array.isArray(d) ? d
      : (d && typeof d === 'object' && Array.isArray((d as Arquivo).lancamentos))
        ? (d as Arquivo).lancamentos
        : null;
    if (!lista) return null;
    const ok = lista.map(normalizar).filter((l): l is Lancamento => l !== null);
    store.lancamentos = ok;
    store.demo = false;
    salvar();
    return ok.length;
  } catch {
    return null;
  }
}

/* ------------------------------ dados de exemplo ------------------------------ */

/**
 * Um mês de exemplo só para o painel não nascer vazio. As datas são relativas
 * a hoje, então o exemplo faz sentido em qualquer mês que você abrir.
 */
function dadosExemplo(): Lancamento[] {
  const h = hoje();
  const dia = (n: number, offMes = 0): string => {
    const base = new Date(h.getFullYear(), h.getMonth() + offMes, 1);
    const ultimo = new Date(base.getFullYear(), base.getMonth() + 1, 0).getDate();
    base.setDate(Math.min(n, ultimo));
    return toISO(base);
  };

  const bruto: Array<Partial<Lancamento>> = [
    // entradas fixas
    { tipo: 'receita', descricao: 'Salário',            categoria: 'Salário',        valor: 9800,  data: dia(5, -5), pago: true,  recorrencia: 'mensal' },
    { tipo: 'receita', descricao: 'Aluguel do kitnet',  categoria: 'Aluguel recebido', valor: 1450, data: dia(10, -5), pago: true, recorrencia: 'mensal' },
    // entradas pontuais
    { tipo: 'receita', descricao: 'Freela landing page', categoria: 'Freelance',     valor: 2600,  data: dia(18, -2), pago: true },
    { tipo: 'receita', descricao: 'Dividendos',          categoria: 'Investimentos', valor: 312.4, data: dia(15, -1), pago: true },
    { tipo: 'receita', descricao: 'Freela dashboard',    categoria: 'Freelance',     valor: 3200,  data: dia(22),     pago: false },

    // saídas fixas
    { tipo: 'despesa', descricao: 'Aluguel',            categoria: 'Moradia',      valor: 2350,  data: dia(8, -5),  pago: true, recorrencia: 'mensal' },
    { tipo: 'despesa', descricao: 'Condomínio',         categoria: 'Moradia',      valor: 620,   data: dia(8, -5),  pago: true, recorrencia: 'mensal' },
    { tipo: 'despesa', descricao: 'Plano de saúde',     categoria: 'Saúde',        valor: 489.9, data: dia(12, -5), pago: true, recorrencia: 'mensal' },
    { tipo: 'despesa', descricao: 'Internet 600MB',     categoria: 'Moradia',      valor: 119.9, data: dia(20, -5), pago: true, recorrencia: 'mensal' },
    { tipo: 'despesa', descricao: 'Academia',           categoria: 'Saúde',        valor: 129,   data: dia(15, -5), pago: true, recorrencia: 'mensal' },
    { tipo: 'despesa', descricao: 'Spotify + Netflix',  categoria: 'Assinaturas',  valor: 76.8,  data: dia(3, -5),  pago: true, recorrencia: 'mensal' },
    { tipo: 'despesa', descricao: 'Fatura do cartão',   categoria: 'Cartão de crédito', valor: 2180, data: dia(14, -5), pago: true, recorrencia: 'mensal' },

    // saídas do mês corrente
    { tipo: 'despesa', descricao: 'Mercado',            categoria: 'Alimentação',  valor: 742.3, data: dia(6),  pago: true },
    { tipo: 'despesa', descricao: 'Combustível',        categoria: 'Transporte',   valor: 310,   data: dia(4),  pago: true },
    { tipo: 'despesa', descricao: 'Restaurantes',       categoria: 'Alimentação',  valor: 268.5, data: dia(9),  pago: true },
    { tipo: 'despesa', descricao: 'Cinema e bar',       categoria: 'Lazer',        valor: 184,   data: dia(21), pago: false },
    { tipo: 'despesa', descricao: 'IPVA',               categoria: 'Impostos',     valor: 1240,  data: dia(28), pago: false },
    // parcelamento em andamento
    { tipo: 'despesa', descricao: 'Notebook',           categoria: 'Compras',      valor: 583.25, data: dia(16, -3), pago: false, recorrencia: 'parcelada', parcelas: 12 },
  ];

  return bruto
    .map(l => normalizar(l))
    .filter((l): l is Lancamento => l !== null)
    .map(l => {
      // No exemplo, tudo que já venceu está quitado. Sem isso o painel abriria
      // com meses de "vencido" acumulado e a demonstração ficaria confusa.
      // (Nos seus dados de verdade é o contrário: cada parcela só fica paga
      // quando você marca — é assim que a agenda cobra o que você esqueceu.)
      if (l.recorrencia === 'nenhuma') return l;
      const maxParcelas = l.recorrencia === 'parcelada' ? (l.parcelas ?? 0) : 60;
      for (let i = 0; i < maxParcelas; i++) {
        if (addMonths(parseISO(l.data), i) >= h) break;
        l.overrides[String(i)] = { pago: true };
      }
      return l;
    });
}
