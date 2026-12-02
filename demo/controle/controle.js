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
  const DS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
  function quando(dd) {
    const t = String(dd.data || ''); let y, m, d;
    let r = t.match(/(\d{4})-(\d{2})-(\d{2})/); if (r) { y = +r[1]; m = +r[2]; d = +r[3]; }
    else if ((r = t.match(/(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?/))) { d = +r[1]; m = +r[2]; y = +(r[3] || new Date().getFullYear()); }
    const h = String(dd.horario || '').match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/i);
    let hora = ''; if (h) { let H = +h[1]; if (/pm/i.test(h[3] || '') && H < 12) H += 12; hora = String(H).padStart(2, '0') + ':' + (h[2] || '00'); }
    if (!d) return { dia: t || 'Data a confirmar', hora, ord: 9e15 };
    const dt = new Date(y, m - 1, d);
    return { dia: DS[dt.getDay()] + ', ' + String(d).padStart(2, '0') + '/' + String(m).padStart(2, '0'), hora, ord: dt.getTime() + (parseInt(hora) || 0) * 36e5 };
  }
  const canal = c => c.canal === 'telefone' ? '📞 TELEFONE' : c.canal === 'site' ? '🌐 SITE' : '💬 CHAT';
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
      d.append(el('span', 'k mono', (TIPO[a.tipo] || 'ATENÇÃO') + ' · ' + canal(c) + ' · ' + hhmm(a.em)));
      d.append(el('p', 'q', a.decisao));
      const p1 = el('p', 'ctx'); p1.append(el('b', null, nome(c) + ': '), document.createTextNode(a.aconteceu)); d.append(p1);
      if (c.canal === 'telefone') d.append(el('p', 'tel', '📞 Ao decidir, a Bia liga de volta para o cliente.'));
      const acts = el('div', 'acts'), nota = el('input'); nota.placeholder = 'Observação (opcional)';
      const ok = el('button', 'btn sm btn-ok', 'APROVAR'), no = el('button', 'btn btn-line sm btn-no', 'RECUSAR'), ver = el('button', 'btn btn-line sm', 'CONVERSA');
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
      const li = el('li', 'cv'), dd = c.dados || {};
      const t = el('div', 't'); t.append(el('span', 'n', nome(c)), el('span', 'ch mono', canal(c) + ' · ' + (c.idioma || 'pt').toUpperCase()));
      li.append(t, el('span', 'st mono st-' + c.etapa, ETAPA[c.etapa] || c.etapa));
      if (c.resumo) li.append(el('p', 'r', c.resumo));
      const m = el('div', 'm');
      const w = quando(dd);
      [dd.cidade, dd.quartos && dd.quartos + ' quartos', dd.data && w.dia + (w.hora ? ' · ' + w.hora : '')].filter(Boolean).forEach(x => m.append(el('span', null, x)));
      if (c.orcamento) m.append(el('b', null, 'US$ ' + c.orcamento.valor));
      m.append(el('span', 'h', hhmm(c.atualizado)));
      li.append(m); li.addEventListener('click', () => abrir(c.id)); ol.append(li);
    });
  }
  function feed(list) {
    const sig = list.map(e => e.em).join(','); if (sig === last.feed) return; last.feed = sig;
    const ol = $('feed'); ol.innerHTML = '';
    list.filter((e, i) => !i || e.texto !== list[i - 1].texto).slice(0, 8).forEach(e => { const li = el('li', 'tipo-' + e.tipo); li.append(el('span', 'h', hhmm(e.em)), el('span', 't', e.texto)); ol.append(li); });
  }
  function agenda(list) {
    const ag = list.filter(c => c.etapa === 'agendado').map(c => ({ c, w: quando(c.dados || {}) })).sort((x, y) => x.w.ord - y.w.ord);
    $('noag').hidden = ag.length > 0;
    const sig = ag.map(x => x.c.id + x.c.atualizado).join(','); if (sig === last.ag) return; last.ag = sig;
    const ol = $('agenda'); ol.innerHTML = '';
    ag.forEach(({ c, w }) => {
      const dd = c.dados || {}, li = el('li', 'vis');
      const q = el('div', 'q'); q.append(el('b', null, w.dia), el('span', null, w.hora || '—')); li.append(q);
      const info = el('div', 'i');
      info.append(el('span', 'n', nome(c)));
      info.append(el('span', 'x', '📍 ' + (dd.endereco || dd.cidade || 'endereço a confirmar')));
      info.append(el('span', 'x dim', [dd.quartos && dd.quartos + ' quartos', dd.tipo, dd.frequencia].filter(Boolean).join(' · ')));
      li.append(info, el('span', 'v', c.orcamento ? 'US$ ' + c.orcamento.valor : ''));
      li.addEventListener('click', () => abrir(c.id)); ol.append(li);
    });
  }
  function abrir(id) {
    const c = data.convs.find(x => x.id === id); if (!c) return;
    $('dTitle').textContent = nome(c) + ' · ' + canal(c) + ' · ' + (LANG[c.idioma] || 'PT');
    const box = $('dChat'); box.innerHTML = '';
    const dd = c.dados || {};
    const ficha = [['Nome', dd.nome], ['Telefone', c.canal === 'telefone' && fmtTel(c.telefone)], ['Cidade', dd.cidade], ['Quartos', dd.quartos], ['Banheiros', dd.banheiros], ['Tipo', dd.tipo], ['Frequência', dd.frequencia], ['Pets', dd.pets], ['Endereço', dd.endereco], ['E-mail', dd.email && (dd.email + (c.email_enviado ? ' · confirmação enviada ✓' : ''))], ['Visita', dd.data ? (q => q.dia + (q.hora ? ' · ' + q.hora : ''))(quando(dd)) : ''], ['Orçamento', c.orcamento && 'US$ ' + c.orcamento.valor + ' · ' + c.orcamento.descricao], ['Etapa', ETAPA[c.etapa] || c.etapa]].filter(x => x[1]);
    const fx = el('div', 'ficha'); fx.append(el('p', 'mono gold', 'FICHA DO LEAD'));
    ficha.forEach(([k, v]) => { const p = el('p'); p.append(el('b', null, k + ': '), document.createTextNode(v)); fx.append(p); });
    if (c.resumo) fx.append(el('p', 'r', c.resumo));
    if (c.etapa === 'agendado') { const lk = el('a', 'btn btn-line sm', 'ABRIR COMPROVANTE DO CLIENTE'); lk.href = '/demo/confirmacao/?id=' + c.id; lk.target = '_blank'; lk.rel = 'noopener'; fx.append(lk); }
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
