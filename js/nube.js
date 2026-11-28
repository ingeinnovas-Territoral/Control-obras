// Sincronización en la nube (Firebase): el celular, el iPad y el computador ven la misma información.
// La app sigue trabajando sin internet con lo guardado en cada equipo; la cola "pendientes" sube los cambios
// cuando hay señal y un oyente baja lo que se hizo en los otros equipos.
import * as db from "./db.js";

const CONFIG = {
  apiKey: "AIzaSyAXwXuMBsB6IpDTPp0zm7JXTrlp2CHkZPU",
  authDomain: "control-de-obras-7192e.firebaseapp.com",
  projectId: "control-de-obras-7192e",
  storageBucket: "control-de-obras-7192e.firebasestorage.app",
  messagingSenderId: "83637738408",
  appId: "1:83637738408:web:d95e67ee95e5c3f3e45b9d",
};
export const CORREO_PERMITIDO = "ingeinnovas@gmail.com";
const PARTE = 900000;                      // tamaño de cada pedazo de archivo (base64) en un documento
const GRANDE = 30000;                      // textos "data:" más largos que esto (fotos, firmas grandes) van aparte

let F = null, app, auth, fs, usuario = null, oyente = null, subiendo = false, otraVez = false, timer = null;
const estado = { conectado: false, correo: "", ultima: localStorage.getItem("nube.ultimaSubida") || "", error: "", bajando: false };
const avisos = new Set();
export const alCambiarNube = fn => avisos.add(fn);
const avisar = () => { for (const fn of avisos) try { fn(estado); } catch (e) { console.error(e); } };
let alLlegar = () => {};                   // la app repinta cuando llegan datos de otro equipo
export const estadoNube = () => ({ ...estado });

const disp = localStorage.getItem("nube.disp") || (() => { const d = Math.random().toString(36).slice(2, 10); localStorage.setItem("nube.disp", d); return d; })();

async function cargar() {
  if (F) return F;
  F = await import("./vendor/firebase.mjs");
  app = F.initializeApp(CONFIG);
  auth = F.initializeAuth(app, { persistence: [F.indexedDBLocalPersistence, F.browserLocalPersistence], popupRedirectResolver: F.browserPopupRedirectResolver });
  fs = F.initializeFirestore(app, { localCache: F.memoryLocalCache() });
  return F;
}

// ---------------------------------------------------------------- inicio
export async function iniciarNube({ alRecibir } = {}) {
  if (alRecibir) alLlegar = alRecibir;
  if (!navigator.onLine && !localStorage.getItem("nube.correo")) return;   // nunca ha entrado y no hay señal
  try { await cargar(); } catch (e) { console.warn("Nube no disponible", e); return; }
  F.getRedirectResult(auth).catch(e => { estado.error = mensajeError(e); avisar(); });
  F.onAuthStateChanged(auth, async u => {
    if (u && (u.email || "").toLowerCase() !== CORREO_PERMITIDO) {
      estado.error = `La cuenta ${u.email} no tiene permiso. Entre con ${CORREO_PERMITIDO}.`; await F.signOut(auth); return;
    }
    usuario = u; estado.conectado = !!(u && u.emailVerified); estado.correo = u ? u.email : "";
    if (u && !u.emailVerified) estado.error = "Falta confirmar el correo: abra el enlace que le llegó a " + u.email + " y vuelva a entrar.";
    if (estado.conectado) {
      estado.error = "";
      localStorage.setItem("nube.correo", u.email);
      if (localStorage.getItem("nube.inicial") !== u.uid) { await db.encolarTodo(); localStorage.setItem("nube.inicial", u.uid); }
      escuchar(); sincronizar();
    } else { oyente?.(); oyente = null; }
    avisar();
  });
  db.alCambiar(() => { clearTimeout(timer); timer = setTimeout(sincronizar, 2500); });
  addEventListener("online", () => sincronizar());
  setInterval(() => sincronizar(), 60000);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") sincronizar(); });
}

// ---------------------------------------------------------------- entrar y salir
export async function entrarConGoogle() {
  await cargar();
  const prov = new F.GoogleAuthProvider(); prov.setCustomParameters({ login_hint: CORREO_PERMITIDO, prompt: "select_account" });
  try { await F.signInWithPopup(auth, prov); }
  catch (e) {
    if (["auth/popup-blocked", "auth/operation-not-supported-in-this-environment", "auth/cancelled-popup-request"].includes(e.code)) return F.signInWithRedirect(auth, prov);
    if (e.code === "auth/popup-closed-by-user") return;
    throw new Error(mensajeError(e));
  }
}
export async function entrarConClave(correo, clave) {
  await cargar();
  correo = correo.trim().toLowerCase();
  if (correo !== CORREO_PERMITIDO) throw new Error(`Solo puede entrar ${CORREO_PERMITIDO}.`);
  try { const r = await F.signInWithEmailAndPassword(auth, correo, clave); if (!r.user.emailVerified) await F.sendEmailVerification(r.user); return r.user.emailVerified ? "ok" : "verificar"; }
  catch (e) {
    if (e.code === "auth/user-not-found" || e.code === "auth/invalid-credential") {
      try { const r = await F.createUserWithEmailAndPassword(auth, correo, clave); await F.sendEmailVerification(r.user); return "verificar"; }
      catch (e2) { if (e2.code === "auth/email-already-in-use") throw new Error("La clave no es correcta. Si entró antes con Google, use el botón de Google."); throw new Error(mensajeError(e2)); }
    }
    throw new Error(mensajeError(e));
  }
}
export async function salir() { await cargar(); oyente?.(); oyente = null; await F.signOut(auth); }
function mensajeError(e) {
  const m = { "auth/network-request-failed": "Sin conexión. Intente cuando tenga internet.", "auth/weak-password": "La clave debe tener al menos 6 caracteres.",
    "auth/unauthorized-domain": "Este dominio no está autorizado en Firebase.", "auth/too-many-requests": "Demasiados intentos. Espere unos minutos." };
  return m[e?.code] || e?.message || String(e);
}

// ---------------------------------------------------------------- archivos (fotos, Excel, firmas) en pedazos
const b64 = buf => { let s = ""; const u = new Uint8Array(buf); for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s); };
async function huella(buf) { const h = await crypto.subtle.digest("SHA-256", buf); return [...new Uint8Array(h)].map(x => x.toString(16).padStart(2, "0")).join("").slice(0, 40); }
const subidos = new Set(JSON.parse(localStorage.getItem("nube.archivos") || "[]"));
const guardarSubidos = () => localStorage.setItem("nube.archivos", JSON.stringify([...subidos].slice(-5000)));

async function subirArchivo(buf) {
  const key = await huella(buf);
  if (subidos.has(key)) return key;
  const ya = await F.getDoc(F.doc(fs, "archivos", key + "_0"));
  if (!ya.exists()) {
    const txt = b64(buf), n = Math.ceil(txt.length / PARTE) || 1;
    for (let i = 0; i < n; i++) await F.setDoc(F.doc(fs, "archivos", `${key}_${i}`), { d: txt.slice(i * PARTE, (i + 1) * PARTE), n, i });
  }
  subidos.add(key); guardarSubidos();
  return key;
}
const cacheBajados = new Map();
async function bajarArchivo(key) {
  if (cacheBajados.has(key)) return cacheBajados.get(key);
  const p0 = await F.getDoc(F.doc(fs, "archivos", key + "_0"));
  if (!p0.exists()) throw new Error("Falta un archivo en la nube");
  const { n } = p0.data(); let txt = p0.data().d;
  for (let i = 1; i < n; i++) txt += (await F.getDoc(F.doc(fs, "archivos", `${key}_${i}`))).data().d;
  const bin = atob(txt), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  subidos.add(key); cacheBajados.set(key, u.buffer); if (cacheBajados.size > 40) cacheBajados.delete(cacheBajados.keys().next().value);
  return u.buffer;
}

// recorre el registro y saca los archivos grandes; devuelve una copia lista para JSON
async function empacar(v) {
  if (v instanceof Blob) return { __arch: await subirArchivo(await v.arrayBuffer()), tipo: v.type };
  if (typeof v === "string" && v.length > GRANDE && v.startsWith("data:")) return { __archTxt: await subirArchivo(new TextEncoder().encode(v).buffer) };
  if (Array.isArray(v)) { const o = []; for (const x of v) o.push(await empacar(x)); return o; }
  if (v && typeof v === "object") { const o = {}; for (const [k, x] of Object.entries(v)) if (x !== undefined) o[k] = await empacar(x); return o; }
  return v;
}
async function desempacar(v, local) {
  if (v && typeof v === "object" && !Array.isArray(v)) {
    if (v.__arch) return new Blob([await bajarArchivo(v.__arch)], { type: v.tipo || "" });
    if (v.__archTxt) return new TextDecoder().decode(await bajarArchivo(v.__archTxt));
    const o = {}; for (const [k, x] of Object.entries(v)) o[k] = await desempacar(x, local?.[k]); return o;
  }
  if (Array.isArray(v)) { const o = []; for (let i = 0; i < v.length; i++) o.push(await desempacar(v[i], local?.[i])); return o; }
  return v;
}

// ---------------------------------------------------------------- subir
export async function sincronizar() {
  if (!estado.conectado || !navigator.onLine) return;
  if (subiendo) { otraVez = true; return; }
  subiendo = true;
  try {
    do {
      otraVez = false;
      const cola = (await db.pendientes()).sort((a, b) => (a.ts || "").localeCompare(b.ts || ""));
      for (const p of cola) {
        const ref = F.doc(fs, "registros", `${p.store}__${p.recId}`);
        const rec = p.op === "put" ? await db.uno(p.store, p.recId) : null;
        const base = { store: p.store, id: p.recId, disp, servidor: F.serverTimestamp() };
        if (!rec) await conTiempo(F.setDoc(ref, { ...base, borrado: true, actualizado: p.ts || new Date().toISOString() }));
        else {
          let json = JSON.stringify(await empacar(rec));
          const doc = { ...base, borrado: false, actualizado: rec.actualizado || p.ts, obraId: rec.obraId || null };
          if (json.length > 800000) doc.datosArch = await subirArchivo(new TextEncoder().encode(json).buffer); else doc.datos = json;
          await conTiempo(F.setDoc(ref, doc));
        }
        await db.quitarPendiente(p.id, p.ts);
      }
    } while (otraVez);
    estado.ultima = new Date().toISOString(); localStorage.setItem("nube.ultimaSubida", estado.ultima); estado.error = "";
  } catch (e) { console.warn("Sincronización", e); estado.error = e.code === "permission-denied" ? "La nube rechazó los datos: revise las reglas de seguridad en Firebase." : "No se pudo subir todo; se reintenta solo."; }
  finally { subiendo = false; avisar(); }
}
const conTiempo = (p, ms = 30000) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error("tiempo")), ms))]);

// ---------------------------------------------------------------- bajar (lo que hacen los otros equipos)
function escuchar() {
  if (oyente) return;
  const desde = Number(localStorage.getItem("nube.ultimaBajada") || 0);
  const q = F.query(F.collection(fs, "registros"), F.where("servidor", ">", F.Timestamp.fromMillis(desde)));
  let cadena = Promise.resolve();
  oyente = F.onSnapshot(q, snap => {
    const cambios = snap.docChanges().filter(c => c.type !== "removed" && !c.doc.metadata.hasPendingWrites);
    if (!cambios.length) return;
    cadena = cadena.then(async () => {
      estado.bajando = true; avisar();
      let n = 0, max = desde;
      for (const c of cambios) {
        const r = c.doc.data();
        try { if (await aplicar(r)) n++; } catch (e) { console.warn("No se pudo bajar", r.store, r.id, e); continue; }
        const t = r.servidor?.toMillis?.() || 0; if (t > max) max = t;
      }
      if (max > Number(localStorage.getItem("nube.ultimaBajada") || 0)) localStorage.setItem("nube.ultimaBajada", String(max));
      estado.bajando = false; avisar();
      if (n) alLlegar(n);
    });
  }, e => { console.warn(e); estado.error = e.code === "permission-denied" ? "La nube no deja leer: revise las reglas de seguridad en Firebase." : "Sin conexión con la nube."; avisar(); oyente = null; });
}
async function aplicar(r) {
  if (!db.STORES.includes(r.store) || r.store === "pendientes") return false;
  const local = await db.uno(r.store, r.id);
  if (local && (local.actualizado || "") >= (r.actualizado || "")) return false;          // lo de aquí es igual o más nuevo
  const pend = (await db.pendientes()).find(p => p.id === `${r.store}:${r.id}`);
  if (pend && (pend.ts || "") >= (r.actualizado || "")) return false;                      // hay un cambio local más nuevo por subir
  if (r.borrado) { if (local) await db.borrarRemoto(r.store, r.id); return !!local; }
  const json = r.datos ?? new TextDecoder().decode(await bajarArchivo(r.datosArch));
  await db.ponerRemoto(r.store, await desempacar(JSON.parse(json), local));
  return true;
}
