(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const chat = $('chat'), input = $('texto'), send = $('send');
  const hhmm = t => { const d = new Date(t || Date.now()); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
  chat.querySelector('time').textContent = hhmm();
  let id = ''; try { id = localStorage.getItem('aurora_conv') || ''; } catch (_) {}
  let shown = 0, busy = false, poll = null, waitEl = null, typingEl = null, confEl = null;

  const bottom = () => { chat.scrollTop = chat.scrollHeight; };
  function bolha(de, txt, em) {
    const d = document.createElement('div'); d.className = 'msg ' + de;
    const p = document.createElement('p'); p.textContent = txt; const t = document.createElement('time'); t.textContent = hhmm(em);
    d.append(p, t); chat.append(d);
  }
  function typing(on) {
    if (on && !typingEl) { typingEl = document.createElement('div'); typingEl.className = 'typing'; typingEl.innerHTML = '<i></i><i></i><i></i>'; chat.append(typingEl); bottom(); }
    if (!on && typingEl) { typingEl.remove(); typingEl = null; }
  }
  function render(conv) {
    const msgs = conv.msgs || [];
    for (let i = shown; i < msgs.length; i++) bolha(msgs[i].de, msgs[i].txt, msgs[i].em);
    shown = msgs.length;
    if (conv.aguardando && !waitEl) { waitEl = document.createElement('div'); waitEl.className = 'wait'; waitEl.textContent = 'A responsável está analisando o seu pedido…'; chat.append(waitEl); }
    if (!conv.aguardando && waitEl) { waitEl.remove(); waitEl = null; }
    if (waitEl) chat.append(waitEl);
    if (conv.confirmacao && !confEl) {
      const c = conv.confirmacao, en = c.idioma === 'en', A = window.AuroraAgenda;
      confEl = document.createElement('div'); confEl.className = 'conf';
      const h = document.createElement('b'); h.textContent = '✓ ' + (en ? 'Booking confirmed' : 'Agendamento confirmado');
      const p = document.createElement('p'); p.textContent = [A.texto(c, en), c.endereco, c.valor ? 'US$ ' + c.valor : ''].filter(Boolean).join('\n');
      const a1 = document.createElement('a'); a1.href = '/demo/confirmacao/?id=' + conv.id; a1.textContent = en ? 'View confirmation' : 'Ver comprovante';
      confEl.append(h, p, a1);
      const g = A.google(c); if (g) { const a2 = document.createElement('a'); a2.href = g; a2.target = '_blank'; a2.rel = 'noopener'; a2.textContent = en ? 'Add to Google Calendar' : 'Adicionar ao Google Agenda'; confEl.append(a2); }
      chat.append(confEl);
    }
    if (confEl) chat.append(confEl);
    clearInterval(poll); if (conv.aguardando) poll = setInterval(atualizar, 2500);
    bottom();
  }
  async function atualizar() {
    if (!id || busy) return;
    try { const r = await fetch('/api/demo?id=' + id); const d = await r.json(); if (d.ok) render(d.conv); } catch (_) {}
  }
  // retomar conversa existente
  (async () => {
    if (!id) return;
    try {
      const r = await fetch('/api/demo?id=' + id); const d = await r.json();
      if (d.ok && d.conv.msgs.length) { $('quick').hidden = true; render(d.conv); } else { id = ''; try { localStorage.removeItem('aurora_conv'); } catch (_) {} }
    } catch (_) {}
  })();

  async function enviar(texto) {
    texto = texto.trim(); if (!texto || busy) return;
    busy = true; send.disabled = true; $('quick').hidden = true;
    bolha('cliente', texto); shown++; input.value = ''; bottom();
    setTimeout(() => typing(true), 500);
    try {
      const r = await fetch('/api/demo?acao=msg', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, texto }) });
      const d = await r.json().catch(() => ({}));
      typing(false);
      if (d.conv) { if (!id) { id = d.conv.id; try { localStorage.setItem('aurora_conv', id); } catch (_) {} } shown = Math.min(shown, d.conv.msgs.length); render(d.conv); }
      if (!d.ok) { const e = document.createElement('div'); e.className = 'err'; e.textContent = d.error === 'rate' || d.error === 'longa' ? 'Muitas mensagens seguidas. Aguarde um pouco.' : 'Não consegui responder agora. Envie de novo, por favor.'; chat.append(e); bottom(); }
    } catch (_) { typing(false); const e = document.createElement('div'); e.className = 'err'; e.textContent = 'Sem conexão.'; chat.append(e); }
    busy = false; send.disabled = false; input.focus();
  }
  $('form').addEventListener('submit', e => { e.preventDefault(); enviar(input.value); });
  $('quick').querySelectorAll('button').forEach(b => b.addEventListener('click', () => enviar(b.textContent)));
})();
