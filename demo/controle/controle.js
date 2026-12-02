(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  let senha = ''; try { senha = sessionStorage.getItem('of_painel') || localStorage.getItem('of_painel') || ''; } catch (_) {}
  const api = (q, opt = {}) => fetch('/api/demo?' + q, Object.assign({ headers: { Authorization: 'Bearer ' + senha, 'Content-Type': 'application/json' } }, opt)).then(async r => ({ r, d: await r.json().catch(() => ({})) }));
  const ETAPA = { qualificando: 'QUALIFICANDO', orcamento_enviado: 'ORÇAMENTO ENVIADO', agendado: 'AGENDADO', aguardando_marina: 'AGUARDANDO VOCÊ', encerrado: 'ENCERRADO' };
  const TIPO = { autorizacao: 'PEDIDO DE AUTORIZAÇÃO', orcamento_especial: 'ORÇAMENTO ESPECIAL', fora_da_area: 'FORA DA ÁREA', reclamacao: 'RECLAMAÇÃO', duvida: 'DÚVIDA' };
  const LANG = { pt: 'PT', en: 'EN · CLIENTE AMERICANO', es: 'ES' };
  const hhmm = t => { const d = new Date(t); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
  const fmtTel = n => { const m = String(n || '').match(/^\+1(\d{3})(\d{3})(\d{4})$/); return m ? `+1 (${m[1]}) ${m[2]}-${m[3]}` : String(n || ''); };
  const nome = c => (c.dados && c.dados.nome) || (c.canal === 'telefone' ? fmtTel(c.telefone) : 'Cliente ' + c.id.slice(0, 4).toUpperCase());
  const canal = c => c.canal === 'telefone' ? '📞 TELEFONE' : '💬 CHAT';
  let data = { convs: [] }, last = {}, timer, decidindo = {};

  function setK(id, v) { const e = $(id); if (e.textContent !== String(v)) { e.textContent = v; e.parentElement.classList.remove('bump'); void e.offsetWidth; e.parentElement.classList.add('bump'); } }

  async function carregar() {
    const { r, d } = await api('acao=painel');
    if (r.status === 401) return mostrarLogin();
    if (!d.ok) return;
    data = d; $('gate').hidden = true; $('app').hidden = false;
    const k = d.kpi;
    setK('kConv', k.conversas); setK('kOrc', k.orcamentos); setK('kVal', '$' + k.valor.toLocaleString('en-US')); setK('kAg', k.agendados); setK('kPend', k.pendentes);
    alertas(d.convs.filter(c => c.alerta)); conversas(d.convs); feed(d.feed); agenda(d.convs);
  }
  function alertas(list) {
    const box = $('alerts'); $('calm').hidden = list.length > 0;
    const ids = list.map(c => c.id).join(',');
    if (ids === last.alerts) return; last.alerts = ids;
    box.innerHTML = '';
    list.forEach(c => {
      const a = c.alerta, d = el('div', 'al');
      d.append(el('span', 'k mono', '⚑ ' + (TIPO[a.tipo] || 'ATENÇÃO') + ' · ' + canal(c) + ' · ' + hhmm(a.em)), el('span', 'n', nome(c)));
      if (c.canal === 'telefone') d.append(el('p', 'tel', 'Ao aprovar ou recusar, a Bia liga de volta para ' + fmtTel(c.telefone) + ' e continua o atendimento.'));
      const p1 = el('p'); p1.append(el('b', null, 'O que aconteceu: '), document.createTextNode(a.aconteceu)); d.append(p1);
      const p2 = el('p'); p2.append(el('b', null, 'O que a atendente já fez: '), document.createTextNode(a.fiz)); d.append(p2);
      if (c.orcamento) { const p3 = el('p'); p3.append(el('b', null, 'Orçamento atual: '), document.createTextNode('US$ ' + c.orcamento.valor + ' · ' + c.orcamento.descricao)); d.append(p3); }
      d.append(el('p', 'q', a.decisao));
      const acts = el('div', 'acts'), nota = el('input'); nota.placeholder = 'Observação (opcional). Ex.: pode dar 10%';
      const ok = el('button', 'btn sm btn-ok', 'APROVAR'), no = el('button', 'btn btn-line sm btn-no', 'RECUSAR'), ver = el('button', 'btn btn-line sm', 'VER CONVERSA');
      [ok, no, ver].forEach(b => b.type = 'button');
      const decidir = async dec => {
        if (decidindo[c.id]) return; decidindo[c.id] = true; ok.disabled = no.disabled = true; ok.textContent = 'ENVIANDO…';
        await api('acao=decidir', { method: 'POST', body: JSON.stringify({ id: c.id, decisao: dec, nota: nota.value }) });
        decidindo[c.id] = false; last.alerts = ''; carregar();
      };
      ok.addEventListener('click', () => decidir('aprovar')); no.addEventListener('click', () => decidir('recusar')); ver.addEventListener('click', () => abrir(c.id));
      acts.append(nota, ok, no, ver); d.append(acts); box.append(d);
    });
  }
  function conversas(list) {
    $('noconv').hidden = list.length > 0;
    const sig = list.map(c => c.id + c.atualizado).join(',');
    if (sig === last.convs) return; last.convs = sig; renderConvs(list);
  }
  function renderConvs(list) {
    const ol = $('convs'); ol.innerHTML = '';
    list.forEach(c => {
      const li = el('li', 'cv'), h = el('div'); h.append(el('span', 'n', nome(c)), el('span', 'lang', canal(c) + ' · ' + (LANG[c.idioma] || 'PT')));
      li.append(h, el('span', 'st st-' + c.etapa, ETAPA[c.etapa] || c.etapa));
      if (c.resumo) li.append(el('p', 'r', c.resumo));
      const m = el('div', 'm'), dd = c.dados || {};
      [dd.cidade, dd.quartos && dd.quartos + ' quartos', dd.tipo, dd.frequencia, [dd.data, dd.horario].filter(Boolean).join(' ')].filter(Boolean).forEach(x => m.append(el('span', null, x)));
      if (c.orcamento) { const b = el('b', null, 'US$ ' + c.orcamento.valor); m.append(b); }
      if (c.canal === 'telefone') m.append(el('span', null, fmtTel(c.telefone) + ' · ' + Object.keys(c.chamadas || {}).length + ' ligação(ões)'));
      m.append(el('span', null, c.msgs.filter(x => x.de === 'cliente').length + ' falas do cliente · ' + hhmm(c.atualizado)));
      li.append(m); li.addEventListener('click', () => abrir(c.id)); ol.append(li);
    });
  }
  function feed(list) {
    const sig = list.map(e => e.em).join(','); if (sig === last.feed) return; last.feed = sig;
    const ol = $('feed'); ol.innerHTML = '';
    list.forEach(e => { const li = el('li', 'tipo-' + e.tipo); li.append(el('span', 'h', hhmm(e.em)), el('span', 't', e.texto)); ol.append(li); });
  }
  function agenda(list) {
    const ag = list.filter(c => c.etapa === 'agendado' || (c.dados && c.dados.data && c.dados.horario));
    $('noag').hidden = ag.length > 0;
    const sig = ag.map(c => c.id + c.atualizado).join(','); if (sig === last.ag) return; last.ag = sig;
    const ol = $('agenda'); ol.innerHTML = '';
    ag.forEach(c => {
      const dd = c.dados || {}, li = el('li', 'vis' + (c.etapa === 'agendado' ? '' : ' prov'));
      li.append(el('span', 'q mono', (dd.data || 'data a confirmar') + (dd.horario ? ' · ' + dd.horario : '')), el('span', 'n', nome(c)));
      if (dd.endereco) li.append(el('span', 'x', '📍 ' + dd.endereco));
      li.append(el('span', 'x', [dd.endereco ? '' : dd.cidade, dd.quartos && dd.quartos + ' quartos', dd.banheiros && dd.banheiros + ' banheiros', dd.tipo, dd.pets && 'pets: ' + dd.pets].filter(Boolean).join(' · ')));
      const f = el('span', 'f mono', canal(c) + (c.orcamento ? ' · US$ ' + c.orcamento.valor : '') + (c.etapa === 'agendado' ? ' · CONFIRMADO' : ' · EM CONFIRMAÇÃO'));
      li.append(f); li.addEventListener('click', () => abrir(c.id)); ol.append(li);
    });
  }
  function abrir(id) {
    const c = data.convs.find(x => x.id === id); if (!c) return;
    $('dTitle').textContent = nome(c) + ' · ' + canal(c) + ' · ' + (LANG[c.idioma] || 'PT');
    const box = $('dChat'); box.innerHTML = '';
    const dd = c.dados || {};
    const ficha = [['Nome', dd.nome], ['Telefone', c.canal === 'telefone' && fmtTel(c.telefone)], ['Cidade', dd.cidade], ['Quartos', dd.quartos], ['Banheiros', dd.banheiros], ['Tipo', dd.tipo], ['Frequência', dd.frequencia], ['Pets', dd.pets], ['Endereço', dd.endereco], ['Visita', [dd.data, dd.horario].filter(Boolean).join(' · ')], ['Orçamento', c.orcamento && 'US$ ' + c.orcamento.valor + ' · ' + c.orcamento.descricao], ['Etapa', ETAPA[c.etapa] || c.etapa]].filter(x => x[1]);
    const fx = el('div', 'ficha'); fx.append(el('p', 'mono gold', 'FICHA DO LEAD'));
    ficha.forEach(([k, v]) => { const p = el('p'); p.append(el('b', null, k + ': '), document.createTextNode(v)); fx.append(p); });
    if (c.resumo) fx.append(el('p', 'r', c.resumo));
    if (c.canal === 'telefone') { const bt = el('button', 'btn btn-line sm', '📞 BIA, LIGAR DE VOLTA AGORA'); bt.type = 'button'; bt.addEventListener('click', async () => { bt.disabled = true; bt.textContent = 'LIGANDO…'; const { d } = await api('acao=religar', { method: 'POST', body: JSON.stringify({ id: c.id }) }); bt.textContent = d.ok ? 'LIGAÇÃO INICIADA' : 'FALHOU: ' + (d.erro || d.error || ''); }); fx.append(bt); }
    box.append(fx);
    c.msgs.forEach(m => box.append(el('div', 'b ' + m.de, m.de === 'dono' ? 'Decisão: ' + m.txt : m.txt)));
    $('dlg').showModal(); box.scrollTop = box.scrollHeight;
  }
  $('dClose').addEventListener('click', () => $('dlg').close());

  function mostrarLogin() { clearInterval(timer); $('app').hidden = true; $('gate').hidden = false; $('pw').focus(); }
  $('login').addEventListener('submit', async e => {
    e.preventDefault(); senha = $('pw').value;
    const { r } = await api('acao=painel');
    if (r.ok) { try { sessionStorage.setItem('of_painel', senha); } catch (_) {} start(); }
    else $('lmsg').textContent = r.status === 401 ? 'Senha incorreta.' : 'Erro ' + r.status;
  });
  $('reset').addEventListener('click', async () => {
    const b = $('reset');
    if (b.dataset.armed !== '1') { b.dataset.armed = '1'; b.textContent = 'CONFIRMAR: APAGAR TODAS AS CONVERSAS'; setTimeout(() => { b.dataset.armed = ''; b.textContent = 'ZERAR DEMONSTRAÇÃO'; }, 4000); return; }
    await api('acao=reset', { method: 'POST', body: '{}' }); b.dataset.armed = ''; b.textContent = 'ZERAR DEMONSTRAÇÃO'; last = {}; carregar();
  });
  let tsync, sincronizando = false;
  async function sync() { if (sincronizando || !senha) return; sincronizando = true; try { const { d } = await api('acao=sync'); if (d && d.mexidos) carregar(); } catch (_) {} sincronizando = false; }
  function start() { carregar(); clearInterval(timer); timer = setInterval(carregar, 2000); clearInterval(tsync); sync(); tsync = setInterval(sync, 4000); }
  if (senha) start(); else mostrarLogin();
})();
