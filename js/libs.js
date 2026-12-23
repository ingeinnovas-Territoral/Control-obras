// Carga perezosa de SheetJS y JSZip: la app abre sin esperar 1 MB de librerías; se traen en segundo plano o al primer uso.
let promesa = null;
const script = src => new Promise((ok, no) => {
  const s = document.createElement("script"); s.src = src; s.async = true;
  s.onload = ok; s.onerror = () => no(new Error("No se pudo cargar " + src)); document.head.append(s);
});
export function cargarLibs() {
  if (window.XLSX && window.JSZip) return Promise.resolve();
  if (!promesa) promesa = Promise.all([window.XLSX ? null : script("js/vendor/xlsx.full.min.js"), window.JSZip ? null : script("js/vendor/jszip.min.js")])
    .catch(e => { promesa = null; throw e; });
  return promesa;
}
