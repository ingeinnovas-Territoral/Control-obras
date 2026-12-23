// Novedades 2027: corte de obra (acta parcial de cobro), dictado por voz, clima automático,
// resumen semanal para WhatsApp, alertas del día, buscador y registro de errores.
let K = {};   // utilidades que entrega app.js
export function iniciar(utils) { K = utils; instalarRegistro(); }

// ------------------------------------------------------------------ registro de errores (para corregir rápido lo que falle)
const LLAVE_ERR = "obras-errores";
function leerErrores() { try { return JSON.parse(localStorage.getItem(LLAVE_ERR) || "[]"); } catch { return []; } }
export function anotarError(e, donde = "") {
  try {
    const msg = String(e?.message || e?.reason?.message || e?.reason || e || "Error").slice(0, 300);
    if (/ResizeObserver|Script error\.?$|AbortError/.test(msg)) return;
    const l = leerErrores(); l.unshift({ t: new Date().toISOString(), msg, donde: donde || location.hash, ver: K.VERSION_APP || "" });
    localStorage.setItem(LLAVE_ERR, JSON.stringify(l.slice(0, 40)));
  } catch { /* el registro nunca debe romper la app */ }
}
function instalarRegistro() {
  addEventListener("error", e => anotarError(e.error || e.message));
  addEventListener("unhandledrejection", e => anotarError(e.reason));
}

export async function vistaDiagnostico() {
  const { h, db, pantalla, toast } = K;
  const errores = leerErrores();
  const est = navigator.storage?.estimate ? await navigator.storage.estimate().catch(() => null) : null;
  const persiste = navigator.storage?.persisted ? await navigator.storage.persisted().catch(() => false) : false;
  const conteo = await Promise.all(db.STORES.map(async s => [s, (await db.todos(s)).length]));
  const mb = n => (n / 1048576).toLocaleString("es-CO", { maximumFractionDigits: 1 }) + " MB";
  const informe = () => [`Control de Obras ${K.VERSION_APP}`, navigator.userAgent, est ? `Espacio: ${mb(est.usage)} de ${mb(est.quota)}` : "",
    "Registros: " + conteo.filter(c => c[1]).map(c => c.join(" ")).join(", "), "", "Errores:",
    ...errores.map(e => `${e.t.slice(0, 16).replace("T", " ")} · ${e.donde} · ${e.msg}`)].join("\n");
  pantalla("Diagnóstico", { atras: "#/", subtitulo: "Estado de la app en este equipo" },
    h("div", { class: "tarjeta" },
      h("div", { class: "cifra" }, h("span", {}, "Versión"), h("b", {}, K.VERSION_APP)),
      h("div", { class: "cifra" }, h("span", {}, "Espacio usado"), h("b", {}, est ? `${mb(est.usage)} de ${mb(est.quota)}` : "—")),
      h("div", { class: "cifra" }, h("span", {}, "Datos protegidos contra borrado"), h("b", {}, persiste ? "Sí" : "No")),
      h("div", { class: "cifra" }, h("span", {}, "Conexión"), h("b", {}, navigator.onLine ? "En línea" : "Sin señal"))),
    h("section", {}, h("h2", {}, "Lo que hay guardado"),
      h("div", { class: "tarjeta" }, ...conteo.filter(c => c[1]).map(([s, n]) => h("div", { class: "cifra" }, h("span", {}, s), h("b", {}, String(n)))))),
    h("section", {}, h("h2", {}, errores.length ? `Errores anotados (${errores.length})` : "Errores anotados"),
      errores.length ? errores.slice(0, 15).map(e => h("div", { class: "tarjeta err" },
        h("div", { class: "t-sub" }, `${K.fechaCorta(e.t.slice(0, 10))} ${e.t.slice(11, 16)} · ${e.donde || "inicio"}`), h("div", { class: "t-txt" }, e.msg)))
        : h("div", { class: "vacio" }, "Ningún error. Todo en orden ✨")),
    h("button", { class: "btn sec", onclick: async () => {
      const t = informe();
      if (navigator.share) { try { await navigator.share({ text: t, title: "Diagnóstico Control de Obras" }); return; } catch (e) { if (e.name === "AbortError") return; } }
      try { await navigator.clipboard.writeText(t); toast("Informe copiado"); } catch { alert(t); } } }, "Enviar informe a Claude / soporte"),
    errores.length ? h("button", { class: "btn sec", onclick: () => { localStorage.removeItem(LLAVE_ERR); toast("Registro limpio"); vistaDiagnostico(); } }, "Limpiar registro") : null);
}

// ------------------------------------------------------------------ novedades (se muestran una sola vez)
const LLAVE_NOV = "obras-novedades-visto";
export function mostrarNovedades(forzar = false) {
  const { h } = K;
  try { if (!forzar && localStorage.getItem(LLAVE_NOV) === "2027") return; } catch { return; }
  const lista = [
    ["🧾", "Corte de obra", "Arme el acta parcial de cobro en segundos: lo ejecutado en el periodo, descuentos de la entidad, anticipo y neto a girar. Sale en Excel."],
    ["🎙️", "Bitácora dictada", "Toque el micrófono y hable: las novedades se escriben solas."],
    ["⛅", "Clima automático", "Un toque y la bitácora trae el clima real del día en la obra."],
    ["💬", "Resumen de la semana", "Mande por WhatsApp cómo va la obra: avance, plata, fotos y novedades."],
    ["🔔", "Alertas de hoy", "Al abrir la app ve qué obra vence, cuál va atrasada y cuál no tiene bitácora."],
    ["⚡", "Más rápida", "Abre más ligero y busca sus obras con un buscador."]];
  const capa = h("div", { class: "hoja-capa", onclick: e => { if (e.target === capa) cerrar(); } },
    h("div", { class: "hoja novedades" },
      h("div", { class: "nov-sello" }, "2027"),
      h("div", { class: "nov-tit" }, "Feliz año, Arquitecto"),
      h("div", { class: "t-sub" }, "Su Control de Obras se renovó. Esto es lo nuevo:"),
      h("div", { class: "nov-lista" }, ...lista.map(([e, t, d]) => h("div", { class: "nov-fila" }, h("span", { class: "nov-ico" }, e), h("div", {}, h("b", {}, t), h("p", {}, d))))),
      h("button", { class: "btn grande", onclick: () => cerrar() }, "¡A trabajar!")));
  function cerrar() { try { localStorage.setItem(LLAVE_NOV, "2027"); } catch { /* */ } capa.remove(); }
  document.body.append(capa);
}

// ------------------------------------------------------------------ dictado por voz
export function botonDictar(area) {
  const { h, ico, toast } = K;
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) return null;   // sin soporte: queda el micrófono del teclado del iPhone
  let rec = null, base = "";
  const b = h("button", { type: "button", class: "dictar", "aria-label": "Dictar con la voz" }, ico("mic"), h("span", {}, "Dictar"));
  const parar = () => { try { rec?.stop(); } catch { /* */ } };
  b.onclick = () => {
    if (rec) return parar();
    rec = new SR(); rec.lang = "es-CO"; rec.continuous = true; rec.interimResults = true;
    base = area.value ? area.value.replace(/\s*$/, "") + " " : "";
    rec.onresult = ev => {
      let fin = "", tmp = "";
      for (let i = 0; i < ev.results.length; i++) (ev.results[i].isFinal ? (fin += ev.results[i][0].transcript) : (tmp += ev.results[i][0].transcript));
      const t = (fin + tmp).trim(); area.value = base + (t ? t.charAt(0).toUpperCase() + t.slice(1) : "");
    };
    rec.onerror = ev => { if (ev.error === "not-allowed" || ev.error === "service-not-allowed") toast("Dictado no disponible aquí: use el micrófono 🎤 del teclado"); else if (ev.error !== "no-speech" && ev.error !== "aborted") toast("El dictado se detuvo"); };
    rec.onend = () => { rec = null; b.classList.remove("escuchando"); b.lastChild.textContent = "Dictar"; if (area.value && !/[.!?]$/.test(area.value.trim())) area.value = area.value.trim() + "."; };
    try { rec.start(); b.classList.add("escuchando"); b.lastChild.textContent = "Escuchando… toque para terminar"; }
    catch (e) { rec = null; toast("No se pudo iniciar el dictado"); }
  };
  return b;
}

// ------------------------------------------------------------------ clima automático (Open-Meteo, gratis y sin clave)
const sinT = t => (t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
async function coordenadas(municipio) {
  const geo = await new Promise(ok => {
    if (!navigator.geolocation) return ok(null);
    navigator.geolocation.getCurrentPosition(p => ok({ lat: p.coords.latitude, lng: p.coords.longitude }), () => ok(null), { timeout: 8000, maximumAge: 600000 });
  });
  if (geo) return geo;
  if (!municipio) return null;
  const r = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(sinT(municipio).split(/[,(]/)[0].trim())}&count=1&language=es&countryCode=CO`);
  const j = await r.json(); const x = j?.results?.[0];
  return x ? { lat: x.latitude, lng: x.longitude } : null;
}
export function climaDeCodigo(cod, lluvia) {
  if (cod >= 63 || cod === 82 || cod === 81 || lluvia >= 10) return "Lluvia fuerte";
  if (cod >= 51 || lluvia >= 1) return "Lluvia ligera";
  if (cod === 3 || cod === 45 || cod === 48) return "Nublado";
  if (cod === 2) return "Parcialmente nublado";
  return "Día soleado";
}
export function precipDe(mm) { return !(mm > 0.2) ? "Sin precipitaciones" : mm < 2.5 ? "Lluvia ligera" : mm < 10 ? "Lluvia moderada" : "Lluvia fuerte"; }
export function botonClima(form, fecha, municipio) {
  const { h, ico, toast, hoy } = K;
  const dif = (new Date(fecha) - new Date(hoy())) / 864e5;
  if (dif > 14 || dif < -90) return null;
  const b = h("button", { type: "button", class: "chip clima-btn" }, ico("sol"), "Traer el clima de este día");
  b.onclick = async () => {
    b.disabled = true; b.lastChild.textContent = "Buscando el clima…";
    try {
      const c = await coordenadas(municipio);
      if (!c) throw new Error("No pude saber dónde está la obra. Permita la ubicación o escriba el municipio en Datos de la obra.");
      const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${c.lat.toFixed(3)}&longitude=${c.lng.toFixed(3)}&daily=weather_code,precipitation_sum,temperature_2m_max,temperature_2m_min&timezone=America%2FBogota&start_date=${fecha}&end_date=${fecha}`);
      const j = await r.json(); const dd = j?.daily;
      if (!dd?.time?.length) throw new Error("El servicio del clima no respondió.");
      const cod = dd.weather_code[0], mm = dd.precipitation_sum[0] || 0;
      const pon = (n, v) => { const s = form.querySelector(`select[name=${n}]`); if (!s) return; if (![...s.options].some(o => o.value === v)) s.append(new Option(v, v)); s.value = v; };
      pon("clima", climaDeCodigo(cod, mm)); pon("precipitacion", precipDe(mm));
      b.lastChild.textContent = `${Math.round(dd.temperature_2m_max[0])}° / ${Math.round(dd.temperature_2m_min[0])}° · ${String(Math.round(mm * 10) / 10).replace(".", ",")} mm de lluvia`;
      toast("Clima puesto. Revise y guarde el día.");
    } catch (e) { b.lastChild.textContent = "Traer el clima de este día"; toast(navigator.onLine ? e.message : "Sin señal: el clima necesita internet"); }
    finally { b.disabled = false; }
  };
  return b;
}

// ------------------------------------------------------------------ resumen de la semana (WhatsApp / correo)
export async function compartirSemana(id) {
  const { db, cargarObra, pesos, pct, fechaCorta, hoy, toast } = K;
  const d = await cargarObra(id); const o = d.obra;
  const fin = hoy(); const ini = new Date(new Date(fin) - 6 * 864e5).toISOString().slice(0, 10);
  const enSemana = f => f && f >= ini && f <= fin;
  let antes = 0;
  const vu = new Map(d.items.map(i => [i.id, i.vu]));
  for (const a of d.avances) if (a.fecha < ini) antes += (Number(a.cantidad) || 0) * (vu.get(a.itemId) || 0);
  const pAntes = d.cd ? antes / d.cd : 0;
  const gastos = (await db.deObra("gastos", id)).filter(g => enSemana(g.fecha));
  const totG = gastos.reduce((t, g) => t + (Number(g.valor) || 0), 0);
  const dias = d.bitacora.filter(b => enSemana(b.fecha)).sort((a, b) => a.fecha.localeCompare(b.fecha));
  const fotos = d.fotos.filter(f => enSemana(f.fecha)).length;
  const avSem = d.avances.filter(a => enSemana(a.fecha));
  const itemsSem = [...new Set(avSem.map(a => a.itemId))].map(i => d.items.find(x => x.id === i)).filter(Boolean);
  const lin = [`*${o.nombre}*`, `Semana ${fechaCorta(ini)} – ${fechaCorta(fin)}`, ""];
  if (d.cd) lin.push(`📈 Avance de obra: *${pct(d.avance)}* (hace 8 días iba en ${pct(pAntes)})`, `💰 Ejecutado: ${pesos(d.cdEj * d.factor)} de ${pesos(d.cd * d.factor)}`);
  if (o.plazo) lin.push(`⏱️ Tiempo: día ${Math.min(d.dias, o.plazo)} de ${o.plazo} (${pct(d.tiempo)})`);
  lin.push(`📝 Días con bitácora: ${dias.length} · 📷 Fotos: ${fotos}`);
  if (gastos.length) lin.push(`🧾 Gastos de la semana: ${pesos(totG)} (${gastos.length})`);
  if (itemsSem.length) lin.push("", "*Se trabajó en:*", ...itemsSem.slice(0, 6).map(i => `• ${i.descripcion}`), itemsSem.length > 6 ? `• … y ${itemsSem.length - 6} más` : "");
  const nov = dias.filter(b => (b.novedades || "").trim());
  if (nov.length) lin.push("", "*Novedades:*", ...nov.slice(-4).map(b => `• ${fechaCorta(b.fecha)}: ${b.novedades.trim().replace(/\s+/g, " ").slice(0, 160)}`));
  const texto = lin.filter((x, i, a) => !(x === "" && a[i - 1] === "")).join("\n").trim();
  if (navigator.share) { try { await navigator.share({ text: texto }); return; } catch (e) { if (e.name === "AbortError") return; } }
  try { await navigator.clipboard.writeText(texto); toast("Resumen copiado: péguelo en WhatsApp"); }
  catch { window.open("https://wa.me/?text=" + encodeURIComponent(texto), "_blank"); }
}

// ------------------------------------------------------------------ alertas del día en el inicio
export function alertasHoy(lista) {
  const { h, ico, hoy, fechaCorta } = K;
  const h0 = hoy(), sal = [];
  for (const { o, d } of lista) {
    if (!o.inicio || o.inicio > h0 || d.avance >= 0.9999) continue;
    const finP = o.plazo ? new Date(new Date(o.inicio).getTime() + (o.plazo - 1) * 864e5).toISOString().slice(0, 10) : "";
    const quedan = finP ? Math.round((new Date(finP) - new Date(h0)) / 864e5) : null;
    if (quedan != null && quedan < 0) sal.push(["mal", o, `Plazo vencido hace ${-quedan} día(s) (${fechaCorta(finP)})`]);
    else if (quedan != null && quedan <= 7) sal.push(["ojo", o, quedan === 0 ? "El plazo vence hoy" : `Vence en ${quedan} día(s) · ${fechaCorta(finP)}`]);
    if (d.cd && d.avance < d.tiempo - 0.1) sal.push(["ojo", o, `Va ${Math.round((d.tiempo - d.avance) * 100)} puntos atrás del tiempo`]);
    if (!d.bitacora.some(b => b.fecha === h0) && new Date().getHours() >= 15) sal.push(["info", o, "Falta la bitácora de hoy", `#/obra/${o.id}/bitacora/${h0}`]);
  }
  if (!sal.length) return null;
  const orden = { mal: 0, ojo: 1, info: 2 }, porObra = new Map();
  for (const [t, o, txt, href] of sal) {   // una sola fila por obra, con el aviso más grave primero
    const x = porObra.get(o.id);
    if (!x) porObra.set(o.id, [t, o, txt, href]);
    else { if (orden[t] < orden[x[0]]) x[0] = t; x[2] += " · " + txt; if (!href) x[3] = undefined; }
  }
  sal.length = 0; sal.push(...porObra.values());
  sal.sort((a, b) => orden[a[0]] - orden[b[0]]);
  return h("section", { class: "alertas-hoy" }, h("h2", {}, "Para hoy"),
    ...sal.slice(0, 5).map(([t, o, txt, href]) => h("a", { class: "alerta-hoy " + t, href: href || `#/obra/${o.id}/resumen` },
      h("span", { class: "punto" }), h("div", {}, h("b", {}, o.nombre || "(sin nombre)"), h("small", {}, txt)), ico("atras"))),
    sal.length > 5 ? h("div", { class: "nota" }, `y ${sal.length - 5} aviso(s) más`) : null);
}
export function buscador(cont) {
  const { h } = K;
  const inp = h("input", { type: "search", class: "buscar", placeholder: "Buscar obra, municipio o contrato…", "aria-label": "Buscar obra" });
  inp.oninput = () => {
    const q = sinT(inp.value).toLowerCase().trim();
    for (const t of cont.querySelectorAll(".tarjeta.obra")) t.hidden = q && !sinT(t.textContent).toLowerCase().includes(q);
  };
  return inp;
}

// ------------------------------------------------------------------ CORTE DE OBRA: acta parcial de cobro
const sumaDia = f => new Date(new Date(f).getTime() + 864e5).toISOString().slice(0, 10);
function calcularCorte(d, desde, hasta) {
  const ant = {}, per = {};
  for (const a of d.avances) {
    const c = Number(a.cantidad) || 0; if (!a.fecha) continue;
    if (a.fecha < desde) ant[a.itemId] = (ant[a.itemId] || 0) + c;
    else if (a.fecha <= hasta) per[a.itemId] = (per[a.itemId] || 0) + c;
  }
  const filas = d.items.map(it => {
    const vu = it.vu * d.factor, a = ant[it.id] || 0, p = per[it.id] || 0;
    return { it, vu, ant: a, per: p, acu: a + p, vPer: p * vu, vAcu: (a + p) * vu, vCon: it.cantidad * vu };
  });
  const t = k => filas.reduce((s, f) => s + f[k], 0);
  return { filas, vPer: t("vPer"), vAcu: t("vAcu"), vAnt: t("vAcu") - t("vPer"), vCon: t("vCon") };
}
export async function vistaCorte(id) {
  const { h, db, pantalla, tabs, toast, ir, hoy, fechaCorta, cargarObra, pesos, num, pct, descuentoPct, pctTxt } = K;
  const d = await cargarObra(id); const o = d.obra;
  if (!d.items.length) return pantalla("Corte de obra", { atras: `#/obra/${id}/mas`, subtitulo: o.nombre },
    h("div", { class: "vacio" }, "Primero cargue el presupuesto (Más › Presupuesto) y registre avance."), tabs(id, "mas"));
  const cortes = (o.cortes || []).slice().sort((a, b) => a.n - b.n);
  const ult = cortes[cortes.length - 1];
  const fechas = d.avances.map(a => a.fecha).filter(Boolean).sort();
  let desde = ult ? sumaDia(ult.hasta) : (o.inicio && (!fechas[0] || o.inicio <= fechas[0]) ? o.inicio : fechas[0] || hoy());
  let hasta = hoy(); if (hasta < desde) hasta = desde;
  let verTodos = false;
  const pDesc = descuentoPct(o) / 100, pAnt = (Number(o.anticipoPct) || 0) / 100;
  const caja = h("div", {});
  const inDesde = h("input", { type: "date", value: desde }), inHasta = h("input", { type: "date", value: hasta });
  inDesde.onchange = () => { desde = inDesde.value || desde; pintar(); };
  inHasta.onchange = () => { hasta = inHasta.value || hasta; pintar(); };
  function pintar() {
    const c = calcularCorte(d, desde, hasta);
    const desc = c.vPer * pDesc, amort = c.vPer * pAnt, neto = c.vPer - desc - amort;
    const conAv = c.filas.filter(f => f.per);
    caja.innerHTML = "";
    caja.append(...[
      h("div", { class: "tarjeta corte-total" },
        h("small", {}, `Acta parcial N.º ${(ult?.n || 0) + 1} · ${fechaCorta(desde)} a ${fechaCorta(hasta)}`),
        h("div", { class: "ct-val" }, pesos(c.vPer)),
        h("div", { class: "t-sub" }, "Valor ejecutado en el periodo"),
        h("div", { class: "cifra" }, h("span", {}, `(−) Descuentos de la entidad (${pctTxt(pDesc)})`), h("b", {}, pesos(desc))),
        pAnt ? h("div", { class: "cifra" }, h("span", {}, `(−) Amortización del anticipo (${pctTxt(pAnt)})`), h("b", {}, pesos(amort))) : null,
        h("div", { class: "cifra total" }, h("span", {}, "Neto a girar en este corte"), h("b", { class: "verde-txt" }, pesos(neto)))),
      h("div", { class: "kpis" },
        K.kpi("Actas anteriores", pesos(c.vAnt), `${cortes.length} acta(s)`),
        K.kpi("Acumulado", pesos(c.vAcu), c.vCon ? pct(c.vAcu / c.vCon) + " del contrato" : ""),
        K.kpi("Ítems en el corte", String(conAv.length), `de ${c.filas.length}`),
        K.kpi("Saldo por ejecutar", pesos(c.vCon - c.vAcu), "")),
      h("div", { class: "chips" },
        h("button", { class: "chip" + (!verTodos ? " activa" : ""), onclick: () => { verTodos = false; pintar(); } }, `Con avance · ${conAv.length}`),
        h("button", { class: "chip" + (verTodos ? " activa" : ""), onclick: () => { verTodos = true; pintar(); } }, `Todos · ${c.filas.length}`)),
      ...(verTodos ? c.filas : conAv).map(f => h("div", { class: "item corte-fila" + (f.per ? "" : " sin") },
        h("div", { class: "i-txt" }, h("b", {}, f.it.codigo || ""), " ", f.it.descripcion),
        h("div", { class: "prog" }, h("div", { style: `width:${Math.min(100, f.it.cantidad ? f.acu / f.it.cantidad * 100 : 0)}%` })),
        h("div", { class: "cf-num" },
          h("span", {}, `Este corte: ${num(f.per)} ${f.it.und || ""}`), h("b", {}, pesos(f.vPer))),
        h("div", { class: "i-num" }, `Anterior ${num(f.ant)} · acumulado ${num(f.acu)} de ${num(f.it.cantidad)} ${f.it.und || ""}`))),
      !conAv.length ? h("div", { class: "vacio" }, "No hay avance registrado en estas fechas.") : null,
      h("div", { class: "fila2" },
        h("button", { class: "btn sec", onclick: () => exportarCorte(d, desde, hasta, (ult?.n || 0) + 1) }, K.ico("bajar"), "Excel del acta"),
        h("button", { class: "btn", disabled: !c.vPer, onclick: async () => {
          if (!confirm(`¿Guardar el Acta parcial N.º ${(ult?.n || 0) + 1} por ${pesos(c.vPer)}?\n\nEl próximo corte arrancará el ${fechaCorta(sumaDia(hasta))}.`)) return;
          const ob = await db.uno("obras", id);
          ob.cortes = [...(ob.cortes || []), { n: (ult?.n || 0) + 1, desde, hasta, valor: Math.round(c.vPer), neto: Math.round(neto), guardado: new Date().toISOString() }];
          await db.guardar("obras", ob); toast("Acta guardada"); vistaCorte(id); } }, "Guardar acta"))].filter(Boolean));
  }
  pantalla("Corte de obra", { atras: `#/obra/${id}/mas`, subtitulo: o.nombre },
    h("p", { class: "nota" }, "Lo que se ejecutó entre dos fechas, listo para el acta parcial de cobro. Los valores ya incluyen el AIU del presupuesto."),
    h("div", { class: "fila2" }, h("label", { class: "campo" }, h("span", {}, "Desde"), inDesde), h("label", { class: "campo" }, h("span", {}, "Hasta"), inHasta)),
    caja,
    cortes.length ? h("section", {}, h("h2", {}, "Actas guardadas"),
      ...cortes.slice().reverse().map(ct => h("div", { class: "tarjeta fila doc" },
        h("div", { class: "doc-txt" }, h("div", { class: "t-nom" }, `Acta parcial N.º ${ct.n} · ${pesos(ct.valor)}`), h("div", { class: "t-sub" }, `${fechaCorta(ct.desde)} a ${fechaCorta(ct.hasta)} · neto ${pesos(ct.neto)}`)),
        h("div", { class: "doc-acc" },
          h("button", { class: "btn mini sec", onclick: () => exportarCorte(d, ct.desde, ct.hasta, ct.n) }, "Excel"),
          ct.n === ult.n ? h("button", { class: "quitar mini", "aria-label": "Borrar acta", onclick: async () => {
            if (!confirm(`¿Borrar el Acta N.º ${ct.n}? El avance no se borra.`)) return;
            const ob = await db.uno("obras", id); ob.cortes = (ob.cortes || []).filter(x => x.n !== ct.n);
            await db.guardar("obras", ob); toast("Acta borrada"); vistaCorte(id); } }, K.ico("papelera")) : null)))) : null,
    tabs(id, "mas"));
  pintar();
}
async function exportarCorte(d, desde, hasta, n) {
  const { cargarLibs, entregarArchivo, fechaCorta, toast, descuentoPct, pctTxt } = K;
  try {
    await cargarLibs(); const XLSX = window.XLSX; const o = d.obra;
    const c = calcularCorte(d, desde, hasta);
    const pDesc = descuentoPct(o) / 100, pAnt = (Number(o.anticipoPct) || 0) / 100;
    const r = v => Math.round(v * 100) / 100;
    const aoa = [
      [`ACTA PARCIAL DE OBRA N.º ${n}`], [o.empresa || ""], [`Objeto: ${o.nombre || ""}`],
      [`Contrato: ${o.contrato || ""}`, "", "", "", "", `Entidad: ${o.entidad || ""}`],
      [`Periodo: ${fechaCorta(desde)} a ${fechaCorta(hasta)}`, "", "", "", "", `Municipio: ${o.municipio || ""}`], [],
      ["Ítem", "Descripción", "Und", "Cant. contratada", "Valor unitario", "Cant. anterior", "Cant. este corte", "Cant. acumulada", "Valor este corte", "Valor acumulado", "% ejecutado"],
      ...c.filas.map(f => [String(f.it.codigo ?? ""), f.it.descripcion, f.it.und || "", r(f.it.cantidad), Math.round(f.vu), r(f.ant), r(f.per), r(f.acu), Math.round(f.vPer), Math.round(f.vAcu), f.it.cantidad ? r(f.acu / f.it.cantidad) : 0]),
      [], ["", "VALOR DEL CONTRATO", "", "", "", "", "", "", "", Math.round(c.vCon)],
      ["", "VALOR ACTAS ANTERIORES", "", "", "", "", "", "", "", Math.round(c.vAnt)],
      ["", "VALOR DE ESTA ACTA", "", "", "", "", "", "", Math.round(c.vPer)],
      ["", `(−) DESCUENTOS DE LA ENTIDAD (${pctTxt(pDesc)})`, "", "", "", "", "", "", Math.round(c.vPer * pDesc)],
      ...(pAnt ? [["", `(−) AMORTIZACIÓN DEL ANTICIPO (${pctTxt(pAnt)})`, "", "", "", "", "", "", Math.round(c.vPer * pAnt)]] : []),
      ["", "NETO A GIRAR", "", "", "", "", "", "", Math.round(c.vPer * (1 - pDesc - pAnt))],
      ["", "VALOR ACUMULADO EJECUTADO", "", "", "", "", "", "", "", Math.round(c.vAcu)],
      ["", "SALDO POR EJECUTAR", "", "", "", "", "", "", "", Math.round(c.vCon - c.vAcu)],
      [], [], ["_________________________", "", "", "", "", "_________________________"], [o.residente || "Contratista", "", "", "", "", o.supervisor || "Supervisor / Interventor"]];
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws["!cols"] = [10, 52, 7, 12, 14, 12, 12, 12, 16, 16, 10].map(w => ({ wch: w }));
    ws["!merges"] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 10 } }, { s: { r: 1, c: 0 }, e: { r: 1, c: 10 } }, { s: { r: 2, c: 0 }, e: { r: 2, c: 10 } }];
    const fin = 7 + c.filas.length;
    for (let i = 8; i <= fin; i++) {
      for (const col of ["E", "I", "J"]) { const x = ws[`${col}${i}`]; if (x) x.z = '"$" #,##0'; }
      const p = ws[`K${i}`]; if (p) p.z = "0.0%";
    }
    for (let i = fin + 2; i <= fin + 10; i++) for (const col of ["I", "J"]) { const x = ws[`${col}${i}`]; if (x && typeof x.v === "number") x.z = '"$" #,##0'; }
    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, `ACTA ${n}`);
    const out = XLSX.write(wb, { bookType: "xlsx", type: "array" });
    const nombre = `Acta parcial ${n} - ${(o.nombre || "obra").slice(0, 40).replace(/[\\/:*?"<>|]/g, "")}.xlsx`;
    await entregarArchivo(new Blob([out], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), nombre, [], true);
  } catch (e) { console.error(e); anotarError(e, "corte"); toast("No se pudo armar el Excel: " + e.message); }
}
export { calcularCorte };
