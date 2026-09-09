# Finanças · Behe

Painel pessoal de receitas e despesas. Site estático: sem backend, sem conta,
sem requisição de rede. Os lançamentos ficam no `localStorage` do navegador.

## Rodar

O jeito mais curto é abrir o arquivo:

```
open index.html
```

Funciona por `file://` porque o TypeScript é compilado num único script
clássico, sem módulos ES nem bundler. Para desenvolver com DevTools mais
previsível, tem um servidor mínimo:

```
npm install       # só na primeira vez (instala o TypeScript)
npm run serve     # http://localhost:4173
```

## Mexer no código

A fonte é TypeScript em `src/`. `assets/app.js` é **gerado** — não edite
à mão.

```
npm run build     # compila src/ → assets/app.js
npm run dev       # recompila a cada save
npm run check     # só checa os tipos
```

```
src/
  types.ts    tipos do domínio (Lancamento, Ocorrencia, EstadoUI…)
  format.ts   cores, seletores de DOM, formatação em pt-BR
  dates.ts    datas em horário local e ISO
  store.ts    localStorage, mutações, backup, dados de exemplo
  select.ts   expansão de recorrências, recorte do período, agregações
  svg.ts      primitivas de SVG, tooltip, legenda
  charts.ts   os quatro gráficos
  render.ts   indicadores, calendário, agenda, lista
  forms.ts    diálogos de cadastro e confirmação
  main.ts     eventos e arranque
```

A ordem de compilação está em `tsconfig.json` (`files`). Arquivo novo em
`src/` precisa entrar nessa lista.

## Como os dados funcionam

Um **lançamento** é o que você cadastra. Se ele repete, o site não grava
várias linhas: cada repetição é derivada na hora a partir do lançamento-base.
O que muda numa repetição específica — paguei essa parcela, pulei aquela —
fica em `overrides`, indexado pelo número da parcela.

Consequência prática: **editar um lançamento recorrente edita a série toda**.
Marcar como pago e excluir agem só na ocorrência que você clicou (ao excluir,
o site pergunta qual das duas coisas você quer).

Séries "todo mês" não têm fim, então são projetadas até 36 meses à frente de
hoje (`HORIZONTE_MESES` em `src/store.ts`) — ou até a data limite, se você
definir uma.

### Realizado × previsto

Todo lançamento tem um status:

- **realizado** — já entrou ou já saiu da conta;
- **previsto** — a data está marcada mas o dinheiro não se moveu.

Essa é a distinção que faz a agenda de vencimentos e a projeção do saldo
funcionarem. Nos seus dados, uma parcela só fica paga quando você marca — é
assim que a agenda cobra o que você esqueceu. (Nos dados de exemplo, o que já
venceu vem quitado, senão o painel abriria com meses de "vencido".)

## Backup

`Dados → Baixar backup .json` gera um arquivo com todos os lançamentos.
`Restaurar backup` substitui o que está no navegador pelo conteúdo do arquivo.

Limpar o histórico do navegador apaga o `localStorage`. Vale baixar um backup
de vez em quando.

## Atalhos

| tecla | ação |
|---|---|
| `n` | novo lançamento |
| `←` `→` | mês anterior / próximo |
| `t` | volta para o mês atual |
| `/` | foca a busca |

## Notas de design

Tema preto, **verde para receita e vermelho para despesa**, como pedido.
Esse par é justamente o que daltonismo vermelho-verde não separa, então o
verde escolhido (`#19c37d`) é mais claro que o vermelho (`#e5484d`) de
propósito: a diferença de luminosidade é o que faz os dois se distinguirem
(ΔE 9,1 em deuteranopia sobre o fundo `#141414`, acima do mínimo de 8).

Mesmo assim, cor nunca carrega sentido sozinha em nenhum lugar do painel:
todo valor tem sinal (`+` / `−`), toda linha tem o status escrito
("Pago", "Vencido", "Previsto"), os gráficos têm legenda e o gráfico
principal tem uma tabela equivalente em texto.

Nos gráficos, **coluna cheia é realizado e coluna vazada é previsto**; na
curva de saldo, **linha contínua é realizado e tracejada é projeção**.

## Dependências

Só `typescript`, como dependência de desenvolvimento. Em runtime, o site
carrega Tailwind e a fonte Inter por CDN — se estiver sem internet, a página
continua funcionando, só perde o polimento visual.
