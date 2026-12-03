const $ = s => document.querySelector(s);
const ST = ['Nuevo', 'Listo', 'En ejecución', 'Bloqueado', 'Terminado'], CL = ['n', 'l', 'e', 'b', 't'];
const TR = { 'Nuevo': ['Listo'], 'Listo': ['En ejecución'], 'En ejecución': ['Listo', 'Bloqueado', 'Terminado'], 'Bloqueado': ['Listo'], 'Terminado': [] };
const WHY = {
  'Nuevo>En ejecución': 'un proceso nuevo debe ser admitido primero (Listo) y esperar su turno',
  'Listo>Bloqueado': 'solo se bloquea un proceso que está usando el CPU (al pedir E/S)',
  'Listo>Terminado': 'para terminar, primero debe ejecutarse',
  'Bloqueado>En ejecución': 'al terminar la E/S vuelve a Listo; el planificador decide cuándo ejecuta',
  'Bloqueado>Terminado': 'un proceso bloqueado debe volver a Listo y ejecutarse para terminar',
  'Terminado>Listo': 'Terminado es un estado final'
};
const KEY = 'tp_procs', KP = 'tp_pid';
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const color = pid => `hsl(${(pid * 47) % 360} 60% 42%)`;
let procs = [], sel = null, sortK = 'pid', sortD = 1, editing = null;
try { procs = JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { procs = []; }
const save = () => localStorage.setItem(KEY, JSON.stringify(procs));
const find = pid => procs.find(p => p.pid === pid);
function nextPid() {
  const n = Math.max(+localStorage.getItem(KP) || 1000, ...procs.map(p => p.pid + 1));
  localStorage.setItem(KP, n + 1); return n;
}
function toast(msg, ok = true) {
  const t = $('#toast'); t.textContent = msg; t.style.background = ok ? '#15803d' : '#b91c1c'; t.style.display = 'block';
  clearTimeout(toast.h); toast.h = setTimeout(() => t.style.display = 'none', 2800);
}
function confirmDlg(msg) {
  return new Promise(res => {
    $('#cm').textContent = msg; $('#cd').showModal();
    const end = v => { $('#cd').close(); res(v); };
    $('#cy').onclick = () => end(true); $('#cn').onclick = () => end(false);
  });
}

/* ---------- Navegación ---------- */
const TITLES = { dash: 'Panel principal', proc: 'Administrador de procesos', life: 'Estados y ciclo de vida', sim: 'Simulador de planificación del CPU', edu: 'Contenido educativo' };
document.querySelectorAll('nav button').forEach(b => b.onclick = () => {
  document.querySelectorAll('nav button').forEach(x => x.classList.toggle('on', x === b));
  document.querySelectorAll('main > section').forEach(s => s.hidden = s.id !== 'v-' + b.dataset.v);
  $('#title').textContent = TITLES[b.dataset.v];
});

/* ---------- Panel ---------- */
const badge = s => `<span class="badge b-${CL[ST.indexOf(s)]}">${s}</span>`;
function renderDash() {
  const c = ST.map(s => procs.filter(p => p.state === s).length), tot = procs.length;
  $('#cards').innerHTML = `<div class="card"><b>${tot}</b><span>Total de procesos</span></div>` +
    ST.map((s, i) => `<div class="card" style="border-top:4px solid var(--${CL[i]})"><b>${c[i]}</b><span>${s}${i === 0 || i === 4 ? (i ? 's' : 's') : 's'}</span></div>`).join('');
  let acc = 0;
  const stops = ST.map((s, i) => { const a = tot ? acc / tot * 360 : 0; acc += c[i]; return `var(--${CL[i]}) ${a}deg ${tot ? acc / tot * 360 : 0}deg`; });
  $('#donut').style.background = tot ? `conic-gradient(${stops.join(',')})` : '#25467a';
  $('#bars').innerHTML = ST.map((s, i) => `<div class="br"><i>${s}</i><div style="width:${tot ? c[i] / tot * 100 : 0}%;min-width:${c[i] ? 6 : 0}px;background:var(--${CL[i]})"></div><b>${c[i]}</b></div>`).join('');
}

/* ---------- Tabla de procesos ---------- */
function renderTable() {
  const q = $('#q').value.trim().toLowerCase(), fs = $('#fs').value;
  let l = procs.filter(p => (!fs || p.state === fs) && (!q || p.name.toLowerCase().includes(q) || String(p.pid).includes(q)));
  l.sort((a, b) => (a[sortK] > b[sortK] ? 1 : a[sortK] < b[sortK] ? -1 : 0) * sortD);
  const mx = Math.max(1, ...procs.map(p => p.memory));
  $('#tbl tbody').innerHTML = l.map(p => `<tr data-pid="${p.pid}" class="${p.pid === sel ? 'sel' : ''}"><td>${esc(p.name)}</td><td>${p.type}</td><td>${badge(p.state)}</td><td>${p.pid}</td><td>${p.arrival}</td><td>${p.burst}</td><td>${p.priority}</td><td>${p.memory}<span class="mb" style="width:${p.memory / mx * 50}px"></span></td><td><button data-e="${p.pid}">✎</button> <button data-d="${p.pid}">🗑</button></td></tr>`).join('')
    || '<tr><td colspan="9">No hay procesos que coincidan. Registra uno o carga la demostración.</td></tr>';
}
function renderDetail() {
  const p = find(sel), d = $('#detail');
  if (!p) { d.innerHTML = '<h3>Detalles / PCB</h3><p class="note">Selecciona un proceso de la tabla para ver su Bloque de Control de Procesos.</p>'; return; }
  const rem = p.state === 'Terminado' ? 0 : p.burst;
  const f = (k, v) => `<div><span>${k}</span>${v}</div>`;
  d.innerHTML = `<h3>PCB · ${esc(p.name)}</h3><div class="pcb">${f('PID', p.pid)}${f('Nombre', esc(p.name))}${f('Estado', badge(p.state))}${f('Prioridad', p.priority)}${f('Tiempo de llegada', p.arrival)}${f('Ráfaga de CPU', p.burst)}${f('Tiempo restante', rem)}${f('Memoria asignada', p.memory + ' MB')}</div>
  <p class="note"><b>Info. de ejecución:</b> tipo ${p.type}; CPU usado ${p.burst - rem} de ${p.burst} unidades; ${p.state === 'En ejecución' ? 'ocupa el CPU ahora' : p.state === 'Listo' ? 'espera en la cola de listos' : p.state === 'Bloqueado' ? 'espera una operación de E/S' : p.state === 'Terminado' ? 'finalizó' : 'aún no fue admitido'}.</p>
  <p class="note">Modelo educativo simplificado: un PCB real también guarda contador de programa, registros y datos de archivos abiertos.</p>`;
}
$('#tbl tbody').onclick = async e => {
  const b = e.target.closest('button'), tr = e.target.closest('tr');
  if (b && b.dataset.e) return openForm(+b.dataset.e);
  if (b && b.dataset.d) {
    const p = find(+b.dataset.d);
    if (await confirmDlg(`¿Eliminar el proceso "${p.name}" (PID ${p.pid})?`)) { procs = procs.filter(x => x !== p); if (sel === p.pid) sel = null; save(); refresh(); toast('Proceso eliminado'); }
    return;
  }
  if (tr && tr.dataset.pid) { sel = +tr.dataset.pid; renderTable(); renderDetail(); }
};
document.querySelectorAll('#tbl th[data-k]').forEach(th => th.onclick = () => { sortD = sortK === th.dataset.k ? -sortD : 1; sortK = th.dataset.k; renderTable(); });
$('#q').oninput = renderTable; $('#fs').onchange = renderTable;
ST.forEach(s => $('#fs').insertAdjacentHTML('beforeend', `<option>${s}</option>`));

/* ---------- Formulario ---------- */
const FLD = ['name', 'type', 'arrival', 'burst', 'priority', 'memory'];
function openForm(pid) {
  editing = pid ? find(pid) : null;
  $('#ft').textContent = editing ? 'Editar proceso' : 'Nuevo proceso';
  const d = editing || { name: '', type: 'Usuario', arrival: 0, burst: 4, priority: 3, memory: 100 };
  FLD.forEach(k => $('#f-' + k).value = d[k]); $('#ferr').textContent = ''; $('#fm').showModal();
}
$('#bNew').onclick = () => openForm(null);
$('#fc').onclick = () => $('#fm').close();
$('#f').onsubmit = e => {
  e.preventDefault();
  const v = {}; FLD.forEach(k => v[k] = $('#f-' + k).value.trim());
  const n = k => Number(v[k]), int = k => v[k] !== '' && Number.isInteger(n(k));
  let err = '';
  if (!v.name) err = 'El nombre es obligatorio.';
  else if (!int('arrival') || n('arrival') < 0) err = 'La llegada debe ser un entero ≥ 0.';
  else if (!int('burst') || n('burst') < 1 || n('burst') > 100) err = 'La ráfaga debe ser un entero entre 1 y 100.';
  else if (!int('priority') || n('priority') < 1 || n('priority') > 10) err = 'La prioridad debe estar entre 1 y 10.';
  else if (!int('memory') || n('memory') < 1 || n('memory') > 8192) err = 'La memoria debe estar entre 1 y 8192 MB.';
  if (err) { $('#ferr').textContent = err; return; }
  const data = { name: v.name, type: v.type, arrival: n('arrival'), burst: n('burst'), priority: n('priority'), memory: n('memory') };
  if (editing) Object.assign(editing, data); else { const p = { pid: nextPid(), state: 'Nuevo', ...data }; procs.push(p); sel = p.pid; }
  save(); $('#fm').close(); refresh(); toast(editing ? 'Proceso actualizado' : 'Proceso registrado');
};
$('#bDemo').onclick = async () => {
  if (procs.length && !(await confirmDlg('Se reemplazarán los procesos actuales por los de demostración. ¿Continuar?'))) return;
  const D = [['Navegador', 'Usuario', 'Listo', 0, 5, 3, 300], ['Antivirus', 'Sistema', 'Listo', 1, 3, 1, 150], ['Editor de texto', 'Usuario', 'Listo', 2, 8, 4, 200],
    ['Impresión', 'Servicio', 'Listo', 3, 2, 2, 80], ['Compilador', 'Usuario', 'Nuevo', 4, 6, 5, 400], ['Sincronización', 'Segundo plano', 'Bloqueado', 5, 4, 3, 60]];
  procs = []; D.forEach(d => procs.push({ pid: nextPid(), name: d[0], type: d[1], state: d[2], arrival: d[3], burst: d[4], priority: d[5], memory: d[6] }));
  sel = null; save(); refresh(); toast('Datos de demostración cargados');
};
/* Procesos tomados de las capturas del Administrador de tareas (nombre|tipo|MB). Solo los nombres y la memoria vienen de las capturas;
   llegada, ráfaga, prioridad y estado se asignan de forma ficticia y determinista. A=Usuario, W=Sistema, S=Servicio, B=Segundo plano. */
const IMG = `Administrador de sesión (smss)|W|0.1
Administrador de tareas|A|73.7
Administrador de ventanas (dwm)|W|20.4
Administrador de WebView2|B|1.8
Aislamiento de gráficos (audiodg)|B|1.4
AMD Crash Defender Service|B|0.4
AMD External Events Client|B|0.8
AMD External Events Service|B|0.3
AMD Software: Adrenalin|B|0.3
AMD Software: Host Application|B|26.6
Inicio de sesión (winlogon)|W|0.7
MicrosoftStartFeedProvider|B|2.4
AppHelperCap|B|1.6
Bonjour Service|B|0.6
Buscar (SearchHost)|B|29.7
C++ Application Development|B|4.6
Cargador de CTF (ctfmon)|B|3.1
Claude|A|280.5
Microsoft Cross Device Service|B|14.4
dllhost|B|1.7
DNS Resolver|B|0.7
EDUSBAgent|B|3.8
Elan Service|B|0.4
Enlace Móvil|B|28.9
EOSOverlayRenderer|B|13.7
Epic Online Services|B|12.8
GameInput (Redist)|B|2
GameInput (Xbox)|B|3.9
GameInputRawInputProxy|B|0.2
Gaming Services|B|4.4
Host de experiencia del shell|B|12
svchost: Adquisición de imágenes|S|1
svchost: Iniciador DCOM|S|7.5
svchost: Contenedor de Microsoft|S|0.8
svchost: Centro de seguridad|S|1.4
svchost: Audio de Windows|S|2.2
svchost: CoreMessaging|S|0.8
svchost: Administrador de cuentas|S|2.2
svchost: Servicio de instalación|S|4.1
svchost: Almacenamiento|S|0.6
svchost: Directiva de grupo|S|0.5
svchost: Unistack|S|2.2
svchost: NetBT|S|1.0
svchost: Aplicación auxiliar IP|S|1.7
svchost: Inicio de sesión|S|2.7
svchost: Bluetooth User Service|S|0.5
svchost: cbdhsvc|S|2.2
svchost: CDPUserSvc|S|6.3
svchost: Seguimiento de vínculos|S|0.3
svchost: Cliente DHCP|S|1
svchost: Compilador de audio|S|0.9
svchost: Conexión|S|0.4
svchost: Hora de Windows|S|0.7
svchost: Host de componentes|S|0.5
svchost: Host de diagnóstico|S|0.5
svchost: Información de aplicación|S|1.2
svchost: Instrumental WMI|S|7.8
svchost: Programador de tareas|S|4
svchost: Registro de eventos|S|6.5
svchost: Administrador de servicios|S|3.4
svchost: Servicio Asistente|S|1.7
svchost: AVCTP|S|1
svchost: Geolocalización|S|2.3
svchost: Host HV|S|0.3
svchost: Instalación|S|0.3
svchost: Inventario|S|0.5
svchost: Lista de redes|S|4.2
svchost: Mejora de visualización|S|0.6
svchost: Notificación|S|0.6
svchost: Perfil de usuario|S|0.6
svchost: Plataforma de dispositivos|S|2.2
svchost: Puerta de enlace|S|0.7
svchost: Interfaz de almacenamiento|S|2.6
svchost: Orquestador|S|1.1
svchost: Servicio telefónico|S|0.9
svchost: Servidor|S|0.7
svchost: Eventos COM+|S|1
svchost: SysMain|S|1.3
svchost: Temas|S|0.4
svchost: UdkUserSvc|S|1.3
svchost: Uso de datos|S|0.7
svchost: webthreatdefender|S|0.6
Inicio (StartMenuExperienceHost)|B|26.6
Interrupciones del sistema|W|0
Local Security Authority (lsass)|W|4.6
svchost: LocalServiceHttp|S|1
svchost: Firewall de Windows|S|6.6
Microsoft Aggregator Host|B|0.9
Defender AI Platform|B|0.3
Defender Antimalware (MsMpEng)|B|167.4
Defender Core Service|B|2.1
Defender Network Inspection|B|1.8
Defender Session Helper|B|0.2
Representador de Edge (msedge)|B|1.3
Office Click-to-Run|B|2.2
Microsoft OneDrive|B|33.3
OneDrive Sync Service|B|25.1
OneDrive File Co-Auth|B|5.5
OneDrive FileSyncHelper|B|1.2
PC Manager Service|B|27.3
Windows Search Protocol Host|B|4
MSPCManagerCore|B|21.7
NetworkCap|B|1.2
Realtek HD Audio Service|B|2.1
Reanudar (CrossDeviceResume)|B|1.4
Reason Client Service|B|1
Reason Security Sync Service|B|0.3
ReasonLabs Application|B|44.5
Registry|W|5
Roblox Game Client|B|43.8
RobloxCrashHandler|B|1.2
rsDNSSvc|B|3.3
rsEngineSvc|B|16.6
SECOMNService|B|0.5
Secure System|W|42.7
Servicio host vmcompute|B|0.3
Shell Infrastructure Host|B|4.2
ShellHost|B|1.4
Sink asynchronous callbacks|B|0.6
SmartScreen de Defender|B|0.6
SysInfoCap|B|1.5
System|W|0.1
Usermode Font Driver Host|W|1.8
WhatsApp|B|417.4
Widgets de Windows|B|1.8
WidgetsPlatformRuntime|B|1.8
Windows Driver Foundation|B|0.3
Windows Hello Security Process|B|0.4
Windows Security Health Service|B|1.8
Windows Security notification|B|0.5
WMI Provider Host|B|1.2
svchost: wsappx|S|2.2`;
function loadCaptures() {
  const T = { A: 'Usuario', W: 'Sistema', S: 'Servicio', B: 'Segundo plano' }, base = { Sistema: 1, Servicio: 3, Usuario: 4, 'Segundo plano': 6 };
  procs = IMG.split('\n').map((l, i) => {
    const [name, t, mb] = l.split('|'), type = T[t];
    const state = i === 1 ? 'En ejecución' : i % 11 === 5 ? 'Bloqueado' : i % 17 === 9 ? 'Terminado' : i % 13 === 7 ? 'Nuevo' : 'Listo';
    return { pid: nextPid(), name, type, state, arrival: (i * 3) % 25, burst: 2 + (i * 5) % 7, priority: base[type] + (i % 3), memory: Math.max(1, Math.round(parseFloat(mb))) };
  });
  sel = null; save(); refresh();
}
$('#bImg').onclick = async () => {
  if (procs.length && !(await confirmDlg('Se reemplazarán los procesos actuales por los de las capturas. ¿Continuar?'))) return;
  loadCaptures(); toast(`${procs.length} procesos cargados desde las capturas`);
};
$('#bReset').onclick = async () => {
  if (await confirmDlg('Se borrarán todos los procesos guardados. ¿Restablecer?')) { procs = []; sel = null; localStorage.removeItem(KEY); localStorage.removeItem(KP); refresh(); toast('Datos restablecidos'); }
};

/* ---------- Ciclo de vida ---------- */
const POS = [[70, 100], [240, 100], [420, 100], [330, 230], [600, 100]];
function renderLife() {
  $('#nodes').innerHTML = ST.map((s, i) => `<rect x="${POS[i][0] - 55}" y="${POS[i][1] - 22}" width="110" height="44" rx="10" fill="var(--${CL[i]})"/><text x="${POS[i][0]}" y="${POS[i][1] + 5}">${s}</text>`).join('');
  const lp = $('#lp'), cur = lp.value;
  lp.innerHTML = procs.map(p => `<option value="${p.pid}">${esc(p.name)} (PID ${p.pid}) · ${p.state}</option>`).join('') || '<option value="">Sin procesos</option>';
  if (cur) lp.value = cur;
  if (!$('#lt').options.length) ST.forEach(s => $('#lt').insertAdjacentHTML('beforeend', `<option>${s}</option>`));
}
function msg(t, ok) { const m = $('#lmsg'); m.textContent = t; m.className = 'msg ' + (ok ? 'ok' : 'no'); }
$('#bTr').onclick = () => {
  const p = find(+$('#lp').value), to = $('#lt').value;
  if (!p) return msg('Registra un proceso primero.', false);
  if (p.state === to) return msg(`"${p.name}" ya está en estado ${to}.`, false);
  if (!TR[p.state].includes(to)) {
    const why = WHY[p.state + '>' + to] || (p.state === 'Terminado' ? 'Terminado es un estado final' : `desde ${p.state} solo se puede pasar a: ${TR[p.state].join(', ')}`);
    return msg(`Transición no permitida (${p.state} → ${to}): ${why}.`, false);
  }
  if (to === 'En ejecución' && procs.some(x => x.state === 'En ejecución')) return msg('Ya hay un proceso en ejecución: con un solo CPU solo uno puede ejecutarse a la vez.', false);
  p.state = to; save(); refresh(); msg(`"${p.name}" pasó a ${to}.`, true); toast('Transición aplicada');
};

/* ---------- Simulador ---------- */
let sim = null, idx = 0, timer = null;
const AN = { fcfs: 'FCFS: por orden de llegada, sin apropiación.', sjf: 'SJF: menor ráfaga disponible, sin apropiación.', rr: 'Round Robin: turnos de duración "quantum"; los incompletos vuelven al final de la cola.', prio: 'Prioridades: número menor = mayor prioridad, sin apropiación.' };
function updNote() {
  $('#ql').hidden = $('#al').value !== 'rr';
  $('#snote').textContent = AN[$('#al').value] + ' Participan procesos Nuevo/Listo; los Bloqueados y Terminados se excluyen (el modelo no simula E/S: un bloqueado debe volver a Listo manualmente).';
}
function build() {
  if (!procs.length) { loadCaptures(); toast(`No había procesos: se cargaron ${procs.length} desde las capturas`); }
  const list = procs.filter(p => p.state !== 'Bloqueado' && p.state !== 'Terminado'), q = +$('#qt').value;
  if (!list.length) { toast('No hay procesos Nuevos/Listos para simular', false); return false; }
  if ($('#al').value === 'rr' && (!Number.isInteger(q) || q < 1)) { toast('El quantum debe ser un entero ≥ 1', false); return false; }
  sim = simulate(list, $('#al').value, q); idx = 0;
  $('#snote').textContent += ` Participan ${list.length} de ${procs.length} procesos.`; return true;
}
const nm = pid => { const p = find(pid); return p ? esc(p.name) : pid; };
const chip = pid => `<span class="chip" style="background:${color(pid)}">${nm(pid)}</span>`;
function renderSim() {
  const s = sim ? sim.snaps[idx] : { t: 0, run: null, queue: [], done: [] };
  $('#clk').textContent = 't = ' + s.t;
  $('#srun').innerHTML = s.run !== null ? chip(s.run) : '<span class="note">CPU libre</span>';
  $('#sq').innerHTML = s.queue.map(chip).join('') || '<span class="note">vacía</span>';
  $('#sd').innerHTML = s.done.map(chip).join('') || '<span class="note">ninguno</span>';
  let g = '';
  if (sim) sim.segs.forEach(x => {
    if (x.start >= s.t) return;
    const e = Math.min(x.end, s.t);
    g += `<div class="seg" style="flex:${e - x.start} 0 0;background:${x.pid === null ? '#334155' : color(x.pid)}"><span class="lb" title="${x.pid === null ? 'CPU libre' : nm(x.pid)}">${x.pid === null ? 'idle' : nm(x.pid)}</span><small>${x.start}</small></div>`;
  });
  $('#gantt').innerHTML = g + (sim && s.t === sim.T ? `<div style="position:relative"><small style="position:absolute;top:46px;color:var(--mu)">${sim.T}</small></div>` : '');
  const fin = sim && idx >= sim.snaps.length - 1; $('#resP').hidden = !fin;
  if (fin) {
    const r = sim.res, av = k => (r.reduce((a, x) => a + x[k], 0) / r.length).toFixed(2);
    $('#res').innerHTML = '<tr><th>Proceso</th><th>Llegada</th><th>Ráfaga</th><th>Inicio</th><th>Fin</th><th>Espera</th><th>Retorno</th><th>Respuesta</th></tr>' +
      r.map(x => `<tr><td>${esc(x.name)} (${x.pid})</td><td>${x.arrival}</td><td>${x.burst}</td><td>${x.start}</td><td>${x.end}</td><td>${x.wait}</td><td>${x.turn}</td><td>${x.resp}</td></tr>`).join('');
    $('#sum').innerHTML = `<div class="card"><b>${av('wait')}</b><span>Espera promedio</span></div><div class="card"><b>${av('turn')}</b><span>Retorno promedio</span></div><div class="card"><b>${av('resp')}</b><span>Respuesta promedio</span></div><div class="card"><b>${sim.T}</b><span>Tiempo total</span></div>`;
  }
}
function stop() { clearInterval(timer); timer = null; }
function step() {
  if (!sim && !build()) return stop();
  if (idx < sim.snaps.length - 1) idx++;
  if (idx >= sim.snaps.length - 1) stop();
  renderSim();
}
function play() { stop(); timer = setInterval(step, 1100 - $('#sp').value * 100); }
function resetSim() { stop(); sim = null; idx = 0; renderSim(); }
$('#bS').onclick = () => { if (build()) { renderSim(); play(); } };
$('#bP').onclick = stop;
$('#bR').onclick = () => { if (!sim) return toast('Inicia primero la simulación', false); if (idx < sim.snaps.length - 1) play(); };
$('#bN').onclick = () => { stop(); step(); };
$('#bX').onclick = () => { resetSim(); toast('Simulación reiniciada'); };
$('#sp').oninput = () => { if (timer) play(); };
$('#al').onchange = () => { resetSim(); updNote(); }; $('#qt').onchange = resetSim;

/* ---------- Contenido educativo ---------- */
const EDU = [
  ['Programa y proceso', 'Un programa es un archivo con instrucciones guardado en disco. Un proceso es ese programa en ejecución, con su memoria y su estado. Ejemplo: Chrome.exe es un programa; cada pestaña abierta es un proceso.'],
  ['Gestión de procesos', 'El sistema operativo crea, planifica, bloquea y termina procesos, y reparte el CPU y la memoria entre ellos para que muchos programas convivan.'],
  ['PCB', 'El Bloque de Control de Procesos guarda lo que el SO necesita saber de cada proceso: PID, estado, prioridad, registros, memoria y más. Es su "ficha" y permite pausarlo y reanudarlo.'],
  ['Los cinco estados', 'Nuevo (se crea), Listo (espera CPU), En ejecución (usa el CPU), Bloqueado (espera E/S) y Terminado (finalizó). Con un solo CPU, solo un proceso está en ejecución.'],
  ['Planificación del CPU', 'El planificador elige qué proceso de la cola de listos usa el CPU. Se mide con tiempo de espera, de retorno (fin − llegada) y de respuesta (inicio − llegada).'],
  ['FCFS', 'Primero en llegar, primero en ser atendido. Es simple y justo en orden, pero un proceso largo al inicio hace esperar a los cortos (efecto convoy).'],
  ['SJF', 'Elige el proceso con menor ráfaga. Minimiza el tiempo de espera promedio, pero los procesos largos pueden esperar mucho (inanición).'],
  ['Round Robin', 'Cada proceso usa el CPU durante un quantum y, si no termina, vuelve al final de la cola. Es justo y responde rápido; un quantum muy pequeño genera muchos cambios de contexto.'],
  ['Prioridades', 'Se ejecuta primero el proceso con mejor prioridad (aquí, número menor = mayor prioridad). Puede causar inanición de los de baja prioridad si no se aplica envejecimiento.']
];
$('#eduC').innerHTML = EDU.map(e => `<div class="card"><b>${e[0]}</b><p>${e[1]}</p></div>`).join('');

function refresh() { renderDash(); renderTable(); renderDetail(); renderLife(); resetSim(); }
updNote(); refresh();
