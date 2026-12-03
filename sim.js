// Motor de simulación: función pura, trabaja sobre copias y no modifica los procesos originales.
function simulate(list, algo, q) {
  const P = list.map(p => ({ ...p, rem: p.burst, start: null, end: null }));
  const snaps = [{ t: 0, run: null, queue: [], done: [] }], segs = [];
  let t = 0, queue = [], run = null, slice = 0, cur = null, fresh = false;
  const done = [], added = new Set();
  const enq = () => P.filter(p => p.arrival <= t && !added.has(p.pid))
    .sort((a, b) => a.arrival - b.arrival || a.pid - b.pid)
    .forEach(p => { added.add(p.pid); queue.push(p); });
  while (done.length < P.length) {
    enq();
    if (!run && queue.length) {
      let i = 0;
      if (algo === 'sjf') queue.forEach((p, k) => { if (p.burst < queue[i].burst) i = k; });
      if (algo === 'prio') queue.forEach((p, k) => { if (p.priority < queue[i].priority) i = k; });
      run = queue.splice(i, 1)[0]; slice = 0; fresh = true;
      if (run.start === null) run.start = t;
    }
    const pid = run ? run.pid : null;
    if (!cur || cur.pid !== pid || fresh) { cur = { pid, start: t, end: t }; segs.push(cur); }
    fresh = false; cur.end = t + 1;
    if (run) { run.rem--; slice++; }
    t++; enq();
    if (run) {
      if (run.rem === 0) { run.end = t; done.push(run.pid); run = null; }
      else if (algo === 'rr' && slice >= q) { queue.push(run); run = null; }
    }
    snaps.push({ t, run: pid, queue: queue.map(p => p.pid), done: [...done] });
  }
  const res = P.map(p => {
    const turn = p.end - p.arrival;
    return { pid: p.pid, name: p.name, arrival: p.arrival, burst: p.burst, start: p.start, end: p.end,
      turn, wait: turn - p.burst, resp: p.start - p.arrival };
  });
  return { snaps, segs, res, T: t };
}
if (typeof module !== 'undefined') module.exports = { simulate };
