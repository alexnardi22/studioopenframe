(() => {
  'use strict';
  const nav = document.querySelector('.nav');
  const onScroll = () => nav.classList.toggle('solid', window.scrollY > window.innerHeight * 0.75);
  addEventListener('scroll', onScroll, { passive: true }); onScroll();
  const io = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('on'); io.unobserve(e.target); } }), { threshold: .15 }) : null;
  document.querySelectorAll('.r').forEach(el => io ? io.observe(el) : el.classList.add('on'));
  const $ = id => document.getElementById(id);
  const box = $('chatbox'), frame = $('cbFrame'), fab = document.querySelector('.fab');
  function abrirChat(reload) {
    if (!frame.src || reload) frame.src = '/demo/?embed=1&t=' + Date.now();
    box.hidden = false; fab.hidden = true;
  }
  document.querySelectorAll('[data-chat]').forEach(b => b.addEventListener('click', () => abrirChat(false)));
  $('cbClose').addEventListener('click', () => { box.hidden = true; fab.hidden = false; });

  // calculadora (mesma tabela da Bia)
  const f = $('calc');
  let estado = {};
  function calcular() {
    const q = +f.quartos.value, b = +f.banheiros.value, tipo = f.tipo.value, freq = f.freq.value, pets = f.pets.checked;
    let v = q <= 2 ? 140 : q === 3 ? 180 : 220;
    v += Math.max(0, b - 2) * 20;
    if (tipo === 'deep clean') v *= 1.5; else if (tipo.startsWith('mudança')) v *= 1.8;
    if (pets) v += 20;
    v *= { 'única': 1, semanal: .85, quinzenal: .9, mensal: .95 }[freq];
    v = Math.round(v);
    const esp = q >= 5;
    $('esp').hidden = !esp;
    const el = $('valor'); if (el.textContent !== (esp ? 'a partir de ' + v : String(v))) { el.textContent = esp ? v + '+' : v; el.parentElement.classList.remove('bump'); void el.offsetWidth; el.parentElement.classList.add('bump'); }
    const ql = q <= 2 ? '1 a 2 quartos' : q >= 5 ? '5+ quartos' : q + ' quartos';
    const fl = { 'única': 'uma vez', semanal: 'semanal', quinzenal: 'quinzenal', mensal: 'mensal' }[freq];
    $('desc').textContent = [ql, b + ' banheiro' + (b > 1 ? 's' : ''), tipo.replace(' (move-in/move-out)', ''), fl, pets ? 'com pets' : ''].filter(Boolean).join(' · ');
    estado = { q: ql, b, tipo, freq: fl, pets, v, esp };
  }
  f.addEventListener('input', calcular); f.addEventListener('change', calcular); calcular();

  // formulário → conversa com a Bia já com o orçamento
  $('lead').addEventListener('submit', async e => {
    e.preventDefault();
    const l = e.target, go = $('go');
    const nome = l.nome.value.trim(), cidade = l.cidade.value.trim(), email = l.email.value.trim();
    const texto = `Olá! Vim pelo site. Meu nome é ${nome}. Quero agendar uma limpeza ${estado.tipo} em ${cidade}: ${estado.q}, ${estado.b} banheiro(s), frequência ${estado.freq}, ${estado.pets ? 'tenho pets' : 'sem pets'}. A calculadora do site mostrou US$ ${estado.v}${estado.esp ? ' (a partir de)' : ''} por visita.${email ? ' Quero a confirmação no e-mail ' + email + '.' : ''} Quais dias e horários vocês têm?`;
    go.disabled = true; go.textContent = 'Enviando para a Bia…';
    try {
      const r = await fetch('/api/demo?acao=msg', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ texto, canal: 'site' }) });
      const d = await r.json().catch(() => ({}));
      if (d.conv && d.conv.id) { try { localStorage.setItem('aurora_conv', d.conv.id); } catch (_) {} }
      abrirChat(true);
      go.textContent = 'Conversa aberta ✓';
    } catch (_) { go.textContent = 'Tente de novo'; }
    setTimeout(() => { go.disabled = false; go.textContent = 'Quero agendar com a Bia →'; }, 4000);
  });
})();
