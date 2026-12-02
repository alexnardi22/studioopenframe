// /api/simular — Simulador de Missão ao vivo (evento Contagem Regressiva).
// POST {ramo, tarefa, horas} → análise curta do que a IA pode assumir. GET → contador de simulações.
const crypto = require('crypto');
const { configured, pipeline, readBody, clientIp } = require('./_redis');

const RAMOS = ['Serviços para casas', 'Construção e reformas', 'Imobiliário', 'Alimentação', 'Saúde e estética', 'Comércio e varejo',
  'Logística e transporte', 'Contabilidade, jurídico e consultoria', 'Educação', 'Outro'];
const HORAS = ['Menos de 5', '5 a 10', '10 a 20', '20 a 40', 'Mais de 40'];
const LIMITE_DIA = 400; // proteção de custo

const SISTEMA = `Você é o "Simulador de Missão" da Studio OpenFrame, exibido ao vivo para empresários brasileiros (a maioria nos EUA) no evento Contagem Regressiva.
O empresário descreve UMA tarefa que toma o tempo dele. Você mostra, de forma prática e honesta, como um sistema com IA poderia assumir esse trabalho no dia a dia.

Princípios da OpenFrame: a operação acontece em segundo plano; a pessoa só é chamada quando precisa (participação por exceção). Rotina executa sozinha dentro de regras aprovadas; o que é sensível pede autorização; decisões de dono ficam com o dono.

Regras:
- Baseie-se SOMENTE no que foi descrito. Não invente números, clientes, nomes de ferramentas ou fatos da empresa.
- Linguagem de empresário, frases curtas, em português do Brasil. Nada de jargão técnico.
- Nunca prometa empresa 100% automática, resultado garantido, percentuais ou eliminação de supervisão.
- Horas que podem voltar por semana: conservador, no máximo cerca de 40% do limite superior da faixa informada (ex.: "10 a 20" → min 2, max 6; "Mais de 40" → no máximo 14). Se a faixa não for informada, use min 1 e max 4.
- Se a descrição não for uma tarefa de empresa (ou for ofensiva/sem sentido), responda com {"invalido": true}.

Responda SOMENTE com JSON válido, sem texto fora dele:
{"titulo": "nome curto da missão, até 6 palavras",
 "resumo": "1 a 2 frases: como essa tarefa passa a acontecer em segundo plano",
 "sozinho": ["2 a 3 ações que o sistema executa sozinho, até 12 palavras cada"],
 "autoriza": ["1 a 2 ações que o sistema prepara e pede autorização, até 12 palavras cada"],
 "voce": ["1 a 2 situações que chamam o dono ou o responsável, até 12 palavras cada"],
 "dia": [{"hora": "HH:MM", "texto": "até 12 palavras", "tipo": "concluido|andamento|decisao|nao_verificado"}],
 "horas": {"min": número, "max": número},
 "primeiro_passo": "1 frase: o primeiro passo concreto para colocar isso em prática"}
O campo "dia" tem 4 eventos em ordem de horário, com pelo menos um "decisao".`;

const sha = s => crypto.createHash('sha256').update(String(s)).digest('hex').slice(0, 16);
const txt = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const hoje = () => new Date(Date.now() - 5 * 3600e3).toISOString().slice(0, 10);

async function chamarIA(user) {
  if (process.env.ANTHROPIC_API_KEY) {
    const modelos = [process.env.SIM_MODEL || 'claude-haiku-5-5', process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5'];
    let ultimo;
    for (const model of modelos) {
      const r = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: { 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
        body: JSON.stringify({ model, max_tokens: 1200, system: SISTEMA, messages: [{ role: 'user', content: user }] })
      });
      const d = await r.json().catch(() => ({}));
      if (r.ok) return (d.content || []).map(c => c.text || '').join('');
      ultimo = new Error('anthropic ' + r.status + ' ' + ((d.error && d.error.message) || '').slice(0, 120));
      if (r.status !== 404 && r.status !== 400) break; // só troca de modelo se o modelo não existir
    }
    throw ultimo;
  }
  if (process.env.OPENAI_API_KEY) {
    const r = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + process.env.OPENAI_API_KEY, 'content-type': 'application/json' },
      body: JSON.stringify({ model: process.env.OPENAI_MODEL || 'gpt-4.1-mini', response_format: { type: 'json_object' }, messages: [{ role: 'system', content: SISTEMA }, { role: 'user', content: user }] })
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error('openai ' + r.status);
    return (d.choices && d.choices[0] && d.choices[0].message && d.choices[0].message.content) || '';
  }
  throw Object.assign(new Error('ia_setup'), { code: 'ia_setup' });
}

function limpar(j) {
  const lista = (a, n, m) => (Array.isArray(a) ? a : []).map(x => txt(x, m)).filter(Boolean).slice(0, n);
  const TIPOS = ['concluido', 'andamento', 'decisao', 'nao_verificado'];
  const n = v => { const x = Number(v); return isFinite(x) && x >= 0 && x < 100 ? Math.round(x) : null; };
  const h = j.horas || {};
  return {
    titulo: txt(j.titulo, 60), resumo: txt(j.resumo, 300),
    sozinho: lista(j.sozinho, 3, 110), autoriza: lista(j.autoriza, 2, 110), voce: lista(j.voce, 2, 110),
    dia: (Array.isArray(j.dia) ? j.dia : []).slice(0, 5).map(d => ({ hora: txt(d && d.hora, 5), texto: txt(d && d.texto, 110), tipo: TIPOS.includes(d && d.tipo) ? d.tipo : 'concluido' })).filter(d => d.texto),
    horas: { min: n(h.min), max: n(h.max) },
    primeiro_passo: txt(j.primeiro_passo, 220)
  };
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (!configured()) return res.status(503).json({ ok: false, error: 'setup' });
  const kTotal = 'sim:total:' + hoje();
  try {
    if (req.method === 'GET') {
      const [total] = await pipeline([['GET', kTotal]]);
      return res.status(200).json({ ok: true, total: Number(total || 0) });
    }
    if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'method' });

    const b = readBody(req);
    const ramo = RAMOS.includes(b.ramo) ? b.ramo : 'Outro';
    const horas = HORAS.includes(b.horas) ? b.horas : '';
    const tarefa = txt(b.tarefa, 500);
    if (tarefa.length < 8) return res.status(400).json({ ok: false, error: 'tarefa' });

    const ipk = 'rl:sim:' + sha(clientIp(req));
    const [n, tot] = await pipeline([['INCR', ipk], ['GET', kTotal]]);
    if (n === 1) await pipeline([['EXPIRE', ipk, 600]]);
    if (n > 8) return res.status(429).json({ ok: false, error: 'rate' });
    if (Number(tot || 0) >= LIMITE_DIA) return res.status(429).json({ ok: false, error: 'limite' });

    const user = `Ramo: ${ramo}\nTarefa que toma tempo: ${tarefa}\nHoras por semana nessa e em tarefas parecidas: ${horas || 'não informado'}`;
    let bruto;
    try { bruto = await chamarIA(user); }
    catch (e) { console.error('simular', e); return res.status(e.code === 'ia_setup' ? 503 : 502).json({ ok: false, error: e.code === 'ia_setup' ? 'ia_setup' : 'ia' }); }
    const a = bruto.indexOf('{'), z = bruto.lastIndexOf('}');
    let j; try { j = JSON.parse(bruto.slice(a, z + 1)); } catch (_) { return res.status(502).json({ ok: false, error: 'ia' }); }
    if (j.invalido) return res.status(422).json({ ok: false, error: 'invalido' });
    const out = limpar(j);
    if (!out.sozinho.length || !out.resumo) return res.status(502).json({ ok: false, error: 'ia' });

    const rec = { em: new Date().toISOString(), ramo, horas, tarefa, titulo: out.titulo };
    const [total] = await pipeline([['INCR', kTotal], ['LPUSH', 'sim:log', JSON.stringify(rec)], ['LTRIM', 'sim:log', 0, 999]]);
    return res.status(200).json({ ok: true, total, analise: out });
  } catch (e) {
    console.error('simular', e);
    return res.status(500).json({ ok: false, error: 'server' });
  }
};
