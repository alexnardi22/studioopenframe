// util compartilhado: data/hora da visita → links de calendário
window.AuroraAgenda = (() => {
  function partes(c) {
    const t = String(c.data || ''); let y, m, d, r;
    if ((r = t.match(/(\d{4})-(\d{2})-(\d{2})/))) { y = +r[1]; m = +r[2]; d = +r[3]; }
    else if ((r = t.match(/(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?/))) { d = +r[1]; m = +r[2]; y = +(r[3] || new Date().getFullYear()); }
    const h = String(c.horario || '').match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/i);
    let H = 9, M = 0; if (h) { H = +h[1]; M = +(h[2] || 0); if (/pm/i.test(h[3] || '') && H < 12) H += 12; }
    return d ? { y, m, d, H, M } : null;
  }
  const p2 = n => String(n).padStart(2, '0');
  const stamp = (p, addH) => { const dt = new Date(Date.UTC(p.y, p.m - 1, p.d, p.H + (addH || 0), p.M)); return dt.getUTCFullYear() + p2(dt.getUTCMonth() + 1) + p2(dt.getUTCDate()) + 'T' + p2(dt.getUTCHours()) + p2(dt.getUTCMinutes()) + '00'; };
  function texto(c, en) {
    const dt = partes(c); if (!dt) return c.data || '';
    const w = new Date(dt.y, dt.m - 1, dt.d);
    return w.toLocaleDateString(en ? 'en-US' : 'pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }) + ' · ' + p2(dt.H) + ':' + p2(dt.M);
  }
  function google(c) {
    const p = partes(c); if (!p) return '';
    const q = new URLSearchParams({ action: 'TEMPLATE', text: 'Limpeza · Aurora Home Services', dates: stamp(p) + '/' + stamp(p, 3), ctz: 'America/New_York', location: c.endereco || '', details: (c.servico || '') + (c.valor ? ' · US$ ' + c.valor : '') + '\nCódigo: ' + c.cod + '\n(Demonstração Studio OpenFrame · empresa fictícia)' });
    return 'https://calendar.google.com/calendar/render?' + q.toString();
  }
  function ics(c) {
    const p = partes(c); if (!p) return '';
    const esc = s => String(s || '').replace(/([,;\\])/g, '\\$1').replace(/\n/g, '\\n');
    const body = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Aurora Demo//OpenFrame//PT', 'BEGIN:VEVENT', 'UID:' + c.cod + '@aurora-demo', 'DTSTAMP:' + new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z', 'DTSTART;TZID=America/New_York:' + stamp(p), 'DTEND;TZID=America/New_York:' + stamp(p, 3), 'SUMMARY:Limpeza · Aurora Home Services', 'LOCATION:' + esc(c.endereco), 'DESCRIPTION:' + esc((c.servico || '') + (c.valor ? ' · US$ ' + c.valor : '') + ' · Código ' + c.cod), 'BEGIN:VALARM', 'TRIGGER:-PT24H', 'ACTION:DISPLAY', 'DESCRIPTION:Limpeza amanhã', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
    return 'data:text/calendar;charset=utf-8,' + encodeURIComponent(body);
  }
  return { texto, google, ics };
})();
