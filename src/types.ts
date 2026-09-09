/* ============================================================================
   Finanças · Behe — tipos do domínio.

   Um "lançamento" é o registro que você cadastra. Se ele repete, não são
   gravadas várias linhas: cada repetição é derivada na hora como uma
   "Ocorrencia". O que muda numa repetição específica (paguei essa, pulei
   aquela) fica em `overrides`, indexado pelo número da parcela.
   ========================================================================== */

type Tipo = 'receita' | 'despesa';
type Recorrencia = 'nenhuma' | 'mensal' | 'parcelada';

/** Ajuste pontual de uma ocorrência de uma série recorrente. */
interface Override {
  pago?: boolean;
  pulado?: boolean;
  valor?: number;
}

interface Lancamento {
  id: string;
  tipo: Tipo;
  descricao: string;
  categoria: string;
  /** Sempre positivo — o sinal vem de `tipo`. */
  valor: number;
  /** ISO `YYYY-MM-DD`: data de recebimento (receita) ou vencimento (despesa). */
  data: string;
  /** Só vale para lançamentos não recorrentes; nas séries, veja `overrides`. */
  pago: boolean;
  recorrencia: Recorrencia;
  /** Número de parcelas quando `recorrencia === 'parcelada'`. */
  parcelas: number | null;
  /** Data limite opcional para `recorrencia === 'mensal'`. */
  recorrenciaFim: string | null;
  overrides: Record<string, Override>;
}

/** Uma repetição concreta de um lançamento, já resolvida com os overrides. */
interface Ocorrencia {
  baseId: string;
  /** Índice da repetição na série (0 = a primeira). */
  idx: number;
  /** Chave única `baseId#idx`. */
  key: string;
  tipo: Tipo;
  /** Já com "(3/12)" quando parcelada. */
  descricao: string;
  descricaoBase: string;
  categoria: string;
  valor: number;
  data: string;
  pago: boolean;
  recorrente: boolean;
  recorrencia: Recorrencia;
  serieTotal: number | null;
}

/* ------------------------------ estado da tela ------------------------------ */

type Periodo = 'mes' | '3m' | '6m' | '12m' | 'ano';
type FiltroTipo = 'todos' | Tipo;
type FiltroStatus = 'todos' | 'realizado' | 'previsto';
type CampoOrdem = 'data' | 'descricao' | 'categoria' | 'valor';

interface Ordem {
  campo: CampoOrdem;
  dir: 'asc' | 'desc';
}

interface EstadoUI {
  /** Mês âncora do painel, `YYYY-MM`. */
  mesRef: string;
  periodo: Periodo;
  tipo: FiltroTipo;
  status: FiltroStatus;
  categoria: string;
  busca: string;
  /** Dia selecionado no calendário (ISO), ou null. */
  diaSel: string | null;
  ordem: Ordem;
  tabelaMensal: boolean;
}

interface Store {
  lancamentos: Lancamento[];
  /** true enquanto o usuário só tiver visto os dados de exemplo. */
  demo: boolean;
}

/* ------------------------------ dados agregados ------------------------------ */

/** Um mês do gráfico principal: realizado e previsto, por tipo. */
interface BarraMes {
  mes: string;
  /** receita realizada */ rR: number;
  /** receita prevista   */ rP: number;
  /** despesa realizada  */ dR: number;
  /** despesa prevista   */ dP: number;
}

/** Um mês da linha de saldo acumulado. */
interface PontoSaldo {
  mes: string;
  receita: number;
  despesa: number;
  acum: number;
}

interface FatiaCategoria {
  nome: string;
  valor: number;
  n: number;
}

interface Totais {
  receita: number;
  despesa: number;
  receitaReal: number;
  despesaReal: number;
  aReceber: number;
  aPagar: number;
  atrasadoValor: number;
  atrasadoN: number;
}

/* ------------------------------ gráficos ------------------------------ */

interface LinhaTip {
  nome?: string;
  valor?: string;
  cor?: string;
  corValor?: string;
  vazado?: boolean;
  sep?: boolean;
}

interface ItemLegenda {
  nome: string;
  cor: string;
  linha?: boolean;
  vazado?: boolean;
  tracejado?: boolean;
}
