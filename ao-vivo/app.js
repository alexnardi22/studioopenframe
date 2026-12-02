(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };

  // estrelas
  const c = $('stars'), x = c.getContext('2d'); let W, H; const DPR = Math.min(2, devicePixelRatio || 1);
  const st = Array.from({ length: 160 }, () => ({ x: Math.random(), y: Math.random(), r: Math.random() * 1.2 + .3, p: Math.random() * 6.28 }));
  const size = () => { W = innerWidth; H = innerHeight; c.width = W * DPR; c.height = H * DPR; x.setTransform(DPR, 0, 0, DPR, 0, 0); };
  size(); addEventListener('resize', size);
  const draw = t => { x.clearRect(0, 0, W, H); st.forEach(s => { x.globalAlpha = .16 + .2 * (RM ? .5 : (.5 + .5 * Math.sin(t / 1400 + s.p))); x.fillStyle = '#F2F2F0'; x.beginPath(); x.arc(s.x * W, s.y * H, s.r, 0, 6.283); x.fill(); }); if (!RM) requestAnimationFrame(draw); };
  requestAnimationFrame(draw);

  // contador ao vivo
  const conta = async () => { try { const r = await fetch('/api/simular'); const d = await r.json(); if (d.ok) $('count').textContent = d.total; } catch (_) {} };
  conta(); setInterval(conta, 15000);

  // ideias por ramo
  const IDEIAS = {
    'Serviços para casas': ['Respondo pedidos de orçamento no WhatsApp e fico cobrando resposta', 'Confirmo a agenda das equipes todo dia à noite'],
    'Construção e reformas': ['Monto orçamentos de obra e acompanho se o cliente aprovou', 'Cobro fornecedores e confiro entregas de material'],
    'Imobiliário': ['Respondo leads de imóveis e marco visitas', 'Acompanho documentos e prazos de cada contrato'],
    'Alimentação': ['Recebo pedidos por WhatsApp e passo para a cozinha', 'Controlo estoque e faço pedidos aos fornecedores'],
    'Saúde e estética': ['Confirmo agendamentos e reagendo faltas', 'Respondo dúvidas de preço e procedimentos'],
    'Comércio e varejo': ['Respondo clientes sobre preço e disponibilidade', 'Cobro clientes com pagamento atrasado'],
    'Logística e transporte': ['Informo clientes sobre status da entrega', 'Organizo rotas e confirmo coletas do dia'],
    'Contabilidade, jurídico e consultoria': ['Cobro documentos dos clientes todo mês', 'Respondo as mesmas perguntas dos clientes várias vezes'],
    'Educação': ['Respondo interessados e faço matrículas', 'Lembro alunos de pagamentos e aulas'],
    'Outro': ['Respondo clientes no WhatsApp o dia inteiro', 'Cobro pagamentos atrasados', 'Faço relatórios manuais toda semana']
  };
  const ideias = () => { const box = $('ideas'); box.innerHTML = ''; (IDEIAS[$('ramo').value] || IDEIAS.Outro).forEach(t => { const b = el('button', null, t); b.type = 'button'; b.addEventListener('click', () => { $('tarefa').value = t; $('tarefa').focus(); }); box.append(b); }); };
  $('ramo').addEventListener('change', ideias); ideias();

  // processamento visual
  const ETAPAS = ['Lendo a tarefa descrita', 'Mapeando decisões e repetições', 'Separando o que é rotina do que é sensível', 'Definindo quando chamar uma pessoa', 'Montando um dia em segundo plano', 'Calculando o tempo em jogo'];
  let procTimer;
  function processando(on) {
    $('proc').hidden = !on; clearInterval(procTimer);
    if (!on) return;
    const log = $('procLog'); log.innerHTML = ''; let i = 0;
    const passo = () => {
      if (i > 0) { const prev = log.children[i - 1]; prev.querySelector('.s').textContent = 'CONCLUÍDO'; prev.querySelector('.s').className = 's s-concluido'; }
      if (i >= ETAPAS.length) { clearInterval(procTimer); return; }
      const li = el('li'); const hh = new Date(); li.append(el('span', 'h', String(hh.getHours()).padStart(2, '0') + ':' + String(hh.getMinutes()).padStart(2, '0')), el('span', 't', ETAPAS[i]), el('span', 's s-andamento', 'EM ANDAMENTO'));
      log.append(li); requestAnimationFrame(() => li.classList.add('in')); i++;
    };
    passo(); procTimer = setInterval(passo, 1400);
  }

  const TIPO = { concluido: 'CONCLUÍDO', andamento: 'EM ANDAMENTO', decisao: 'AGUARDANDO DECISÃO', nao_verificado: 'NÃO VERIFICADO' };
  function mostrar(a) {
    $('oTitulo').textContent = a.titulo || 'Sua missão';
    $('oResumo').textContent = a.resumo;
    [['oSozinho', a.sozinho], ['oAutoriza', a.autoriza], ['oVoce', a.voce]].forEach(([id, l]) => { const ul = $(id); ul.innerHTML = ''; (l || []).forEach(t => ul.append(el('li', null, t))); ul.closest('.col').hidden = !(l || []).length; });
    const d = $('oDia'); d.innerHTML = '';
    (a.dia || []).forEach(v => { const li = el('li'); li.append(el('span', 'h', v.hora), el('span', 't', v.texto), el('span', 's s-' + v.tipo, TIPO[v.tipo] || TIPO.concluido)); d.append(li); });
    const h = a.horas || {}; const ok = h.min != null && h.max != null;
    $('oTempo').textContent = ok ? (h.min === h.max ? `${h.max} h` : `${h.min}–${h.max} h`) : '—';
    $('oTempoBox').hidden = !ok;
    $('oPasso').textContent = a.primeiro_passo || '';
    $('oPasso').closest('.passo').hidden = !a.primeiro_passo;
    $('out').hidden = false;
    document.querySelectorAll('.col,.out-row,.passo').forEach(e => e.classList.remove('in'));
    $('out').scrollIntoView({ behavior: RM ? 'auto' : 'smooth', block: 'start' });
    const seq = [...document.querySelectorAll('.col')].concat([document.querySelector('.out-row'), document.querySelector('.passo')]);
    seq.forEach((e, i) => setTimeout(() => e.classList.add('in'), RM ? 0 : 300 + i * 450));
    setTimeout(() => [...d.children].forEach((li, i) => setTimeout(() => li.classList.add('in'), RM ? 0 : i * 600)), RM ? 0 : 1600);
  }

  let busy = false;
  $('form').addEventListener('submit', async e => {
    e.preventDefault(); if (busy) return;
    const tarefa = $('tarefa').value.trim(); $('msg').textContent = '';
    $('tarefa').closest('.field').classList.toggle('bad', tarefa.length < 8);
    if (tarefa.length < 8) { $('tarefa').focus(); return; }
    busy = true; $('go').disabled = true; $('go').textContent = 'ANALISANDO…'; $('out').hidden = true; processando(true);
    $('proc').scrollIntoView({ behavior: RM ? 'auto' : 'smooth', block: 'center' });
    try {
      const r = await fetch('/api/simular', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ramo: $('ramo').value, horas: $('horas').value, tarefa }) });
      const d = await r.json().catch(() => ({}));
      processando(false);
      if (r.ok && d.ok) { $('count').textContent = d.total; mostrar(d.analise); }
      else {
        const M = { rate: 'Você já fez várias análises seguidas. Espere alguns minutos e tente de novo.', limite: 'O simulador atingiu o limite de análises de hoje.', invalido: 'Descreva uma tarefa da sua empresa, por exemplo: “respondo orçamentos no WhatsApp”.', tarefa: 'Descreva a tarefa com um pouco mais de detalhe.' };
        $('msg').textContent = M[d.error] || 'O centro de controle está com muitas missões agora. Tente de novo em alguns segundos.';
        $('form').scrollIntoView({ behavior: RM ? 'auto' : 'smooth', block: 'center' });
      }
    } catch (_) { processando(false); $('msg').textContent = 'Sem conexão. Confira a internet e tente de novo.'; }
    busy = false; $('go').disabled = false; $('go').textContent = 'ANALISAR MISSÃO';
  });
  $('tarefa').addEventListener('input', () => $('tarefa').closest('.field').classList.remove('bad'));
  $('again').addEventListener('click', () => { $('out').hidden = true; $('tarefa').value = ''; $('form').scrollIntoView({ behavior: RM ? 'auto' : 'smooth', block: 'start' }); setTimeout(() => $('tarefa').focus(), 400); });
})();
