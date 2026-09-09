/* ============================================================================
   Ligação dos eventos e arranque.
   ========================================================================== */

/** Um clique num controle segmentado devolve o valor escolhido. */
function ligarSegmento(sel: string, ao: (v: string) => void): void {
  $(sel).addEventListener('click', ev => {
    const b = (ev.target as HTMLElement).closest<HTMLButtonElement>('button[data-v]');
    if (!b) return;
    const v = b.dataset['v'];
    if (v) ao(v);
  });
}

function deslocarMes(n: number): void {
  const [y, m] = ymPartes(ui.mesRef);
  ui.mesRef = ym(addMonths(new Date(y, m - 1, 1), n));
  ui.diaSel = null;
  render();
}

function ligarEventos(): void {
  /* ---------- cabeçalho ---------- */
  $('#btn-prev').addEventListener('click', () => deslocarMes(-1));
  $('#btn-next').addEventListener('click', () => deslocarMes(1));
  $('#btn-mes').addEventListener('click', () => {
    ui.mesRef = ym(hoje());
    ui.diaSel = null;
    render();
  });
  $('#btn-novo').addEventListener('click', () => abrirFormulario());
  $('#btn-dados').addEventListener('click', () => $<HTMLDialogElement>('#dlg-dados').showModal());

  /* ---------- filtros ---------- */
  ligarSegmento('#seg-periodo', v => { ui.periodo = v as Periodo; ui.diaSel = null; render(); });
  ligarSegmento('#seg-tipo', v => { ui.tipo = v as FiltroTipo; render(); });
  ligarSegmento('#seg-status', v => { ui.status = v as FiltroStatus; render(); });

  $('#f-categoria').addEventListener('change', ev => {
    ui.categoria = (ev.target as HTMLSelectElement).value;
    render();
  });

  let debounce = 0;
  $('#f-busca').addEventListener('input', ev => {
    const v = (ev.target as HTMLInputElement).value;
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
    $<HTMLInputElement>('#f-busca').value = '';
    render();
  });

  /* ---------- tabela gêmea do gráfico ---------- */
  $('#btn-tbl-mensal').addEventListener('click', () => {
    ui.tabelaMensal = !ui.tabelaMensal;
    renderTabelaMensal(barrasPorMes(ocorrenciasDoPeriodo(), mesesDaJanela()));
  });

  /* ---------- calendário ---------- */
  $('#cal-grid').addEventListener('click', ev => {
    const b = (ev.target as HTMLElement).closest<HTMLButtonElement>('.cal-d');
    const iso = b?.dataset['iso'];
    if (!iso) return;
    ui.diaSel = ui.diaSel === iso ? null : iso;
    render();
  });
  $('#btn-cal-limpar').addEventListener('click', () => { ui.diaSel = null; render(); });

  /* ---------- ações de agenda e tabela (delegadas) ---------- */
  const aoAgir = (ev: Event): void => {
    const alvo = ev.target as HTMLElement;
    const b = alvo.closest<HTMLButtonElement>('button[data-acao]');
    if (!b) return;

    const linha = b.closest<HTMLElement>('[data-base]');
    const baseId = b.dataset['base'] ?? linha?.dataset['base'];
    const idxTxt = b.dataset['idx'] ?? linha?.dataset['idx'];
    if (!baseId || idxTxt == null) return;
    const idx = Number(idxTxt);

    const o = acharOcorrencia(baseId, idx);
    if (!o) return;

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
    const tr = (ev.target as HTMLElement).closest<HTMLElement>('tr[data-base]');
    if (!tr) return;
    const o = acharOcorrencia(tr.dataset['base']!, Number(tr.dataset['idx']));
    if (o) abrirFormulario(o);
  });

  /* ---------- ordenação ---------- */
  $('#tbl-lanc').addEventListener('click', ev => {
    const b = (ev.target as HTMLElement).closest<HTMLButtonElement>('[data-sort]');
    if (!b) return;
    const campo = b.dataset['sort'] as CampoOrdem;
    if (ui.ordem.campo === campo) {
      ui.ordem.dir = ui.ordem.dir === 'asc' ? 'desc' : 'asc';
    } else {
      ui.ordem = { campo, dir: campo === 'valor' ? 'desc' : 'asc' };
    }
    renderTabela(ocorrenciasDoPeriodo());
  });

  /* ---------- formulário ---------- */
  ligarSegmento('#seg-form-tipo', v => aplicarTipoForm(v as Tipo));
  $('#i-recorrencia').addEventListener('change', atualizarCamposRecorrencia);

  $('#form-lanc').addEventListener('submit', ev => {
    ev.preventDefault();
    if (!salvarFormulario()) return;
    $<HTMLDialogElement>('#dlg-lanc').close();
    render();
  });

  $('#btn-excluir').addEventListener('click', () => {
    if (!editandoId) return;
    const id = editandoId;
    const base = store.lancamentos.find(l => l.id === id);
    $<HTMLDialogElement>('#dlg-lanc').close();
    confirmar('Excluir lançamento',
      base?.recorrencia === 'nenhuma'
        ? `"${base.descricao}" será apagado. Não tem como desfazer.`
        : 'A série inteira será apagada, com todas as parcelas. Não tem como desfazer.',
      [{ texto: 'Excluir', cls: 'btn-danger', onEscolher: () => { excluirSerie(id); render(); } }]);
  });

  /* fecha qualquer diálogo pelos botões marcados */
  for (const b of $$<HTMLButtonElement>('[data-close]')) {
    b.addEventListener('click', () => b.closest('dialog')?.close());
  }

  /* ---------- dados ---------- */
  $('#btn-exportar').addEventListener('click', exportar);
  $('#btn-exportar-2').addEventListener('click', exportar);
  $('#btn-importar').addEventListener('click', () => $<HTMLInputElement>('#file-importar').click());

  $('#file-importar').addEventListener('change', async ev => {
    const input = ev.target as HTMLInputElement;
    const f = input.files?.[0];
    if (!f) return;
    const texto = await f.text();
    input.value = '';
    const n = importar(texto);
    $<HTMLDialogElement>('#dlg-dados').close();
    if (n === null) {
      confirmar('Não deu', 'Esse arquivo não parece ser um backup deste site.', []);
      return;
    }
    render();
    confirmar('Backup restaurado', `${n} ${n === 1 ? 'lançamento' : 'lançamentos'} carregados.`, []);
  });

  $('#btn-apagar').addEventListener('click', () => {
    $<HTMLDialogElement>('#dlg-dados').close();
    confirmar('Apagar tudo',
      'Todos os lançamentos deste navegador serão apagados. Se ainda não baixou um backup, '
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
    if (emCampo || ev.metaKey || ev.ctrlKey || ev.altKey) return;
    if ($$<HTMLDialogElement>('dialog').some(d => d.open)) return;

    if (ev.key === 'n') { ev.preventDefault(); abrirFormulario(); }
    else if (ev.key === 'ArrowLeft') { ev.preventDefault(); deslocarMes(-1); }
    else if (ev.key === 'ArrowRight') { ev.preventDefault(); deslocarMes(1); }
    else if (ev.key === 't') { ev.preventDefault(); ui.mesRef = ym(hoje()); ui.diaSel = null; render(); }
    else if (ev.key === '/') { ev.preventDefault(); $<HTMLInputElement>('#f-busca').focus(); }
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
  for (const a of alvos) ro.observe(a);
}

/* ------------------------------ arranque ------------------------------ */

function iniciar(): void {
  carregar();
  ligarEventos();
  render();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', iniciar);
} else {
  iniciar();
}
