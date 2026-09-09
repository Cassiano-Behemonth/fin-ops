/* ============================================================================
   Datas. Tudo em horário local e no formato ISO `YYYY-MM-DD`.

   Nunca use `new Date('2026-01-01')`: essa forma é interpretada como UTC e,
   em fuso negativo como o do Brasil, volta o dia anterior. Daí `parseISO`.
   ========================================================================== */

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
               'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'] as const;
const MES_ABR = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun',
                 'jul', 'ago', 'set', 'out', 'nov', 'dez'] as const;
const DIAS_ABR = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'] as const;

const RE_ISO = /^\d{4}-\d{2}-\d{2}$/;

function parseISO(s: string): Date {
  const [y, m, d] = s.split('-').map(Number) as [number, number, number];
  return new Date(y, m - 1, d);
}

function toISO(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Hoje, zerado na meia-noite local. */
function hoje(): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

/** Chave de mês `YYYY-MM` (ordenável como string). */
const ym = (d: Date): string => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;

const ymPartes = (k: string): [number, number] => {
  const [y, m] = k.split('-').map(Number) as [number, number];
  return [y, m];
};

/** `set 26` */
function ymLabel(k: string): string {
  const [y, m] = ymPartes(k);
  return `${MES_ABR[m - 1]} ${String(y).slice(2)}`;
}

/** `setembro de 2026` */
function ymLabelLongo(k: string): string {
  const [y, m] = ymPartes(k);
  return `${MESES[m - 1]} de ${y}`;
}

/** Título do seletor de mês: `Setembro 2026`. */
function ymTitulo(k: string): string {
  const [y, m] = ymPartes(k);
  const nome = MESES[m - 1]!;
  return nome.charAt(0).toUpperCase() + nome.slice(1) + ' ' + y;
}

/**
 * Soma meses grudando no fim do mês quando o dia não existe:
 * 31/jan + 1 mês = 28/fev (e não 03/mar, como faria setMonth).
 */
function addMonths(d: Date, n: number): Date {
  const alvo = new Date(d.getFullYear(), d.getMonth() + n, 1);
  const ultimoDia = new Date(alvo.getFullYear(), alvo.getMonth() + 1, 0).getDate();
  alvo.setDate(Math.min(d.getDate(), ultimoDia));
  return alvo;
}

const diffDias = (a: Date, b: Date): number => Math.round((a.getTime() - b.getTime()) / 86_400_000);

/** `09/09` */
function fmtDataCurta(iso: string): string {
  const d = parseISO(iso);
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
}

/** `09/09/2026` */
function fmtDataLonga(iso: string): string {
  const d = parseISO(iso);
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
}

/** "hoje", "amanhã", "em 5 dias", "atrasado 3 dias". */
function comoFalta(iso: string): { texto: string; dias: number; atrasado: boolean } {
  const dias = diffDias(parseISO(iso), hoje());
  if (dias < 0) {
    const n = Math.abs(dias);
    return { texto: `atrasado ${n} ${n === 1 ? 'dia' : 'dias'}`, dias, atrasado: true };
  }
  if (dias === 0) return { texto: 'hoje', dias, atrasado: false };
  if (dias === 1) return { texto: 'amanhã', dias, atrasado: false };
  return { texto: `em ${dias} dias`, dias, atrasado: false };
}
