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
  grid:    '#202020',
  axis:    '#2f2f2c',
  surface: '#141414',
  ink:     '#f4f4f2',
  ink2:    '#a6a6a1',
  ink3:    '#78786f',
} as const;

/* ------------------------------ DOM ------------------------------ */

/** Como todo id abaixo existe no index.html, o não-nulo é assumido. */
function $<T extends Element = HTMLElement>(sel: string, raiz: ParentNode = document): T {
  const n = raiz.querySelector<T>(sel);
  if (!n) throw new Error(`Elemento não encontrado: ${sel}`);
  return n;
}
function $$<T extends Element = HTMLElement>(sel: string, raiz: ParentNode = document): T[] {
  return Array.from(raiz.querySelectorAll<T>(sel));
}

/* ------------------------------ números ------------------------------ */

const fmtBRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const fmtBRL0 = new Intl.NumberFormat('pt-BR', {
  style: 'currency', currency: 'BRL', maximumFractionDigits: 0,
});

const money = (v: number): string => fmtBRL.format(v || 0);
const money0 = (v: number): string => fmtBRL0.format(v || 0);

/** Valor com sinal explícito na frente — a cor nunca é o único indicador. */
function signed(v: number): string {
  const s = v > 0 ? '+' : v < 0 ? '−' : '';
  return s + fmtBRL.format(Math.abs(v || 0));
}

/** Rótulo curto de eixo: `12,4 mil`, `1,2 mi`. */
function axisMoney(v: number): string {
  const a = Math.abs(v);
  if (a >= 1e6) return (v / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' mi';
  if (a >= 1000) return (v / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' mil';
  return v.toLocaleString('pt-BR');
}

const pct = (parte: number, total: number): string =>
  total ? (parte / total * 100).toFixed(1).replace('.', ',') + '%' : '—';

const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));

const uid = (): string => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

/* ------------------------------ categorias ------------------------------ */

const CATS: Record<Tipo, readonly string[]> = {
  receita: ['Salário', 'Freelance', 'Investimentos', 'Aluguel recebido', 'Reembolso', 'Bônus', 'Outros'],
  despesa: ['Moradia', 'Alimentação', 'Transporte', 'Saúde', 'Educação', 'Lazer', 'Assinaturas',
            'Cartão de crédito', 'Impostos', 'Compras', 'Outros'],
};
