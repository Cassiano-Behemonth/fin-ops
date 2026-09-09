/* ============================================================================
   Diálogos: cadastro/edição de lançamento, gestão de dados e confirmação.
   ========================================================================== */

let editandoId: string | null = null;
let tipoForm: Tipo = 'despesa';

/* ------------------------------ confirmação ------------------------------ */

interface OpcaoConfirm {
  texto: string;
  cls?: string;
  onEscolher: () => void;
}

/** Diálogo de confirmação com botões sob medida (usado nas séries). */
function confirmar(titulo: string, msg: string, opcoes: OpcaoConfirm[]): void {
  const dlg = $<HTMLDialogElement>('#dlg-confirm');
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

function aplicarTipoForm(t: Tipo): void {
  tipoForm = t;
  for (const b of $$<HTMLButtonElement>('#seg-form-tipo > button')) {
    b.setAttribute('aria-pressed', String(b.dataset['v'] === t));
  }
  const seg = $('#seg-form-tipo');
  seg.classList.toggle('seg-r', t === 'receita');
  seg.classList.toggle('seg-d', t === 'despesa');

  $('#i-data-hint').textContent = t === 'receita' ? 'em que recebo' : 'de vencimento';
  $('#i-pago-lbl').textContent = t === 'receita' ? 'Já recebi' : 'Já paguei';
  $<HTMLInputElement>('#i-descricao').placeholder = t === 'receita' ? 'Ex.: Salário' : 'Ex.: Fatura Nubank';
}

function atualizarCamposRecorrencia(): void {
  const v = $<HTMLSelectElement>('#i-recorrencia').value;
  $('#wrap-parcelas').hidden = v !== 'parcelada';
  $('#wrap-fim').hidden = v !== 'mensal';
}

/** `o` ausente = novo lançamento. */
function abrirFormulario(o?: Ocorrencia): void {
  const dlg = $<HTMLDialogElement>('#dlg-lanc');
  const form = $<HTMLFormElement>('#form-lanc');
  form.reset();
  $('#form-erro').hidden = true;

  if (o) {
    const base = store.lancamentos.find(l => l.id === o.baseId);
    if (!base) return;
    editandoId = base.id;
    $('#dlg-lanc-title').textContent = base.recorrencia === 'nenhuma'
      ? 'Editar lançamento'
      : 'Editar a série toda';
    aplicarTipoForm(base.tipo);
    $<HTMLInputElement>('#i-descricao').value = base.descricao;
    $<HTMLInputElement>('#i-valor').value = String(base.valor);
    $<HTMLInputElement>('#i-data').value = base.data;
    $<HTMLInputElement>('#i-categoria').value = base.categoria;
    $<HTMLSelectElement>('#i-recorrencia').value = base.recorrencia;
    $<HTMLInputElement>('#i-parcelas').value = String(base.parcelas ?? 12);
    $<HTMLInputElement>('#i-fim').value = base.recorrenciaFim ?? '';
    $<HTMLInputElement>('#i-pago').checked = base.recorrencia === 'nenhuma' ? base.pago : false;
    $<HTMLButtonElement>('#btn-excluir').hidden = false;
  } else {
    editandoId = null;
    $('#dlg-lanc-title').textContent = 'Novo lançamento';
    aplicarTipoForm('despesa');
    $<HTMLInputElement>('#i-data').value = toISO(hoje());
    $<HTMLSelectElement>('#i-recorrencia').value = 'nenhuma';
    $<HTMLInputElement>('#i-parcelas').value = '12';
    $<HTMLButtonElement>('#btn-excluir').hidden = true;
  }

  atualizarCamposRecorrencia();
  dlg.showModal();
  setTimeout(() => $<HTMLInputElement>('#i-descricao').focus(), 30);
}

function salvarFormulario(): boolean {
  const erro = $('#form-erro');
  const descricao = $<HTMLInputElement>('#i-descricao').value.trim();
  const valorTxt = $<HTMLInputElement>('#i-valor').value.replace(',', '.');
  const valor = Number(valorTxt);
  const data = $<HTMLInputElement>('#i-data').value;
  const categoria = $<HTMLInputElement>('#i-categoria').value.trim()
    || (tipoForm === 'receita' ? 'Outros' : 'Outros');
  const recorrencia = $<HTMLSelectElement>('#i-recorrencia').value as Recorrencia;

  const falhar = (msg: string, foco: string): boolean => {
    erro.textContent = msg;
    erro.hidden = false;
    $<HTMLInputElement>(foco).focus();
    return false;
  };

  if (!descricao) return falhar('Dá um nome pro lançamento.', '#i-descricao');
  if (!Number.isFinite(valor) || valor <= 0) return falhar('O valor precisa ser maior que zero.', '#i-valor');
  if (!RE_ISO.test(data)) return falhar('Escolhe uma data.', '#i-data');

  const parcelas = recorrencia === 'parcelada'
    ? clamp(Math.round(Number($<HTMLInputElement>('#i-parcelas').value) || 2), 2, 120)
    : null;
  const fim = $<HTMLInputElement>('#i-fim').value;
  if (recorrencia === 'mensal' && fim && fim < data) {
    return falhar('A data limite é anterior ao início da série.', '#i-fim');
  }

  upsertLancamento({
    tipo: tipoForm,
    descricao,
    categoria,
    valor,
    data,
    pago: $<HTMLInputElement>('#i-pago').checked,
    recorrencia,
    parcelas,
    recorrenciaFim: recorrencia === 'mensal' && RE_ISO.test(fim) ? fim : null,
  }, editandoId);

  erro.hidden = true;
  return true;
}

/* ------------------------------ ações de linha ------------------------------ */

function acaoExcluir(o: Ocorrencia): void {
  if (!o.recorrente) {
    confirmar('Excluir lançamento', `"${o.descricao}" será apagado. Não tem como desfazer.`, [
      { texto: 'Excluir', cls: 'btn-danger', onEscolher: () => { excluirSerie(o.baseId); render(); } },
    ]);
    return;
  }
  confirmar('Este é um lançamento que repete',
    `"${o.descricaoBase}" faz parte de uma série. Você quer tirar só esta ocorrência de `
    + `${fmtDataLonga(o.data)} ou apagar a série inteira?`, [
      { texto: 'Só esta', onEscolher: () => { excluirOcorrencia(o.baseId, o.idx); render(); } },
      { texto: 'A série toda', cls: 'btn-danger', onEscolher: () => { excluirSerie(o.baseId); render(); } },
    ]);
}

/** Localiza a ocorrência a partir dos data-attributes de uma linha/botão. */
function acharOcorrencia(baseId: string, idx: number): Ocorrencia | null {
  const l = store.lancamentos.find(x => x.id === baseId);
  if (!l) return null;
  const d = addMonths(parseISO(l.data), idx);
  const lista = ocorrencias(l, d, d);
  return lista.find(o => o.idx === idx) ?? null;
}
