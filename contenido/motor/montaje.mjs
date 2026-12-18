// Montaje de planos reales (v4): cada clip se recorta, se ajusta de velocidad, se iguala
// de color con los demás y se escala a 1080×1920 ANTES de entrar en HyperFrames, para que
// el render solo tenga que reproducirlo. Todo se guarda en .cache por huella de parámetros.
//
// En el guion, cada plano puede llevar:
//   "desde": 0.2       segundo del clip donde empieza el tramo (por defecto, el mejor que cabe)
//   "vel": 0.65        velocidad (<1 cámara lenta con fotogramas interpolados)
//   "amb": "local"     ambiente de sonido (contenido/sonidos/amb-<nombre>.mp3)
//   "porque": "…"      por qué ese tramo (sale en la hoja de montaje)
//   "entra": "corte" | "funde" | "rebobinar"
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";

const r2 = (n) => Math.round(n * 1000) / 1000;
const sha = (s) => createHash("sha1").update(s).digest("hex").slice(0, 12);
const ff = (args) => execFileSync("ffmpeg", ["-v", "error", "-y", ...args], { stdio: ["ignore", "pipe", "pipe"], maxBuffer: 256 << 20 });
const sonda = (f, q) => execFileSync("ffprobe", ["-v", "error", ...q, "-of", "csv=p=0", f], { encoding: "utf8" }).trim();
export const largo = (f) => +sonda(f, ["-show_entries", "format=duration"]);
const fpsDe = (f) => { const [a, b] = sonda(f, ["-select_streams", "v:0", "-show_entries", "stream=r_frame_rate"]).split("/"); return +a / (+b || 1); };

// Aspecto común de la serie: noche azul marino, luces cálidas, poca saturación.
// Proporción de cada canal respecto a la luminancia y luminancia media objetivo.
export const LOOK = { r: 0.94, g: 1.0, b: 1.1, y: 0.25, fuerza: 0.6, version: 1 };
const GRADO = "eq=contrast=1.04:saturation=0.9,colorbalance=rs=-0.02:bs=0.04:rh=0.04:gh=0.01:bh=-0.03";
// Recortes por defecto: los clips generados suelen arrancar y acabar peor.
const MARGEN_INI = 0.12, MARGEN_FIN = 0.2;

// Color medio de un clip (0-1), muestreando 3 fotogramas por segundo.
export function medir(src, cache) {
  const f = join(cache, `medida-${sha(src + largo(src))}.json`);
  if (existsSync(f)) return JSON.parse(readFileSync(f, "utf8"));
  const buf = ff(["-i", src, "-vf", "fps=3,scale=24:42:flags=area", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"]);
  let r = 0, g = 0, b = 0;
  const n = buf.length / 3;
  for (let i = 0; i < buf.length; i += 3) { r += buf[i]; g += buf[i + 1]; b += buf[i + 2]; }
  const m = { r: r / n / 255, g: g / n / 255, b: b / n / 255 };
  m.y = 0.2126 * m.r + 0.7152 * m.g + 0.0722 * m.b;
  writeFileSync(f, JSON.stringify(m));
  return m;
}

// Ganancias por canal que acercan el clip al LOOK (a medias: fuerza 0,6) sin pasarse.
export function ajuste(m) {
  const lim = (v, a, b) => Math.min(b, Math.max(a, v));
  const k = LOOK.fuerza;
  const luz = lim(Math.pow(LOOK.y / m.y, 0.5), 0.8, 1.3);
  const canal = (c) => lim(Math.pow((LOOK[c] * m.y) / m[c], k), 0.85, 1.18);
  const g = { r: r2(canal("r") * luz), g: r2(canal("g") * luz), b: r2(canal("b") * luz), luz: r2(luz) };
  return g;
}

// En palabras, para la hoja de montaje.
export function describirAjuste(m, g) {
  const d = [];
  if (g.luz > 1.04) d.push(`más luz (+${Math.round((g.luz - 1) * 100)} %)`);
  if (g.luz < 0.96) d.push(`menos luz (${Math.round((g.luz - 1) * 100)} %)`);
  const calido = g.r / g.b;
  if (calido < 0.95) d.push("le quito naranja");
  if (calido > 1.05) d.push("le quito azul");
  return d.length ? d.join(", ") : "casi nada: ya tenía el tono de la serie";
}

// Mejor tramo por defecto: evita el arranque y el final del clip y, si sobra, centra.
export function tramo(src, p, dur) {
  const L = largo(src);
  let vel = p.vel ?? 1;
  let desde = p.desde;
  const util = L - MARGEN_INI - MARGEN_FIN;
  if (p.vel === undefined && util < dur) vel = Math.max(0.6, util / dur); // cámara lenta solo si hace falta
  const necesita = dur * vel;
  if (desde === undefined) desde = Math.max(0, Math.min(MARGEN_INI + Math.max(0, (util - necesita) / 2), L - necesita));
  const falta = Math.max(0, desde + necesita - L);
  return { desde: r2(desde), vel: r2(vel), largo: r2(L), falta: r2(falta / vel) };
}

// Prepara un plano: recorte, velocidad, color y tamaño. Devuelve la ruta del clip listo.
// Ida y vuelta: para planos casi quietos que tienen que durar más que el clip (no se nota
// el sentido en una pantalla que se enciende y se apaga). Se evita el fotograma repetido.
function idaVuelta(src, veces, cache) {
  const h = sha(src + largo(src));
  const out = join(cache, `idavuelta-${h}-${veces}.mp4`);
  if (existsSync(out)) return out;
  const cod = ["-an", "-c:v", "libx264", "-preset", "medium", "-crf", "14", "-pix_fmt", "yuv420p"];
  const ida = join(cache, `ida-${h}.mp4`), vuelta = join(cache, `vuelta-${h}.mp4`);
  // Sin el último fotograma en cada sentido, para que el giro no se note como una pausa.
  if (!existsSync(ida)) ff(["-i", src, "-vf", "fps=30,trim=start_frame=0,setpts=PTS-STARTPTS", "-frames:v", String(Math.floor(largo(src) * 30) - 1), ...cod, ida]);
  if (!existsSync(vuelta)) ff(["-i", ida, "-vf", "reverse", ...cod, vuelta]);
  const lista = join(cache, `idavuelta-${h}-${veces}.txt`);
  writeFileSync(lista, Array.from({ length: veces }, (_, i) => `file '${i % 2 ? vuelta : ida}'`).join("\n"));
  ff(["-f", "concat", "-safe", "0", "-i", lista, "-c", "copy", out]);
  return out;
}

export function preparar(src0, p, dur, cache) {
  let src = src0;
  if (p.bucle === "idavuelta") src = idaVuelta(src0, Math.max(2, Math.ceil((dur + 1) / (largo(src0) - 0.4))), cache);
  const t = tramo(src, p, dur);
  const m = medir(src, cache);
  const g = ajuste(m);
  const clave = sha(JSON.stringify([src, largo(src), t, dur, g, GRADO, LOOK.version]));
  const out = join(cache, `plano-${p.id}-${clave}.mp4`);
  const info = { ...t, color: m, ganancia: g, texto: describirAjuste(m, g), out };
  if (existsSync(out)) return info;
  const f = [];
  f.push(`setpts=(PTS-STARTPTS)/${t.vel}`);
  if (t.vel < 0.98) f.push(`minterpolate=fps=30:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1`);
  else f.push("fps=30");
  f.push(`colorchannelmixer=rr=${g.r}:gg=${g.g}:bb=${g.b}`, GRADO);
  f.push("scale=1080:1920:force_original_aspect_ratio=increase:flags=lanczos", "crop=1080:1920", "unsharp=5:5:0.35");
  if (t.falta > 0) f.push(`tpad=stop_mode=clone:stop_duration=${r2(t.falta + 0.1)}`);
  ff(["-ss", String(t.desde), "-i", src, "-t", String(r2(dur + 0.15)), "-vf", f.join(","), "-an", "-c:v", "libx264", "-preset", "medium", "-crf", "16", "-pix_fmt", "yuv420p", "-movflags", "+faststart", out]);
  return info;
}

// Rebobinado real: los planos ya vistos pasan hacia atrás, primero despacio y luego cada vez
// más rápido, con el desenfoque de movimiento que da la propia velocidad (mezcla de fotogramas).
// Sin glitch, sin saturar: el mismo color de la serie.
export function rebobinado(clips, dur, cache) {
  const usados = clips.filter((c) => c && existsSync(c.out));
  if (!usados.length) return null;
  const clave = sha(JSON.stringify([usados.map((c) => [c.out, c.dur]), dur, 2]));
  const out = join(cache, `rebobinado-${clave}.mp4`);
  if (existsSync(out)) return out;
  const ent = usados.flatMap((c) => ["-t", String(c.dur), "-i", c.out]);
  const tin = r2(usados.reduce((s, c) => s + c.dur, 0));
  const piezas = usados.map((_, i) => `[${i}:v]fps=30,scale=540:960,setsar=1[v${i}]`).join(";");
  const cadena = usados.map((_, i) => `[v${i}]`).join("");
  const fc = `${piezas};${cadena}concat=n=${usados.length}:v=1:a=0,reverse,setpts='${dur}*pow(T/${tin},0.62)/TB',tmix=frames=7,fps=30,scale=1080:1920:flags=bicubic,eq=saturation=0.85:brightness=-0.02[o]`;
  ff([...ent, "-filter_complex", fc, "-map", "[o]", "-t", String(dur), "-an", "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p", "-movflags", "+faststart", out]);
  return out;
}

// Sonido de rebobinado: un barrido de cine al revés (suena a cinta que vuelve).
export function sonidoRebobinado(origen, cache) {
  const out = join(cache, `rebobina-${sha(origen)}.mp3`);
  if (!existsSync(out)) ff(["-i", origen, "-af", "areverse,afade=t=in:d=0.15,afade=t=out:st=0.9:d=0.25,lowpass=f=6000", "-t", "1.2", out]);
  return out;
}

// Fotograma en miniatura (JPEG en base64) para la hoja de montaje.
export function miniatura(src, t, ancho = 216) {
  try {
    const b = ff(["-ss", String(Math.max(0, t)), "-i", src, "-frames:v", "1", "-vf", `scale=${ancho}:-2`, "-q:v", "6", "-f", "mjpeg", "-"]);
    return `data:image/jpeg;base64,${b.toString("base64")}`;
  } catch { return ""; }
}
export { fpsDe };
