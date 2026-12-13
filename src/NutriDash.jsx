import { useState, useMemo, useRef, useEffect } from "react";
import {
  Beef, Wheat, Droplet, Plus, Minus, Trash2, User, Footprints,
  Dumbbell, Sunrise, Sun, Moon, Search, Gauge as GaugeIcon, X, ChevronDown, ChevronUp,
  Lightbulb, Camera, ImageOff, Scale, Layers, ChevronRight, ArrowLeft, ArrowUp, ArrowDown, Copy,
  UtensilsCrossed, Activity, Ruler, Pencil, CheckCircle2, Circle, AlertTriangle, CalendarClock, Timer as TimerIcon, RotateCcw, ChevronLeft, Download, Upload, Home, ScanLine, Bell, Leaf, Sparkles, Share2,
} from "lucide-react";

/* ---------------------------------------------------------
   BASE DE ALIMENTOS (valores por 100 g, salvo que se indique)
--------------------------------------------------------- */
const FOOD_DB_INITIAL = [
  { id: "f1", name: "Arroz blanco cocido", kcal: 130, p: 2.7, c: 28.2, f: 0.3, fiber: 0.4, category: "carbohidrato" },
  { id: "f2", name: "Pechuga de pollo cocida", kcal: 165, p: 31, c: 0, f: 3.6, fiber: 0, category: "proteina" },
  { id: "f3", name: "Huevo entero", kcal: 155, p: 13, c: 1.1, f: 11, fiber: 0, category: "grasa" },
  { id: "f4", name: "Avena", kcal: 389, p: 16.9, c: 66.3, f: 6.9, fiber: 10.6, category: "carbohidrato" },
  { id: "f5", name: "Pan integral", kcal: 247, p: 13, c: 41, f: 3.4, fiber: 6.8, category: "carbohidrato" },
  { id: "f6", name: "Atún en agua", kcal: 116, p: 26, c: 0, f: 1, fiber: 0, category: "proteina" },
  { id: "f7", name: "Frijoles negros cocidos", kcal: 132, p: 8.9, c: 23.7, f: 0.5, fiber: 8.7, category: "carbohidrato" },
  { id: "f8", name: "Aguacate", kcal: 160, p: 2, c: 8.5, f: 14.7, fiber: 6.7, category: "grasa" },
  { id: "f9", name: "Plátano", kcal: 89, p: 1.1, c: 22.8, f: 0.3, fiber: 2.6, category: "carbohidrato" },
  { id: "f10", name: "Almendras", kcal: 579, p: 21, c: 22, f: 50, fiber: 12.5, category: "grasa" },
  { id: "f11", name: "Leche entera", kcal: 61, p: 3.2, c: 4.8, f: 3.3, fiber: 0, category: "grasa" },
  { id: "f12", name: "Yogur griego natural", kcal: 59, p: 10, c: 3.6, f: 0.4, fiber: 0, category: "proteina" },
  { id: "f13", name: "Salmón", kcal: 208, p: 20, c: 0, f: 13, fiber: 0, category: "grasa" },
  { id: "f14", name: "Carne de res molida 90/10", kcal: 176, p: 20, c: 0, f: 10, fiber: 0, category: "grasa" },
  { id: "f15", name: "Tortilla de maíz", kcal: 218, p: 5.7, c: 44.6, f: 2.3, fiber: 4.9, category: "carbohidrato" },
  { id: "f16", name: "Camote cocido", kcal: 90, p: 2, c: 20.7, f: 0.1, fiber: 3.3, category: "carbohidrato" },
  { id: "f17", name: "Brócoli", kcal: 34, p: 2.8, c: 6.6, f: 0.4, fiber: 2.6, category: "carbohidrato" },
  { id: "f18", name: "Queso panela", kcal: 250, p: 18, c: 3, f: 19, fiber: 0, category: "grasa" },
  { id: "f19", name: "Mantequilla de maní", kcal: 588, p: 25, c: 20, f: 50, fiber: 6, category: "grasa" },
  { id: "f20", name: "Lentejas cocidas", kcal: 116, p: 9, c: 20, f: 0.4, fiber: 7.9, category: "carbohidrato" },
  // valores de la etiqueta real del producto (San Juan, claras líquidas pasteurizadas): 42 kcal / 100 ml
  { id: "f21", name: "Claras de huevo líquidas (San Juan)", kcal: 42, p: 10, c: 1, f: 0, fiber: 0, category: "proteina" },
];

const MACRO_CATEGORIES = [
  { value: "proteina", label: "Proteína", color: "var(--protein)", key: "p" },
  { value: "carbohidrato", label: "Carbohidrato", color: "var(--carbs)", key: "c" },
  { value: "grasa", label: "Grasa", color: "var(--fat)", key: "f" },
];
const FIBER_TARGET = 30; // g/día — recomendación general (no personalizada por perfil)

/** Escala un alimento (valores por 100g) a una cantidad en gramos. */
function scaleFood(food, grams) {
  const factor = grams / 100;
  return { kcal: food.kcal * factor, p: food.p * factor, c: food.c * factor, f: food.f * factor, fiber: (food.fiber || 0) * factor };
}

/** Infiere la categoría por macro dominante (kcal aportadas): respaldo para alimentos guardados sin `category`. */
function inferCategory(food) {
  const pk = (food.p || 0) * 4, ck = (food.c || 0) * 4, fk = (food.f || 0) * 9;
  if (fk >= pk && fk >= ck) return "grasa";
  if (ck >= pk) return "carbohidrato";
  return "proteina";
}
function foodCategory(food) {
  return food.category ?? inferCategory(food);
}

/**
 * Calcula cuántos gramos del alimento destino igualan el aporte del
 * macronutriente principal (según la categoría) del alimento origen.
 */
function calcEquivalence(originFood, originGrams, destFood, category) {
  const key = MACRO_CATEGORIES.find((c) => c.value === category)?.key ?? "p";
  if (!originFood || !destFood || !originGrams || destFood[key] <= 0) return null;
  const originMacroAmount = originFood[key] * (originGrams / 100);
  const destGrams = (originMacroAmount / destFood[key]) * 100;
  return { key, destGrams, origin: scaleFood(originFood, originGrams), dest: scaleFood(destFood, destGrams) };
}

/**
 * Buscador de equivalentes por perfil de macros (todos los valores por 100g).
 * 1) Normaliza P/C/F por min-max sobre el conjunto considerado, para que ningún macro pese más solo por tener números más grandes.
 * 2) Distancia euclidiana: d = sqrt((P1-P2)² + (C1-C2)² + (F1-F2)²) en el espacio normalizado (cada eje en [0,1]).
 * 3) Filtro opcional de calorías: descarta candidatos que no estén dentro de ±25% de las kcal/100g del alimento base.
 * Devuelve el Top 5 más cercano, con un % de similitud (100% = distancia 0, 0% = la distancia máxima posible en el cubo unitario, sqrt(3)).
 */
function findSimilarFoods(baseFood, allFoods, filterByCalories) {
  if (!baseFood) return [];
  const candidates = allFoods.filter((f) => f.id !== baseFood.id);
  const pool = filterByCalories
    ? candidates.filter((f) => Math.abs(f.kcal - baseFood.kcal) <= baseFood.kcal * 0.25)
    : candidates;
  if (pool.length === 0) return [];

  const set = [baseFood, ...pool];
  const rangeOf = (key) => {
    const vals = set.map((f) => f[key]);
    return { min: Math.min(...vals), max: Math.max(...vals) };
  };
  const rp = rangeOf("p"), rc = rangeOf("c"), rf = rangeOf("f");
  const norm = (f, r, key) => (r.max === r.min ? 0 : (f[key] - r.min) / (r.max - r.min));
  const vec = (f) => ({ p: norm(f, rp, "p"), c: norm(f, rc, "c"), f: norm(f, rf, "f") });

  const baseVec = vec(baseFood);
  return pool
    .map((f) => {
      const v = vec(f);
      const distance = Math.sqrt((baseVec.p - v.p) ** 2 + (baseVec.c - v.c) ** 2 + (baseVec.f - v.f) ** 2);
      const similarity = Math.max(0, Math.round((1 - distance / Math.sqrt(3)) * 100));
      return { food: f, distance, similarity };
    })
    .sort((a, b) => a.distance - b.distance)
    .slice(0, 5);
}

/**
 * Optimizador de comidas: dado el total de macros de la comida que se quiere reemplazar y un conjunto de
 * alimentos elegidos por el usuario, sugiere cuántos gramos de cada uno usar para acercarse a ese total.
 * Agrupa los alimentos elegidos por su categoría dominante (proteína/carbohidrato/grasa) y reparte el
 * objetivo de esa categoría entre los alimentos que la cubren. El usuario puede editar cada gramaje después.
 */
function suggestReplacementGrams(targetTotals, selectedFoods) {
  const grouped = { proteina: [], carbohidrato: [], grasa: [] };
  selectedFoods.forEach((f) => grouped[foodCategory(f)].push(f));
  const grams = {};
  MACRO_CATEGORIES.forEach(({ value, key }) => {
    const group = grouped[value];
    if (group.length === 0) return;
    const targetForCategory = (targetTotals[key] || 0) / group.length;
    group.forEach((f) => { grams[f.id] = f[key] > 0 ? String(round((targetForCategory / f[key]) * 100)) : "100"; });
  });
  return grams;
}

const round = (n, d = 0) => {
  const m = 10 ** d;
  return Math.round((n + Number.EPSILON) * m) / m;
};
const uid = () => Math.random().toString(36).slice(2, 10);

function addDaysToDate(dateStr, days) {
  const d = new Date(`${dateStr}T00:00:00`);
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
function formatDateEs(dateStr) {
  if (!dateStr) return "";
  const d = new Date(`${dateStr}T00:00:00`);
  return d.toLocaleDateString("es-MX", { weekday: "short", day: "numeric", month: "short" });
}
function targetsLabel(catalogEx) {
  if (!catalogEx?.targets) return "";
  const primary = catalogEx.targets.filter((t) => t.role === "primary").map((t) => t.group);
  const secondary = catalogEx.targets.filter((t) => t.role === "secondary").map((t) => t.group);
  return primary.join(", ") + (secondary.length ? ` · +${secondary.join(", +")}` : "");
}

/* ---------------------------------------------------------
   BASE DE EJERCICIOS (Fase 2 — precargada)
--------------------------------------------------------- */
const P = "primary", S = "secondary";
const t1 = (g) => [{ group: g, role: P }];
const t2 = (g1, g2) => [{ group: g1, role: P }, { group: g2, role: S }];
const t3 = (g1, g2, g3) => [{ group: g1, role: P }, { group: g2, role: S }, { group: g3, role: S }];

const DEFAULT_EXERCISE_CATALOG = [
  // Cuádriceps
  { id: "sentadilla", name: "Sentadilla", targets: t2("Cuádriceps", "Glúteos") },
  { id: "prensa-de-piernas", name: "Prensa de piernas", targets: t2("Cuádriceps", "Glúteos") },
  { id: "extension-de-cuadriceps", name: "Extensión de cuádriceps", targets: t1("Cuádriceps") },
  { id: "sentadilla-bulgara", name: "Sentadilla búlgara", targets: t2("Cuádriceps", "Glúteos") },
  // Isquiotibiales / Femoral
  { id: "peso-muerto-rumano", name: "Peso muerto rumano", targets: t3("Isquiotibiales/Femoral", "Glúteos", "Espalda Baja/Lumbares") },
  { id: "curl-femoral", name: "Curl femoral", targets: t1("Isquiotibiales/Femoral") },
  { id: "peso-muerto-piernas-rigidas", name: "Peso muerto piernas rígidas", targets: t3("Isquiotibiales/Femoral", "Glúteos", "Espalda Baja/Lumbares") },
  { id: "curl-nordico", name: "Curl nórdico", targets: t1("Isquiotibiales/Femoral") },
  // Glúteos
  { id: "hip-thrust", name: "Hip thrust", targets: t2("Glúteos", "Isquiotibiales/Femoral") },
  { id: "elevacion-de-cadera-a-una-pierna", name: "Elevación de cadera a una pierna", targets: t2("Glúteos", "Isquiotibiales/Femoral") },
  { id: "patada-de-gluteo-en-polea", name: "Patada de glúteo en polea", targets: t1("Glúteos") },
  { id: "puente-de-gluteo", name: "Puente de glúteo", targets: t1("Glúteos") },
  // Aductores / Abductores
  { id: "maquina-de-aductores", name: "Máquina de aductores", targets: t1("Aductores/Abductores") },
  { id: "maquina-de-abductores", name: "Máquina de abductores", targets: t1("Aductores/Abductores") },
  { id: "sentadilla-sumo", name: "Sentadilla sumo", targets: t3("Aductores/Abductores", "Cuádriceps", "Glúteos") },
  // Gemelos / Pantorrillas
  { id: "gemelos-de-pie", name: "Gemelos de pie", targets: t1("Gemelos/Pantorrillas") },
  { id: "gemelos-sentado", name: "Gemelos sentado", targets: t1("Gemelos/Pantorrillas") },
  { id: "elevacion-de-talones-en-prensa", name: "Elevación de talones en prensa", targets: t1("Gemelos/Pantorrillas") },
  // Dorsales
  { id: "dominadas", name: "Dominadas", targets: t3("Dorsales", "Espalda Alta/Trapecios", "Bíceps") },
  { id: "jalon-al-pecho", name: "Jalón al pecho", targets: t3("Dorsales", "Espalda Alta/Trapecios", "Bíceps") },
  { id: "remo-con-barra", name: "Remo con barra", targets: t3("Dorsales", "Espalda Alta/Trapecios", "Bíceps") },
  { id: "pullover", name: "Pullover", targets: t1("Dorsales") },
  // Espalda Alta / Trapecios
  { id: "encogimientos-shrugs", name: "Encogimientos (shrugs)", targets: t1("Espalda Alta/Trapecios") },
  { id: "remo-alto", name: "Remo alto", targets: t2("Espalda Alta/Trapecios", "Deltoides Lateral") },
  { id: "remo-pendlay", name: "Remo Pendlay", targets: t3("Espalda Alta/Trapecios", "Dorsales", "Bíceps") },
  // Espalda Baja / Lumbares
  { id: "peso-muerto-convencional", name: "Peso muerto convencional", targets: t3("Espalda Baja/Lumbares", "Isquiotibiales/Femoral", "Glúteos") },
  { id: "hiperextension-en-banco-romano", name: "Hiperextensión en banco romano", targets: t1("Espalda Baja/Lumbares") },
  { id: "superman", name: "Superman", targets: t1("Espalda Baja/Lumbares") },
  { id: "buenos-dias", name: "Buenos días", targets: t2("Espalda Baja/Lumbares", "Isquiotibiales/Femoral") },
  // Pecho
  { id: "press-de-banca", name: "Press de banca", targets: t3("Pecho", "Tríceps", "Deltoides Anterior") },
  { id: "press-inclinado", name: "Press inclinado", targets: t3("Pecho", "Deltoides Anterior", "Tríceps") },
  { id: "press-declinado", name: "Press declinado", targets: t2("Pecho", "Tríceps") },
  { id: "aperturas-con-mancuerna", name: "Aperturas con mancuerna", targets: t1("Pecho") },
  { id: "aperturas-en-maquina-pec-deck", name: "Aperturas en máquina (Pec Deck)", targets: t1("Pecho") },
  { id: "flexiones-push-ups", name: "Flexiones (push-ups)", targets: t2("Pecho", "Deltoides Anterior") },
  // Hombro (deltoide anterior, lateral y posterior)
  { id: "press-militar", name: "Press militar", targets: t3("Deltoides Anterior", "Deltoides Lateral", "Tríceps") },
  { id: "elevaciones-laterales", name: "Elevaciones laterales", targets: t1("Deltoides Lateral") },
  { id: "elevaciones-frontales", name: "Elevaciones frontales", targets: t1("Deltoides Anterior") },
  { id: "pajaros-deltoide-posterior", name: "Pájaros (deltoide posterior)", targets: t1("Deltoides Posterior") },
  { id: "pec-deck-inverso-deltoide-posterior-en-maquina", name: "Pec Deck Inverso (deltoide posterior en máquina)", targets: t1("Deltoides Posterior") },
  { id: "face-pull", name: "Face pull", targets: t2("Deltoides Posterior", "Espalda Alta/Trapecios") },
  { id: "remo-abierto-codos-afuera", name: "Remo abierto (codos afuera)", targets: t2("Espalda Alta/Trapecios", "Deltoides Posterior") },
  // Bíceps
  { id: "curl-de-biceps-con-barra", name: "Curl de bíceps con barra", targets: t1("Bíceps") },
  { id: "curl-martillo", name: "Curl martillo", targets: t1("Bíceps") },
  { id: "curl-concentrado", name: "Curl concentrado", targets: t1("Bíceps") },
  { id: "curl-inclinado-con-mancuerna", name: "Curl inclinado con mancuerna", targets: t1("Bíceps") },
  // Tríceps
  { id: "extension-de-triceps-en-polea", name: "Extensión de tríceps en polea", targets: t1("Tríceps") },
  { id: "press-frances", name: "Press francés", targets: t1("Tríceps") },
  { id: "fondos-en-banco", name: "Fondos en banco", targets: t2("Tríceps", "Pecho") },
  { id: "patada-de-triceps", name: "Patada de tríceps", targets: t1("Tríceps") },
  // Abdomen
  { id: "plancha", name: "Plancha", targets: t1("Abdomen") },
  { id: "abdominales", name: "Abdominales", targets: t1("Abdomen") },
  { id: "elevacion-de-piernas-colgado", name: "Elevación de piernas colgado", targets: t1("Abdomen") },
  { id: "rueda-abdominal", name: "Rueda abdominal", targets: t1("Abdomen") },
].map((e) => ({ isCustom: false, ...e }));

/**
 * Migración única: hasta ahora el id de cada ejercicio precargado se generaba por su posición en el
 * arreglo (`ex1`, `ex2`...), así que insertar uno nuevo en medio corría los ids de todos los siguientes
 * y desconectaba los ejercicios que un usuario ya tenía guardados en sus días. Los ids ahora son fijos
 * (por nombre) y ya no cambian nunca más. Esta tabla traduce, por posición, los ids viejos a los nuevos
 * para no perder lo que ya estaba registrado.
 */
const OLD_EXERCISE_ID_MIGRATION = Object.fromEntries(DEFAULT_EXERCISE_CATALOG.map((e, i) => [`ex${i + 1}`, e.id]));

const MUSCLE_GROUPS = [
  "Cuádriceps", "Isquiotibiales/Femoral", "Glúteos", "Aductores/Abductores", "Gemelos/Pantorrillas",
  "Dorsales", "Espalda Alta/Trapecios", "Espalda Baja/Lumbares",
  "Pecho", "Deltoides Anterior", "Deltoides Lateral", "Deltoides Posterior", "Bíceps", "Tríceps", "Abdomen",
];

/** Filtro rápido de ejercicios: categorías amplias -> subgrupos musculares reales que agrupan. */
const MUSCLE_FILTER_GROUPS = {
  "Pecho": ["Pecho"],
  "Espalda": ["Dorsales", "Espalda Alta/Trapecios", "Espalda Baja/Lumbares"],
  "Pierna": ["Cuádriceps", "Isquiotibiales/Femoral", "Glúteos", "Aductores/Abductores", "Gemelos/Pantorrillas"],
  "Hombro": ["Deltoides Anterior", "Deltoides Lateral", "Deltoides Posterior"],
  "Brazo": ["Bíceps", "Tríceps"],
  "Core": ["Abdomen"],
};

/* ---- Medidas corporales: campo, etiqueta y frecuencia recomendada (días) ---- */
const MEASUREMENT_FIELDS = [
  { key: "pecho", label: "Pecho", freqDays: 14 },
  { key: "cintura", label: "Cintura (ombligo)", freqDays: 14 },
  { key: "hombros", label: "Hombros", freqDays: 24 },
  { key: "cadera", label: "Cadera/Glúteos", freqDays: 24 },
  { key: "bicepsIzq", label: "Bíceps Izq.", freqDays: 24 },
  { key: "bicepsDer", label: "Bíceps Der.", freqDays: 24 },
  { key: "musloIzq", label: "Muslo Izq.", freqDays: 24 },
  { key: "musloDer", label: "Muslo Der.", freqDays: 24 },
  { key: "pantorrillas", label: "Pantorrillas", freqDays: 24 },
];
function daysSince(dateStr) {
  return Math.floor((Date.now() - new Date(`${dateStr}T00:00:00`).getTime()) / 86400000);
}
function dateDiffDays(fromDate, toDate) {
  return Math.round((new Date(`${toDate}T00:00:00`) - new Date(`${fromDate}T00:00:00`)) / 86400000);
}
/** Ventana de edición retroactiva de misiones: hoy y hasta 7 días atrás. */
const EDIT_WINDOW_DAYS = 7;
function isEditableDate(dateStr) {
  const today = todayISO();
  return dateStr <= today && dateStr >= addDaysToDate(today, -EDIT_WINDOW_DAYS);
}

/* ---- Frecuencia de control elegida por el usuario para "próxima medición" ---- */
const FREQ_OPTIONS = [
  { value: "1s", label: "1 semana", days: 7 },
  { value: "2s", label: "2 semanas", days: 14 },
  { value: "3s", label: "3 semanas", days: 21 },
  { value: "1m", label: "1 mes", days: 30 },
];
function calcNextMeasurementDate(lastDate, freqValue) {
  if (!lastDate) return null;
  const freqDays = FREQ_OPTIONS.find((f) => f.value === freqValue)?.days ?? 14;
  return addDaysToDate(lastDate, freqDays);
}

/* ---- Guía visual de puntos de medición ---- */
const GUIDE_POINTS = [
  { key: "hombros", label: "Hombros", view: "front", instruction: "Rodea la parte más ancha, pasando por encima de ambos deltoides.", markers: [{ x1: 30, y1: 50, x2: 130, y2: 50 }] },
  { key: "pecho", label: "Pecho", view: "front", instruction: "Cinta horizontal a la altura de los pezones, respiración normal.", markers: [{ x1: 55, y1: 70, x2: 105, y2: 70 }] },
  { key: "biceps", label: "Bíceps", view: "front", instruction: "Brazo flexionado a 90°, en el punto más ancho contraído.", markers: [{ cx: 26, cy: 95 }, { cx: 134, cy: 95 }] },
  { key: "cintura", label: "Cintura", view: "front", instruction: "A la altura del ombligo, postura relajada, sin contraer.", markers: [{ x1: 52, y1: 120, x2: 108, y2: 120 }] },
  { key: "cadera", label: "Cadera/Glúteos", view: "back", instruction: "En el punto más ancho de los glúteos, pies juntos.", markers: [{ x1: 55, y1: 178, x2: 105, y2: 178 }] },
  { key: "muslos", label: "Muslos", view: "front", instruction: "10 cm arriba de la rótula, pierna relajada sin flexionar.", markers: [{ cx: 63, cy: 230 }, { cx: 97, cy: 230 }] },
  { key: "pantorrillas", label: "Pantorrillas", view: "back", instruction: "Parte más ancha, de pie con el peso distribuido parejo.", markers: [{ cx: 58, cy: 310 }, { cx: 102, cy: 310 }] },
];
const FIELD_TO_GUIDE = {
  hombros: "hombros", pecho: "pecho", cintura: "cintura", cadera: "cadera",
  bicepsIzq: "biceps", bicepsDer: "biceps", musloIzq: "muslos", musloDer: "muslos", pantorrillas: "pantorrillas",
};

const backBtnStyle = { background: "var(--panel2)", border: "none", borderRadius: "50%", width: 40, height: 40, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", flexShrink: 0 };
const iconBtnStyle = { background: "var(--panel2)", border: "none", borderRadius: "50%", width: 32, height: 32, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", color: "var(--text-dim)" };
const dashedButtonStyle = { width: "100%", padding: "12px", borderRadius: 100, border: "1px dashed var(--border)", background: "transparent", color: "var(--accent)", fontWeight: 600, fontSize: 13, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 6 };
const primaryButtonStyle = { width: "100%", padding: "14px", borderRadius: 100, border: "none", background: "var(--accent)", color: "#0E1116", fontWeight: 600, fontSize: 14.5, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 6 };

/** Fecha de HOY en YYYY-MM-DD según la hora LOCAL del dispositivo (no UTC). */
const todayISO = () => {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
};

/* ---------------------------------------------------------
   CÁLCULOS
--------------------------------------------------------- */
function calcBMR({ sex, age, weight, height }) {
  const base = 10 * weight + 6.25 * height - 5 * age;
  return sex === "M" ? base + 5 : base - 161;
}

const KCAL_PER_STEP_PER_KG = 0.04 / 70;
const KCAL_PER_KG_PER_SESSION = 4.3;

function calcStepsCalories(weight, steps) {
  return steps * weight * KCAL_PER_STEP_PER_KG;
}
function calcTrainingCalories(weight, gymDays) {
  return (Math.min(gymDays, 7) * (weight * KCAL_PER_KG_PER_SESSION)) / 7;
}
function calcTargetCalories(tdee, goal, deficitAmount, surplusAmount) {
  if (goal === "deficit") return tdee - deficitAmount;
  if (goal === "volumen") return tdee + surplusAmount;
  return tdee;
}

const GENERAL_ACTIVITY_LEVELS = [
  { value: "sedentario", label: "Sedentario", mult: 1.2, example: "Trabajo de oficina, casi no caminas ni haces ejercicio en la semana." },
  { value: "ligero", label: "Ligeramente activo", mult: 1.375, example: "Ejercicio ligero 1-3 días a la semana, o trabajo de pie parte del día." },
  { value: "moderado", label: "Moderadamente activo", mult: 1.55, example: "Ejercicio moderado 3-5 días a la semana, o caminas bastante en tu trabajo." },
  { value: "activo", label: "Muy activo", mult: 1.725, example: "Ejercicio intenso 6-7 días a la semana, o trabajo físico demandante." },
  { value: "hiperactivo", label: "Hiperactivo", mult: 1.9, example: "Entrenas 2 veces al día, o tu trabajo es físico pesado y además entrenas." },
];

const GOAL_META = {
  deficit: { label: "Déficit", sub: "-20%", color: "var(--carbs)" },
  mantenimiento: { label: "Mantenimiento", sub: "±0%", color: "var(--accent2)" },
  volumen: { label: "Volumen", sub: "+12%", color: "var(--accent)" },
};

const DEFICIT_OPTIONS = [
  { value: 200, label: "-200 kcal", sub: "Conservador", color: "var(--accent2)", advice: "Pérdida lenta y sostenible. La opción más fácil de mantener a largo plazo y la que menos músculo arriesga." },
  { value: 300, label: "-300 kcal", sub: "Moderado", color: "var(--accent2)", advice: "Buen equilibrio entre velocidad de pérdida y calidad de vida. Es el punto de partida recomendado para la mayoría." },
  { value: 400, label: "-400 kcal", sub: "Moderado-alto", color: "var(--accent)", advice: "Resultados algo más rápidos, pero ya exige más disciplina y buen descanso para no sentirte agotado en el gym." },
  { value: 500, label: "-500 kcal", sub: "Agresivo", color: "var(--fat)", advice: "Advertencia: ritmo de ~0.5 kg/semana. Vigila tu fuerza y energía; si bajan mucho, es señal de que es demasiado." },
  { value: 600, label: "-600 kcal", sub: "Muy agresivo", color: "var(--danger)", advice: "Advertencia: alto riesgo de perder músculo y rendimiento. Solo recomendable por periodos cortos y con proteína alta." },
];

const SURPLUS_OPTIONS = [
  { value: 200, label: "+200 kcal", sub: "Conservador", color: "var(--accent2)", advice: "Ganancia magra con mínima grasa acumulada. La opción más lenta pero más limpia a largo plazo." },
  { value: 300, label: "+300 kcal", sub: "Moderado", color: "var(--accent2)", advice: "Buen balance entre ganancia de músculo y grasa para la mayoría de las personas." },
  { value: 400, label: "+400 kcal", sub: "Moderado-alto", color: "var(--fat)", advice: "Más energía disponible para entrenar duro, a cambio de acumular algo más de grasa." },
  { value: 500, label: "+500 kcal", sub: "Agresivo", color: "var(--danger)", advice: "Advertencia: ganancia rápida, pero buena parte será grasa. Útil solo en bloques cortos y planificados." },
];

/* ---- guías educativas para proteína y grasa ---- */
function proteinGuidance(goal, gymDays) {
  const trains = gymDays >= 3;
  let base = trains
    ? "Como entrenas con regularidad, 1.8–2.2 g/kg de tu peso es el rango que mejor sostiene el mantenimiento o crecimiento muscular."
    : "Entrenando menos días, con 1.4–1.8 g/kg normalmente cubres tus necesidades sin excederte.";
  let extra = "";
  if (goal === "deficit") extra = " En déficit conviene irte al extremo alto del rango: es lo que más te ayuda a proteger el músculo mientras pierdes grasa.";
  if (goal === "volumen") extra = " En volumen puedes quedarte en la parte media-baja del rango, porque el excedente calórico ya favorece la ganancia muscular.";
  return base + extra;
}
function fatGuidance(goal) {
  let base = "Muy poca grasa (menos de ~20%) puede afectar la producción hormonal y la absorción de vitaminas A, D, E y K. Demasiada grasa deja poco espacio para carbohidratos, que son el combustible principal en el gym.";
  let extra = " Para alguien que entrena, 25–30% suele ser el punto medio: cuida las hormonas y deja carbohidratos suficientes para rendir.";
  if (goal === "deficit") extra = " En déficit, moverte al extremo bajo (20–25%) te da más margen de carbohidratos y saciedad mientras comes menos calorías en total.";
  return base + extra;
}

/* ---------------------------------------------------------
   ANILLO DE PROGRESO (estilo Google Health)
--------------------------------------------------------- */
function ProgressRing({ pct, size = 200, stroke = 26, color = "var(--accent)", children }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    const t = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(t);
  }, []);
  const r = 100 - stroke / 2 - 2;
  const C = 2 * Math.PI * r;
  const shown = mounted ? Math.min(Math.max(pct, 0), 100) : 0;
  return (
    <div style={{ position: "relative", width: "100%", maxWidth: size, aspectRatio: "1", margin: "0 auto" }}>
      <svg viewBox="0 0 200 200" style={{ width: "100%", height: "100%", display: "block", transform: "rotate(-90deg)" }}>
        <circle cx="100" cy="100" r={r} fill="none" stroke="var(--track)" strokeWidth={stroke} />
        <circle
          cx="100" cy="100" r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={`${(shown / 100) * C} ${C}`}
          style={{ opacity: shown > 0 ? 1 : 0, transition: "stroke-dasharray .9s cubic-bezier(.2,0,0,1), opacity .2s ease" }}
        />
      </svg>
      <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center", padding: stroke * 1.4 }}>
        {children}
      </div>
    </div>
  );
}

function ringColor(pct) {
  if (pct >= 110) return "var(--danger)";
  if (pct >= 100) return "var(--success)";
  return "var(--accent)";
}

/** Tarjetas tonales de la pantalla "Hoy" (verde / gris / morado, como Pasos · Recuperación · Sueño). */
const TILE_TONES = {
  green: { bg: "#00513F", fg: "#8CF2D3", sub: "#A8E9D4", icon: "#003A2D" },
  grey: { bg: "#34363A", fg: "#E3E3E3", sub: "#C4C7C5", icon: "#1F2023" },
  purple: { bg: "#5B2F93", fg: "#F2E1FF", sub: "#E6CCFF", icon: "#3C1A6A" },
};
function StatTile({ tone, icon: Icon, label, value, onClick }) {
  const t = TILE_TONES[tone];
  return (
    <button
      onClick={onClick}
      style={{ display: "flex", alignItems: "center", gap: 12, width: "100%", padding: "10px 12px", borderRadius: 24, border: "none", background: t.bg, color: t.fg, cursor: onClick ? "pointer" : "default", textAlign: "left" }}
    >
      <div style={{ width: 44, height: 44, borderRadius: 16, background: t.icon, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
        <Icon size={22} color={t.fg} />
      </div>
      <div style={{ minWidth: 0 }}>
        <div style={{ fontSize: 15, fontWeight: 600, lineHeight: 1.2 }}>{label}</div>
        <div style={{ fontSize: 13, color: t.sub, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{value}</div>
      </div>
    </button>
  );
}

function PillButton({ icon: Icon, children, onClick, full }) {
  return (
    <button
      onClick={onClick}
      style={{ flex: full ? "none" : 1, width: full ? "100%" : undefined, height: 54, borderRadius: 100, border: "none", background: "var(--accent-container)", color: "var(--on-accent-container)", fontSize: 16, fontWeight: 500, display: "flex", alignItems: "center", justifyContent: "center", gap: 10, cursor: "pointer" }}
    >
      <Icon size={22} /> {children}
    </button>
  );
}

/* ---------------------------------------------------------
   GAUGE — medidor tipo tanque de gasolina
--------------------------------------------------------- */
function CalorieGauge({ consumed, target }) {
  const pct = target > 0 ? (consumed / target) * 100 : 0;
  const color = ringColor(pct);
  return (
    <ProgressRing pct={pct} size={250} color={color}>
      <div style={{ fontSize: 46, fontWeight: 500, lineHeight: 1, color: "var(--text)" }}>{round(consumed)}</div>
      <div style={{ fontSize: 13, color: "var(--text-dim)", marginTop: 6 }}>de {round(target)} kcal</div>
      <div style={{ fontSize: 13, fontWeight: 600, marginTop: 8, color: pct > 105 ? "var(--danger)" : color }}>
        {pct > 105 ? `Excedido +${round(consumed - target)} kcal` : `Restan ${round(Math.max(target - consumed, 0))} kcal`}
      </div>
    </ProgressRing>
  );
}

/* ---------------------------------------------------------
   GRÁFICA GENÉRICA — usada para peso y cada medida corporal
--------------------------------------------------------- */
function SimpleTrendChart({ points, unit, gid }) {
  const sorted = [...points].sort((a, b) => a.date.localeCompare(b.date));
  if (sorted.length < 2) {
    return <div style={{ fontSize: 11.5, color: "var(--text-dim)", padding: "10px 0" }}>Registra al menos 2 fechas para ver la tendencia.</div>;
  }
  const vals = sorted.map((p) => p.value);
  const min = Math.min(...vals), max = Math.max(...vals);
  const pad = (max - min) * 0.2 || 1;
  const yMin = min - pad, yMax = max + pad;
  const W = 300, H = 100, mX = 8, mY = 10;
  const pts = vals.map((v, i) => [
    mX + (i / (sorted.length - 1)) * (W - mX * 2),
    mY + (1 - (v - yMin) / (yMax - yMin)) * (H - mY * 2),
  ]);
  const path = pts.map((p, i) => `${i === 0 ? "M" : "L"}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", display: "block" }}>
        <defs>
          <filter id={gid} x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="2" result="b" />
            <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
        </defs>
        <path d={path} fill="none" stroke="var(--accent)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" filter={`url(#${gid})`} />
        {pts.map((p, i) => (
          <circle key={i} cx={p[0]} cy={p[1]} r={i === pts.length - 1 ? 4 : 2.5} fill={i === pts.length - 1 ? "var(--accent)" : "var(--accent2)"} />
        ))}
      </svg>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10.5, color: "var(--text-dim)", marginTop: 4 }}>
        <span>{formatDateEs(sorted[0].date)} · {round(vals[0], 1)}{unit}</span>
        <span>{formatDateEs(sorted[sorted.length - 1].date)} · {round(vals[vals.length - 1], 1)}{unit}</span>
      </div>
    </div>
  );
}
function WeightChart({ logs }) {
  const kgPoints = logs.map((w) => ({ date: w.date, value: w.unit === "lb" ? w.weight * 0.453592 : w.weight }));
  return <SimpleTrendChart points={kgPoints} unit="kg" gid="weightGlow" />;
}

/* ---------------------------------------------------------
   MAPA MUSCULAR — cuerpo frontal + espalda, series por grupo
   Estilo low-poly: cada zona es un polígono con una faceta de
   brillo (versión encogida del mismo polígono en blanco translúcido).
--------------------------------------------------------- */
const VOLUME_CAP = 12; // series efectivas/semana a partir de las cuales la zona queda al 100% de intensidad
const SECONDARY_SET_WEIGHT = 0.5; // una serie de un ejercicio donde el grupo es secundario cuenta como media serie efectiva

function muscleZoneColor(count) {
  const t = Math.min(count / VOLUME_CAP, 1);
  const base = [42, 43, 47];      // neutro (0 series)
  const active = [168, 199, 250]; // var(--accent)
  const rgb = base.map((b, i) => Math.round(b + (active[i] - b) * t));
  return `rgb(${rgb.join(",")})`;
}

/** Encoge un polígono hacia su centroide, para dibujar una faceta de brillo encima. */
function shrinkPoly(points, factor = 0.5) {
  const pts = points.trim().split(" ").map((p) => p.split(",").map(Number));
  const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length;
  const cy = pts.reduce((s, p) => s + p[1], 0) / pts.length;
  return pts.map(([x, y]) => `${(cx + (x - cx) * factor).toFixed(1)},${(cy + (y - cy) * factor).toFixed(1)}`).join(" ");
}

// parts: cada una es { d, lx, ly } — d = polígono low-poly de la zona, lx/ly = badge de conteo.
// Un grupo con 2 partes (izq/der) muestra el mismo conteo en ambas.
const zone = (group, parts) => ({ group, parts });
const mirror = (points) => points.trim().split(" ").map((p) => { const [x, y] = p.split(","); return `${(160 - Number(x)).toFixed(1)},${y}`; }).join(" ");

// El deltoide se divide en 2 mitades del mismo polígono original: la medial (cercana al cuello/torso)
// se usa como Anterior en la vista frontal y Posterior en la de espalda; la lateral (hacia el brazo)
// es el mismo grupo "Deltoides Lateral" en ambas vistas, ya que el haz lateral se ve desde los dos lados.
// El torso empieza en x=45. La forma que llega hasta x=42 está pegada al torso (lado interno/medial);
// la que llega hasta x=14 está lejos del torso, hacia el brazo (lado externo/lateral real).
const DELTOID_INNER_L = "26,39 34,38 42,52 36,66 29,65"; // cerca del torso -> Anterior (frente) / Posterior (espalda)
const DELTOID_OUTER_L = "18,42 26,39 29,65 22,64 14,54"; // lejos del torso, hacia el brazo -> Lateral (se ve en ambas vistas)
const ARM_BACK_L = "22,72 36,74 40,96 34,120 20,118 16,94";
const ARM_FRONT_L = "24,72 36,74 38,96 32,118 22,116 18,94";

const FRONT_ZONES = [
  zone("Deltoides Anterior", [{ d: DELTOID_INNER_L, lx: 48, ly: 58 }, { d: mirror(DELTOID_INNER_L), lx: 112, ly: 58 }]),
  zone("Deltoides Lateral", [{ d: DELTOID_OUTER_L, lx: 8, ly: 44 }, { d: mirror(DELTOID_OUTER_L), lx: 152, ly: 44 }]),
  zone("Pecho", [
    { d: "80,54 66,58 58,72 64,86 80,82", lx: 58, ly: 68 },
    { d: mirror("80,54 66,58 58,72 64,86 80,82"), lx: 102, ly: 68 },
  ]),
  zone("Bíceps", [{ d: ARM_FRONT_L, lx: 12, ly: 96 }, { d: mirror(ARM_FRONT_L), lx: 148, ly: 96 }]),
  zone("Abdomen", [{ d: "64,88 96,88 100,150 92,168 68,168 60,150", lx: 80, ly: 128 }]),
  zone("Cuádriceps", [
    { d: "50,198 76,198 74,255 68,300 56,300 52,255", lx: 63, ly: 250 },
    { d: mirror("50,198 76,198 74,255 68,300 56,300 52,255"), lx: 97, ly: 250 },
  ]),
  zone("Aductores/Abductores", [{ d: "74,205 86,205 84,270 76,270", lx: 80, ly: 236 }]),
];

const BACK_ZONES = [
  zone("Deltoides Posterior", [{ d: DELTOID_INNER_L, lx: 48, ly: 58 }, { d: mirror(DELTOID_INNER_L), lx: 112, ly: 58 }]),
  zone("Deltoides Lateral", [{ d: DELTOID_OUTER_L, lx: 8, ly: 44 }, { d: mirror(DELTOID_OUTER_L), lx: 152, ly: 44 }]),
  zone("Espalda Alta/Trapecios", [{ d: "80,40 100,46 92,80 68,80 60,46", lx: 80, ly: 52 }]),
  zone("Dorsales", [
    { d: "58,58 76,62 70,120 52,140 44,90", lx: 40, ly: 105 },
    { d: mirror("58,58 76,62 70,120 52,140 44,90"), lx: 120, ly: 105 },
  ]),
  zone("Tríceps", [{ d: ARM_BACK_L, lx: 12, ly: 96 }, { d: mirror(ARM_BACK_L), lx: 148, ly: 96 }]),
  zone("Espalda Baja/Lumbares", [{ d: "66,142 94,142 90,168 70,168", lx: 80, ly: 155 }]),
  zone("Glúteos", [
    { d: "54,172 78,170 80,200 66,212 50,200", lx: 62, ly: 190 },
    { d: mirror("54,172 78,170 80,200 66,212 50,200"), lx: 98, ly: 190 },
  ]),
  zone("Isquiotibiales/Femoral", [
    { d: "50,205 76,205 72,268 60,285 48,268", lx: 62, ly: 245 },
    { d: mirror("50,205 76,205 72,268 60,285 48,268"), lx: 98, ly: 245 },
  ]),
  zone("Gemelos/Pantorrillas", [
    { d: "52,290 70,290 66,330 56,330", lx: 61, ly: 310 },
    { d: mirror("52,290 70,290 66,330 56,330"), lx: 99, ly: 310 },
  ]),
];

// silueta neutra low-poly: cabeza, tronco con cintura, brazos y piernas con quiebre — decorativa, sin conteo
function BodySilhouette() {
  return (
    <g fill="#26272B" stroke="#3A3C41" strokeWidth="1.3">
      <polygon points="80,8 90,11 93,20 90,30 70,30 67,20 70,11" />
      <polygon points="74,30 86,30 84,41 76,41" />
      <polygon points="45,42 115,42 112,120 100,195 60,195 48,120" />
      <polygon points="20,45 42,45 40,95 36,150 14,150 18,95" />
      <polygon points="140,45 118,45 120,95 124,150 146,150 142,95" />
      <polygon points="12,148 24,148 22,168 14,168" />
      <polygon points="148,148 136,148 138,168 146,168" />
      <polygon points="52,195 78,195 76,270 74,340 50,340 52,270" />
      <polygon points="108,195 82,195 84,270 86,340 110,340 108,270" />
      <polygon points="44,338 60,338 58,356 44,354" />
      <polygon points="116,338 100,338 102,356 116,354" />
    </g>
  );
}

function ZonePoly({ d, fill, glow }) {
  return (
    <g filter={glow ? "url(#bodyGlow)" : undefined}>
      <polygon points={d} fill={fill} stroke="#5C5F65" strokeWidth="1" strokeLinejoin="round" />
      <polygon points={shrinkPoly(d, 0.5)} fill="#FFFFFF" opacity="0.07" />
    </g>
  );
}

function BodyFigure({ zones, offsetX, title }) {
  return (
    <g transform={`translate(${offsetX}, 0)`}>
      <BodySilhouette />
      {zones.map((z) => {
        const count = z.__count;
        const fill = muscleZoneColor(count);
        const glow = count >= 8;
        return z.parts.map((p, i) => (
          <g key={`${z.group}-${i}`}>
            <ZonePoly d={p.d} fill={fill} glow={glow} />
            <circle cx={p.lx} cy={p.ly} r="7.5" fill="#0E1116CC" stroke={fill} strokeWidth="1.2" />
            <text x={p.lx} y={p.ly + 2.7} textAnchor="middle" fontSize="7.5" fontFamily="var(--font)" fill="#C4C7C5" fontWeight="700">{round(count, 1)}</text>
          </g>
        ));
      })}
      <text x="80" y="372" textAnchor="middle" fontSize="11" fill="#9AA0A6" fontFamily="var(--font)" fontWeight="700" letterSpacing="1">{title}</text>
    </g>
  );
}

/** volumeMap: { [muscleGroup]: seriesEfectivas } */
function MuscleBodyMap({ volumeMap }) {
  const withCounts = (zones) => zones.map((z) => ({ ...z, __count: volumeMap[z.group] || 0 }));
  return (
    <svg viewBox="0 0 340 385" style={{ width: "100%", display: "block" }}>
      <defs>
        <filter id="bodyGlow" x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation="3" result="b" />
          <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
      </defs>
      <BodyFigure zones={withCounts(FRONT_ZONES)} offsetX={0} title="FRENTE" />
      <BodyFigure zones={withCounts(BACK_ZONES)} offsetX={180} title="ESPALDA" />
    </svg>
  );
}

/* ---------------------------------------------------------
   GUÍA VISUAL DE PUNTOS DE MEDICIÓN — frente + espalda
--------------------------------------------------------- */
function GuideMarker({ point, marker, active, onSelect }) {
  const color = active ? "var(--accent)" : "#6F7378";
  const props = { onClick: () => onSelect(point.key), style: { cursor: "pointer" } };
  if (marker.cx !== undefined) {
    return (
      <g {...props}>
        {active && <circle cx={marker.cx} cy={marker.cy} r="10" fill="none" stroke="var(--accent)" strokeWidth="1.5" opacity="0.5" />}
        <circle cx={marker.cx} cy={marker.cy} r="5" fill={color} stroke="#0E1116" strokeWidth="1.5" />
      </g>
    );
  }
  return (
    <g {...props}>
      <line x1={marker.x1} y1={marker.y1} x2={marker.x2} y2={marker.y2} stroke={color} strokeWidth={active ? 3 : 2} strokeDasharray={active ? "0" : "3,3"} strokeLinecap="round" />
      <circle cx={marker.x1} cy={marker.y1} r="3.5" fill={color} />
      <circle cx={marker.x2} cy={marker.y2} r="3.5" fill={color} />
    </g>
  );
}

function MeasurementGuideMap({ activeKey, onSelect }) {
  const front = GUIDE_POINTS.filter((p) => p.view === "front");
  const back = GUIDE_POINTS.filter((p) => p.view === "back");
  return (
    <svg viewBox="0 0 340 385" style={{ width: "100%", display: "block" }}>
      <g>
        <BodySilhouette />
        {front.map((p) => p.markers.map((m, i) => <GuideMarker key={`${p.key}-${i}`} point={p} marker={m} active={activeKey === p.key} onSelect={onSelect} />))}
        <text x="80" y="372" textAnchor="middle" fontSize="11" fill="#9AA0A6" fontFamily="var(--font)" fontWeight="700" letterSpacing="1">FRENTE</text>
      </g>
      <g transform="translate(180,0)">
        <BodySilhouette />
        {back.map((p) => p.markers.map((m, i) => <GuideMarker key={`${p.key}-${i}`} point={p} marker={m} active={activeKey === p.key} onSelect={onSelect} />))}
        <text x="80" y="372" textAnchor="middle" fontSize="11" fill="#9AA0A6" fontFamily="var(--font)" fontWeight="700" letterSpacing="1">ESPALDA</text>
      </g>
    </svg>
  );
}

function MacroBar({ icon: Icon, label, consumed, target, color }) {
  const pct = target > 0 ? Math.min((consumed / target) * 100, 100) : 0;
  return (
    <div style={{ marginBottom: 16 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 7 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 14, fontWeight: 500, color: "var(--text)" }}>
          <span style={{ width: 28, height: 28, borderRadius: 10, background: `color-mix(in srgb, ${color} 16%, transparent)`, display: "inline-flex", alignItems: "center", justifyContent: "center" }}>
            <Icon size={15} color={color} />
          </span>
          {label}
        </div>
        <div style={{ fontSize: 13.5, color: "var(--text)" }}>
          {round(consumed)} <span style={{ color: "var(--text-dim)" }}>/ {round(target)} g</span>
        </div>
      </div>
      <div style={{ height: 10, borderRadius: 6, background: "var(--track)", overflow: "hidden" }}>
        <div style={{ width: `${pct}%`, height: "100%", background: color, borderRadius: 6, transition: "width .6s cubic-bezier(.2,0,0,1)" }} />
      </div>
    </div>
  );
}

/* ---------------------------------------------------------
   ÍCONO / FOTO DE ALIMENTO
--------------------------------------------------------- */
/** Ícono y color vectorial estándar por categoría de macro — se usa en toda la app (listas, resúmenes, alimentos). */
const MACRO_ICON = { proteina: Beef, carbohidrato: Wheat, grasa: Droplet };
const MACRO_ICON_COLOR = { proteina: "var(--protein)", carbohidrato: "var(--carbs)", grasa: "var(--fat)" };
function CategoryIcon({ category, size = 18 }) {
  const Icon = MACRO_ICON[category] || Beef;
  return <Icon size={size} color={MACRO_ICON_COLOR[category] || "var(--text-dim)"} />;
}

function FoodIcon({ food, size = 36 }) {
  if (food.image) {
    return <img src={food.image} alt={food.name} style={{ width: size, height: size, borderRadius: "50%", objectFit: "cover", border: "1px solid var(--border)", flexShrink: 0 }} />;
  }
  const category = foodCategory(food);
  return (
    <div style={{ width: size, height: size, borderRadius: "50%", background: `color-mix(in srgb, ${MACRO_ICON_COLOR[category]} 10%, transparent)`, border: `1px solid color-mix(in srgb, ${MACRO_ICON_COLOR[category]} 33%, transparent)`, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
      <CategoryIcon category={category} size={size * 0.5} />
    </div>
  );
}

/* ---------------------------------------------------------
   SWIPE — deslizar derecha: editar cantidad · izquierda: eliminar
--------------------------------------------------------- */
const SWIPE_THRESHOLD = 55;
const SWIPE_MAX = 90;

function SwipeableItem({ children, onSwipeRight, onSwipeLeft }) {
  const [dragX, setDragX] = useState(0);
  const dragging = useRef(false);
  const startX = useRef(0);

  const getX = (e) => e.touches?.[0]?.clientX ?? e.clientX;

  function onStart(e) {
    dragging.current = true;
    startX.current = getX(e);
  }
  function onMove(e) {
    if (!dragging.current) return;
    const delta = getX(e) - startX.current;
    setDragX(Math.max(-SWIPE_MAX, Math.min(SWIPE_MAX, delta)));
  }
  function onEnd() {
    if (!dragging.current) return;
    dragging.current = false;
    if (dragX > SWIPE_THRESHOLD) onSwipeRight?.();
    else if (dragX < -SWIPE_THRESHOLD) onSwipeLeft?.();
    setDragX(0);
  }

  return (
    <div style={{ position: "relative", overflow: "hidden", borderRadius: 18 }}>
      <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 14px", fontSize: 11, fontWeight: 600 }}>
        <span style={{ color: "var(--accent2)", opacity: Math.min(dragX / SWIPE_THRESHOLD, 1) }}>✎ Editar cantidad</span>
        <span style={{ color: "var(--danger)", opacity: Math.min(-dragX / SWIPE_THRESHOLD, 1) }}>Eliminar 🗑</span>
      </div>
      <div
        onPointerDown={onStart}
        onPointerMove={onMove}
        onPointerUp={onEnd}
        onPointerLeave={onEnd}
        style={{
          transform: `translateX(${dragX}px)`,
          transition: dragging.current ? "none" : "transform .2s ease",
          background: "var(--panel)",
          touchAction: "pan-y",
        }}
      >
        {children}
      </div>
    </div>
  );
}

/* ---------------------------------------------------------
   UI COMPARTIDA
--------------------------------------------------------- */
function Panel({ children, style }) {
  return <div style={{ background: "var(--panel)", borderRadius: 28, padding: 18, ...style }}>{children}</div>;
}
function Field({ label, children }) {
  return (
    <label style={{ display: "block", marginBottom: 14 }}>
      <div style={{ fontSize: 12.5, fontWeight: 500, color: "var(--text-dim)", marginBottom: 6, marginLeft: 4 }}>{label}</div>
      {children}
    </label>
  );
}
function TipBox({ children }) {
  return (
    <div style={{ display: "flex", gap: 8, marginTop: 6, padding: "9px 10px", background: "var(--panel2)", border: "1px solid var(--border)", borderRadius: 18 }}>
      <Lightbulb size={14} color="var(--accent)" style={{ flexShrink: 0, marginTop: 1 }} />
      <div style={{ fontSize: 11.5, color: "var(--text-dim)", lineHeight: 1.5 }}>{children}</div>
    </div>
  );
}

const inputStyle = {
  width: "100%", background: "var(--field)", border: "1px solid transparent", borderRadius: 16,
  padding: "11px 14px", color: "var(--text)", fontFamily: "var(--font)",
  fontSize: 14, outline: "none", boxSizing: "border-box",
};
const selectStyle = { ...inputStyle, fontFamily: "var(--font)" };

function ToggleGroup({ options, value, onChange }) {
  return (
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            onClick={() => onChange(opt.value)}
            style={{
              flex: "1 1 auto", minWidth: 90, padding: "10px 12px", borderRadius: 18,
              border: `1px solid ${active ? opt.color || "var(--accent)" : "var(--border)"}`,
              background: active ? `color-mix(in srgb, ${opt.color || "var(--accent)"} 10%, transparent)` : "var(--field)",
              color: active ? opt.color || "var(--accent)" : "var(--text-dim)",
              fontWeight: active ? 600 : 500, fontSize: 13, cursor: "pointer", transition: "all .15s ease",
            }}
          >
            <div>{opt.label}</div>
            {opt.sub && <div style={{ fontSize: 10.5, opacity: 0.8, marginTop: 2 }}>{opt.sub}</div>}
          </button>
        );
      })}
    </div>
  );
}

/** Altura del teclado virtual en vivo, vía visualViewport (0 si no hay teclado o no hay soporte). */
function useKeyboardInset() {
  const [inset, setInset] = useState(0);
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const onResize = () => setInset(Math.max(0, window.innerHeight - vv.height - vv.offsetTop));
    onResize();
    vv.addEventListener("resize", onResize);
    vv.addEventListener("scroll", onResize);
    return () => { vv.removeEventListener("resize", onResize); vv.removeEventListener("scroll", onResize); };
  }, []);
  return inset;
}

function ModalShell({ title, onClose, children, wide }) {
  const keyboardInset = useKeyboardInset();

  /** Al enfocar cualquier input/select/textarea del modal, lo centra sobre el teclado. */
  function handleFocus(e) {
    const el = e.target;
    if (!["INPUT", "SELECT", "TEXTAREA"].includes(el.tagName)) return;
    setTimeout(() => el.scrollIntoView({ block: "center", behavior: "smooth" }), 300);
  }

  return (
    <div onClick={onClose} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", display: "flex", alignItems: "flex-end", justifyContent: "center", zIndex: 50 }}>
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          background: "var(--panel)", borderRadius: "28px 28px 0 0",
          width: "100%", maxWidth: wide ? 520 : 460,
          maxHeight: keyboardInset > 0 ? `calc(88vh - ${keyboardInset}px)` : "88vh",
          display: "flex", flexDirection: "column",
          transform: `translateY(-${keyboardInset}px)`,
          transition: "transform .2s ease, max-height .2s ease",
          paddingBottom: "env(safe-area-inset-bottom)",
        }}
      >
        <div style={{ width: 32, height: 4, borderRadius: 2, background: "var(--track)", margin: "10px auto 0", flexShrink: 0 }} />
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 20px 12px", flexShrink: 0 }}>
          <div style={{ fontWeight: 500, fontSize: 20 }}>{title}</div>
          <button onClick={onClose} style={{ background: "var(--panel2)", border: "none", borderRadius: "50%", width: 36, height: 36, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", flexShrink: 0 }}>
            <X size={18} color="var(--text-dim)" />
          </button>
        </div>
        <div onFocus={handleFocus} style={{ padding: "4px 20px 20px", overflowY: "auto", WebkitOverflowScrolling: "touch" }}>{children}</div>
      </div>
    </div>
  );
}

/** Diálogo genérico "¿Estás seguro?" — usado por todas las acciones de eliminación de la app. */
function ConfirmDialog({ message, onCancel, onConfirm, title = "Confirmar eliminación", confirmLabel = "Confirmar", tone = "danger" }) {
  const danger = tone === "danger";
  return (
    <div onClick={onCancel} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 80, padding: 24 }}>
      <div onClick={(e) => e.stopPropagation()} style={{ background: "#2B2C30", borderRadius: 28, padding: 24, width: "100%", maxWidth: 340 }}>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 10, marginBottom: 12 }}>
          {danger ? <AlertTriangle size={26} color="var(--danger)" /> : <Copy size={26} color="var(--accent)" />}
          <div style={{ fontWeight: 500, fontSize: 21, textAlign: "center" }}>{title}</div>
        </div>
        <div style={{ fontSize: 14, color: "var(--text-dim)", marginBottom: 22, lineHeight: 1.5, textAlign: "center" }}>{message}</div>
        <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
          <button onClick={onCancel} style={{ padding: "11px 20px", borderRadius: 100, border: "none", background: "transparent", color: "var(--accent)", fontWeight: 600, fontSize: 14, cursor: "pointer" }}>Cancelar</button>
          <button onClick={onConfirm} style={{ padding: "11px 22px", borderRadius: 100, border: "none", background: danger ? "var(--danger)" : "var(--accent)", color: "#0E1116", fontWeight: 600, fontSize: 14, cursor: "pointer" }}>{confirmLabel}</button>
        </div>
      </div>
    </div>
  );
}

/** Cronómetro de descanso flotante y compacto — inicio/pausa/reinicio + accesos +30s / +1m. */
const timerBtnStyle = { flex: 1, padding: "7px 0", borderRadius: 18, border: "1px solid var(--border)", background: "var(--panel2)", color: "var(--text)", fontSize: 11.5, fontWeight: 600, cursor: "pointer" };

function RestTimer() {
  const [seconds, setSeconds] = useState(90);
  const [running, setRunning] = useState(false);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    if (!running || seconds <= 0) return;
    const t = setInterval(() => setSeconds((s) => Math.max(s - 1, 0)), 1000);
    return () => clearInterval(t);
  }, [running, seconds]);

  useEffect(() => {
    if (running && seconds === 0) {
      setRunning(false);
      if (navigator.vibrate) navigator.vibrate(200);
    }
  }, [seconds, running]);

  const mm = String(Math.floor(seconds / 60)).padStart(2, "0");
  const ss = String(seconds % 60).padStart(2, "0");

  return (
    <div style={{ position: "fixed", bottom: 84, right: 18, zIndex: 45 }}>
      {expanded && (
        <div style={{ background: "var(--panel)", border: "1px solid var(--border)", borderRadius: 24, padding: 12, marginBottom: 10, boxShadow: "0 8px 24px rgba(0,0,0,0.45)", width: 172 }}>
          <div style={{ textAlign: "center", fontFamily: "var(--font)", fontSize: 28, fontWeight: 600, color: seconds === 0 ? "var(--danger)" : "var(--text)", marginBottom: 10 }}>{mm}:{ss}</div>
          <div style={{ display: "flex", gap: 6, marginBottom: 6 }}>
            <button onClick={() => setSeconds((s) => s + 30)} style={timerBtnStyle}>+30s</button>
            <button onClick={() => setSeconds((s) => s + 60)} style={timerBtnStyle}>+1m</button>
          </div>
          <div style={{ display: "flex", gap: 6 }}>
            <button onClick={() => setRunning((r) => !r)} style={{ ...timerBtnStyle, flex: 2, background: "var(--accent)", color: "#0E1116", border: "none" }}>{running ? "Pausar" : "Iniciar"}</button>
            <button onClick={() => { setRunning(false); setSeconds(90); }} style={timerBtnStyle}><RotateCcw size={13} /></button>
          </div>
        </div>
      )}
      <button
        onClick={() => setExpanded((e) => !e)}
        style={{ width: 56, height: 56, borderRadius: 18, border: "none", background: running ? "var(--accent)" : "var(--accent-container)", boxShadow: "0 6px 18px rgba(0,0,0,0.45)", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", color: running ? "#0E1116" : "var(--on-accent-container)", marginLeft: "auto" }}
        title="Cronómetro de descanso"
      >
        {expanded ? <X size={20} /> : <TimerIcon size={20} />}
      </button>
    </div>
  );
}

/** Barra de navegación inferior fija — traslúcida (glassmorphism), 4 accesos siempre disponibles. */
const BOTTOM_NAV_ITEMS = [
  { key: "inicio", label: "Inicio", icon: Home },
  { key: "nutricion", label: "Nutrición", icon: UtensilsCrossed },
  { key: "entrenamiento", label: "Entreno", icon: Dumbbell },
  { key: "progreso", label: "Progreso", icon: Ruler },
];
function BottomBar({ active, onNavigate }) {
  return (
    <div
      style={{
        position: "fixed", bottom: 0, left: 0, right: 0, zIndex: 40,
        background: "var(--navbg)",
        paddingBottom: "env(safe-area-inset-bottom)",
        display: "flex", justifyContent: "space-around", alignItems: "center",
      }}
    >
      {BOTTOM_NAV_ITEMS.map(({ key, label, icon: Icon }) => {
        const isActive = active === key;
        return (
          <button
            key={key}
            onClick={() => onNavigate(key)}
            style={{
              flex: 1, background: "none", border: "none", cursor: "pointer",
              display: "flex", flexDirection: "column", alignItems: "center", gap: 4,
              padding: "10px 4px 12px", color: isActive ? "var(--text)" : "var(--text-dim)",
            }}
          >
            <span style={{ width: 64, height: 32, borderRadius: 16, display: "flex", alignItems: "center", justifyContent: "center", background: isActive ? "var(--accent-container)" : "transparent", color: isActive ? "var(--on-accent-container)" : "var(--text-dim)", transition: "background .25s cubic-bezier(.2,0,0,1)" }}>
              <Icon size={23} strokeWidth={isActive ? 2.3 : 2} />
            </span>
            <span style={{ fontSize: 12, fontWeight: isActive ? 600 : 500 }}>{label}</span>
          </button>
        );
      })}
    </div>
  );
}


const CAL_LEVEL_STYLE = {
  excelente: { background: "var(--success)", color: "#0E1116" },
  parcial: { background: "var(--fat)", color: "#0E1116" },
  ninguna: { background: "color-mix(in srgb, var(--danger) 20%, transparent)", color: "var(--danger)" },
};

function ConsistencyCalendar({ getDayStatus, onSelectDate }) {
  const [viewDate, setViewDate] = useState(() => new Date());
  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();
  const startWeekday = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const todayStr = todayISO();
  const monthLabel = viewDate.toLocaleDateString("es-MX", { month: "long", year: "numeric" });

  const cells = [...Array(startWeekday).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => i + 1)];

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
        <button onClick={() => setViewDate(new Date(year, month - 1, 1))} style={iconBtnStyle}><ChevronLeft size={14} /></button>
        <div style={{ fontSize: 12.5, fontWeight: 600, textTransform: "capitalize" }}>{monthLabel}</div>
        <button onClick={() => setViewDate(new Date(year, month + 1, 1))} style={iconBtnStyle}><ChevronRight size={14} /></button>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 4, marginBottom: 4 }}>
        {["D", "L", "M", "M", "J", "V", "S"].map((d, i) => <div key={i} style={{ textAlign: "center", fontSize: 9, color: "var(--text-dim)" }}>{d}</div>)}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 4 }}>
        {cells.map((d, i) => {
          if (!d) return <div key={i} />;
          const dateStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
          const status = dateStr <= todayStr ? getDayStatus(dateStr) : null;
          const style = status ? CAL_LEVEL_STYLE[status.level] : { background: "var(--panel2)", color: "var(--text-dim)" };
          const editable = isEditableDate(dateStr);
          return (
            <div
              key={i}
              onClick={editable ? () => onSelectDate(dateStr) : undefined}
              title={editable ? "Toca para editar tus misiones" : status ? `${status.met}/3 misiones` : "Sin datos"}
              style={{
                aspectRatio: "1", borderRadius: 18, display: "flex", alignItems: "center", justifyContent: "center",
                fontSize: 10.5, fontFamily: "var(--font)", fontWeight: 600,
                border: dateStr === todayStr ? "1.5px solid var(--accent)" : editable ? "1px dashed var(--accent2)" : "1px solid var(--border)",
                cursor: editable ? "pointer" : "default",
                ...style,
              }}
            >
              {d}
            </div>
          );
        })}
      </div>
      <div style={{ display: "flex", gap: 12, marginTop: 10, fontSize: 10, color: "var(--text-dim)", flexWrap: "wrap" }}>
        <span style={{ display: "flex", alignItems: "center", gap: 4 }}><span style={{ width: 8, height: 8, borderRadius: 2, background: "var(--success)", display: "inline-block" }} />Excelente (3/3)</span>
        <span style={{ display: "flex", alignItems: "center", gap: 4 }}><span style={{ width: 8, height: 8, borderRadius: 2, background: "var(--fat)", display: "inline-block" }} />Parcial (1-2)</span>
        <span style={{ display: "flex", alignItems: "center", gap: 4 }}><span style={{ width: 8, height: 8, borderRadius: 2, background: "color-mix(in srgb, var(--danger) 20%, transparent)", border: "1px solid var(--danger)", display: "inline-block" }} />Ninguna</span>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------
   APP PRINCIPAL
--------------------------------------------------------- */
const STORAGE_KEY = "nutridash-data-v1";
function loadStored() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export default function NutriDash() {
  const [stored] = useState(loadStored);

  const [profile, setProfile] = useState(stored.profile ?? { sex: "M", age: 25, weight: 70, height: 170 });
  const [steps, setSteps] = useState(stored.steps ?? 6000);
  const [gymDays, setGymDays] = useState(stored.gymDays ?? 3);
  const [activityMode, setActivityMode] = useState(stored.activityMode ?? "avanzado");
  const [generalActivityLevel, setGeneralActivityLevel] = useState(stored.generalActivityLevel ?? "moderado");
  const [goal, setGoal] = useState(stored.goal ?? "mantenimiento");
  const [deficitAmount, setDeficitAmount] = useState(stored.deficitAmount ?? 500);
  const [surplusAmount, setSurplusAmount] = useState(stored.surplusAmount ?? 300);
  const [proteinPerKg, setProteinPerKg] = useState(stored.proteinPerKg ?? 2.0);
  const [fatPercent, setFatPercent] = useState(stored.fatPercent ?? 25);

  const [foods, setFoods] = useState(() => (stored.foods ?? FOOD_DB_INITIAL).map((f) => {
    const base = FOOD_DB_INITIAL.find((d) => d.id === f.id); // valores de referencia si es uno de los precargados
    return {
      ...f,
      category: foodCategory(f),
      fiber: f.fiber ?? base?.fiber ?? 0,
      sodium: f.sodium ?? base?.sodium ?? 0,
      sugar: f.sugar ?? base?.sugar ?? 0,
    };
  }));
  const [mealTemplates, setMealTemplates] = useState(stored.mealTemplates ?? []); // {id, name, items}
  const [editGramsItem, setEditGramsItem] = useState(null); // {mealId, itemId}
  const [editGramsDraft, setEditGramsDraft] = useState("");

  const [eqCategory, setEqCategory] = useState("proteina");
  const [eqOriginId, setEqOriginId] = useState(null);
  const [eqOriginGrams, setEqOriginGrams] = useState(100);
  const [eqDestId, setEqDestId] = useState(null);
  const [simBaseFoodId, setSimBaseFoodId] = useState(null);
  const [simBaseGrams, setSimBaseGrams] = useState("100");
  const [simCalorieFilter, setSimCalorieFilter] = useState(false);
  const [mealReplaceMealId, setMealReplaceMealId] = useState(null);
  const [mealReplaceSelectedIds, setMealReplaceSelectedIds] = useState([]);
  const [mealReplaceGrams, setMealReplaceGrams] = useState({}); // {foodId: "gramos" editable por el usuario}
  const [mealReplaceSearch, setMealReplaceSearch] = useState("");
  const [saveTemplateMealId, setSaveTemplateMealId] = useState(null);
  const [templateNameDraft, setTemplateNameDraft] = useState("");
  const [templatePickerMealId, setTemplatePickerMealId] = useState(null);
  const [mealCount, setMealCount] = useState(stored.mealCount ?? 3);
  const [meals, setMeals] = useState(stored.meals ?? (() => Array.from({ length: 3 }, (_, i) => ({ id: uid(), name: `Comida ${i + 1}`, items: [], completed: false, reminderTime: "" }))));
  const [nutritionDate, setNutritionDate] = useState(stored.nutritionDate ?? todayISO());
  const [notifPermission, setNotifPermission] = useState(typeof Notification !== "undefined" ? Notification.permission : "unsupported");
  const notifiedTodayRef = useRef(new Set());
  const [nutritionHistory, setNutritionHistory] = useState(stored.nutritionHistory ?? []); // {date, meals, totals}
  const [calorieTargets, setCalorieTargets] = useState(stored.calorieTargets ?? {}); // { "YYYY-MM-DD": kcal objetivo vigente ese día }
  const [dailyDefault, setDailyDefault] = useState(stored.dailyDefault ?? null); // plantilla: [{name, reminderTime, items:[...]}] que se carga sin marcar cada día nuevo
  const [historyOpenDate, setHistoryOpenDate] = useState(null);
  const [historyPanelOpen, setHistoryPanelOpen] = useState(false);

  useEffect(() => {
    setMeals((prev) => {
      if (mealCount === prev.length) return prev;
      if (mealCount > prev.length) {
        const extra = Array.from({ length: mealCount - prev.length }, (_, i) => ({ id: uid(), name: `Comida ${prev.length + i + 1}`, items: [], completed: false, reminderTime: "" }));
        return [...prev, ...extra];
      }
      return prev.slice(0, mealCount);
    });
  }, [mealCount]);

  function toggleMealCompleted(mealId) {
    setMeals((prev) => prev.map((m) => (m.id === mealId ? { ...m, completed: !m.completed } : m)));
  }
  function updateMealReminder(mealId, time) {
    setMeals((prev) => prev.map((m) => (m.id === mealId ? { ...m, reminderTime: time } : m)));
  }

  function requestNotificationPermission() {
    if (typeof Notification === "undefined") { toast("Tu navegador no soporta notificaciones."); return; }
    Notification.requestPermission().then((perm) => {
      setNotifPermission(perm);
      toast(perm === "granted" ? "Notificaciones activadas" : "Permiso de notificaciones no concedido");
    });
  }

  /** Marca/desmarca el check de una comida ya archivada en el historial (últimos 7 días). Recalcula los totales de ese día. */
  function toggleHistoryMealCompleted(date, mealId) {
    if (!isEditableDate(date)) return;
    setNutritionHistory((prev) => prev.map((day) => {
      if (day.date !== date) return day;
      const newMeals = day.meals.map((m) => (m.id === mealId ? { ...m, completed: !m.completed } : m));
      const newTotals = { kcal: 0, p: 0, c: 0, f: 0 };
      newMeals.filter((m) => m.completed).forEach((m) => m.items.forEach((it) => { newTotals.kcal += it.kcal; newTotals.p += it.p; newTotals.c += it.c; newTotals.f += it.f; }));
      return { ...day, meals: newMeals, totals: newTotals };
    }));
    toast("Misión actualizada correctamente");
  }

  /** Suma los alimentos de un día del historial a las comidas de HOY (por posición de comida) y regresa a Nutrición. */
  function copyHistoryDayToToday(day) {
    setMeals((prev) => prev.map((m, i) => {
      const histMeal = day.meals[i];
      if (!histMeal || histMeal.items.length === 0) return m;
      return { ...m, items: [...m.items, ...histMeal.items.map((it) => ({ ...it, id: uid() }))] };
    }));
    setHistoryOpenDate(null);
    setAppView("nutricion");
    toast(`Comidas del ${formatDateEs(day.date)} copiadas a hoy`);
  }

  /** Crea las comidas de un día nuevo a partir de la plantilla (sin marcar, con ids nuevos). */
  function buildMealsFromDefault(def) {
    return def.map((d) => ({ id: uid(), name: d.name, reminderTime: d.reminderTime || "", completed: false, items: d.items.map((it) => ({ ...it, id: uid() })) }));
  }

  /** Guarda las comidas actuales como plantilla base. Editar un día después no la modifica. */
  function saveDailyDefault() {
    setDailyDefault(meals.map((m) => ({ name: m.name, reminderTime: m.reminderTime || "", items: m.items.map(({ id, ...rest }) => rest) })));
    toast("Comidas predeterminadas guardadas");
  }

  /** Reemplaza las comidas de hoy por la plantilla (sin marcar). */
  function loadDailyDefault() {
    if (!dailyDefault || dailyDefault.length === 0) return;
    setMeals(buildMealsFromDefault(dailyDefault));
    setMealCount(dailyDefault.length);
    toast("Comidas predeterminadas cargadas en hoy");
  }

  function clearDailyDefault() {
    setDailyDefault(null);
    toast("Plantilla quitada");
  }

  function removeHistoryDay(date) {
    setNutritionHistory((prev) => prev.filter((d) => d.date !== date));
    toast(`Registro del ${formatDateEs(date)} eliminado`);
  }

  /** Misión 3: marca/desmarca el cumplimiento de pasos de HOY, acumulando historial para el calendario. */
  /** Misión 3: marca/desmarca pasos de una fecha (últimos 7 días). Días más viejos quedan bloqueados. */
  function toggleStepsForDate(dateStr) {
    if (!isEditableDate(dateStr)) return;
    setStepsCompletedDates((prev) => (prev.includes(dateStr) ? prev.filter((d) => d !== dateStr) : [...prev, dateStr]));
    if (dateStr !== todayISO()) toast("Misión actualizada correctamente");
  }
  function toggleStepsToday() {
    toggleStepsForDate(todayISO());
  }

  const [pickerMeal, setPickerMeal] = useState(null);
  const [pickerSearch, setPickerSearch] = useState("");
  const [pickerCategoryFilter, setPickerCategoryFilter] = useState(null); // null | 'proteina' | 'carbohidrato' | 'grasa'
  const [pickerGrams, setPickerGrams] = useState({});
  const [recentFoodIds, setRecentFoodIds] = useState(stored.recentFoodIds ?? []);
  const [recentPortionFood, setRecentPortionFood] = useState(null);
  const [recentPortionDraft, setRecentPortionDraft] = useState("100");

  const [showFoodEditor, setShowFoodEditor] = useState(false);
  const [editFoodSearch, setEditFoodSearch] = useState("");
  const [editingFood, setEditingFood] = useState(null); // alimento seleccionado para corregir sus valores
  const [editFoodDraft, setEditFoodDraft] = useState(null);

  const [showScanner, setShowScanner] = useState(false);
  const [scanLoading, setScanLoading] = useState(false);
  const [scanError, setScanError] = useState(null);
  const [scannedProduct, setScannedProduct] = useState(null);
  const [scanPortionDraft, setScanPortionDraft] = useState("100");
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const scanIntervalRef = useRef(null);
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [customForm, setCustomForm] = useState({ name: "", portion: 100, kcal: "", p: "", c: "", f: "", fiber: "", sodium: "", sugar: "", image: null, category: "proteina" });
  const [customError, setCustomError] = useState("");
  const fileInputRef = useRef(null);

  /* ---- Fase 2: entrenamiento + Fase 3: navegación e identidad ---- */
  const [appView, setAppView] = useState("inicio"); // 'inicio' | 'perfil' | 'nutricion' | 'entrenamiento'
  const [confirmState, setConfirmState] = useState(null); // {message, onConfirm}
  const [toastMsg, setToastMsg] = useState(null);
  const [editMissionsDate, setEditMissionsDate] = useState(null);
  const toastTimerRef = useRef(null);
  function toast(msg) {
    clearTimeout(toastTimerRef.current);
    setToastMsg(msg);
    toastTimerRef.current = setTimeout(() => setToastMsg(null), 2000);
  }
  const [stepsCompletedDates, setStepsCompletedDates] = useState(stored.stepsCompletedDates ?? (stored.stepsCompletedDate ? [stored.stepsCompletedDate] : [])); // Misión 3: fechas en que se marcó cumplida la meta de pasos
  const [restDayDates, setRestDayDates] = useState(stored.restDayDates ?? []); // fechas marcadas como descanso desde el acceso rápido (sin crear un día en un bloque)
  const askConfirm = (message, onConfirm, opts = {}) => setConfirmState({ message, onConfirm, ...opts });
  const [account, setAccount] = useState(stored.account ?? { name: "", email: "", password: "" });
  const [showAccountModal, setShowAccountModal] = useState(false);
  const importInputRef = useRef(null);


  const [weightLogs, setWeightLogs] = useState(stored.weightLogs ?? []);
  const [weightDraft, setWeightDraft] = useState({ weight: "", unit: "kg" });

  const [measurementLogs, setMeasurementLogs] = useState(stored.measurementLogs ?? []); // {id, date, unit, values:{}}
  const [measurementUnit, setMeasurementUnit] = useState("cm");
  const [measurementFreq, setMeasurementFreq] = useState(stored.measurementFreq ?? "2s");
  const [measurementDraft, setMeasurementDraft] = useState({});
  const [measurementChartField, setMeasurementChartField] = useState(MEASUREMENT_FIELDS[0].key);
  const [activeGuidePoint, setActiveGuidePoint] = useState("cintura");

  const [catalog, setCatalog] = useState(() => {
    const savedCustom = (stored.catalog ?? []).filter((c) => c.isCustom);
    return [...DEFAULT_EXERCISE_CATALOG, ...savedCustom.map((c) => ({ ...c, targets: c.targets ?? (c.muscleGroup ? t1(c.muscleGroup) : t1(MUSCLE_GROUPS[0])) }))];
  });
  const [blocks, setBlocks] = useState(stored.blocks ?? []);
  const [weeks, setWeeks] = useState(stored.weeks ?? []);
  const [days, setDays] = useState(stored.days ?? []);
  const [dayExercises, setDayExercises] = useState(() => {
    // 1) Traduce ids viejos basados en posición (ex1, ex2...) a los nuevos ids fijos por nombre.
    const raw = (stored.dayExercises ?? []).map((e) => ({
      ...e,
      catalogExerciseId: OLD_EXERCISE_ID_MIGRATION[e.catalogExerciseId] ?? e.catalogExerciseId,
    }));
    // 2) Sana colisiones de `order` ya guardadas de antes del fix (dos ejercicios del mismo día con el mismo
    //    valor no se pueden reordenar entre sí). Renumera por día, respetando el orden relativo que ya tenían.
    const byDay = {};
    raw.forEach((e) => { (byDay[e.dayId] ??= []).push(e); });
    const fixed = [];
    Object.values(byDay).forEach((list) => {
      list.sort((a, b) => a.order - b.order);
      list.forEach((e, i) => fixed.push({ ...e, order: i }));
    });
    return fixed;
  });
  const [sets, setSets] = useState(stored.sets ?? []);

  const [activeBlockId, setActiveBlockId] = useState(null);
  const [expandedWeekId, setExpandedWeekId] = useState(null);
  const [mapScope, setMapScope] = useState("semana"); // 'semana' | 'bloque'
  const [expandedVolumeGroup, setExpandedVolumeGroup] = useState(null);
  const [mapWeekId, setMapWeekId] = useState(null);
  const [selectedDayId, setSelectedDayId] = useState(null);

  const [showNewBlockModal, setShowNewBlockModal] = useState(false);
  const [newBlockForm, setNewBlockForm] = useState({ name: "", startDate: todayISO(), endDate: "", goal: "mantenimiento" });
  const [editBlockId, setEditBlockId] = useState(null);
  const [editBlockForm, setEditBlockForm] = useState({ name: "", startDate: "", endDate: "" });
  const [confirmDeleteBlockId, setConfirmDeleteBlockId] = useState(null);
  const [duplicateBlockId, setDuplicateBlockId] = useState(null);
  const [duplicateBlockForm, setDuplicateBlockForm] = useState({ name: "", startDate: todayISO() });
  const [shareBlockId, setShareBlockId] = useState(null);
  const [showImportBlockModal, setShowImportBlockModal] = useState(false);
  const [importBlockCode, setImportBlockCode] = useState("");
  const [importBlockName, setImportBlockName] = useState("");
  const [importBlockStartDate, setImportBlockStartDate] = useState(todayISO());

  const [newWeekBlockId, setNewWeekBlockId] = useState(null);
  const [newWeekName, setNewWeekName] = useState("");
  const [duplicateWeekId, setDuplicateWeekId] = useState(null);
  const [duplicateWeekName, setDuplicateWeekName] = useState("");

  const [addDayWeekId, setAddDayWeekId] = useState(null);
  const [addDayDate, setAddDayDate] = useState(todayISO());
  const [addDayName, setAddDayName] = useState("");
  const [addDayIsRest, setAddDayIsRest] = useState(false);
  const [editDayItem, setEditDayItem] = useState(null);
  const [editDayDraft, setEditDayDraft] = useState({ name: "", date: "", isRestDay: false });
  const [copyDayId, setCopyDayId] = useState(null);
  const [copyDayScope, setCopyDayScope] = useState("same"); // 'same' | 'other'
  const [copyDayTargetWeekId, setCopyDayTargetWeekId] = useState(null);
  const [copyDayDate, setCopyDayDate] = useState(todayISO());

  const [exercisePickerDayId, setExercisePickerDayId] = useState(null);
  const [exerciseSearch, setExerciseSearch] = useState("");
  const [exerciseMuscleFilter, setExerciseMuscleFilter] = useState(null); // null | 'Pecho' | 'Espalda' | 'Pierna' | 'Hombro' | 'Brazo' | 'Core'
  const [variantDrafts, setVariantDrafts] = useState({});
  const [showCustomExerciseForm, setShowCustomExerciseForm] = useState(false);
  const [customExerciseForm, setCustomExerciseForm] = useState({ name: "", muscleGroup: MUSCLE_GROUPS[0], secondaries: [] });
  const [showExerciseEditor, setShowExerciseEditor] = useState(false);
  const [editExerciseSearch, setEditExerciseSearch] = useState("");
  const [editingExercise, setEditingExercise] = useState(null); // ejercicio del catálogo seleccionado para corregir sus músculos
  const [editExerciseDraft, setEditExerciseDraft] = useState(null); // { primary, secondaries }

  const [setDrafts, setSetDrafts] = useState({});

  const GOAL_OPTIONS = Object.entries(GOAL_META).map(([value, meta]) => ({ value, label: meta.label, sub: meta.sub, color: meta.color }));

  const latestWeightKg = useMemo(() => {
    if (weightLogs.length === 0) return null;
    const latest = [...weightLogs].sort((a, b) => b.date.localeCompare(a.date))[0];
    return latest.unit === "lb" ? latest.weight * 0.453592 : latest.weight;
  }, [weightLogs]);

  const bmr = useMemo(() => calcBMR(profile), [profile]);
  const tef = bmr * 0.1;
  const stepsCal = useMemo(() => calcStepsCalories(profile.weight, steps), [profile.weight, steps]);
  const trainingCal = useMemo(() => calcTrainingCalories(profile.weight, gymDays), [profile.weight, gymDays]);
  const generalMultiplier = GENERAL_ACTIVITY_LEVELS.find((l) => l.value === generalActivityLevel)?.mult ?? 1.2;
  const tdee = activityMode === "general" ? bmr * generalMultiplier : bmr + tef + stepsCal + trainingCal;
  const targetCalories = calcTargetCalories(tdee, goal, deficitAmount, surplusAmount);
  const targetProtein = profile.weight * proteinPerKg;
  const targetFat = (targetCalories * (fatPercent / 100)) / 9;
  const targetCarbs = Math.max(0, (targetCalories - targetProtein * 4 - targetFat * 9) / 4);

  /** Solo las comidas marcadas con el check cuentan como "consumidas" — el resto queda pendiente aunque tengan alimentos. */
  const totals = useMemo(() => {
    let kcal = 0, p = 0, c = 0, f = 0, fiber = 0;
    meals.filter((meal) => meal.completed).forEach((meal) => meal.items.forEach((it) => { kcal += it.kcal; p += it.p; c += it.c; f += it.f; fiber += it.fiber || 0; }));
    return { kcal, p, c, f, fiber };
  }, [meals]);

  /** Guarda la meta calórica vigente del día en curso; los días pasados conservan la que tenían. */
  useEffect(() => {
    if (!(targetCalories > 0)) return;
    const v = Math.round(targetCalories);
    setCalorieTargets((prev) => (prev[nutritionDate] === v ? prev : { ...prev, [nutritionDate]: v }));
  }, [targetCalories, nutritionDate]);

  /** Meta calórica de una fecha: la guardada ese día, o la más cercana registrada, o la actual si no hay registro. */
  function targetFor(dateStr) {
    if (dateStr === nutritionDate) return targetCalories;
    if (calorieTargets[dateStr] != null) return calorieTargets[dateStr];
    const keys = Object.keys(calorieTargets).sort();
    const before = keys.filter((k) => k < dateStr).pop();
    if (before) return calorieTargets[before];
    const after = keys.find((k) => k > dateStr);
    return after ? calorieTargets[after] : targetCalories;
  }

  /** Reseteo diario: si cambió la fecha LOCAL, archiva el día anterior a nutritionHistory y limpia el checklist/comidas de hoy. */
  useEffect(() => {
    function checkDailyReset() {
      const today = todayISO();
      if (nutritionDate === today) return;
      setNutritionHistory((prev) => [...prev, { date: nutritionDate, meals, totals }]);
      if (dailyDefault && dailyDefault.length > 0) {
        setMeals(buildMealsFromDefault(dailyDefault));
        setMealCount(dailyDefault.length);
      } else {
        setMeals((prev) => prev.map((m) => ({ ...m, items: [], completed: false })));
      }
      setNutritionDate(today);
    }
    checkDailyReset();
    const interval = setInterval(checkDailyReset, 60000);
    const onVisible = () => { if (document.visibilityState === "visible") checkDailyReset(); };
    window.addEventListener("focus", checkDailyReset);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", checkDailyReset);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [nutritionDate, meals, totals, dailyDefault]);

  /** Recordatorios de comida: si la hora local coincide con la programada y la comida no está marcada, dispara una notificación nativa. */
  useEffect(() => {
    notifiedTodayRef.current = new Set(); // se reinicia cada vez que cambia el día de nutrición
  }, [nutritionDate]);

  useEffect(() => {
    function checkMealReminders() {
      if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
      const now = new Date();
      const hhmm = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
      meals.forEach((meal) => {
        if (!meal.reminderTime || meal.completed) return;
        if (meal.reminderTime === hhmm && !notifiedTodayRef.current.has(meal.id)) {
          notifiedTodayRef.current.add(meal.id);
          new Notification(`🔔 Hora de tu ${meal.name}`, { body: "Recuerda registrar y marcar tu comida para cumplir tu meta de hoy." });
        }
      });
    }
    checkMealReminders();
    const interval = setInterval(checkMealReminders, 30000);
    return () => clearInterval(interval);
  }, [meals]);

  function removeFromMeal(mealId, itemId) {
    setMeals((prev) => prev.map((m) => (m.id === mealId ? { ...m, items: m.items.filter((i) => i.id !== itemId) } : m)));
  }
  /** Escala kcal/macros del ítem proporcionalmente a la nueva cantidad en gramos. */
  function updateItemGrams(mealId, itemId, newGrams) {
    if (!newGrams || newGrams <= 0) return;
    setMeals((prev) => prev.map((m) => {
      if (m.id !== mealId) return m;
      return {
        ...m,
        items: m.items.map((i) => {
          if (i.id !== itemId) return i;
          const factor = newGrams / i.grams;
          return { ...i, grams: newGrams, kcal: i.kcal * factor, p: i.p * factor, c: i.c * factor, f: i.f * factor };
        }),
      };
    }));
  }
  function renameMeal(mealId, name) {
    setMeals((prev) => prev.map((m) => (m.id === mealId ? { ...m, name } : m)));
  }

  /** Guarda los ingredientes actuales de una comida como plantilla reutilizable. */
  function confirmSaveTemplate() {
    const meal = meals.find((m) => m.id === saveTemplateMealId);
    if (!meal || meal.items.length === 0 || !templateNameDraft.trim()) return;
    const template = { id: uid(), name: templateNameDraft.trim(), items: meal.items.map((i) => ({ ...i, id: uid() })) };
    setMealTemplates((prev) => [template, ...prev]);
    setSaveTemplateMealId(null);
    setTemplateNameDraft("");
    toast(`Plantilla "${template.name}" guardada`);
  }

  /** Aplica una plantilla guardada a una comida: agrega sus ingredientes con ids nuevos. */
  function applyTemplate(mealId, template) {
    const items = template.items.map((i) => ({ ...i, id: uid() }));
    setMeals((prev) => prev.map((m) => (m.id === mealId ? { ...m, items: [...m.items, ...items] } : m)));
    setTemplatePickerMealId(null);
    toast(`"${template.name}" agregada a la comida`);
  }

  function deleteTemplate(templateId) {
    setMealTemplates((prev) => prev.filter((t) => t.id !== templateId));
  }
  function openPicker(mealId) {
    setPickerMeal(mealId);
    setPickerSearch("");
    setPickerCategoryFilter(null);
    setShowCustomForm(false);
    setCustomError("");
  }
  function addFoodFromPicker(food, gramsOverride, mealIdOverride) {
    const targetMealId = mealIdOverride ?? pickerMeal;
    const grams = gramsOverride ?? pickerGrams[food.id] ?? 100;
    if (!grams || grams <= 0) return;
    const factor = grams / 100;
    const item = {
      id: uid(), name: food.name, grams, kcal: food.kcal * factor, p: food.p * factor, c: food.c * factor, f: food.f * factor,
      fiber: (food.fiber || 0) * factor, sodium: (food.sodium || 0) * factor, sugar: (food.sugar || 0) * factor,
      icon: food.icon, image: food.image,
    };
    setMeals((prev) => prev.map((m) => (m.id === targetMealId ? { ...m, items: [...m.items, item] } : m)));
    setRecentFoodIds((prev) => [food.id, ...prev.filter((id) => id !== food.id)].slice(0, 8));
    setPickerMeal(null);
    setPickerSearch("");
    setPickerGrams({});
    toast(`"${food.name}" agregado correctamente`);
  }

  /** Sustituye un ítem ya agregado por otro alimento, a los mismos gramos (algoritmo de sustitución del optimizador). */
  function toggleMealReplaceFood(foodId) {
    setMealReplaceSelectedIds((prev) => (prev.includes(foodId) ? prev.filter((id) => id !== foodId) : [...prev, foodId]));
  }

  /** Sustituye TODOS los alimentos de una comida por los elegidos, a los gramos (ya ajustados o no) que tenga cada uno en ese momento. */
  function applyMealReplacement(mealId, selectedFoods, gramsMap) {
    const items = selectedFoods.map((f) => {
      const grams = Number(gramsMap[f.id]) || 0;
      const factor = grams / 100;
      return {
        id: uid(), name: f.name, grams, kcal: f.kcal * factor, p: f.p * factor, c: f.c * factor, f: f.f * factor,
        fiber: (f.fiber || 0) * factor, sodium: (f.sodium || 0) * factor, sugar: (f.sugar || 0) * factor,
        icon: f.icon, image: f.image,
      };
    });
    setMeals((prev) => prev.map((m) => (m.id === mealId ? { ...m, items, completed: false } : m)));
    setMealReplaceSelectedIds([]);
    setMealReplaceGrams({});
    setMealReplaceSearch("");
    toast("Comida reemplazada correctamente");
  }

  // Al cambiar qué alimentos están elegidos para reemplazar la comida, sugiere gramos nuevos solo para los recién agregados (respeta lo que el usuario ya haya ajustado a mano).
  useEffect(() => {
    if (mealReplaceSelectedIds.length === 0) return;
    const meal = meals.find((m) => m.id === mealReplaceMealId) ?? meals[0] ?? null;
    if (!meal) return;
    const targetTotals = meal.items.reduce((a, it) => ({ kcal: a.kcal + it.kcal, p: a.p + it.p, c: a.c + it.c, f: a.f + it.f }), { kcal: 0, p: 0, c: 0, f: 0 });
    const selectedFoods = foods.filter((f) => mealReplaceSelectedIds.includes(f.id));
    const suggested = suggestReplacementGrams(targetTotals, selectedFoods);
    setMealReplaceGrams((prev) => {
      const next = {};
      selectedFoods.forEach((f) => { next[f.id] = prev[f.id] ?? suggested[f.id] ?? "100"; });
      return next;
    });
  }, [mealReplaceSelectedIds, mealReplaceMealId, meals]);

  function handleImageSelect(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setCustomForm((f) => ({ ...f, image: reader.result }));
    reader.readAsDataURL(file);
  }

  /** Detiene la cámara y el ciclo de detección (al cerrar, cancelar o encontrar un producto). */
  function stopBarcodeScanner() {
    clearInterval(scanIntervalRef.current);
    scanIntervalRef.current = null;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  }

  function closeScanner() {
    stopBarcodeScanner();
    setShowScanner(false);
    setScanError(null);
    setScannedProduct(null);
    setScanLoading(false);
  }

  /** Consulta Open Food Facts (gratis, sin API key) con el código de barras detectado. */
  async function fetchProductByBarcode(code) {
    setScanLoading(true);
    setScanError(null);
    try {
      const res = await fetch(`https://world.openfoodfacts.org/api/v2/product/${code}.json`);
      const data = await res.json();
      if (data.status !== 1 || !data.product) {
        setScanError("No encontramos ese producto en la base de datos. Puedes agregarlo manualmente.");
        setScanLoading(false);
        return;
      }
      const n = data.product.nutriments || {};
      const kcal = n["energy-kcal_100g"] ?? (n["energy_100g"] ? Number(n["energy_100g"]) / 4.184 : 0);
      setScannedProduct({
        name: data.product.product_name || data.product.generic_name || "Producto escaneado",
        kcal: Number(kcal) || 0,
        p: Number(n["proteins_100g"]) || 0,
        c: Number(n["carbohydrates_100g"]) || 0,
        f: Number(n["fat_100g"]) || 0,
        fiber: Number(n["fiber_100g"]) || 0,
        sodium: Number(n["sodium_100g"]) ? Number(n["sodium_100g"]) * 1000 : 0, // OFF da sodio en g, lo pasamos a mg
        sugar: Number(n["sugars_100g"]) || 0,
        image: data.product.image_front_small_url || data.product.image_url || null,
      });
      setScanPortionDraft("100");
    } catch {
      setScanError("No se pudo conectar con la base de datos de productos. Revisa tu internet.");
    }
    setScanLoading(false);
  }

  /** Ciclo de detección: revisa el video cada 400ms buscando un código de barras. */
  function runScanLoop(detector) {
    scanIntervalRef.current = setInterval(async () => {
      if (!videoRef.current || videoRef.current.readyState < 2) return;
      try {
        const codes = await detector.detect(videoRef.current);
        if (codes.length > 0) {
          stopBarcodeScanner();
          fetchProductByBarcode(codes[0].rawValue);
        }
      } catch {}
    }, 400);
  }

  async function startBarcodeScanner() {
    setShowScanner(true);
    setScanError(null);
    setScannedProduct(null);
    if (!("BarcodeDetector" in window)) {
      setScanError("Tu navegador no soporta el lector de códigos (funciona en Chrome/Android). Agrega el alimento manualmente.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      const detector = new window.BarcodeDetector({ formats: ["ean_13", "ean_8", "upc_a", "upc_e"] });
      runScanLoop(detector);
    } catch {
      setScanError("No se pudo acceder a la cámara. Revisa los permisos del navegador.");
    }
  }

  function confirmScannedProduct() {
    const grams = Number(scanPortionDraft);
    if (!scannedProduct || !grams || grams <= 0) return;
    const category = inferCategory(scannedProduct);
    const newFood = {
      id: uid(), name: scannedProduct.name, kcal: scannedProduct.kcal, p: scannedProduct.p, c: scannedProduct.c, f: scannedProduct.f,
      fiber: scannedProduct.fiber || 0, sodium: scannedProduct.sodium || 0, sugar: scannedProduct.sugar || 0,
      image: scannedProduct.image, category, custom: true,
    };
    setFoods((prev) => [newFood, ...prev]);
    closeScanner();
    addFoodFromPicker(newFood, grams);
  }

  // Apaga la cámara si el componente se desmonta con el escáner abierto.
  useEffect(() => () => stopBarcodeScanner(), []);

  /** Abre el formulario de corrección de un alimento existente (precargado o personalizado) con sus valores por 100g. */
  function startEditingFood(food) {
    setEditingFood(food);
    setEditFoodDraft({
      name: food.name,
      kcal: String(round(food.kcal, 1)), p: String(round(food.p, 1)), c: String(round(food.c, 1)), f: String(round(food.f, 1)),
      fiber: String(round(food.fiber || 0, 1)), sodium: String(round(food.sodium || 0, 1)), sugar: String(round(food.sugar || 0, 1)),
      category: food.category || "proteina",
    });
  }

  /** Guarda los valores corregidos (siempre por 100g) sobre el alimento existente en `foods`. */
  function saveFoodEdit() {
    if (!editingFood || !editFoodDraft) return;
    const d = editFoodDraft;
    if (!d.name.trim() || [d.kcal, d.p, d.c, d.f, d.fiber].some((v) => v === "" || isNaN(Number(v)) || Number(v) < 0)) return;
    const updated = {
      name: d.name.trim(), kcal: Number(d.kcal), p: Number(d.p), c: Number(d.c), f: Number(d.f),
      fiber: Number(d.fiber), sodium: Number(d.sodium) || 0, sugar: Number(d.sugar) || 0, category: d.category,
    };
    setFoods((prev) => prev.map((f) => (f.id === editingFood.id ? { ...f, ...updated } : f)));

    // Sincroniza las instancias de este alimento ya agregadas HOY (se identifican por nombre, ya que los ítems no guardan el id del alimento), recalculando según los gramos que cada una ya tenía.
    setMeals((prev) => prev.map((m) => ({
      ...m,
      items: m.items.map((it) => {
        if (it.name !== editingFood.name) return it;
        const factor = it.grams / 100;
        return {
          ...it, name: updated.name, kcal: updated.kcal * factor, p: updated.p * factor, c: updated.c * factor, f: updated.f * factor,
          fiber: updated.fiber * factor, sodium: (updated.sodium || 0) * factor, sugar: (updated.sugar || 0) * factor,
        };
      }),
    })));

    toast(`"${updated.name}" actualizado y sincronizado con hoy`);
    setEditingFood(null);
    setEditFoodDraft(null);
  }

  function addCustomFood() {
    const { name, portion, kcal, p, c, f, fiber, sodium, sugar, image, category } = customForm;
    if (!name.trim() || !portion || Number(portion) <= 0) { setCustomError("Ponle nombre y un tamaño de porción válido."); return; }
    if ([kcal, p, c, f, fiber].some((v) => v === "" || isNaN(Number(v)) || Number(v) < 0)) { setCustomError("Revisa que calorías, proteína, carbos, grasas y fibra sean números válidos."); return; }
    if (!category) { setCustomError("Elige la categoría del alimento."); return; }
    const factor = 100 / Number(portion);
    const newFood = {
      id: uid(), name: name.trim(), kcal: Number(kcal) * factor, p: Number(p) * factor, c: Number(c) * factor, f: Number(f) * factor, fiber: Number(fiber) * factor,
      sodium: (Number(sodium) || 0) * factor, sugar: (Number(sugar) || 0) * factor,
      custom: true, image: image || null, category,
    };
    setFoods((prev) => [newFood, ...prev]);
    addFoodFromPicker(newFood); // se agrega directo a la comida y cierra el modal + toast
    setCustomForm({ name: "", portion: 100, kcal: "", p: "", c: "", f: "", fiber: "", sodium: "", sugar: "", image: null, category: "proteina" });
    setCustomError("");
    setShowCustomForm(false);
  }

  const filteredFoods = foods.filter((f) =>
    f.name.toLowerCase().includes(pickerSearch.toLowerCase()) &&
    (!pickerCategoryFilter || foodCategory(f) === pickerCategoryFilter)
  );

  /* ---------------------------------------------------------
     FASE 2 — funciones de entrenamiento
  --------------------------------------------------------- */
  function logTodayWeight() {
    const w = Number(weightDraft.weight);
    if (!w || w <= 0) return;
    const date = todayISO();
    setWeightLogs((prev) => {
      const exists = prev.find((x) => x.date === date);
      if (exists) return prev.map((x) => (x.date === date ? { ...x, weight: w, unit: weightDraft.unit } : x));
      return [...prev, { id: uid(), date, weight: w, unit: weightDraft.unit }];
    });
    setWeightDraft((d) => ({ ...d, weight: "" }));
  }

  /** Guarda las medidas ingresadas para hoy, fusionando con lo ya registrado ese día. */
  function saveMeasurements() {
    const values = {};
    MEASUREMENT_FIELDS.forEach(({ key }) => {
      if (measurementDraft[key] !== undefined && measurementDraft[key] !== "") values[key] = Number(measurementDraft[key]);
    });
    if (Object.keys(values).length === 0) return;
    const date = todayISO();
    setMeasurementLogs((prev) => {
      const exists = prev.find((x) => x.date === date);
      if (exists) return prev.map((x) => (x.date === date ? { ...x, unit: measurementUnit, values: { ...x.values, ...values } } : x));
      return [...prev, { id: uid(), date, unit: measurementUnit, values }];
    });
    setMeasurementDraft({});
    toast("Medidas guardadas correctamente");
  }
  function removeMeasurementLog(id) {
    setMeasurementLogs((prev) => prev.filter((m) => m.id !== id));
  }

  /** Última fecha registrada para un campo + si ya toca volver a medir. */
  function measurementStatus(key, freqDays) {
    const withField = measurementLogs.filter((m) => m.values[key] !== undefined).sort((a, b) => b.date.localeCompare(a.date));
    if (withField.length === 0) return { lastDate: null, days: null, due: true };
    const days = daysSince(withField[0].date);
    return { lastDate: withField[0].date, days, due: days >= freqDays };
  }

  function createBlock() {
    const { name, startDate, endDate, goal } = newBlockForm;
    if (!name.trim() || !startDate) return;
    const block = { id: uid(), name: name.trim(), startDate, endDate: endDate || null, goal };
    setBlocks((prev) => [...prev, block]);
    setActiveBlockId(block.id);
    setShowNewBlockModal(false);
    setNewBlockForm({ name: "", startDate: todayISO(), endDate: "", goal: "mantenimiento" });
    toast(`Bloque "${block.name}" creado`);
  }

  function updateBlock(blockId, fields) {
    setBlocks((prev) => prev.map((b) => (b.id === blockId ? { ...b, ...fields } : b)));
  }
  function confirmEditBlock() {
    if (!editBlockId || !editBlockForm.name.trim() || !editBlockForm.startDate) return;
    updateBlock(editBlockId, { name: editBlockForm.name.trim(), startDate: editBlockForm.startDate, endDate: editBlockForm.endDate || null });
    setEditBlockId(null);
    toast("Bloque actualizado");
  }
  function confirmNewWeek() {
    if (!newWeekBlockId) return;
    addWeek(newWeekBlockId, newWeekName);
    setNewWeekBlockId(null);
    setNewWeekName("");
    toast("Semana agregada");
  }
  function confirmDuplicateWeek() {
    if (!duplicateWeekId) return;
    duplicateWeek(duplicateWeekId, duplicateWeekName);
    setDuplicateWeekId(null);
    setDuplicateWeekName("");
    toast("Semana duplicada");
  }

  /** Elimina un bloque completo junto con sus semanas, días, ejercicios y series. */
  function removeBlock(blockId) {
    const weekIds = weeks.filter((w) => w.blockId === blockId).map((w) => w.id);
    const dayIds = days.filter((d) => weekIds.includes(d.weekId)).map((d) => d.id);
    const exIds = dayExercises.filter((e) => dayIds.includes(e.dayId)).map((e) => e.id);
    setBlocks((prev) => prev.filter((b) => b.id !== blockId));
    setWeeks((prev) => prev.filter((w) => w.blockId !== blockId));
    setDays((prev) => prev.filter((d) => !weekIds.includes(d.weekId)));
    setDayExercises((prev) => prev.filter((e) => !dayIds.includes(e.dayId)));
    setSets((prev) => prev.filter((s) => !exIds.includes(s.dayExerciseId)));
    if (activeBlockId === blockId) setActiveBlockId(null);
    setConfirmDeleteBlockId(null);
    toast("Bloque eliminado");
  }

  /** Clona semanas/días/ejercicios de un bloque a uno nuevo (sin series ni referencias al original). */
  function confirmDuplicateBlock() {
    const source = blocks.find((b) => b.id === duplicateBlockId);
    if (!source || !duplicateBlockForm.name.trim() || !duplicateBlockForm.startDate) return;
    const delta = dateDiffDays(source.startDate, duplicateBlockForm.startDate);
    const newBlock = { id: uid(), name: duplicateBlockForm.name.trim(), startDate: duplicateBlockForm.startDate, endDate: source.endDate ? addDaysToDate(source.endDate, delta) : null, goal: source.goal };
    const sourceWeeks = getWeeksForBlock(source.id);
    const newWeeks = [], newDays = [], newExercises = [];
    sourceWeeks.forEach((w) => {
      const newWeek = { id: uid(), blockId: newBlock.id, order: w.order, label: w.label, clonedFromWeekId: null };
      newWeeks.push(newWeek);
      getDaysForWeek(w.id).forEach((d) => {
        const newDay = { id: uid(), weekId: newWeek.id, date: addDaysToDate(d.date, delta), order: d.order, name: d.name, completed: false, isRestDay: !!d.isRestDay };
        newDays.push(newDay);
        getExercisesForDay(d.id).forEach((ex) => {
          newExercises.push({ id: uid(), dayId: newDay.id, catalogExerciseId: ex.catalogExerciseId, variantName: ex.variantName, order: ex.order, sourceDayExerciseId: null });
        });
      });
    });
    setBlocks((prev) => [...prev, newBlock]);
    setWeeks((prev) => [...prev, ...newWeeks]);
    setDays((prev) => [...prev, ...newDays]);
    setDayExercises((prev) => [...prev, ...newExercises]);
    setActiveBlockId(newBlock.id);
    setDuplicateBlockId(null);
    toast(`Bloque "${newBlock.name}" creado a partir de la copia`);
  }

  function updateBlockGoal(blockId, newGoal) {
    setBlocks((prev) => prev.map((b) => (b.id === blockId ? { ...b, goal: newGoal } : b)));
  }

  /** Codifica texto UTF-8 (acentos incluidos) a base64 de forma segura, y de regreso. */
  function utf8ToBase64(str) {
    return btoa(encodeURIComponent(str).replace(/%([0-9A-F]{2})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16))));
  }
  function base64ToUtf8(b64) {
    return decodeURIComponent(atob(b64).split("").map((c) => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2)).join(""));
  }

  /** Genera el código para compartir un bloque: estructura, ejercicios y número de series — SIN pesos, reps ni RIR. */
  function generateBlockShareCode(blockId) {
    const block = blocks.find((b) => b.id === blockId);
    if (!block) return "";
    const payload = {
      v: 1,
      block: { name: block.name, goal: block.goal },
      weeks: getWeeksForBlock(blockId).map((w) => ({
        label: w.label,
        days: getDaysForWeek(w.id).map((d) => ({
          name: d.name,
          isRestDay: !!d.isRestDay,
          exercises: getExercisesForDay(d.id).map((ex) => {
            const catalogEx = catalog.find((c) => c.id === ex.catalogExerciseId);
            return {
              catalogId: ex.catalogExerciseId,
              name: catalogEx?.name ?? ex.variantName,
              targets: catalogEx?.isCustom ? catalogEx.targets : null, // solo se manda la definición si es un ejercicio personalizado, para poder recrearlo del otro lado
              variantName: ex.variantName,
              setCount: getSetsForExercise(ex.id).length,
            };
          }),
        })),
      })),
    };
    return utf8ToBase64(JSON.stringify(payload));
  }

  /** Reconstruye un bloque completo a partir de un código compartido: mismos ejercicios y número de series, series vacías listas para llenar. */
  function importBlockFromCode(code, name, startDate) {
    let payload;
    try {
      payload = JSON.parse(base64ToUtf8(code.trim()));
    } catch {
      toast("Ese código no es válido o está incompleto");
      return;
    }
    if (!payload || !Array.isArray(payload.weeks)) { toast("Ese código no es válido"); return; }

    const newCatalogEntries = [];
    function resolveCatalogId(ex) {
      let found = catalog.find((c) => c.id === ex.catalogId) || newCatalogEntries.find((c) => c.id === ex.catalogId);
      if (found) return found.id;
      found = catalog.find((c) => c.name === ex.name) || newCatalogEntries.find((c) => c.name === ex.name);
      if (found) return found.id;
      if (ex.targets) {
        const entry = { id: uid(), name: ex.name, targets: ex.targets, isCustom: true };
        newCatalogEntries.push(entry);
        return entry.id;
      }
      return null; // no existe en este dispositivo y no venía su definición — se omite ese ejercicio
    }

    const newBlock = { id: uid(), name: (name || "").trim() || payload.block?.name || "Bloque importado", startDate, endDate: null, goal: payload.block?.goal || "mantenimiento" };
    const newWeeks = [], newDays = [], newExercises = [], newSets = [];
    payload.weeks.forEach((w, wi) => {
      const week = { id: uid(), blockId: newBlock.id, order: wi, label: w.label || `Semana ${wi + 1}`, clonedFromWeekId: null };
      newWeeks.push(week);
      (w.days || []).forEach((d, di) => {
        const day = { id: uid(), weekId: week.id, date: addDaysToDate(startDate, wi * 7 + di), order: di, name: d.name || `Día ${di + 1}`, completed: false, isRestDay: !!d.isRestDay };
        newDays.push(day);
        (d.exercises || []).forEach((ex, ei) => {
          const catalogId = resolveCatalogId(ex);
          if (!catalogId) return;
          const newEx = { id: uid(), dayId: day.id, catalogExerciseId: catalogId, variantName: ex.variantName || ex.name, order: ei, sourceDayExerciseId: null };
          newExercises.push(newEx);
          for (let s = 0; s < (ex.setCount || 0); s++) {
            newSets.push({ id: uid(), dayExerciseId: newEx.id, order: s, weight: "", unit: "kg", reps: "", rir: "" });
          }
        });
      });
    });

    if (newCatalogEntries.length > 0) setCatalog((prev) => [...newCatalogEntries, ...prev]);
    setBlocks((prev) => [...prev, newBlock]);
    setWeeks((prev) => [...prev, ...newWeeks]);
    setDays((prev) => [...prev, ...newDays]);
    setDayExercises((prev) => [...prev, ...newExercises]);
    setSets((prev) => [...prev, ...newSets]);
    setActiveBlockId(newBlock.id);
    setShowImportBlockModal(false);
    setImportBlockCode("");
    toast(`Bloque "${newBlock.name}" importado correctamente`);
  }

  function getWeeksForBlock(blockId) {
    return weeks.filter((w) => w.blockId === blockId).sort((a, b) => a.order - b.order);
  }
  /** Los días siempre se muestran ordenados por fecha (no por el orden en que se crearon/editaron). Si dos caen el mismo día, se desempata por su orden de creación. */
  function getDaysForWeek(weekId) {
    return days.filter((d) => d.weekId === weekId).sort((a, b) => a.date.localeCompare(b.date) || a.order - b.order);
  }
  function getExercisesForDay(dayId) {
    return dayExercises.filter((e) => e.dayId === dayId).sort((a, b) => a.order - b.order);
  }
  function getSetsForExercise(dayExerciseId) {
    return sets.filter((s) => s.dayExerciseId === dayExerciseId).sort((a, b) => a.order - b.order);
  }
  function getLastWeekRecord(dayExerciseId) {
    const ex = dayExercises.find((e) => e.id === dayExerciseId);
    if (!ex || !ex.sourceDayExerciseId) return null;
    const recSets = getSetsForExercise(ex.sourceDayExerciseId);
    return recSets.length ? recSets : null;
  }

  /** Desglose por grupo muscular: series directas (músculo primario, x1.0), indirectas (secundario, x0.5) y su suma. */
  function getMuscleVolumeBreakdownForDays(dayIds) {
    const breakdown = {};
    dayIds.forEach((dayId) => {
      getExercisesForDay(dayId).forEach((ex) => {
        const catalogEx = catalog.find((c) => c.id === ex.catalogExerciseId);
        if (!catalogEx?.targets) return;
        const setCount = getSetsForExercise(ex.id).length;
        if (setCount === 0) return; // sin series registradas, no "contribuyó" todavía
        catalogEx.targets.forEach(({ group, role }) => {
          if (!breakdown[group]) breakdown[group] = { direct: 0, indirect: 0, exercises: [] };
          if (role === "primary") breakdown[group].direct += setCount;
          else breakdown[group].indirect += setCount * SECONDARY_SET_WEIGHT;
          breakdown[group].exercises.push({ name: ex.variantName, role, sets: setCount });
        });
      });
    });
    return breakdown;
  }

  /** Suma series efectivas por grupo muscular: primario = 1.0, secundario = 0.5 por serie. */
  function getMuscleVolumeForDays(dayIds) {
    const breakdown = getMuscleVolumeBreakdownForDays(dayIds);
    const volume = {};
    Object.entries(breakdown).forEach(([group, { direct, indirect }]) => { volume[group] = direct + indirect; });
    return volume;
  }
  function getMuscleVolumeForWeek(weekId) {
    return getMuscleVolumeForDays(getDaysForWeek(weekId).map((d) => d.id));
  }
  function getMuscleVolumeBreakdownForWeek(weekId) {
    return getMuscleVolumeBreakdownForDays(getDaysForWeek(weekId).map((d) => d.id));
  }
  function getMuscleVolumeForBlock(blockId) {
    const dayIds = getWeeksForBlock(blockId).flatMap((w) => getDaysForWeek(w.id).map((d) => d.id));
    return getMuscleVolumeForDays(dayIds);
  }
  function getMuscleVolumeBreakdownForBlock(blockId) {
    const dayIds = getWeeksForBlock(blockId).flatMap((w) => getDaysForWeek(w.id).map((d) => d.id));
    return getMuscleVolumeBreakdownForDays(dayIds);
  }

  /** Día de hoy si tiene rutina, si no el próximo día futuro con rutina (de cualquier bloque). */
  function getNextWorkoutDay() {
    const today = todayISO();
    const todayDay = days.find((d) => d.date === today);
    if (todayDay) return { day: todayDay, when: "Hoy" };
    const future = [...days].filter((d) => d.date > today).sort((a, b) => a.date.localeCompare(b.date))[0];
    if (!future) return null;
    const when = future.date === addDaysToDate(today, 1) ? "Mañana" : formatDateEs(future.date);
    return { day: future, when };
  }

  /**
   * Estado de las 3 misiones para una fecha dada.
   * - Nutrición: usa nutritionHistory (días pasados) o `totals` en vivo si es el día actual. Si no hay datos, la fecha queda "sin datos" (no se colorea).
   * - Entrenamiento: si no hay día programado, o es de descanso, o está marcado completado -> cumplida (no rompe la racha en libres/descanso).
   * - Pasos: fecha presente en stepsCompletedDates.
   */
  function getDayMissionStatus(dateStr) {
    const nutriTotals = dateStr === nutritionDate ? totals : nutritionHistory.find((h) => h.date === dateStr)?.totals;
    if (!nutriTotals) return null;

    const dayTarget = targetFor(dateStr);
    const tol = Math.max(100, dayTarget * 0.05);
    const nutritionMet = Math.abs(nutriTotals.kcal - dayTarget) <= tol;

    const scheduledDay = days.find((d) => d.date === dateStr);
    const trainingMet = restDayDates.includes(dateStr) || !scheduledDay || scheduledDay.isRestDay || !!scheduledDay.completed;

    const stepsMet = stepsCompletedDates.includes(dateStr);

    const met = [nutritionMet, trainingMet, stepsMet].filter(Boolean).length;
    return { met, nutritionMet, trainingMet, stepsMet, level: met === 3 ? "excelente" : met > 0 ? "parcial" : "ninguna" };
  }

  function addWeek(blockId, name) {
    const order = getWeeksForBlock(blockId).length;
    const week = { id: uid(), blockId, order, label: (name || "").trim() || `Semana ${order + 1}`, clonedFromWeekId: null };
    setWeeks((prev) => [...prev, week]);
    setExpandedWeekId(week.id);
  }

  /** Elimina una semana completa junto con sus días, ejercicios y series. */
  function removeWeek(weekId) {
    const dayIds = getDaysForWeek(weekId).map((d) => d.id);
    const exIds = dayExercises.filter((e) => dayIds.includes(e.dayId)).map((e) => e.id);
    setWeeks((prev) => prev.filter((w) => w.id !== weekId));
    setDays((prev) => prev.filter((d) => d.weekId !== weekId));
    setDayExercises((prev) => prev.filter((e) => !dayIds.includes(e.dayId)));
    setSets((prev) => prev.filter((s) => !exIds.includes(s.dayExerciseId)));
    if (expandedWeekId === weekId) setExpandedWeekId(null);
  }

  /**
   * Duplicar semana con historial: crea una semana nueva con los mismos
   * días/ejercicios pero sin series (vacíos). Cada ejercicio nuevo guarda
   * `sourceDayExerciseId` apuntando al ejercicio original, para poder
   * mostrar el "récord de la semana pasada" sin importar cómo se
   * reordene o edite después.
   */
  function duplicateWeek(weekId, name) {
    const sourceWeek = weeks.find((w) => w.id === weekId);
    if (!sourceWeek) return;
    const sourceDays = getDaysForWeek(weekId);
    const newOrder = getWeeksForBlock(sourceWeek.blockId).length;
    const newWeek = { id: uid(), blockId: sourceWeek.blockId, order: newOrder, label: (name || "").trim() || `Semana ${newOrder + 1}`, clonedFromWeekId: sourceWeek.id };

    const newDays = [];
    const newDayExercises = [];

    sourceDays.forEach((sourceDay) => {
      const newDay = { id: uid(), weekId: newWeek.id, date: addDaysToDate(sourceDay.date, 7), order: sourceDay.order, name: sourceDay.name, completed: false, isRestDay: !!sourceDay.isRestDay };
      newDays.push(newDay);
      getExercisesForDay(sourceDay.id).forEach((sourceEx) => {
        newDayExercises.push({
          id: uid(),
          dayId: newDay.id,
          catalogExerciseId: sourceEx.catalogExerciseId,
          variantName: sourceEx.variantName,
          order: sourceEx.order,
          sourceDayExerciseId: sourceEx.id,
        });
      });
    });

    setWeeks((prev) => [...prev, newWeek]);
    setDays((prev) => [...prev, ...newDays]);
    setDayExercises((prev) => [...prev, ...newDayExercises]);
    setExpandedWeekId(newWeek.id);
  }

  function confirmAddDay() {
    if (!addDayWeekId || !addDayDate) return;
    const order = getDaysForWeek(addDayWeekId).length;
    const day = { id: uid(), weekId: addDayWeekId, date: addDayDate, order, name: addDayName.trim() || (addDayIsRest ? "Descanso" : `Día ${order + 1}`), completed: false, isRestDay: addDayIsRest };
    setDays((prev) => [...prev, day]);
    setAddDayWeekId(null);
    setAddDayName("");
    setAddDayIsRest(false);
    toast(`"${day.name}" agregado`);
  }

  function renameDay(dayId, name) {
    setDays((prev) => prev.map((d) => (d.id === dayId ? { ...d, name } : d)));
  }
  function editDay(dayId, { name, date, isRestDay }) {
    setDays((prev) => prev.map((d) => (d.id === dayId ? { ...d, name, date, isRestDay } : d)));
  }
  /** Misión 2: marca/desmarca el entrenamiento del día como completado. Sin efecto en días de descanso (ya cuentan solos). */
  function toggleDayCompleted(dayId) {
    const day = days.find((d) => d.id === dayId);
    if (!day) return;
    if (!isEditableDate(day.date)) { toast("Solo puedes editar los últimos 7 días"); return; }
    setDays((prev) => prev.map((d) => (d.id === dayId ? { ...d, completed: !d.completed } : d)));
    if (day.date !== todayISO()) toast("Misión actualizada correctamente");
  }

  /** Marca/desmarca un día (últimos 7) como día de descanso "rápido" (sin crear un día dentro de un bloque). */
  function toggleQuickRestDay(dateStr) {
    if (!isEditableDate(dateStr)) return;
    setRestDayDates((prev) => (prev.includes(dateStr) ? prev.filter((d) => d !== dateStr) : [...prev, dateStr]));
    toast(dateStr === todayISO() ? "Día de descanso registrado" : "Misión actualizada correctamente");
  }
  function confirmEditDay() {
    if (!editDayItem) return;
    editDay(editDayItem.dayId, editDayDraft);
    setEditDayItem(null);
    toast("Día actualizado");
  }

  /** Elimina un día completo junto con sus ejercicios y series. */
  function removeDay(dayId) {
    const exIds = getExercisesForDay(dayId).map((e) => e.id);
    setDays((prev) => prev.filter((d) => d.id !== dayId));
    setDayExercises((prev) => prev.filter((e) => e.dayId !== dayId));
    setSets((prev) => prev.filter((s) => !exIds.includes(s.dayExerciseId)));
    if (selectedDayId === dayId) setSelectedDayId(null);
  }

  /** Copia un día completo (mismo nombre, ejercicios, series con peso/reps/RIR ya configurados) a la semana actual u otra del bloque. */
  function duplicateDay(sourceDayId, targetWeekId, newDate) {
    const sourceDay = days.find((d) => d.id === sourceDayId);
    if (!sourceDay || !targetWeekId || !newDate) return;
    const order = getDaysForWeek(targetWeekId).length;
    const newDay = { id: uid(), weekId: targetWeekId, date: newDate, order, name: sourceDay.name, completed: false, isRestDay: !!sourceDay.isRestDay };
    const newExercises = [];
    const newSets = [];
    getExercisesForDay(sourceDay.id).forEach((ex) => {
      const newEx = { id: uid(), dayId: newDay.id, catalogExerciseId: ex.catalogExerciseId, variantName: ex.variantName, order: ex.order, sourceDayExerciseId: null };
      newExercises.push(newEx);
      getSetsForExercise(ex.id).forEach((s) => {
        newSets.push({ id: uid(), dayExerciseId: newEx.id, order: s.order, weight: s.weight, unit: s.unit, reps: s.reps, rir: s.rir });
      });
    });
    setDays((prev) => [...prev, newDay]);
    setDayExercises((prev) => [...prev, ...newExercises]);
    setSets((prev) => [...prev, ...newSets]);
    toast(`"${newDay.name || "Día"}" copiado correctamente`);
  }

  function confirmCopyDay() {
    duplicateDay(copyDayId, copyDayTargetWeekId, copyDayDate);
    setCopyDayId(null);
  }

  function updateExerciseVariant(dayExerciseId, variantName) {
    setDayExercises((prev) => prev.map((e) => (e.id === dayExerciseId ? { ...e, variantName } : e)));
  }

  /** Edición completa de una serie ya guardada: peso, unidad, reps o RIR. */
  function updateSet(setId, field, value) {
    setSets((prev) => prev.map((s) => (s.id === setId ? { ...s, [field]: field === "unit" ? value : Number(value) } : s)));
  }

  function addExerciseFromPicker(catalogEx) {
    const variantName = (variantDrafts[catalogEx.id] ?? catalogEx.name).trim() || catalogEx.name;
    const existing = getExercisesForDay(exercisePickerDayId);
    // max(order existente)+1 en vez de .length: si el día viene de una semana copiada o tuvo ejercicios
    // eliminados, puede haber huecos en el orden — usar .length chocaría con un order ya usado y
    // dejaría el ejercicio nuevo "atorado" sin poder moverlo arriba de los que ya estaban.
    const order = existing.length === 0 ? 0 : Math.max(...existing.map((e) => e.order)) + 1;
    const newEx = { id: uid(), dayId: exercisePickerDayId, catalogExerciseId: catalogEx.id, variantName, order, sourceDayExerciseId: null };
    setDayExercises((prev) => [...prev, newEx]);
    setExercisePickerDayId(null);
    setExerciseSearch("");
    setVariantDrafts({});
    toast(`"${variantName}" añadido a la rutina`);
  }

  /** Abre el formulario de corrección de músculos de un ejercicio ya cargado (precargado o personalizado). */
  function startEditingExercise(ex) {
    setEditingExercise(ex);
    const primary = ex.targets.find((t) => t.role === P)?.group ?? ex.targets[0]?.group ?? MUSCLE_GROUPS[0];
    const secondaries = ex.targets.filter((t) => t.role === S).map((t) => t.group);
    setEditExerciseDraft({ primary, secondaries });
  }

  /** Guarda los músculos corregidos (principal + secundarios) sobre el ejercicio existente en `catalog`. */
  function saveExerciseEdit() {
    if (!editingExercise || !editExerciseDraft) return;
    const { primary, secondaries } = editExerciseDraft;
    const targets = [{ group: primary, role: P }, ...secondaries.filter((g) => g !== primary).map((g) => ({ group: g, role: S }))];
    setCatalog((prev) => prev.map((c) => (c.id === editingExercise.id ? { ...c, targets } : c)));
    toast(`Músculos de "${editingExercise.name}" actualizados`);
    setEditingExercise(null);
    setEditExerciseDraft(null);
  }

  function addCustomCatalogExercise() {
    const { name, muscleGroup, secondaries } = customExerciseForm;
    if (!name.trim()) return;
    const targets = [{ group: muscleGroup, role: P }, ...secondaries.filter((g) => g !== muscleGroup).map((g) => ({ group: g, role: S }))];
    const entry = { id: uid(), name: name.trim(), targets, isCustom: true };
    setCatalog((prev) => [entry, ...prev]);
    addExerciseFromPicker(entry); // se agrega directo al día y cierra el modal + toast
    setCustomExerciseForm({ name: "", muscleGroup: MUSCLE_GROUPS[0], secondaries: [] });
    setShowCustomExerciseForm(false);
  }

  function removeExercise(dayExerciseId) {
    setDayExercises((prev) => prev.filter((e) => e.id !== dayExerciseId));
    setSets((prev) => prev.filter((s) => s.dayExerciseId !== dayExerciseId));
  }

  /** Reordenamiento: mueve un ejercicio una posición arriba/abajo dentro de su día. */
  function moveExercise(dayId, exerciseId, direction) {
    const list = getExercisesForDay(dayId);
    const idx = list.findIndex((e) => e.id === exerciseId);
    const swapIdx = idx + direction;
    if (swapIdx < 0 || swapIdx >= list.length) return;
    const a = list[idx], b = list[swapIdx];
    setDayExercises((prev) => prev.map((e) => {
      if (e.id === a.id) return { ...e, order: b.order };
      if (e.id === b.id) return { ...e, order: a.order };
      return e;
    }));
  }

  function updateSetDraft(dayExerciseId, field, value) {
    setSetDrafts((prev) => ({ ...prev, [dayExerciseId]: { weight: "", unit: "kg", reps: "", rir: "", ...prev[dayExerciseId], [field]: value } }));
  }

  function confirmAddSet(dayExerciseId) {
    const draft = setDrafts[dayExerciseId] || { weight: "", unit: "kg", reps: "", rir: "" };
    const weight = Number(draft.weight), reps = Number(draft.reps), rir = draft.rir === "" ? 0 : Number(draft.rir);
    if (!weight || weight <= 0 || !reps || reps <= 0) return;
    const order = getSetsForExercise(dayExerciseId).length;
    const set = { id: uid(), dayExerciseId, order, weight, unit: draft.unit || "kg", reps, rir };
    setSets((prev) => [...prev, set]);
    setSetDrafts((prev) => ({ ...prev, [dayExerciseId]: { weight: draft.weight, unit: draft.unit, reps: "", rir: "" } }));
  }

  function removeSet(setId) {
    setSets((prev) => prev.filter((s) => s.id !== setId));
  }

  const filteredCatalog = catalog.filter((e) =>
    e.name.toLowerCase().includes(exerciseSearch.toLowerCase()) &&
    (!exerciseMuscleFilter || e.targets?.some((t) => MUSCLE_FILTER_GROUPS[exerciseMuscleFilter].includes(t.group)))
  );

  /** Junta todo el estado persistido de la app en un solo objeto (misma forma que se guarda en localStorage). */
  function collectAllData() {
    return {
      profile, steps, gymDays, activityMode, generalActivityLevel, goal, deficitAmount, surplusAmount, proteinPerKg, fatPercent,
      foods, mealTemplates, mealCount, meals, account, weightLogs, measurementLogs, measurementFreq, recentFoodIds, stepsCompletedDates, restDayDates,
      nutritionDate, nutritionHistory, calorieTargets, dailyDefault,
      catalog, blocks, weeks, days, dayExercises, sets,
    };
  }

  function exportToJson() {
    const blob = new Blob([JSON.stringify(collectAllData(), null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `TestApp_Backup_${todayISO()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    toast("Copia de seguridad descargada");
  }

  function handleImportFile(e) {
    const file = e.target.files?.[0];
    e.target.value = ""; // permite volver a elegir el mismo archivo después
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      let parsed;
      try {
        parsed = JSON.parse(reader.result);
      } catch {
        toast("El archivo no es un JSON válido");
        return;
      }
      if (!parsed || typeof parsed !== "object" || !("profile" in parsed || "meals" in parsed)) {
        toast("Ese archivo no tiene el formato de un respaldo de la app");
        return;
      }
      askConfirm("¿Deseas restaurar esta copia de seguridad? Se reemplazarán los datos actuales.", () => applyImportedData(parsed));
    };
    reader.readAsText(file);
  }

  function applyImportedData(d) {
    setProfile(d.profile ?? profile);
    setSteps(d.steps ?? steps);
    setGymDays(d.gymDays ?? gymDays);
    setActivityMode(d.activityMode ?? activityMode);
    setGeneralActivityLevel(d.generalActivityLevel ?? generalActivityLevel);
    setGoal(d.goal ?? goal);
    setDeficitAmount(d.deficitAmount ?? deficitAmount);
    setSurplusAmount(d.surplusAmount ?? surplusAmount);
    setProteinPerKg(d.proteinPerKg ?? proteinPerKg);
    setFatPercent(d.fatPercent ?? fatPercent);
    setFoods(d.foods ?? foods);
    setMealTemplates(d.mealTemplates ?? mealTemplates);
    setMealCount(d.mealCount ?? mealCount);
    setMeals(d.meals ?? meals);
    setAccount(d.account ?? account);
    setWeightLogs(d.weightLogs ?? weightLogs);
    setMeasurementLogs(d.measurementLogs ?? measurementLogs);
    setMeasurementFreq(d.measurementFreq ?? measurementFreq);
    setRecentFoodIds(d.recentFoodIds ?? recentFoodIds);
    setStepsCompletedDates(d.stepsCompletedDates ?? stepsCompletedDates);
    setRestDayDates(d.restDayDates ?? restDayDates);
    setNutritionDate(d.nutritionDate ?? nutritionDate);
    setNutritionHistory(d.nutritionHistory ?? nutritionHistory);
    setCalorieTargets(d.calorieTargets ?? calorieTargets);
    setDailyDefault(d.dailyDefault ?? dailyDefault);
    setCatalog(d.catalog ?? catalog);
    setBlocks(d.blocks ?? blocks);
    setWeeks(d.weeks ?? weeks);
    setDays(d.days ?? days);
    setDayExercises(d.dayExercises ?? dayExercises);
    setSets(d.sets ?? sets);
    setShowAccountModal(false);
    setAppView("inicio");
    toast("Datos restaurados con éxito");
  }

  useEffect(() => {
    const data = {
      profile, steps, gymDays, activityMode, generalActivityLevel, goal, deficitAmount, surplusAmount, proteinPerKg, fatPercent,
      foods, mealTemplates, mealCount, meals, account, weightLogs, measurementLogs, measurementFreq, recentFoodIds, stepsCompletedDates, restDayDates,
      nutritionDate, nutritionHistory, calorieTargets, dailyDefault,
      catalog, blocks, weeks, days, dayExercises, sets,
    };
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); } catch {}
  }, [profile, steps, gymDays, activityMode, generalActivityLevel, goal, deficitAmount, surplusAmount, proteinPerKg, fatPercent,
      foods, mealTemplates, mealCount, meals, account, weightLogs, measurementLogs, measurementFreq, recentFoodIds, stepsCompletedDates, restDayDates,
      nutritionDate, nutritionHistory, calorieTargets, dailyDefault,
      catalog, blocks, weeks, days, dayExercises, sets]);

  return (
    <div style={{
      "--top": "#1F2023", "--sheet": "#131314", "--navbg": "#1B1C1F", "--bg": "#131314",
      "--panel": "#1E1F22", "--panel2": "#2A2B2F", "--field": "#2B2C30", "--track": "#36373C", "--border": "#303135",
      "--accent": "#A8C7FA", "--accent2": "#6FDDB9", "--accent-container": "#004A77", "--on-accent-container": "#C2E7FF",
      "--success": "#6DD58C", "--protein": "#F48FB1", "--carbs": "#8AB4F8", "--fat": "#FDD663",
      "--text": "#E3E3E3", "--text-dim": "#A9ADB3", "--danger": "#FF8A80",
      "--font": "'Google Sans Flex', 'Google Sans', 'Roboto Flex', 'Roboto', system-ui, sans-serif",
      background: "var(--sheet)", minHeight: "100vh", fontFamily: "var(--font)", fontVariantNumeric: "tabular-nums",
      color: "var(--text)", padding: "18px 14px 96px", boxSizing: "border-box",
    }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Google+Sans+Flex:wght@400;500;600&display=swap');
        @import url('https://fonts.googleapis.com/css2?family=Roboto+Flex:wght@400..700&display=swap');
        * { box-sizing: border-box; }
        button { font-family: inherit; -webkit-tap-highlight-color: transparent; }
        button:active { filter: brightness(1.15); }
        input, select, textarea { font-family: inherit; }
        input:focus, select:focus { border-color: var(--accent) !important; }
        button:focus-visible, input:focus-visible, select:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
        ::selection { background: var(--accent); color: #0E1116; }
        @media (prefers-reduced-motion: reduce) { * { transition: none !important; animation: none !important; } }
      `}</style>

      <div style={{ maxWidth: 460, margin: "0 auto" }}>
        <div style={{ background: "var(--top)", margin: "-18px -14px 0", padding: appView === "inicio" ? "18px 14px 6px" : "18px 14px 46px", position: "relative" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, minHeight: 48 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0 }}>
              {appView !== "inicio" ? (
                <button onClick={() => setAppView("inicio")} style={{ ...backBtnStyle, background: "var(--panel2)" }}><ArrowLeft size={20} color="var(--text)" /></button>
              ) : (
                <div style={{ width: 44, height: 44, borderRadius: 16, background: "var(--accent-container)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                  <GaugeIcon size={22} color="var(--on-accent-container)" />
                </div>
              )}
              <div style={{ fontSize: 22, fontWeight: 500, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                {appView === "inicio" && "TestApp"}
                {appView === "perfil" && "Datos"}
                {appView === "nutricion" && "Nutrición"}
                {appView === "entrenamiento" && "Entrenamiento"}
                {appView === "progreso" && "Progreso corporal"}
              </div>
            </div>
            {appView === "inicio" && (
              <button onClick={() => setShowAccountModal(true)} title="Cuenta" style={{ width: 46, height: 46, borderRadius: "50%", padding: 3, border: "none", background: "conic-gradient(#4285F4 0 25%, #34A853 0 50%, #FBBC05 0 75%, #EA4335 0)", cursor: "pointer", flexShrink: 0 }}>
                <div style={{ width: "100%", height: "100%", borderRadius: "50%", background: "var(--panel2)", border: "2px solid var(--top)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <User size={20} color="var(--text)" />
                </div>
              </button>
            )}
          </div>
          {appView !== "inicio" && <div style={{ position: "absolute", left: 0, right: 0, bottom: -1, height: 28, background: "var(--sheet)", borderRadius: "28px 28px 0 0" }} />}
        </div>

        {/* -------------------- PANTALLA: INICIO -------------------- */}
        {appView === "inicio" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>

          {(() => {
            const kcalLeft = Math.max(targetCalories - totals.kcal, 0);
            const pLeft = Math.max(targetProtein - totals.p, 0);
            const cLeft = Math.max(targetCarbs - totals.c, 0);
            const fLeft = Math.max(targetFat - totals.f, 0);
            const overBudget = totals.kcal > targetCalories;
            const mealsDone = meals.filter((m) => m.completed).length;
            const nextWorkout = getNextWorkoutDay();

            // Misión 1 — Nutrición: tolerancia ±100 kcal o ±5% del objetivo, lo que sea mayor.
            const kcalTolerance = Math.max(100, targetCalories * 0.05);
            const nutritionMissionDone = Math.abs(totals.kcal - targetCalories) <= kcalTolerance;

            // Misión 2 — Entrenamiento: día programado completado, o marcado como descanso rápido desde el Dashboard.
            const todayStr = todayISO();
            const quickRestToday = restDayDates.includes(todayStr);
            const todaysWorkout = nextWorkout?.when === "Hoy" ? nextWorkout.day : null;
            const trainingMissionDone = quickRestToday || !!todaysWorkout?.completed || !!todaysWorkout?.isRestDay;

            // Misión 3 — Pasos: se compara contra la fecha de hoy, se "resetea" solo cada día.
            const stepsMissionDone = stepsCompletedDates.includes(todayISO());

            return (
              <>
                <div style={{ background: "var(--top)", margin: "0 -14px", padding: "6px 14px 50px", position: "relative" }}>
                  <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", margin: "2px 6px 14px" }}>
                    <div style={{ fontSize: 30, fontWeight: 500 }}>Hoy</div>
                    <div style={{ fontSize: 13, color: "var(--text-dim)", textTransform: "capitalize" }}>{new Date().toLocaleDateString("es-MX", { weekday: "long", day: "numeric", month: "long" })}</div>
                  </div>
                  <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
                    <div style={{ flex: "0 0 47%", minWidth: 0 }}>
                      <ProgressRing pct={targetCalories > 0 ? (totals.kcal / targetCalories) * 100 : 0} size={210} color={ringColor(targetCalories > 0 ? (totals.kcal / targetCalories) * 100 : 0)}>
                        <div style={{ fontSize: 32, fontWeight: 500, lineHeight: 1 }}>{round(totals.kcal)}</div>
                        <div style={{ fontSize: 12, color: "var(--text-dim)", marginTop: 4 }}>de {round(targetCalories)} kcal</div>
                      </ProgressRing>
                    </div>
                    <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 8 }}>
                      <StatTile tone="green" icon={UtensilsCrossed} label="Comidas" value={`${mealsDone} de ${mealCount}`} onClick={() => setAppView("nutricion")} />
                      <StatTile tone="grey" icon={Dumbbell} label="Entreno" value={quickRestToday ? "Descanso" : trainingMissionDone ? "Completado" : todaysWorkout ? "Pendiente hoy" : nextWorkout ? nextWorkout.when : "Sin plan"} onClick={() => setAppView("entrenamiento")} />
                      <StatTile tone="purple" icon={Footprints} label="Pasos" value={stepsMissionDone ? "Meta cumplida" : `Meta ${steps.toLocaleString("es-MX")}`} />
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: 10, marginTop: 18 }}>
                    <PillButton icon={Plus} onClick={() => setAppView("nutricion")}>Registrar</PillButton>
                    <PillButton icon={Dumbbell} onClick={() => setAppView("entrenamiento")}>Iniciar</PillButton>
                  </div>
                  <div style={{ marginTop: 10 }}>
                    <PillButton icon={User} full onClick={() => setAppView("perfil")}>Datos</PillButton>
                  </div>
                  <div style={{ position: "absolute", left: 0, right: 0, bottom: -1, height: 28, background: "var(--sheet)", borderRadius: "28px 28px 0 0" }} />
                </div>

                <Panel>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 7, fontFamily: "var(--font)", fontWeight: 600, fontSize: 13, color: "var(--text-dim)" }}>
                      <UtensilsCrossed size={14} color="var(--accent)" /> Hoy en nutrición
                    </div>
                    {nutritionMissionDone && <span style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 11, fontWeight: 600, color: "var(--success)" }}><CheckCircle2 size={14} /> Misión cumplida</span>}
                  </div>
                  {overBudget && !nutritionMissionDone ? (
                    <div style={{ fontSize: 14, fontWeight: 600, color: "var(--danger)" }}>Te pasaste por {round(totals.kcal - targetCalories)} kcal</div>
                  ) : (
                    <div style={{ fontSize: 14, fontWeight: 600, display: "flex", flexWrap: "wrap", alignItems: "center", gap: 6 }}>
                      {nutritionMissionDone ? (
                        <span style={{ color: "var(--text)" }}>Dentro de tu rango de {round(kcalTolerance)} kcal <span style={{ color: "var(--success)" }}>✓</span></span>
                      ) : (
                        <>
                          Te faltan <span style={{ color: "var(--accent)" }}>{round(kcalLeft)} kcal</span> ·
                          <span style={{ display: "inline-flex", alignItems: "center", gap: 3, color: "var(--protein)" }}><CategoryIcon category="proteina" size={13} /> {round(pLeft)}g</span> ·
                          <span style={{ display: "inline-flex", alignItems: "center", gap: 3, color: "var(--carbs)" }}><CategoryIcon category="carbohidrato" size={13} /> {round(cLeft)}g</span> ·
                          <span style={{ display: "inline-flex", alignItems: "center", gap: 3, color: "var(--fat)" }}><CategoryIcon category="grasa" size={13} /> {round(fLeft)}g</span>
                        </>
                      )}
                    </div>
                  )}
                  <div style={{ fontSize: 12, color: "var(--text-dim)", marginTop: 6 }}>
                    {mealsDone === mealCount ? "Todas tus comidas completadas ✓" : `Faltan ${mealCount - mealsDone} de ${mealCount} comidas por completar`}
                  </div>
                </Panel>

                <Panel>
                  <div style={{ display: "flex", alignItems: "center", gap: 7, fontFamily: "var(--font)", fontWeight: 600, fontSize: 13, marginBottom: 8, color: "var(--text-dim)" }}>
                    <Dumbbell size={14} color="var(--accent)" /> Entrenamiento
                  </div>
                  {quickRestToday ? (
                    <div style={{ fontSize: 13.5, fontWeight: 600, color: "var(--text)", display: "flex", alignItems: "center", gap: 6 }}>
                      <Moon size={15} color="var(--accent2)" /> Hoy: Día de descanso <CheckCircle2 size={14} color="var(--success)" />
                    </div>
                  ) : nextWorkout ? (
                    trainingMissionDone ? (
                      <div style={{ fontSize: 13.5, fontWeight: 600, color: "var(--text)", display: "flex", alignItems: "center", gap: 6 }}>
                        <CheckCircle2 size={15} color="var(--success)" /> Entrenamiento de hoy logrado — {nextWorkout.day.name || "Día"}
                      </div>
                    ) : (
                      <div style={{ fontSize: 13.5, fontWeight: 600 }}>
                        Próximo entreno: <span style={{ color: "var(--accent2)" }}>{nextWorkout.when} — {nextWorkout.day.name || "Día"}</span>
                      </div>
                    )
                  ) : (
                    <div style={{ fontSize: 12.5, color: "var(--text-dim)" }}>No tienes días de entrenamiento programados.</div>
                  )}
                  {todaysWorkout && !quickRestToday && (
                    <button
                      onClick={() => toggleDayCompleted(todaysWorkout.id)}
                      style={{ marginTop: 10, width: "100%", padding: "8px", borderRadius: 18, border: "none", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 6, fontWeight: 600, fontSize: 12, background: trainingMissionDone ? "var(--success)" : "var(--panel2)", color: trainingMissionDone ? "#0E1116" : "var(--text-dim)" }}
                    >
                      {trainingMissionDone ? <CheckCircle2 size={14} /> : <Circle size={14} />}
                      {trainingMissionDone ? "Completado hoy" : "Marcar como completado"}
                    </button>
                  )}
                  {!todaysWorkout && (
                    <button
                      onClick={() => toggleQuickRestDay(todayStr)}
                      style={{ marginTop: 10, width: "100%", padding: "8px", borderRadius: 18, border: quickRestToday ? "none" : "1px dashed var(--border)", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 6, fontWeight: 600, fontSize: 12, background: quickRestToday ? "var(--success)" : "transparent", color: quickRestToday ? "#0E1116" : "var(--accent2)" }}
                    >
                      {quickRestToday ? <CheckCircle2 size={14} /> : <Moon size={13} />}
                      {quickRestToday ? "Día de descanso ✓ (toca para deshacer)" : "Es mi día de descanso 💤"}
                    </button>
                  )}
                </Panel>

                <Panel>
                  <div style={{ display: "flex", alignItems: "center", gap: 7, fontFamily: "var(--font)", fontWeight: 600, fontSize: 13, marginBottom: 8, color: "var(--text-dim)" }}>
                    <Footprints size={14} color="var(--accent)" /> Pasos diarios
                  </div>
                  <div style={{ fontSize: 12.5, color: "var(--text-dim)", marginBottom: 10 }}>Meta configurada en Datos: {steps.toLocaleString("es-MX")} pasos</div>
                  <button
                    onClick={toggleStepsToday}
                    style={{ width: "100%", padding: "9px", borderRadius: 18, border: "none", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 6, fontWeight: 600, fontSize: 12.5, background: stepsMissionDone ? "var(--success)" : "var(--panel2)", color: stepsMissionDone ? "#0E1116" : "var(--text-dim)" }}
                  >
                    {stepsMissionDone ? <CheckCircle2 size={15} /> : <Circle size={15} />}
                    {stepsMissionDone ? "Meta de pasos cumplida hoy ✓" : "¿Cumpliste tu meta de pasos hoy?"}
                  </button>
                </Panel>
              </>
            );
          })()}

          <Panel>
            <div style={{ display: "flex", alignItems: "center", gap: 7, fontFamily: "var(--font)", fontWeight: 600, fontSize: 13, marginBottom: 12, color: "var(--text-dim)" }}>
              <CalendarClock size={14} color="var(--accent)" /> Calendario de consistencia
            </div>
            <ConsistencyCalendar getDayStatus={getDayMissionStatus} onSelectDate={setEditMissionsDate} />
          </Panel>
        </div>
        )}

        {appView === "nutricion" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <Panel style={{ paddingTop: 22 }}>
            <CalorieGauge consumed={totals.kcal} target={targetCalories} />
            <div style={{ marginTop: 18 }}>
              <MacroBar icon={Beef} label="Proteína" consumed={totals.p} target={targetProtein} color="var(--protein)" />
              <MacroBar icon={Wheat} label="Carbohidratos" consumed={totals.c} target={targetCarbs} color="var(--carbs)" />
              <MacroBar icon={Droplet} label="Grasas" consumed={totals.f} target={targetFat} color="var(--fat)" />
              <MacroBar icon={Leaf} label="Fibra" consumed={totals.fiber} target={FIBER_TARGET} color="var(--accent2)" />
            </div>
          </Panel>

          <button
            onClick={() => { setShowFoodEditor(true); setEditFoodSearch(""); setEditingFood(null); }}
            style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 6, width: "100%", padding: "8px", borderRadius: 18, border: "1px dashed color-mix(in srgb, var(--accent2) 33%, transparent)", background: "color-mix(in srgb, var(--accent2) 5%, transparent)", color: "var(--accent2)", fontWeight: 600, fontSize: 12, cursor: "pointer" }}
          >
            <Pencil size={13} /> Editar valores de un alimento
          </button>

          <Panel>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
                <Bell size={15} color="var(--accent)" style={{ flexShrink: 0 }} />
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 13, fontWeight: 600 }}>Recordatorios de comida</div>
                  <div style={{ fontSize: 11, color: "var(--text-dim)" }}>
                    {notifPermission === "granted" && "Notificaciones activadas"}
                    {notifPermission === "denied" && "Bloqueadas — actívalas desde ajustes del navegador"}
                    {notifPermission === "default" && "Ponle hora a cada comida y activa las notificaciones"}
                    {notifPermission === "unsupported" && "Tu navegador no las soporta"}
                  </div>
                </div>
              </div>
              {notifPermission !== "granted" && notifPermission !== "unsupported" && (
                <button onClick={requestNotificationPermission} style={{ flexShrink: 0, padding: "8px 12px", borderRadius: 18, border: "none", background: "var(--accent)", color: "#0E1116", fontWeight: 600, fontSize: 12, cursor: "pointer" }}>
                  Activar
                </button>
              )}
              {notifPermission === "granted" && <CheckCircle2 size={18} color="var(--success)" style={{ flexShrink: 0 }} />}
            </div>
          </Panel>

          <Panel>
            <div style={{ fontWeight: 600, fontSize: 15, marginBottom: 4 }}>Comidas predeterminadas</div>
            <div style={{ fontSize: 12.5, color: "var(--text-dim)", lineHeight: 1.45, marginBottom: 12 }}>
              {dailyDefault && dailyDefault.length > 0
                ? `Cada día nuevo empieza con tus ${dailyDefault.length} comidas (${round(dailyDefault.reduce((a, d) => a + d.items.reduce((x, i) => x + i.kcal, 0), 0))} kcal), sin marcar. Puedes editar o agregar extras en un día sin cambiar la plantilla.`
                : "Guarda tus comidas de hoy como base: cada día nuevo se cargarán solas, listas para palomear."}
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <button
                onClick={() => {
                  if (!meals.some((m) => m.items.length > 0)) { toast("Agrega alimentos a tus comidas primero"); return; }
                  askConfirm(`Tus ${meals.length} comidas de hoy, con sus alimentos y recordatorios, se cargarán sin marcar cada día nuevo.${dailyDefault ? " Esto reemplaza tu plantilla anterior." : ""} Cambiar un día después no modifica la plantilla.`, saveDailyDefault, { title: "¿Guardar como predeterminadas?", confirmLabel: "Guardar", tone: "neutral" });
                }}
                style={dashedButtonStyle}
              >
                <Copy size={14} /> {dailyDefault ? "Actualizar con las comidas de hoy" : "Guardar comidas de hoy como predeterminadas"}
              </button>
              {dailyDefault && dailyDefault.length > 0 && (
                <div style={{ display: "flex", gap: 8 }}>
                  <button
                    onClick={() => askConfirm("Las comidas de hoy se reemplazarán por tu plantilla, sin marcar. Lo que tengas registrado hoy se sustituye.", loadDailyDefault, { title: "¿Cargar comidas predeterminadas?", confirmLabel: "Cargar", tone: "neutral" })}
                    style={{ ...dashedButtonStyle, flex: 1 }}
                  >
                    Cargar en hoy
                  </button>
                  <button
                    onClick={() => askConfirm("Los días nuevos empezarán con las comidas vacías. Tus registros no cambian.", clearDailyDefault, { title: "¿Quitar plantilla?", confirmLabel: "Quitar" })}
                    style={{ ...dashedButtonStyle, flex: 1, color: "var(--text-dim)" }}
                  >
                    Quitar plantilla
                  </button>
                </div>
              )}
            </div>
          </Panel>

          {meals.map((meal) => {
            const mealTotal = meal.items.reduce((s, i) => s + i.kcal, 0);
            const mealMacros = meal.items.reduce((a, i) => ({ p: a.p + i.p, c: a.c + i.c, f: a.f + i.f, fiber: a.fiber + (i.fiber || 0) }), { p: 0, c: 0, f: 0, fiber: 0 });
            return (
              <Panel key={meal.id}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4, gap: 8 }}>
                  <button onClick={() => toggleMealCompleted(meal.id)} style={{ background: "none", border: "none", cursor: "pointer", padding: 0, display: "flex", flexShrink: 0 }} title="Marcar comida como completada">
                    {meal.completed ? <CheckCircle2 size={20} color="var(--success)" /> : <Circle size={20} color="var(--text-dim)" />}
                  </button>
                  <input
                    value={meal.name}
                    onChange={(e) => renameMeal(meal.id, e.target.value)}
                    style={{ background: "transparent", border: "none", outline: "none", color: "var(--text)", fontFamily: "var(--font)", fontWeight: 600, fontSize: 16, padding: 0, minWidth: 0, flex: 1, textDecoration: meal.completed ? "line-through" : "none", opacity: meal.completed ? 0.75 : 1 }}
                  />
                  <div style={{ fontFamily: "var(--font)", fontSize: 13, color: "var(--text-dim)", flexShrink: 0 }}>{round(mealTotal)} kcal</div>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 8 }}>
                  <Bell size={11} color="var(--text-dim)" />
                  <input
                    type="time"
                    value={meal.reminderTime || ""}
                    onChange={(e) => updateMealReminder(meal.id, e.target.value)}
                    style={{ ...inputStyle, width: "auto", padding: "3px 7px", fontSize: 11, color: meal.reminderTime ? "var(--accent2)" : "var(--text-dim)" }}
                  />
                  <span style={{ fontSize: 10, color: "var(--text-dim)" }}>{meal.reminderTime ? "recordatorio" : "sin recordatorio"}</span>
                </div>
                <div style={{ display: "flex", gap: 10, fontSize: 11, fontFamily: "var(--font)", marginBottom: 10 }}>
                  <span style={{ color: "var(--protein)" }}>P {round(mealMacros.p)}g</span>
                  <span style={{ color: "var(--carbs)" }}>C {round(mealMacros.c)}g</span>
                  <span style={{ color: "var(--fat)" }}>G {round(mealMacros.f)}g</span>
                  <span style={{ color: "var(--accent2)" }}>F {round(mealMacros.fiber)}g</span>
                </div>

                {meal.items.length > 0 && (
                  <div style={{ marginBottom: 10 }}>
                    {meal.items.map((item) => (
                      <SwipeableItem
                        key={item.id}
                        onSwipeRight={() => { setEditGramsItem({ mealId: meal.id, itemId: item.id }); setEditGramsDraft(String(item.grams)); }}
                        onSwipeLeft={() => askConfirm(`¿Eliminar "${item.name}" de esta comida?`, () => removeFromMeal(meal.id, item.id))}
                      >
                        <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "7px 0", borderBottom: "1px solid var(--border)" }}>
                          <FoodIcon food={item} size={32} />
                          <div style={{ minWidth: 0 }}>
                            <div style={{ fontSize: 13, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{item.name}</div>
                            <div style={{ fontSize: 11, color: "var(--text-dim)" }}>
                              {item.grams} g · {round(item.kcal)} kcal · P {round(item.p)}g · C {round(item.c)}g · G {round(item.f)}g · F {round(item.fiber || 0)}g
                            </div>
                          </div>
                        </div>
                      </SwipeableItem>
                    ))}
                  </div>
                )}

                <button onClick={() => openPicker(meal.id)} style={dashedButtonStyle}>
                  <Plus size={16} /> Agregar alimento
                </button>
                <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                  {mealTemplates.length > 0 && (
                    <button onClick={() => setTemplatePickerMealId(meal.id)} style={{ ...dashedButtonStyle, flex: 1, borderColor: "var(--accent2)", color: "var(--accent2)" }}>
                      <Copy size={14} /> Usar guardada
                    </button>
                  )}
                  {meal.items.length > 0 && (
                    <button onClick={() => { setSaveTemplateMealId(meal.id); setTemplateNameDraft(meal.name); }} style={{ ...dashedButtonStyle, flex: 1 }}>
                      Guardar como plantilla
                    </button>
                  )}
                </div>
              </Panel>
            );
          })}

          {/* -------- Historial de días pasados -------- */}
          {nutritionHistory.length > 0 && (
            <Panel>
              <div
                onClick={() => setHistoryPanelOpen((o) => !o)}
                style={{ display: "flex", justifyContent: "space-between", alignItems: "center", cursor: "pointer", marginBottom: historyPanelOpen ? 10 : 0 }}
              >
                <div style={{ fontFamily: "var(--font)", fontWeight: 600, fontSize: 15, color: "var(--text-dim)" }}>
                  Historial de días pasados
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
                  <span style={{ fontSize: 11, color: "var(--text-dim)", fontFamily: "var(--font)" }}>{nutritionHistory.length} día{nutritionHistory.length !== 1 ? "s" : ""}</span>
                  {historyPanelOpen ? <ChevronUp size={16} color="var(--text-dim)" /> : <ChevronDown size={16} color="var(--text-dim)" />}
                </div>
              </div>
              <div style={{ maxHeight: historyPanelOpen ? 4000 : 0, opacity: historyPanelOpen ? 1 : 0, overflow: "hidden", transition: "max-height .35s ease, opacity .25s ease" }}>
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {[...nutritionHistory].sort((a, b) => b.date.localeCompare(a.date)).map((day) => {
                  const open = historyOpenDate === day.date;
                  const dayTarget = targetFor(day.date);
                  const tol = Math.max(100, dayTarget * 0.05);
                  const fulfilled = Math.abs(day.totals.kcal - dayTarget) <= tol;
                  return (
                    <div key={day.date} style={{ border: "1px solid var(--border)", borderRadius: 18, background: "var(--panel2)", overflow: "hidden" }}>
                      <div onClick={() => setHistoryOpenDate(open ? null : day.date)} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 12px", cursor: "pointer" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
                          <div style={{ fontSize: 13, fontWeight: 600, flexShrink: 0 }}>{formatDateEs(day.date)}</div>
                          <span style={{
                            fontSize: 9.5, fontWeight: 600, padding: "2px 7px", borderRadius: 28, flexShrink: 0,
                            color: fulfilled ? "var(--success)" : "var(--fat)",
                            background: fulfilled ? "color-mix(in srgb, var(--success) 10%, transparent)" : "color-mix(in srgb, var(--fat) 10%, transparent)",
                            border: `1px solid color-mix(in srgb, ${fulfilled ? "var(--success)" : "var(--fat)"} 33%, transparent)`,
                          }}>
                            {fulfilled ? "Cumplido" : "Incompleto"}
                          </span>
                        </div>
                        <div style={{ display: "flex", alignItems: "center", gap: 10, flexShrink: 0 }}>
                          <div style={{ fontFamily: "var(--font)", fontSize: 12, color: "var(--text-dim)" }}>{round(day.totals.kcal)} kcal</div>
                          <button
                            onClick={(e) => { e.stopPropagation(); askConfirm(`¿Eliminar el registro del ${formatDateEs(day.date)} del historial?`, () => removeHistoryDay(day.date)); }}
                            style={{ background: "none", border: "none", cursor: "pointer", color: "var(--danger)", padding: 2 }}
                          >
                            <Trash2 size={14} />
                          </button>
                          {open ? <ChevronUp size={16} color="var(--text-dim)" /> : <ChevronDown size={16} color="var(--text-dim)" />}
                        </div>
                      </div>
                      <div style={{ maxHeight: open ? 2000 : 0, opacity: open ? 1 : 0, overflow: "hidden", transition: "max-height .35s ease, opacity .25s ease" }}>
                        <div style={{ padding: "0 12px 12px" }}>
                          <div style={{ display: "flex", gap: 12, fontSize: 11.5, fontFamily: "var(--font)", marginBottom: 10, flexWrap: "wrap" }}>
                            <span style={{ color: "var(--protein)" }}>P {round(day.totals.p)}g</span>
                            <span style={{ color: "var(--carbs)" }}>C {round(day.totals.c)}g</span>
                            <span style={{ color: "var(--fat)" }}>G {round(day.totals.f)}g</span>
                            <span style={{ color: "var(--accent2)" }}>F {round(day.totals.fiber || 0)}g</span>
                          </div>
                          {day.meals.filter((m) => m.items.length > 0).map((m) => (
                            <div key={m.id} style={{ marginBottom: 8 }}>
                              <div style={{ fontSize: 12, fontWeight: 600, color: "var(--text)", marginBottom: 3 }}>
                                {m.completed && "✓ "}{m.name}
                              </div>
                              {m.items.map((it) => (
                                <div key={it.id} style={{ fontSize: 11, color: "var(--text-dim)", paddingLeft: 8 }}>
                                  {it.name} · {it.grams}g · {round(it.kcal)} kcal
                                </div>
                              ))}
                            </div>
                          ))}
                          <button
                            onClick={() => askConfirm(`Se copiarán las comidas del ${formatDateEs(day.date)} a tu registro de hoy. Los alimentos se suman a lo que ya tengas hoy; no se quita nada.`, () => copyHistoryDayToToday(day), { title: "¿Usar estas comidas hoy?", confirmLabel: "Copiar a hoy", tone: "neutral" })}
                            style={{ ...dashedButtonStyle, marginTop: 6 }}
                          >
                            <Copy size={14} /> Usar estas comidas hoy
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
              </div>
            </Panel>
          )}

          {/* -------- Calculadora de equivalencias -------- */}
          {(() => {
            const eqFoods = foods.filter((f) => foodCategory(f) === eqCategory);
            const originFood = eqFoods.find((f) => f.id === eqOriginId) ?? eqFoods[0] ?? null;
            const destFood = eqFoods.find((f) => f.id === eqDestId) ?? eqFoods.find((f) => f.id !== originFood?.id) ?? eqFoods[0] ?? null;
            const result = calcEquivalence(originFood, Number(eqOriginGrams), destFood, eqCategory);
            return (
              <Panel>
                <div style={{ fontFamily: "var(--font)", fontWeight: 600, fontSize: 15, marginBottom: 10, color: "var(--text-dim)" }}>
                  Calculadora de equivalencias
                </div>
                <div style={{ fontSize: 11.5, color: "var(--text-dim)", marginBottom: 12, lineHeight: 1.5 }}>
                  Cuántos gramos de un alimento necesitas para igualar el macro principal de otro.
                </div>

                <Field label="Categoría a comparar">
                  <ToggleGroup options={MACRO_CATEGORIES} value={eqCategory} onChange={(v) => { setEqCategory(v); setEqOriginId(null); setEqDestId(null); }} />
                </Field>

                {eqFoods.length < 2 ? (
                  <div style={{ fontSize: 12, color: "var(--text-dim)" }}>Necesitas al menos 2 alimentos en esta categoría para comparar.</div>
                ) : (
                  <>
                    <div style={{ display: "flex", gap: 8, alignItems: "flex-end", marginBottom: 4 }}>
                      <Field label="Origen">
                        <select style={selectStyle} value={originFood?.id} onChange={(e) => setEqOriginId(e.target.value)}>
                          {eqFoods.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
                        </select>
                      </Field>
                      <Field label="Gramos">
                        <input type="number" style={{ ...inputStyle, width: 72 }} value={eqOriginGrams} onChange={(e) => setEqOriginGrams(e.target.value)} />
                      </Field>
                    </div>
                    <Field label="Reemplazar por (destino)">
                      <select style={selectStyle} value={destFood?.id} onChange={(e) => setEqDestId(e.target.value)}>
                        {eqFoods.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
                      </select>
                    </Field>

                    {result && (
                      <div style={{ marginTop: 6, padding: 14, borderRadius: 18, background: "var(--panel2)", border: `1px solid color-mix(in srgb, ${MACRO_CATEGORIES.find((c) => c.value === eqCategory).color} 27%, transparent)` }}>
                        <div style={{ fontSize: 11, color: "var(--text-dim)", marginBottom: 4 }}>Necesitas</div>
                        <div style={{ fontFamily: "var(--font)", fontSize: 24, fontWeight: 600, color: MACRO_CATEGORIES.find((c) => c.value === eqCategory).color, marginBottom: 12 }}>
                          {round(result.destGrams)} g de {destFood.name}
                        </div>
                        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
                          <thead>
                            <tr style={{ color: "var(--text-dim)", textAlign: "right" }}>
                              <th style={{ textAlign: "left", fontWeight: 500, paddingBottom: 6 }}></th>
                              <th style={{ fontWeight: 500, paddingBottom: 6 }}>Kcal</th>
                              <th style={{ fontWeight: 500, paddingBottom: 6, color: "var(--protein)" }}>P</th>
                              <th style={{ fontWeight: 500, paddingBottom: 6, color: "var(--carbs)" }}>C</th>
                              <th style={{ fontWeight: 500, paddingBottom: 6, color: "var(--fat)" }}>G</th>
                              <th style={{ fontWeight: 500, paddingBottom: 6, color: "var(--accent2)" }}>F</th>
                            </tr>
                          </thead>
                          <tbody style={{ fontFamily: "var(--font)" }}>
                            <tr style={{ borderTop: "1px solid var(--border)" }}>
                              <td style={{ padding: "6px 0", color: "var(--text-dim)" }}>{originFood.name} ({round(eqOriginGrams)}g)</td>
                              <td style={{ textAlign: "right" }}>{round(result.origin.kcal)}</td>
                              <td style={{ textAlign: "right" }}>{round(result.origin.p)}</td>
                              <td style={{ textAlign: "right" }}>{round(result.origin.c)}</td>
                              <td style={{ textAlign: "right" }}>{round(result.origin.f)}</td>
                              <td style={{ textAlign: "right" }}>{round(result.origin.fiber || 0)}</td>
                            </tr>
                            <tr style={{ borderTop: "1px solid var(--border)" }}>
                              <td style={{ padding: "6px 0", color: "var(--text-dim)" }}>{destFood.name} ({round(result.destGrams)}g)</td>
                              <td style={{ textAlign: "right" }}>{round(result.dest.kcal)}</td>
                              <td style={{ textAlign: "right" }}>{round(result.dest.p)}</td>
                              <td style={{ textAlign: "right" }}>{round(result.dest.c)}</td>
                              <td style={{ textAlign: "right" }}>{round(result.dest.f)}</td>
                              <td style={{ textAlign: "right" }}>{round(result.dest.fiber || 0)}</td>
                            </tr>
                          </tbody>
                        </table>
                      </div>
                    )}
                  </>
                )}
              </Panel>
            );
          })()}

          {/* -------- Buscador de Equivalentes -------- */}
          {(() => {
            const baseFood = foods.find((f) => f.id === simBaseFoodId) ?? foods[0] ?? null;
            const baseGrams = Number(simBaseGrams) || 0;
            const baseCategory = baseFood ? foodCategory(baseFood) : "proteina";
            const baseCategoryMeta = MACRO_CATEGORIES.find((c) => c.value === baseCategory);
            const baseAtGrams = baseFood && baseGrams > 0 ? scaleFood(baseFood, baseGrams) : null;
            const results = baseFood ? findSimilarFoods(baseFood, foods, simCalorieFilter) : [];
            return (
              <Panel>
                <div style={{ fontFamily: "var(--font)", fontWeight: 600, fontSize: 15, marginBottom: 10, color: "var(--text-dim)" }}>
                  Buscador de equivalentes
                </div>
                <div style={{ fontSize: 11.5, color: "var(--text-dim)", marginBottom: 12, lineHeight: 1.5 }}>
                  Elige qué alimento y cuántos gramos quieres reemplazar. Te mostramos los 5 alimentos con perfil de macros más parecido (comparado por cada 100g, sin importar el gramaje que elijas) y cuántos gramos de cada uno necesitas para igualar los mismos macros de tu porción.
                </div>

                <div style={{ display: "flex", gap: 8, alignItems: "flex-end", marginBottom: 12 }}>
                  <Field label="Alimento a reemplazar">
                    <select style={selectStyle} value={baseFood?.id ?? ""} onChange={(e) => setSimBaseFoodId(e.target.value)}>
                      {foods.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
                    </select>
                  </Field>
                  <Field label="Gramos">
                    <input type="number" style={{ ...inputStyle, width: 72 }} value={simBaseGrams} onChange={(e) => setSimBaseGrams(e.target.value)} />
                  </Field>
                </div>

                {baseAtGrams && (
                  <div style={{ display: "flex", gap: 10, flexWrap: "wrap", fontFamily: "var(--font)", fontSize: 11.5, marginBottom: 12, padding: "8px 10px", borderRadius: 18, background: "var(--panel2)", border: `1px solid color-mix(in srgb, ${baseCategoryMeta.color} 27%, transparent)` }}>
                    <span style={{ color: "var(--text-dim)" }}>{round(baseGrams)}g de {baseFood.name}:</span>
                    <span style={{ color: "var(--text)" }}>{round(baseAtGrams.kcal)} kcal</span>
                    <span style={{ color: "var(--protein)" }}>P {round(baseAtGrams.p)}g</span>
                    <span style={{ color: "var(--carbs)" }}>C {round(baseAtGrams.c)}g</span>
                    <span style={{ color: "var(--fat)" }}>G {round(baseAtGrams.f)}g</span>
                    <span style={{ color: "var(--accent2)" }}>F {round(baseAtGrams.fiber || 0)}g</span>
                  </div>
                )}

                <button
                  onClick={() => setSimCalorieFilter((v) => !v)}
                  style={{ display: "flex", alignItems: "center", gap: 8, background: "none", border: "none", padding: "4px 0 12px", cursor: "pointer", color: "var(--text)" }}
                >
                  {simCalorieFilter ? <CheckCircle2 size={16} color="var(--accent2)" /> : <Circle size={16} color="var(--text-dim)" />}
                  <span style={{ fontSize: 12 }}>Filtrar por calorías similares (±25%)</span>
                </button>

                {results.length === 0 ? (
                  <div style={{ fontSize: 12, color: "var(--text-dim)" }}>
                    {simCalorieFilter ? "Ningún alimento cae dentro del rango de calorías. Prueba sin el filtro." : "Necesitas al menos 2 alimentos en tu lista para comparar."}
                  </div>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                    <div style={{ fontSize: 10, color: "var(--text-dim)" }}>Top 5 más parecidos</div>
                    {results.map(({ food, similarity }) => {
                      const eq = baseAtGrams ? calcEquivalence(baseFood, baseGrams, food, baseCategory) : null;
                      return (
                        <div key={food.id} style={{ padding: "9px 12px", borderRadius: 18, border: "1px solid var(--border)", background: "var(--panel2)" }}>
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6, gap: 8 }}>
                            <div style={{ fontSize: 13, fontWeight: 600, minWidth: 0, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{food.name}</div>
                            <span style={{ fontSize: 10.5, fontWeight: 600, padding: "2px 8px", borderRadius: 28, flexShrink: 0, color: "var(--accent2)", background: "color-mix(in srgb, var(--accent2) 10%, transparent)", border: "1px solid color-mix(in srgb, var(--accent2) 33%, transparent)" }}>
                              {similarity}% parecido
                            </span>
                          </div>
                          {eq ? (
                            <>
                              <div style={{ fontFamily: "var(--font)", fontSize: 15, fontWeight: 600, color: baseCategoryMeta.color, marginBottom: 4 }}>
                                {round(eq.destGrams)} g
                              </div>
                              <div style={{ display: "flex", gap: 10, flexWrap: "wrap", fontFamily: "var(--font)", fontSize: 11, color: "var(--text-dim)" }}>
                                <span style={{ color: "var(--text)" }}>{round(eq.dest.kcal)} kcal</span>
                                <span style={{ color: "var(--protein)" }}>P {round(eq.dest.p)}g</span>
                                <span style={{ color: "var(--carbs)" }}>C {round(eq.dest.c)}g</span>
                                <span style={{ color: "var(--fat)" }}>G {round(eq.dest.f)}g</span>
                                <span style={{ color: "var(--accent2)" }}>F {round(eq.dest.fiber || 0)}g</span>
                              </div>
                            </>
                          ) : (
                            <div style={{ fontSize: 11, color: "var(--text-dim)" }}>Este alimento no tiene suficiente {baseCategoryMeta.label.toLowerCase()} para igualar la porción — no se puede calcular un gramaje equivalente.</div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </Panel>
            );
          })()}

          {/* -------- Optimizador de Comidas (reemplazo completo) -------- */}
          {(() => {
            const meal = meals.find((m) => m.id === mealReplaceMealId) ?? meals[0] ?? null;
            if (!meal) return null;
            const targetTotals = meal.items.reduce((a, it) => ({ kcal: a.kcal + it.kcal, p: a.p + it.p, c: a.c + it.c, f: a.f + it.f, fiber: a.fiber + (it.fiber || 0) }), { kcal: 0, p: 0, c: 0, f: 0, fiber: 0 });
            const selectedFoods = foods.filter((f) => mealReplaceSelectedIds.includes(f.id));
            const newTotals = selectedFoods.reduce((a, f) => {
              const grams = Number(mealReplaceGrams[f.id]) || 0;
              const factor = grams / 100;
              return { kcal: a.kcal + f.kcal * factor, p: a.p + f.p * factor, c: a.c + f.c * factor, f: a.f + f.f * factor, fiber: a.fiber + (f.fiber || 0) * factor };
            }, { kcal: 0, p: 0, c: 0, f: 0, fiber: 0 });
            const pickFoods = foods.filter((f) => f.name.toLowerCase().includes(mealReplaceSearch.toLowerCase()));

            return (
              <Panel>
                <div style={{ fontFamily: "var(--font)", fontWeight: 600, fontSize: 15, marginBottom: 10, color: "var(--text-dim)", display: "flex", alignItems: "center", gap: 7 }}>
                  <Sparkles size={15} color="var(--success)" /> Optimizador de comidas
                </div>
                <div style={{ fontSize: 11.5, color: "var(--text-dim)", marginBottom: 12, lineHeight: 1.5 }}>
                  Reemplaza una comida completa por otros alimentos. Elige con cuáles quieres sustituirla y calculamos los gramos para acercarnos a sus mismos macros — tú puedes editarlos después.
                </div>

                <Field label="Comida a reemplazar">
                  <select style={selectStyle} value={meal.id} onChange={(e) => { setMealReplaceMealId(e.target.value); setMealReplaceSelectedIds([]); setMealReplaceGrams({}); }}>
                    {meals.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                  </select>
                </Field>

                {meal.items.length === 0 ? (
                  <div style={{ fontSize: 12, color: "var(--text-dim)" }}>Esta comida todavía no tiene alimentos — no hay macros que igualar.</div>
                ) : (
                  <>
                    <div style={{ fontSize: 11, color: "var(--text-dim)", marginBottom: 8 }}>Meta a igualar (lo que tiene ahora)</div>
                    <div style={{ display: "flex", gap: 10, flexWrap: "wrap", fontFamily: "var(--font)", fontSize: 11.5, marginBottom: 14, padding: "8px 10px", borderRadius: 18, background: "var(--panel2)", border: "1px solid var(--border)" }}>
                      <span style={{ color: "var(--text)" }}>{round(targetTotals.kcal)} kcal</span>
                      <span style={{ color: "var(--protein)" }}>P {round(targetTotals.p)}g</span>
                      <span style={{ color: "var(--carbs)" }}>C {round(targetTotals.c)}g</span>
                      <span style={{ color: "var(--fat)" }}>G {round(targetTotals.f)}g</span>
                      <span style={{ color: "var(--accent2)" }}>F {round(targetTotals.fiber)}g</span>
                    </div>

                    <div style={{ fontSize: 11, color: "var(--text-dim)", marginBottom: 8 }}>Elige los alimentos de reemplazo</div>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, background: "var(--field)", border: "1px solid var(--border)", borderRadius: 18, padding: "8px 12px", marginBottom: 10 }}>
                      <Search size={15} color="var(--text-dim)" />
                      <input value={mealReplaceSearch} onChange={(e) => setMealReplaceSearch(e.target.value)} placeholder="Buscar alimento..." style={{ border: "none", background: "transparent", outline: "none", color: "var(--text)", fontSize: 13.5, width: "100%" }} />
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", gap: 6, maxHeight: "32vh", overflowY: "auto", marginBottom: 14 }}>
                      {pickFoods.map((f) => {
                        const checked = mealReplaceSelectedIds.includes(f.id);
                        return (
                          <button
                            key={f.id}
                            onClick={() => toggleMealReplaceFood(f.id)}
                            style={{ display: "flex", alignItems: "center", gap: 8, width: "100%", padding: "7px 10px", borderRadius: 18, border: `1px solid ${checked ? "var(--accent2)" : "var(--border)"}`, background: checked ? "color-mix(in srgb, var(--accent2) 10%, transparent)" : "var(--panel2)", cursor: "pointer", color: "var(--text)" }}
                          >
                            {checked ? <CheckCircle2 size={15} color="var(--accent2)" /> : <Circle size={15} color="var(--text-dim)" />}
                            <span style={{ fontSize: 12.5, textAlign: "left", flex: 1, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{f.name}</span>
                          </button>
                        );
                      })}
                    </div>

                    {selectedFoods.length > 0 && (
                      <>
                        <div style={{ fontSize: 11, color: "var(--text-dim)", marginBottom: 8 }}>Gramos sugeridos (edítalos si quieres)</div>
                        <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 14 }}>
                          {selectedFoods.map((f) => (
                            <div key={f.id} style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 10px", borderRadius: 18, border: "1px solid var(--border)", background: "var(--panel2)" }}>
                              <div style={{ flex: 1, minWidth: 0, fontSize: 12.5, fontWeight: 600, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{f.name}</div>
                              <input
                                type="number"
                                value={mealReplaceGrams[f.id] ?? ""}
                                onChange={(e) => setMealReplaceGrams((prev) => ({ ...prev, [f.id]: e.target.value }))}
                                style={{ ...inputStyle, width: 64, padding: "5px 7px", fontSize: 12, flexShrink: 0 }}
                              />
                              <span style={{ fontSize: 11, color: "var(--text-dim)", flexShrink: 0 }}>g</span>
                              <button onClick={() => toggleMealReplaceFood(f.id)} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--danger)", padding: 2, flexShrink: 0 }}><X size={14} /></button>
                            </div>
                          ))}
                        </div>

                        <div style={{ fontSize: 11, color: "var(--text-dim)", marginBottom: 8 }}>Cómo queda vs. la meta</div>
                        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", fontFamily: "var(--font)", fontSize: 11.5, marginBottom: 16, padding: "8px 10px", borderRadius: 18, background: "var(--panel2)", border: "1px solid var(--border)" }}>
                          <span style={{ color: "var(--text)" }}>{round(newTotals.kcal)} <span style={{ color: "var(--text-dim)" }}>/ {round(targetTotals.kcal)} kcal</span></span>
                          <span style={{ color: "var(--protein)" }}>P {round(newTotals.p)}<span style={{ color: "var(--text-dim)" }}>/{round(targetTotals.p)}g</span></span>
                          <span style={{ color: "var(--carbs)" }}>C {round(newTotals.c)}<span style={{ color: "var(--text-dim)" }}>/{round(targetTotals.c)}g</span></span>
                          <span style={{ color: "var(--fat)" }}>G {round(newTotals.f)}<span style={{ color: "var(--text-dim)" }}>/{round(targetTotals.f)}g</span></span>
                          <span style={{ color: "var(--accent2)" }}>F {round(newTotals.fiber)}<span style={{ color: "var(--text-dim)" }}>/{round(targetTotals.fiber)}g</span></span>
                        </div>

                        <button onClick={() => applyMealReplacement(meal.id, selectedFoods, mealReplaceGrams)} style={primaryButtonStyle}>
                          <Sparkles size={16} /> Reemplazar comida
                        </button>
                      </>
                    )}
                  </>
                )}
              </Panel>
            );
          })()}
        </div>
        )}

        {appView === "entrenamiento" && <RestTimer />}
        {appView === "entrenamiento" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {/* -------- Lista de bloques -------- */}
          {!activeBlockId && (
            <Panel>
              <div style={{ fontFamily: "var(--font)", fontWeight: 600, fontSize: 15, marginBottom: 10, color: "var(--text-dim)", display: "flex", alignItems: "center", gap: 7 }}>
                <Layers size={15} color="var(--accent)" /> Tus bloques
              </div>
              {blocks.length === 0 && (
                <div style={{ fontSize: 12.5, color: "var(--text-dim)", marginBottom: 12, lineHeight: 1.5 }}>
                  Un bloque agrupa varias semanas de entrenamiento bajo un mismo objetivo (ej. "Mesociclo fuerza — jul/ago").
                </div>
              )}
              {blocks.length > 0 && (
                <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 12 }}>
                  {blocks.map((b) => (
                    <div key={b.id} style={{ padding: "12px 14px", borderRadius: 18, border: "1px solid var(--border)", background: "var(--panel2)", color: "var(--text)" }}>
                      <div onClick={() => setActiveBlockId(b.id)} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", cursor: "pointer" }}>
                        <div style={{ fontWeight: 600, fontSize: 14 }}>{b.name}</div>
                        <ChevronRight size={16} color="var(--text-dim)" />
                      </div>
                      <div onClick={() => setActiveBlockId(b.id)} style={{ fontSize: 11.5, color: "var(--text-dim)", marginTop: 4, cursor: "pointer" }}>
                        {formatDateEs(b.startDate)} – {b.endDate ? formatDateEs(b.endDate) : "sin fecha de fin"} · <span style={{ color: GOAL_META[b.goal].color }}>{GOAL_META[b.goal].label}</span>
                      </div>

                      {confirmDeleteBlockId === b.id ? (
                        <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 10, paddingTop: 10, borderTop: "1px solid var(--border)" }}>
                          <span style={{ fontSize: 11.5, color: "var(--danger)", flex: 1 }}>¿Eliminar este bloque y toda su rutina?</span>
                          <button onClick={() => setConfirmDeleteBlockId(null)} style={{ ...iconBtnStyle, width: "auto", padding: "5px 10px", fontSize: 11 }}>Cancelar</button>
                          <button onClick={() => removeBlock(b.id)} style={{ ...iconBtnStyle, width: "auto", padding: "5px 10px", fontSize: 11, background: "var(--danger)", color: "#0E1116" }}>Eliminar</button>
                        </div>
                      ) : (
                        <div style={{ display: "flex", gap: 8, marginTop: 10, paddingTop: 10, borderTop: "1px solid var(--border)", flexWrap: "wrap" }}>
                          <button onClick={() => { setDuplicateBlockId(b.id); setDuplicateBlockForm({ name: `Copia de ${b.name}`, startDate: todayISO() }); }} style={{ ...iconBtnStyle, width: "auto", padding: "5px 10px", fontSize: 11, display: "flex", alignItems: "center", gap: 5 }}>
                            <Copy size={12} /> Duplicar
                          </button>
                          <button onClick={() => setShareBlockId(b.id)} style={{ ...iconBtnStyle, width: "auto", padding: "5px 10px", fontSize: 11, display: "flex", alignItems: "center", gap: 5, color: "var(--accent2)" }}>
                            <Share2 size={12} /> Compartir
                          </button>
                          <button onClick={() => setConfirmDeleteBlockId(b.id)} style={{ ...iconBtnStyle, width: "auto", padding: "5px 10px", fontSize: 11, color: "var(--danger)", display: "flex", alignItems: "center", gap: 5 }}>
                            <Trash2 size={12} /> Eliminar
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
              <div style={{ display: "flex", gap: 8 }}>
                <button onClick={() => setShowNewBlockModal(true)} style={{ ...dashedButtonStyle, flex: 1 }}><Plus size={16} /> Nuevo bloque</button>
                <button onClick={() => { setShowImportBlockModal(true); setImportBlockCode(""); setImportBlockName(""); }} style={{ ...dashedButtonStyle, flex: 1, borderColor: "color-mix(in srgb, var(--accent2) 33%, transparent)", color: "var(--accent2)" }}><Download size={16} /> Importar código</button>
              </div>
            </Panel>
          )}

          {/* -------- Detalle de bloque: semanas y días -------- */}
          {activeBlockId && !selectedDayId && (() => {
            const block = blocks.find((b) => b.id === activeBlockId);
            if (!block) return null;
            const blockWeeks = getWeeksForBlock(block.id);
            return (
              <>
                <Panel>
                  <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 14 }}>
                    <button onClick={() => { setActiveBlockId(null); setExpandedWeekId(null); }} style={backBtnStyle}><ArrowLeft size={16} color="var(--text-dim)" /></button>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontFamily: "var(--font)", fontWeight: 600, fontSize: 17 }}>{block.name}</div>
                      <div style={{ fontSize: 11, color: "var(--text-dim)" }}>
                        {formatDateEs(block.startDate)} – {block.endDate ? formatDateEs(block.endDate) : "sin fecha de fin"}
                      </div>
                    </div>
                    <button onClick={() => setShareBlockId(block.id)} style={{ ...iconBtnStyle, color: "var(--accent2)" }} title="Compartir bloque">
                      <Share2 size={14} />
                    </button>
                    <button onClick={() => { setEditBlockId(block.id); setEditBlockForm({ name: block.name, startDate: block.startDate, endDate: block.endDate || "" }); }} style={iconBtnStyle} title="Editar bloque">
                      <Pencil size={14} />
                    </button>
                  </div>
                  <ToggleGroup options={GOAL_OPTIONS} value={block.goal} onChange={(g) => updateBlockGoal(block.id, g)} />
                </Panel>

                {blockWeeks.map((week) => {
                  const weekDays = getDaysForWeek(week.id);
                  const expanded = expandedWeekId === week.id;
                  const clonedFrom = week.clonedFromWeekId ? weeks.find((w) => w.id === week.clonedFromWeekId) : null;
                  return (
                    <Panel key={week.id}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", cursor: "pointer" }} onClick={() => setExpandedWeekId(expanded ? null : week.id)}>
                        <div>
                          <div style={{ fontWeight: 600, fontFamily: "var(--font)", fontSize: 15 }}>{week.label}</div>
                          {clonedFrom && <div style={{ fontSize: 10.5, color: "var(--accent2)", marginTop: 2 }}>Clonada de {clonedFrom.label}</div>}
                        </div>
                        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                          <button onClick={(e) => { e.stopPropagation(); setDuplicateWeekId(week.id); setDuplicateWeekName(`Copia de ${week.label}`); }} title="Duplicar semana" style={iconBtnStyle}><Copy size={14} /></button>
                          <button onClick={(e) => { e.stopPropagation(); askConfirm(`¿Eliminar "${week.label}" y todos sus días/ejercicios?`, () => removeWeek(week.id)); }} title="Eliminar semana" style={{ ...iconBtnStyle, color: "var(--danger)" }}><Trash2 size={14} /></button>
                          {expanded ? <ChevronUp size={18} color="var(--text-dim)" /> : <ChevronDown size={18} color="var(--text-dim)" />}
                        </div>
                      </div>

                      {expanded && (
                        <div style={{ marginTop: 12, display: "flex", flexDirection: "column", gap: 8 }}>
                          {weekDays.map((day) => {
                            const dayExList = getExercisesForDay(day.id);
                            return (
                              <SwipeableItem
                                key={day.id}
                                onSwipeRight={() => { setEditDayItem({ dayId: day.id }); setEditDayDraft({ name: day.name || "", date: day.date, isRestDay: !!day.isRestDay }); }}
                                onSwipeLeft={() => askConfirm(`¿Eliminar el día "${day.name || "Día"}" y sus ejercicios?`, () => removeDay(day.id))}
                              >
                                <div
                                  onClick={() => setSelectedDayId(day.id)}
                                  style={{
                                    display: "flex", justifyContent: "space-between", alignItems: "center", cursor: "pointer",
                                    padding: "12px 14px", borderRadius: 20, background: "var(--panel2)", border: "1px solid var(--border)",
                                    boxShadow: "0 3px 10px rgba(0,0,0,0.28)",
                                  }}
                                >
                                  <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
                                    <div style={{ background: "color-mix(in srgb, var(--accent) 13%, transparent)", border: "1px solid color-mix(in srgb, var(--accent) 33%, transparent)", color: "var(--accent)", borderRadius: 18, padding: "4px 8px", fontSize: 10.5, fontFamily: "var(--font)", fontWeight: 600, flexShrink: 0 }}>
                                      {formatDateEs(day.date)}
                                    </div>
                                    <div style={{ fontSize: 13.5, fontWeight: 600, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{day.name || "Día"}</div>
                                  </div>
                                  <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11.5, color: "var(--text-dim)", flexShrink: 0 }}>
                                    {day.isRestDay ? (
                                      <span style={{ display: "flex", alignItems: "center", gap: 4, color: "var(--accent2)", fontWeight: 600 }}><Moon size={13} /> Descanso</span>
                                    ) : day.completed ? (
                                      <CheckCircle2 size={15} color="var(--success)" />
                                    ) : (
                                      <span>{dayExList.length} ej.</span>
                                    )}
                                    <ChevronRight size={14} />
                                  </div>
                                </div>
                              </SwipeableItem>
                            );
                          })}
                          <button onClick={() => { setAddDayWeekId(week.id); setAddDayDate(weekDays.length ? addDaysToDate(weekDays[weekDays.length - 1].date, 1) : block.startDate); setAddDayName(""); }} style={dashedButtonStyle}>
                            <Plus size={15} /> Agregar día
                          </button>
                        </div>
                      )}
                    </Panel>
                  );
                })}

                <button onClick={() => { setNewWeekBlockId(block.id); setNewWeekName(`Semana ${blockWeeks.length + 1}`); }} style={dashedButtonStyle}><Plus size={16} /> Agregar semana</button>

                {(() => {
                  const currentMapWeekId = mapWeekId ?? blockWeeks[blockWeeks.length - 1]?.id ?? null;
                  const volumeMap = mapScope === "bloque"
                    ? getMuscleVolumeForBlock(block.id)
                    : (currentMapWeekId ? getMuscleVolumeForWeek(currentMapWeekId) : {});
                  const volumeBreakdown = mapScope === "bloque"
                    ? getMuscleVolumeBreakdownForBlock(block.id)
                    : (currentMapWeekId ? getMuscleVolumeBreakdownForWeek(currentMapWeekId) : {});
                  const breakdownRows = Object.entries(volumeBreakdown)
                    .map(([group, { direct, indirect, exercises }]) => ({ group, direct, indirect, total: direct + indirect, exercises }))
                    .sort((a, b) => b.total - a.total);
                  return (
                    <Panel>
                      <div style={{ display: "flex", alignItems: "center", gap: 7, fontFamily: "var(--font)", fontWeight: 600, fontSize: 15, marginBottom: 10, color: "var(--text-dim)" }}>
                        <Activity size={15} color="var(--accent)" /> Mapa muscular
                      </div>
                      <div style={{ display: "flex", gap: 8, marginBottom: 10 }}>
                        <ToggleGroup options={[{ value: "semana", label: "Semana" }, { value: "bloque", label: "Bloque completo" }]} value={mapScope} onChange={setMapScope} />
                      </div>
                      {mapScope === "semana" && blockWeeks.length > 0 && (
                        <select style={{ ...selectStyle, marginBottom: 12 }} value={currentMapWeekId ?? ""} onChange={(e) => setMapWeekId(e.target.value)}>
                          {blockWeeks.map((w) => <option key={w.id} value={w.id}>{w.label}</option>)}
                        </select>
                      )}
                      {blockWeeks.length === 0 ? (
                        <div style={{ fontSize: 12, color: "var(--text-dim)" }}>Agrega una semana con días y ejercicios para ver tu volumen aquí.</div>
                      ) : (
                        <>
                          <MuscleBodyMap volumeMap={volumeMap} />
                          <div style={{ fontSize: 10.5, color: "var(--text-dim)", textAlign: "center", marginTop: 4, marginBottom: 16 }}>
                            Series efectivas (primario=1, secundario=0.5) · más color y brillo = más volumen (≥{VOLUME_CAP} = intensidad máxima)
                          </div>

                          <div style={{ fontFamily: "var(--font)", fontWeight: 600, fontSize: 13, marginBottom: 8, color: "var(--text-dim)" }}>
                            Volumen semanal detallado
                          </div>
                          {breakdownRows.length === 0 ? (
                            <div style={{ fontSize: 12, color: "var(--text-dim)" }}>Sin series registradas todavía en este alcance.</div>
                          ) : (
                            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 11.5 }}>
                              <thead>
                                <tr style={{ color: "var(--text-dim)", textAlign: "right" }}>
                                  <th style={{ textAlign: "left", fontWeight: 500, paddingBottom: 6 }}>Grupo</th>
                                  <th style={{ fontWeight: 500, paddingBottom: 6 }}>Directas</th>
                                  <th style={{ fontWeight: 500, paddingBottom: 6 }}>Indirectas</th>
                                  <th style={{ fontWeight: 500, paddingBottom: 6, color: "var(--text)" }}>Total</th>
                                </tr>
                              </thead>
                              <tbody style={{ fontFamily: "var(--font)" }}>
                                {breakdownRows.flatMap((row) => {
                                  const isOpen = expandedVolumeGroup === row.group;
                                  const rows = [
                                    <tr key={row.group} onClick={() => setExpandedVolumeGroup(isOpen ? null : row.group)} style={{ borderTop: "1px solid var(--border)", cursor: "pointer" }}>
                                      <td style={{ padding: "6px 0", fontFamily: "var(--font)", color: "var(--text)" }}>
                                        <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                                          {isOpen ? <ChevronUp size={11} color="var(--text-dim)" /> : <ChevronDown size={11} color="var(--text-dim)" />}
                                          {row.group}
                                        </span>
                                      </td>
                                      <td style={{ textAlign: "right", color: "var(--accent)" }}>{round(row.direct, 1)}</td>
                                      <td style={{ textAlign: "right", color: "var(--accent2)" }}>{round(row.indirect, 1)}</td>
                                      <td style={{ textAlign: "right", fontWeight: 600, color: "var(--text)" }}>{round(row.total, 1)}</td>
                                    </tr>,
                                  ];
                                  if (isOpen) {
                                    rows.push(
                                      <tr key={`${row.group}-detail`}>
                                        <td colSpan={4} style={{ padding: "2px 0 10px 16px" }}>
                                          {row.exercises.map((c, i) => (
                                            <div key={i} style={{ display: "flex", justifyContent: "space-between", gap: 8, fontSize: 11, padding: "3px 0", fontFamily: "var(--font)", color: "var(--text-dim)" }}>
                                              <span style={{ minWidth: 0, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                                                {c.name} <span style={{ color: c.role === "primary" ? "var(--accent)" : "var(--accent2)", fontSize: 9.5 }}>({c.role === "primary" ? "primario" : "secundario"})</span>
                                              </span>
                                              <span style={{ fontFamily: "var(--font)", flexShrink: 0 }}>{c.sets} series</span>
                                            </div>
                                          ))}
                                        </td>
                                      </tr>
                                    );
                                  }
                                  return rows;
                                })}
                              </tbody>
                            </table>
                          )}
                        </>
                      )}
                    </Panel>
                  );
                })()}
              </>
            );
          })()}

          {/* -------- Vista de un día: ejercicios y series -------- */}
          {activeBlockId && selectedDayId && (() => {
            const day = days.find((d) => d.id === selectedDayId);
            if (!day) return null;
            const dayExList = getExercisesForDay(day.id);
            return (
              <>
                <Panel>
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <button onClick={() => setSelectedDayId(null)} style={backBtnStyle}><ArrowLeft size={16} color="var(--text-dim)" /></button>
                    <input
                      value={day.name || ""}
                      onChange={(e) => renameDay(day.id, e.target.value)}
                      style={{ flex: 1, minWidth: 0, background: "transparent", border: "none", outline: "none", color: "var(--text)", fontFamily: "var(--font)", fontWeight: 600, fontSize: 17 }}
                    />
                    <input
                      type="date"
                      value={day.date}
                      onChange={(e) => setDays((prev) => prev.map((d) => (d.id === day.id ? { ...d, date: e.target.value } : d)))}
                      style={{ ...inputStyle, width: 140, flexShrink: 0, padding: "6px 8px", fontSize: 12.5 }}
                    />
                    <button
                      onClick={() => { setCopyDayId(day.id); setCopyDayScope("same"); setCopyDayTargetWeekId(day.weekId); setCopyDayDate(addDaysToDate(day.date, 1)); }}
                      title="Copiar día"
                      style={{ ...iconBtnStyle, flexShrink: 0, color: "var(--accent2)" }}
                    >
                      <Copy size={14} />
                    </button>
                    <button onClick={() => askConfirm(`¿Eliminar el día "${day.name || "Día"}" y sus ejercicios?`, () => removeDay(day.id))} style={{ ...iconBtnStyle, flexShrink: 0, color: "var(--danger)" }}><Trash2 size={14} /></button>
                  </div>
                  {day.isRestDay ? (
                    <div style={{ marginTop: 12, width: "100%", padding: "10px", borderRadius: 18, background: "var(--panel2)", border: "1px solid var(--border)", display: "flex", alignItems: "center", justifyContent: "center", gap: 7, fontWeight: 600, fontSize: 13, color: "var(--text-dim)" }}>
                      <Moon size={16} color="var(--accent2)" /> Día de descanso <CheckCircle2 size={14} color="var(--success)" /> cuenta automático para tu misión de entrenamiento
                    </div>
                  ) : (
                    <button
                      onClick={() => toggleDayCompleted(day.id)}
                      style={{
                        marginTop: 12, width: "100%", padding: "10px", borderRadius: 18, border: "none", cursor: "pointer",
                        display: "flex", alignItems: "center", justifyContent: "center", gap: 7, fontWeight: 600, fontSize: 13,
                        background: day.completed ? "var(--success)" : "var(--panel2)", color: day.completed ? "#0E1116" : "var(--text-dim)",
                      }}
                    >
                      {day.completed ? <CheckCircle2 size={16} /> : <Circle size={16} />}
                      {day.completed ? "Entrenamiento completado ✓" : "Marcar entrenamiento como completado"}
                    </button>
                  )}
                </Panel>

                {dayExList.map((ex, i) => {
                  const catalogEx = catalog.find((c) => c.id === ex.catalogExerciseId);
                  const exSets = getSetsForExercise(ex.id);
                  const record = getLastWeekRecord(ex.id);
                  const draft = setDrafts[ex.id] || { weight: "", unit: "kg", reps: "", rir: "" };
                  return (
                    <Panel key={ex.id}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 8, gap: 8 }}>
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <input
                            value={ex.variantName}
                            onChange={(e) => updateExerciseVariant(ex.id, e.target.value)}
                            style={{ width: "100%", background: "transparent", border: "none", outline: "none", color: "var(--text)", fontWeight: 600, fontSize: 14.5, padding: 0 }}
                          />
                          {catalogEx && <div style={{ fontSize: 11, color: "var(--text-dim)" }}>{catalogEx.name} · {targetsLabel(catalogEx)}</div>}
                        </div>
                        <div style={{ display: "flex", gap: 6, flexShrink: 0 }}>
                          <button onClick={() => moveExercise(day.id, ex.id, -1)} disabled={i === 0} style={{ ...iconBtnStyle, opacity: i === 0 ? 0.35 : 1 }}><ArrowUp size={13} /></button>
                          <button onClick={() => moveExercise(day.id, ex.id, 1)} disabled={i === dayExList.length - 1} style={{ ...iconBtnStyle, opacity: i === dayExList.length - 1 ? 0.35 : 1 }}><ArrowDown size={13} /></button>
                          <button onClick={() => askConfirm(`¿Eliminar "${ex.variantName}" de este día?`, () => removeExercise(ex.id))} style={{ ...iconBtnStyle, color: "var(--danger)" }}><Trash2 size={13} /></button>
                        </div>
                      </div>

                      {record && (
                        <div style={{ fontSize: 11, color: "var(--text-dim)", background: "var(--panel2)", border: "1px solid var(--border)", borderRadius: 18, padding: "7px 10px", marginBottom: 10, lineHeight: 1.6 }}>
                          <span style={{ color: "var(--accent2)", fontWeight: 600 }}>Semana pasada: </span>
                          {record.map((s) => `${s.weight}${s.unit}×${s.reps} (RIR ${s.rir})`).join(" · ")}
                        </div>
                      )}

                      {exSets.length > 0 && (
                        <div style={{ marginBottom: 10 }}>
                          {exSets.map((s, si) => (
                            <div key={s.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "6px 0", borderBottom: "1px solid var(--border)" }}>
                              <span style={{ fontSize: 12, color: "var(--text-dim)", flexShrink: 0 }}>Serie {si + 1}</span>
                              <div style={{ display: "flex", alignItems: "center", gap: 4, flex: 1, justifyContent: "flex-end" }}>
                                <input type="number" value={s.weight} onChange={(e) => updateSet(s.id, "weight", e.target.value)} style={{ ...inputStyle, width: 52, padding: "4px 6px", fontSize: 12 }} />
                                <button onClick={() => updateSet(s.id, "unit", s.unit === "kg" ? "lb" : "kg")} style={{ ...iconBtnStyle, width: "auto", padding: "4px 6px", fontSize: 10.5 }}>{s.unit}</button>
                                <span style={{ color: "var(--text-dim)", fontSize: 12 }}>×</span>
                                <input type="number" value={s.reps} onChange={(e) => updateSet(s.id, "reps", e.target.value)} style={{ ...inputStyle, width: 42, padding: "4px 6px", fontSize: 12 }} />
                                <span style={{ color: "var(--text-dim)", fontSize: 10.5 }}>RIR</span>
                                <input type="number" value={s.rir} onChange={(e) => updateSet(s.id, "rir", e.target.value)} style={{ ...inputStyle, width: 36, padding: "4px 6px", fontSize: 12 }} />
                              </div>
                              <button onClick={() => removeSet(s.id)} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--danger)", padding: 4, flexShrink: 0 }}><Trash2 size={13} /></button>
                            </div>
                          ))}
                        </div>
                      )}

                      <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                        <input type="number" placeholder="Peso" value={draft.weight} onChange={(e) => updateSetDraft(ex.id, "weight", e.target.value)} style={{ ...inputStyle, flex: 1, padding: "7px 8px", fontSize: 12.5 }} />
                        <div style={{ display: "flex", border: "1px solid var(--border)", borderRadius: 18, overflow: "hidden", flexShrink: 0 }}>
                          {["kg", "lb"].map((u) => (
                            <button key={u} onClick={() => updateSetDraft(ex.id, "unit", u)} style={{ padding: "7px 8px", fontSize: 11, border: "none", cursor: "pointer", background: draft.unit === u ? "var(--accent)" : "var(--panel2)", color: draft.unit === u ? "#0E1116" : "var(--text-dim)" }}>{u}</button>
                          ))}
                        </div>
                        <input type="number" placeholder="Reps" value={draft.reps} onChange={(e) => updateSetDraft(ex.id, "reps", e.target.value)} style={{ ...inputStyle, width: 56, padding: "7px 8px", fontSize: 12.5, flexShrink: 0 }} />
                        <input type="number" placeholder="RIR" value={draft.rir} onChange={(e) => updateSetDraft(ex.id, "rir", e.target.value)} style={{ ...inputStyle, width: 52, padding: "7px 8px", fontSize: 12.5, flexShrink: 0 }} />
                        <button onClick={() => confirmAddSet(ex.id)} style={{ background: "var(--accent)", border: "none", borderRadius: 18, width: 32, height: 32, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", flexShrink: 0 }}>
                          <Plus size={16} color="#0E1116" />
                        </button>
                      </div>
                    </Panel>
                  );
                })}

                <button onClick={() => { setExercisePickerDayId(day.id); setExerciseSearch(""); setExerciseMuscleFilter(null); setShowCustomExerciseForm(false); }} style={dashedButtonStyle}>
                  <Plus size={16} /> Agregar ejercicio
                </button>
              </>
            );
          })()}
        </div>
        )}

        {/* -------------------- PANTALLA: PERFIL (Datos) -------------------- */}
        {appView === "perfil" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <Panel>
            <div style={{ fontFamily: "var(--font)", fontWeight: 600, fontSize: 15, marginBottom: 12, color: "var(--text-dim)" }}>Datos personales</div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <Field label="Sexo">
                <ToggleGroup options={[{ value: "M", label: "Hombre" }, { value: "F", label: "Mujer" }]} value={profile.sex} onChange={(v) => setProfile((p) => ({ ...p, sex: v }))} />
              </Field>
              <Field label="Edad (años)"><input type="number" style={inputStyle} value={profile.age} onChange={(e) => setProfile((p) => ({ ...p, age: Number(e.target.value) }))} /></Field>
              <Field label="Estatura (cm)"><input type="number" style={inputStyle} value={profile.height} onChange={(e) => setProfile((p) => ({ ...p, height: Number(e.target.value) }))} /></Field>
              <Field label="Peso de Cálculo (Kg)"><input type="number" style={inputStyle} value={profile.weight} onChange={(e) => setProfile((p) => ({ ...p, weight: Number(e.target.value) }))} /></Field>
              <Field label="Comidas al día">
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <button onClick={() => setMealCount((c) => Math.max(1, c - 1))} style={iconBtnStyle}><Minus size={13} /></button>
                  <div style={{ fontFamily: "var(--font)", fontSize: 16, fontWeight: 600, minWidth: 16, textAlign: "center" }}>{mealCount}</div>
                  <button onClick={() => setMealCount((c) => Math.min(8, c + 1))} style={iconBtnStyle}><Plus size={13} /></button>
                </div>
              </Field>
            </div>
          </Panel>

          <Panel>
            <div style={{ fontFamily: "var(--font)", fontWeight: 600, fontSize: 15, marginBottom: 4, color: "var(--text-dim)" }}>Movimiento diario real</div>
            <div style={{ fontSize: 11.5, color: "var(--text-dim)", marginBottom: 12, lineHeight: 1.5 }}>Elige qué tan detallado quieres calcular tu gasto por actividad.</div>

            <ToggleGroup
              options={[{ value: "general", label: "General" }, { value: "avanzado", label: "Avanzado" }]}
              value={activityMode}
              onChange={setActivityMode}
            />

            {activityMode === "general" ? (
              <Field label="Nivel de actividad">
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {GENERAL_ACTIVITY_LEVELS.map((l) => {
                    const active = generalActivityLevel === l.value;
                    return (
                      <button
                        key={l.value}
                        onClick={() => setGeneralActivityLevel(l.value)}
                        style={{
                          textAlign: "left", padding: "10px 12px", borderRadius: 18, cursor: "pointer",
                          border: `1px solid ${active ? "var(--accent)" : "var(--border)"}`,
                          background: active ? "color-mix(in srgb, var(--accent) 8%, transparent)" : "var(--panel2)",
                        }}
                      >
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 3 }}>
                          <span style={{ fontSize: 13, fontWeight: 600, color: active ? "var(--accent)" : "var(--text)" }}>{l.label}</span>
                          <span style={{ fontFamily: "var(--font)", fontSize: 11, color: "var(--text-dim)" }}>×{l.mult}</span>
                        </div>
                        <div style={{ fontSize: 11, color: "var(--text-dim)", lineHeight: 1.4 }}>{l.example}</div>
                      </button>
                    );
                  })}
                </div>
              </Field>
            ) : (
              <>
                <Field label={<span style={{ display: "flex", alignItems: "center", gap: 6 }}><Footprints size={13} /> Pasos promedio al día — {steps.toLocaleString("es-MX")}</span>}>
                  <input type="range" min="1000" max="20000" step="500" value={steps} onChange={(e) => setSteps(Number(e.target.value))} style={{ width: "100%", accentColor: "var(--accent)" }} />
                  <div style={{ fontSize: 11, color: "var(--accent2)", marginTop: 4 }}>≈ {round(stepsCal)} kcal/día caminando</div>
                </Field>
                <Field label={<span style={{ display: "flex", alignItems: "center", gap: 6 }}><Dumbbell size={13} /> Días de entrenamiento / semana — {gymDays}</span>}>
                  <input type="range" min="0" max="7" step="1" value={gymDays} onChange={(e) => setGymDays(Number(e.target.value))} style={{ width: "100%", accentColor: "var(--accent)" }} />
                  <div style={{ fontSize: 11, color: "var(--accent2)", marginTop: 4 }}>≈ {round(trainingCal)} kcal/día promedio por entrenar</div>
                </Field>
              </>
            )}

            <div style={{ marginTop: 8, paddingTop: 12, borderTop: "1px solid var(--border)" }}>
              {activityMode === "general" ? (
                <>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5, padding: "4px 0", color: "var(--text-dim)" }}><span>Metabolismo basal (BMR)</span><span style={{ fontFamily: "var(--font)", color: "var(--text)" }}>{round(bmr)} kcal</span></div>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5, padding: "4px 0", color: "var(--text-dim)" }}><span>× Factor de actividad</span><span style={{ fontFamily: "var(--font)", color: "var(--text)" }}>×{generalMultiplier}</span></div>
                </>
              ) : (
                <>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5, padding: "4px 0", color: "var(--text-dim)" }}><span>Metabolismo basal (BMR)</span><span style={{ fontFamily: "var(--font)", color: "var(--text)" }}>{round(bmr)} kcal</span></div>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5, padding: "4px 0", color: "var(--text-dim)" }}><span>+ Digestión de alimentos (TEF)</span><span style={{ fontFamily: "var(--font)", color: "var(--text)" }}>{round(tef)} kcal</span></div>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5, padding: "4px 0", color: "var(--text-dim)" }}><span>+ Pasos diarios</span><span style={{ fontFamily: "var(--font)", color: "var(--text)" }}>{round(stepsCal)} kcal</span></div>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5, padding: "4px 0", color: "var(--text-dim)" }}><span>+ Entrenamiento</span><span style={{ fontFamily: "var(--font)", color: "var(--text)" }}>{round(trainingCal)} kcal</span></div>
                </>
              )}
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 14, padding: "8px 0 0", marginTop: 4, borderTop: "1px solid var(--border)", fontWeight: 600 }}><span>= Gasto total (TDEE)</span><span style={{ fontFamily: "var(--font)", color: "var(--accent)" }}>{round(tdee)} kcal</span></div>
            </div>
          </Panel>

          <Panel>
            <div style={{ fontFamily: "var(--font)", fontWeight: 600, fontSize: 15, marginBottom: 12, color: "var(--text-dim)" }}>Objetivo</div>
            <ToggleGroup
              options={GOAL_OPTIONS.map((o) => (o.value === "deficit" ? { ...o, sub: `-${deficitAmount} kcal` } : o.value === "volumen" ? { ...o, sub: `+${surplusAmount} kcal` } : o))}
              value={goal}
              onChange={setGoal}
            />

            {goal === "deficit" && (
              <Field label="Intensidad del déficit">
                <ToggleGroup options={DEFICIT_OPTIONS} value={deficitAmount} onChange={setDeficitAmount} />
                <TipBox>{DEFICIT_OPTIONS.find((o) => o.value === deficitAmount).advice}</TipBox>
              </Field>
            )}
            {goal === "volumen" && (
              <Field label="Intensidad del superávit">
                <ToggleGroup options={SURPLUS_OPTIONS} value={surplusAmount} onChange={setSurplusAmount} />
                <TipBox>{SURPLUS_OPTIONS.find((o) => o.value === surplusAmount).advice}</TipBox>
              </Field>
            )}

            <div style={{ marginTop: 16 }}>
              <Field label={`Proteína — ${proteinPerKg} g/kg de peso`}>
                <input type="range" min="1.2" max="3" step="0.1" value={proteinPerKg} onChange={(e) => setProteinPerKg(Number(e.target.value))} style={{ width: "100%", accentColor: "var(--protein)" }} />
                <TipBox>{proteinGuidance(goal, gymDays)}</TipBox>
              </Field>
              <Field label={`Grasas — ${fatPercent}% de las calorías`}>
                <input type="range" min="15" max="40" step="1" value={fatPercent} onChange={(e) => setFatPercent(Number(e.target.value))} style={{ width: "100%", accentColor: "var(--fat)" }} />
                <TipBox>{fatGuidance(goal)}</TipBox>
              </Field>
            </div>

            <div style={{ marginTop: 6, padding: 14, borderRadius: 18, background: "var(--panel2)", border: `1px solid color-mix(in srgb, ${GOAL_META[goal].color} 27%, transparent)` }}>
              <div style={{ fontSize: 11, color: "var(--text-dim)", marginBottom: 4 }}>Meta calórica diaria</div>
              <div style={{ fontFamily: "var(--font)", fontSize: 26, fontWeight: 600, color: GOAL_META[goal].color }}>{round(targetCalories)} kcal</div>
              <div style={{ display: "flex", gap: 14, marginTop: 10, fontSize: 12.5 }}>
                <span style={{ color: "var(--protein)" }}>P {round(targetProtein)}g</span>
                <span style={{ color: "var(--carbs)" }}>C {round(targetCarbs)}g</span>
                <span style={{ color: "var(--fat)" }}>G {round(targetFat)}g</span>
              </div>
            </div>
          </Panel>
        </div>
        )}

        {/* -------------------- PANTALLA: PROGRESO CORPORAL -------------------- */}
        {appView === "progreso" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <Panel style={{ border: "1px solid color-mix(in srgb, var(--accent2) 27%, transparent)" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 7, fontFamily: "var(--font)", fontWeight: 600, fontSize: 14, marginBottom: 8, color: "var(--accent2)" }}>
              <Lightbulb size={15} /> ¿Cada cuánto medirme?
            </div>
            <div style={{ fontSize: 11.5, color: "var(--text-dim)", lineHeight: 1.7 }}>
              <strong style={{ color: "var(--text)" }}>Peso</strong>: diario, en ayunas.{" "}
              <strong style={{ color: "var(--text)" }}>Cintura y pecho</strong>: cada 2 semanas.{" "}
              <strong style={{ color: "var(--text)" }}>Brazos, piernas y demás</strong>: cada 3-4 semanas — medir muy seguido solo genera ansiedad por cambios que ahí son lentos.
            </div>
          </Panel>

          <Panel>
            <div style={{ fontFamily: "var(--font)", fontWeight: 600, fontSize: 15, marginBottom: 10, color: "var(--text-dim)", display: "flex", alignItems: "center", gap: 7 }}>
              <Scale size={15} color="var(--accent)" /> Peso corporal
            </div>
            <div style={{ display: "flex", gap: 6, alignItems: "center", marginBottom: 12 }}>
              <input type="number" placeholder="Ej. 78.4" value={weightDraft.weight} onChange={(e) => setWeightDraft((d) => ({ ...d, weight: e.target.value }))} style={{ ...inputStyle, flex: 1 }} />
              <div style={{ display: "flex", border: "1px solid var(--border)", borderRadius: 18, overflow: "hidden", flexShrink: 0 }}>
                {["kg", "lb"].map((u) => (
                  <button key={u} onClick={() => setWeightDraft((d) => ({ ...d, unit: u }))} style={{ padding: "9px 10px", fontSize: 12, border: "none", cursor: "pointer", background: weightDraft.unit === u ? "var(--accent)" : "var(--panel2)", color: weightDraft.unit === u ? "#0E1116" : "var(--text-dim)" }}>{u}</button>
                ))}
              </div>
              <button onClick={logTodayWeight} style={{ background: "var(--accent)", border: "none", borderRadius: 18, width: 38, height: 38, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", flexShrink: 0 }}>
                <Plus size={18} color="#0E1116" />
              </button>
            </div>
            <WeightChart logs={weightLogs} />
            {weightLogs.length > 0 && (
              <div style={{ marginTop: 12 }}>
                {[...weightLogs].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6).map((w) => (
                  <div key={w.id} style={{ display: "flex", justifyContent: "space-between", padding: "6px 0", borderBottom: "1px solid var(--border)", fontSize: 12.5 }}>
                    <span style={{ color: "var(--text-dim)" }}>{formatDateEs(w.date)}</span>
                    <span style={{ fontFamily: "var(--font)", color: "var(--text)" }}>{w.weight} {w.unit}</span>
                  </div>
                ))}
              </div>
            )}
          </Panel>

          {(() => {
            const lastMeasurementDate = measurementLogs.length ? [...measurementLogs].sort((a, b) => b.date.localeCompare(a.date))[0].date : null;
            const nextMeasurementDate = calcNextMeasurementDate(lastMeasurementDate, measurementFreq);
            const isDue = nextMeasurementDate ? todayISO() >= nextMeasurementDate : false;
            return (
              <Panel style={{ border: `1px solid color-mix(in srgb, ${isDue ? "var(--fat)" : "var(--accent2)"} 33%, transparent)` }}>
                <div style={{ fontFamily: "var(--font)", fontWeight: 600, fontSize: 15, marginBottom: 10, color: "var(--text-dim)" }}>
                  Frecuencia de control
                </div>
                <ToggleGroup options={FREQ_OPTIONS} value={measurementFreq} onChange={setMeasurementFreq} />
                <div style={{ marginTop: 12, padding: 12, borderRadius: 18, background: "var(--panel2)", display: "flex", alignItems: "center", gap: 10 }}>
                  {isDue ? <AlertTriangle size={18} color="var(--fat)" style={{ flexShrink: 0 }} /> : <CalendarClock size={18} color="var(--accent2)" style={{ flexShrink: 0 }} />}
                  <div>
                    {!nextMeasurementDate ? (
                      <div style={{ fontSize: 12.5, color: "var(--text-dim)" }}>Registra tu primera medición para calcular tu próxima fecha recomendada.</div>
                    ) : (
                      <>
                        <div style={{ fontSize: 13, fontWeight: 600, color: isDue ? "var(--fat)" : "var(--text)" }}>
                          Próxima medición recomendada: {formatDateEs(nextMeasurementDate)}
                        </div>
                        <div style={{ fontSize: 11.5, color: "var(--text-dim)", marginTop: 2 }}>
                          {isDue ? "¡Ya se cumplió o pasó la fecha! Es buen momento para volver a medirte." : `Faltan ${-daysSince(nextMeasurementDate)} días.`}
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </Panel>
            );
          })()}

          <Panel>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
              <div style={{ fontFamily: "var(--font)", fontWeight: 600, fontSize: 15, color: "var(--text-dim)", display: "flex", alignItems: "center", gap: 7 }}>
                <Ruler size={15} color="var(--accent)" /> Medidas corporales
              </div>
              <div style={{ display: "flex", border: "1px solid var(--border)", borderRadius: 18, overflow: "hidden" }}>
                {["cm", "in"].map((u) => (
                  <button key={u} onClick={() => setMeasurementUnit(u)} style={{ padding: "6px 9px", fontSize: 11, border: "none", cursor: "pointer", background: measurementUnit === u ? "var(--accent)" : "var(--panel2)", color: measurementUnit === u ? "#0E1116" : "var(--text-dim)" }}>{u}</button>
                ))}
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 12 }}>
              {MEASUREMENT_FIELDS.map(({ key, label, freqDays }) => {
                const status = measurementStatus(key, freqDays);
                const active = activeGuidePoint === FIELD_TO_GUIDE[key];
                return (
                  <Field key={key} label={label}>
                    <input
                      type="number"
                      placeholder={measurementUnit}
                      value={measurementDraft[key] ?? ""}
                      onChange={(e) => setMeasurementDraft((d) => ({ ...d, [key]: e.target.value }))}
                      onFocus={() => setActiveGuidePoint(FIELD_TO_GUIDE[key])}
                      style={{ ...inputStyle, borderColor: active ? "var(--accent)" : "var(--border)" }}
                    />
                    <div style={{ fontSize: 9.5, marginTop: 3, color: status.due ? "var(--fat)" : "var(--text-dim)" }}>
                      {status.lastDate ? (status.due ? `¡Toca medir! (hace ${status.days}d)` : `Hace ${status.days}d`) : "Nunca medido"}
                    </div>
                  </Field>
                );
              })}
            </div>
            <button onClick={saveMeasurements} style={primaryButtonStyle}><Plus size={16} /> Guardar medidas de hoy</button>

            {/* -------- Guía visual de puntos de medición -------- */}
            <div style={{ marginTop: 18, paddingTop: 16, borderTop: "1px solid var(--border)" }}>
              <div style={{ fontSize: 11, color: "var(--text-dim)", marginBottom: 10 }}>Dónde medir cada zona</div>
              <MeasurementGuideMap activeKey={activeGuidePoint} onSelect={setActiveGuidePoint} />
              {(() => {
                const gp = GUIDE_POINTS.find((p) => p.key === activeGuidePoint);
                if (!gp) return null;
                return (
                  <div style={{ marginTop: 10, padding: 12, borderRadius: 18, background: "var(--panel2)", border: "1px solid color-mix(in srgb, var(--accent) 27%, transparent)" }}>
                    <div style={{ fontWeight: 600, fontSize: 13, color: "var(--accent)", marginBottom: 3 }}>{gp.label}</div>
                    <div style={{ fontSize: 12, color: "var(--text-dim)", lineHeight: 1.5 }}>{gp.instruction}</div>
                  </div>
                );
              })()}
            </div>

            {measurementLogs.length > 0 && (
              <>
                <div style={{ marginTop: 16, marginBottom: 8 }}>
                  <select style={selectStyle} value={measurementChartField} onChange={(e) => setMeasurementChartField(e.target.value)}>
                    {MEASUREMENT_FIELDS.map((f) => <option key={f.key} value={f.key}>{f.label}</option>)}
                  </select>
                </div>
                <SimpleTrendChart
                  points={measurementLogs.filter((m) => m.values[measurementChartField] !== undefined).map((m) => ({ date: m.date, value: m.values[measurementChartField] }))}
                  unit={measurementUnit}
                  gid="measureGlow"
                />

                <div style={{ marginTop: 14 }}>
                  {[...measurementLogs].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5).map((m) => (
                    <div key={m.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", padding: "8px 0", borderBottom: "1px solid var(--border)", gap: 8 }}>
                      <div>
                        <div style={{ fontSize: 11.5, color: "var(--text-dim)", marginBottom: 4 }}>{formatDateEs(m.date)}</div>
                        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, fontSize: 11, fontFamily: "var(--font)" }}>
                          {Object.entries(m.values).map(([k, v]) => (
                            <span key={k}>{MEASUREMENT_FIELDS.find((f) => f.key === k)?.label}: {v}{m.unit}</span>
                          ))}
                        </div>
                      </div>
                      <button onClick={() => askConfirm(`¿Eliminar las medidas del ${formatDateEs(m.date)}?`, () => removeMeasurementLog(m.id))} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--danger)", padding: 4, flexShrink: 0 }}><Trash2 size={14} /></button>
                    </div>
                  ))}
                </div>
              </>
            )}
          </Panel>
        </div>
        )}
      </div>

      {/* -------------------- MODAL: AGREGAR ALIMENTO -------------------- */}
      {pickerMeal && (
        <ModalShell title={`Agregar a ${meals.find((m) => m.id === pickerMeal)?.name ?? ""}`} onClose={() => setPickerMeal(null)} wide>
          {recentFoodIds.length > 0 && (
            <div style={{ marginBottom: 14 }}>
              <div style={{ fontSize: 10.5, color: "var(--text-dim)", marginBottom: 8 }}>Usados recientemente</div>
              <div style={{ display: "flex", gap: 8, overflowX: "auto", paddingBottom: 4 }}>
                {recentFoodIds.map((id) => foods.find((f) => f.id === id)).filter(Boolean).map((f) => (
                  <button
                    key={f.id}
                    onClick={() => { setRecentPortionFood(f); setRecentPortionDraft(String(pickerGrams[f.id] ?? 100)); }}
                    style={{ flexShrink: 0, display: "flex", flexDirection: "column", alignItems: "center", gap: 4, width: 66, background: "var(--panel2)", border: "1px solid var(--border)", borderRadius: 18, padding: "8px 4px", cursor: "pointer" }}
                  >
                    <FoodIcon food={f} size={30} />
                    <span style={{ fontSize: 9.5, color: "var(--text)", textAlign: "center", lineHeight: 1.2, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", width: "100%" }}>{f.name}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, background: "var(--field)", border: "1px solid var(--border)", borderRadius: 18, padding: "8px 12px", flex: 1 }}>
              <Search size={15} color="var(--text-dim)" />
              <input value={pickerSearch} onChange={(e) => setPickerSearch(e.target.value)} placeholder="Buscar alimento..." style={{ border: "none", background: "transparent", outline: "none", color: "var(--text)", fontSize: 13.5, width: "100%" }} />
              <button onClick={() => { setShowFoodEditor(true); setEditFoodSearch(""); setEditingFood(null); }} title="Editar alimentos" style={{ background: "color-mix(in srgb, var(--accent2) 10%, transparent)", border: "1px solid color-mix(in srgb, var(--accent2) 33%, transparent)", borderRadius: 6, cursor: "pointer", color: "var(--accent2)", padding: 4, display: "flex", flexShrink: 0 }}>
                <Pencil size={14} />
              </button>
            </div>
            <button onClick={startBarcodeScanner} title="Escanear código de barras" style={{ width: 38, height: 38, borderRadius: 18, border: "1px solid color-mix(in srgb, var(--accent2) 33%, transparent)", background: "color-mix(in srgb, var(--accent2) 10%, transparent)", color: "var(--accent2)", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", flexShrink: 0 }}>
              <ScanLine size={17} />
            </button>
          </div>

          <div style={{ display: "flex", gap: 6, overflowX: "auto", paddingBottom: 4, marginBottom: 12 }}>
            {[{ value: null, label: "Todos" }, ...MACRO_CATEGORIES].map((opt) => {
              const active = pickerCategoryFilter === opt.value;
              return (
                <button
                  key={opt.label}
                  onClick={() => setPickerCategoryFilter(opt.value)}
                  style={{
                    flexShrink: 0, display: "flex", alignItems: "center", gap: 5, padding: "6px 12px", borderRadius: 28,
                    border: `1px solid ${active ? (opt.color || "var(--accent)") : "var(--border)"}`,
                    background: active ? `color-mix(in srgb, ${opt.color || "var(--accent)"} 13%, transparent)` : "var(--panel2)",
                    color: active ? (opt.color || "var(--accent)") : "var(--text-dim)",
                    fontSize: 12, fontWeight: 600, cursor: "pointer",
                  }}
                >
                  {opt.value && <CategoryIcon category={opt.value} size={13} />} {opt.label}
                </button>
              );
            })}
          </div>

          <button onClick={() => setShowCustomForm((s) => !s)} style={{ width: "100%", padding: "10px", borderRadius: 18, border: "1px dashed var(--border)", background: "transparent", color: "var(--accent2)", fontWeight: 600, fontSize: 13, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 6, marginBottom: 12 }}>
            {showCustomForm ? <ChevronUp size={15} /> : <ChevronDown size={15} />} Crear alimento personalizado
          </button>

          {showCustomForm && (
            <div style={{ marginBottom: 14, padding: 14, border: "1px solid var(--border)", borderRadius: 18, background: "var(--panel2)" }}>
              <div style={{ display: "flex", gap: 12, marginBottom: 14 }}>
                <button
                  onClick={() => fileInputRef.current?.click()}
                  style={{ width: 68, height: 68, borderRadius: 20, border: "1px dashed var(--border)", background: "var(--field)", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", flexShrink: 0, overflow: "hidden", padding: 0 }}
                >
                  {customForm.image ? (
                    <img src={customForm.image} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                  ) : (
                    <Camera size={20} color="var(--text-dim)" />
                  )}
                </button>
                <div style={{ fontSize: 11.5, color: "var(--text-dim)", lineHeight: 1.5, alignSelf: "center" }}>
                  Toca para subir una foto del alimento (opcional). Ej. el bote de claras, la etiqueta del producto, etc.
                </div>
                <input ref={fileInputRef} type="file" accept="image/*" onChange={handleImageSelect} style={{ display: "none" }} />
              </div>

              <Field label="Nombre">
                <input style={selectStyle} value={customForm.name} onChange={(e) => setCustomForm((f) => ({ ...f, name: e.target.value }))} placeholder="Ej. Barrita de proteína marca X" />
              </Field>
              <Field label="Categoría">
                <ToggleGroup options={MACRO_CATEGORIES} value={customForm.category} onChange={(v) => setCustomForm((f) => ({ ...f, category: v }))} />
              </Field>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                <Field label="Tamaño de porción (g)"><input type="number" style={inputStyle} value={customForm.portion} onChange={(e) => setCustomForm((f) => ({ ...f, portion: e.target.value }))} /></Field>
                <Field label="Calorías (por porción)"><input type="number" style={inputStyle} value={customForm.kcal} onChange={(e) => setCustomForm((f) => ({ ...f, kcal: e.target.value }))} /></Field>
                <Field label="Proteína (g)"><input type="number" style={inputStyle} value={customForm.p} onChange={(e) => setCustomForm((f) => ({ ...f, p: e.target.value }))} /></Field>
                <Field label="Carbohidratos (g)"><input type="number" style={inputStyle} value={customForm.c} onChange={(e) => setCustomForm((f) => ({ ...f, c: e.target.value }))} /></Field>
                <Field label="Grasas (g)"><input type="number" style={inputStyle} value={customForm.f} onChange={(e) => setCustomForm((f) => ({ ...f, f: e.target.value }))} /></Field>
                <Field label="Fibra (g)"><input type="number" style={inputStyle} value={customForm.fiber} onChange={(e) => setCustomForm((f) => ({ ...f, fiber: e.target.value }))} /></Field>
                <Field label="Sodio (mg, opcional)"><input type="number" style={inputStyle} value={customForm.sodium} onChange={(e) => setCustomForm((f) => ({ ...f, sodium: e.target.value }))} /></Field>
                <Field label="Azúcar (g, opcional)"><input type="number" style={inputStyle} value={customForm.sugar} onChange={(e) => setCustomForm((f) => ({ ...f, sugar: e.target.value }))} /></Field>
              </div>
              {customError && <div style={{ color: "var(--danger)", fontSize: 12, marginBottom: 10 }}>{customError}</div>}
              <button onClick={addCustomFood} style={{ width: "100%", padding: "11px", borderRadius: 18, border: "none", background: "var(--accent2)", color: "#0E1116", fontWeight: 600, fontSize: 13.5, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}>
                <Plus size={16} /> Guardar y mostrar en la lista
              </button>
            </div>
          )}

          <div style={{ display: "flex", flexDirection: "column", gap: 8, maxHeight: "40vh", overflowY: "auto", marginBottom: 14 }}>
            {filteredFoods.map((f) => {
              const grams = pickerGrams[f.id] ?? 100;
              const factor = grams / 100;
              return (
                <div key={f.id} style={{ border: "1px solid var(--border)", borderRadius: 18, padding: "10px 12px", background: "var(--panel2)" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6, gap: 8 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
                      <FoodIcon food={f} size={30} />
                      <div style={{ fontSize: 13.5, fontWeight: 600, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                        {f.name} {f.custom && <span style={{ fontSize: 9.5, color: "var(--accent2)", border: "1px solid var(--accent2)", borderRadius: 5, padding: "1px 5px", marginLeft: 6 }}>PROPIO</span>}
                      </div>
                    </div>
                    <input type="number" value={grams} onChange={(e) => setPickerGrams((prev) => ({ ...prev, [f.id]: Number(e.target.value) }))} style={{ ...inputStyle, width: 60, padding: "5px 8px", fontSize: 12.5, flexShrink: 0 }} />
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <div style={{ fontFamily: "var(--font)", fontSize: 11.5, color: "var(--text-dim)", display: "flex", gap: 8, flexWrap: "wrap" }}>
                      <span style={{ color: "var(--text)" }}>{round(f.kcal * factor)} kcal</span>
                      <span style={{ color: "var(--protein)" }}>P {round(f.p * factor)}g</span>
                      <span style={{ color: "var(--carbs)" }}>C {round(f.c * factor)}g</span>
                      <span style={{ color: "var(--fat)" }}>G {round(f.f * factor)}g</span>
                      <span style={{ color: "var(--accent2)" }}>F {round((f.fiber || 0) * factor)}g</span>
                    </div>
                    <button onClick={() => addFoodFromPicker(f)} style={{ background: "var(--accent)", border: "none", borderRadius: 18, padding: "5px 10px", display: "flex", alignItems: "center", gap: 4, cursor: "pointer", color: "#0E1116", fontWeight: 600, fontSize: 12, flexShrink: 0 }}>
                      <Plus size={13} /> Agregar
                    </button>
                  </div>
                </div>
              );
            })}
            {filteredFoods.length === 0 && <div style={{ fontSize: 12.5, color: "var(--text-dim)", textAlign: "center", padding: "12px 0" }}>Sin resultados.</div>}
          </div>
        </ModalShell>
      )}

      {/* -------------------- MODAL: EDITAR MISIONES (últimos 7 días) -------------------- */}
      {editMissionsDate && (() => {
        const isToday = editMissionsDate === todayISO();
        const scheduledDay = days.find((d) => d.date === editMissionsDate);
        const stepsDone = stepsCompletedDates.includes(editMissionsDate);
        const historyEntry = isToday ? null : nutritionHistory.find((h) => h.date === editMissionsDate);
        const nutritionMeals = isToday ? meals : historyEntry?.meals ?? [];
        return (
          <ModalShell title={`Misiones — ${isToday ? "Hoy" : "Día anterior"} (${formatDateEs(editMissionsDate)})`} onClose={() => setEditMissionsDate(null)}>
            <div style={{ fontSize: 11.5, color: "var(--text-dim)", marginBottom: 14, lineHeight: 1.5 }}>
              Puedes corregir tus checks de este día. Los días con más de 7 días de antigüedad quedan bloqueados.
            </div>

            <div style={{ fontSize: 11, color: "var(--text-dim)", marginBottom: 8 }}>Nutrición</div>
            {nutritionMeals.length === 0 ? (
              <div style={{ fontSize: 12, color: "var(--text-dim)", marginBottom: 14 }}>Sin comidas registradas ese día.</div>
            ) : (
              <div style={{ marginBottom: 14 }}>
                {nutritionMeals.map((m) => (
                  <button
                    key={m.id}
                    onClick={() => (isToday ? toggleMealCompleted(m.id) : toggleHistoryMealCompleted(editMissionsDate, m.id))}
                    style={{ width: "100%", display: "flex", alignItems: "center", gap: 8, background: "none", border: "none", padding: "6px 0", cursor: "pointer", color: "var(--text)" }}
                  >
                    {m.completed ? <CheckCircle2 size={16} color="var(--success)" /> : <Circle size={16} color="var(--text-dim)" />}
                    <span style={{ fontSize: 13 }}>{m.name}</span>
                  </button>
                ))}
              </div>
            )}

            <div style={{ fontSize: 11, color: "var(--text-dim)", marginBottom: 8 }}>Entrenamiento</div>
            {!scheduledDay ? (
              <button
                onClick={() => toggleQuickRestDay(editMissionsDate)}
                style={{ width: "100%", display: "flex", alignItems: "center", gap: 8, background: "none", border: "none", padding: "6px 0", marginBottom: 14, cursor: "pointer", color: "var(--text)" }}
              >
                {restDayDates.includes(editMissionsDate) ? <CheckCircle2 size={16} color="var(--success)" /> : <Circle size={16} color="var(--text-dim)" />}
                <span style={{ fontSize: 13 }}>Es mi día de descanso 💤</span>
              </button>
            ) : scheduledDay.isRestDay ? (
              <div style={{ fontSize: 12, color: "var(--accent2)", marginBottom: 14, display: "flex", alignItems: "center", gap: 6 }}><Moon size={14} /> Día de descanso — cuenta automático.</div>
            ) : (
              <button
                onClick={() => toggleDayCompleted(scheduledDay.id)}
                style={{ width: "100%", display: "flex", alignItems: "center", gap: 8, background: "none", border: "none", padding: "6px 0", marginBottom: 14, cursor: "pointer", color: "var(--text)" }}
              >
                {scheduledDay.completed ? <CheckCircle2 size={16} color="var(--success)" /> : <Circle size={16} color="var(--text-dim)" />}
                <span style={{ fontSize: 13 }}>{scheduledDay.name || "Entrenamiento"}</span>
              </button>
            )}

            <div style={{ fontSize: 11, color: "var(--text-dim)", marginBottom: 8 }}>Pasos</div>
            <button
              onClick={() => toggleStepsForDate(editMissionsDate)}
              style={{ width: "100%", display: "flex", alignItems: "center", gap: 8, background: "none", border: "none", padding: "6px 0", cursor: "pointer", color: "var(--text)" }}
            >
              {stepsDone ? <CheckCircle2 size={16} color="var(--success)" /> : <Circle size={16} color="var(--text-dim)" />}
              <span style={{ fontSize: 13 }}>Meta de pasos cumplida</span>
            </button>
          </ModalShell>
        );
      })()}

      {/* -------------------- MODAL: CUENTA -------------------- */}
      {showAccountModal && (
        <ModalShell title="Cuenta" onClose={() => setShowAccountModal(false)}>
          <Field label="Nombre">
            <input style={selectStyle} value={account.name} onChange={(e) => setAccount((a) => ({ ...a, name: e.target.value }))} placeholder="Tu nombre" />
          </Field>
          <Field label="Correo">
            <input type="email" style={selectStyle} value={account.email} onChange={(e) => setAccount((a) => ({ ...a, email: e.target.value }))} placeholder="tucorreo@ejemplo.com" />
          </Field>
          <Field label="Contraseña">
            <input type="password" style={selectStyle} value={account.password} onChange={(e) => setAccount((a) => ({ ...a, password: e.target.value }))} placeholder="••••••••" />
          </Field>

          <div style={{ marginTop: 8, paddingTop: 16, borderTop: "1px solid var(--border)" }}>
            <div style={{ fontSize: 11, color: "var(--text-dim)", marginBottom: 4 }}>Respaldo de datos</div>
            <div style={{ fontSize: 11.5, color: "var(--text-dim)", marginBottom: 12, lineHeight: 1.5 }}>
              Descarga toda tu información (perfil, nutrición, entrenamiento, medidas) para guardarla o pasarla a otro dispositivo.
            </div>
            <button onClick={exportToJson} style={{ ...primaryButtonStyle, marginBottom: 8 }}>
              <Download size={16} /> Exportar datos (copia de seguridad)
            </button>
            <button onClick={() => importInputRef.current?.click()} style={dashedButtonStyle}>
              <Upload size={15} /> Importar datos (restaurar)
            </button>
            <input ref={importInputRef} type="file" accept="application/json" onChange={handleImportFile} style={{ display: "none" }} />
          </div>
        </ModalShell>
      )}

      {/* -------------------- MODAL: EDITOR DE ALIMENTOS -------------------- */}
      {showFoodEditor && (
        <ModalShell
          title={editingFood ? `Editar "${editingFood.name}"` : "Editar alimentos"}
          onClose={() => { setShowFoodEditor(false); setEditingFood(null); setEditFoodDraft(null); }}
        >
          {!editingFood ? (
            <>
              <div style={{ display: "flex", alignItems: "center", gap: 8, background: "var(--field)", border: "1px solid var(--border)", borderRadius: 18, padding: "8px 12px", marginBottom: 12 }}>
                <Search size={15} color="var(--text-dim)" />
                <input value={editFoodSearch} onChange={(e) => setEditFoodSearch(e.target.value)} placeholder="Buscar alimento a corregir..." style={{ border: "none", background: "transparent", outline: "none", color: "var(--text)", fontSize: 13.5, width: "100%" }} />
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 6, maxHeight: "50vh", overflowY: "auto" }}>
                {foods.filter((f) => f.name.toLowerCase().includes(editFoodSearch.toLowerCase())).map((f) => (
                  <button
                    key={f.id}
                    onClick={() => startEditingFood(f)}
                    style={{ width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, padding: "9px 10px", borderRadius: 18, border: "1px solid var(--border)", background: "var(--panel2)", cursor: "pointer", color: "var(--text)" }}
                  >
                    <span style={{ fontSize: 13, textAlign: "left" }}>{f.name}</span>
                    <Pencil size={13} color="var(--text-dim)" style={{ flexShrink: 0 }} />
                  </button>
                ))}
              </div>
            </>
          ) : (
            <>
              <Field label="Nombre">
                <input style={selectStyle} value={editFoodDraft.name} onChange={(e) => setEditFoodDraft((d) => ({ ...d, name: e.target.value }))} />
              </Field>
              <Field label="Categoría">
                <ToggleGroup options={MACRO_CATEGORIES} value={editFoodDraft.category} onChange={(v) => setEditFoodDraft((d) => ({ ...d, category: v }))} />
              </Field>
              <div style={{ fontSize: 10.5, color: "var(--text-dim)", marginBottom: 6 }}>Valores por 100g</div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                <Field label="Calorías"><input type="number" style={inputStyle} value={editFoodDraft.kcal} onChange={(e) => setEditFoodDraft((d) => ({ ...d, kcal: e.target.value }))} /></Field>
                <Field label="Proteína (g)"><input type="number" style={inputStyle} value={editFoodDraft.p} onChange={(e) => setEditFoodDraft((d) => ({ ...d, p: e.target.value }))} /></Field>
                <Field label="Carbohidratos (g)"><input type="number" style={inputStyle} value={editFoodDraft.c} onChange={(e) => setEditFoodDraft((d) => ({ ...d, c: e.target.value }))} /></Field>
                <Field label="Grasas (g)"><input type="number" style={inputStyle} value={editFoodDraft.f} onChange={(e) => setEditFoodDraft((d) => ({ ...d, f: e.target.value }))} /></Field>
                <Field label="Fibra (g)"><input type="number" style={inputStyle} value={editFoodDraft.fiber} onChange={(e) => setEditFoodDraft((d) => ({ ...d, fiber: e.target.value }))} /></Field>
                <Field label="Sodio (mg, opcional)"><input type="number" style={inputStyle} value={editFoodDraft.sodium} onChange={(e) => setEditFoodDraft((d) => ({ ...d, sodium: e.target.value }))} /></Field>
                <Field label="Azúcar (g, opcional)"><input type="number" style={inputStyle} value={editFoodDraft.sugar} onChange={(e) => setEditFoodDraft((d) => ({ ...d, sugar: e.target.value }))} /></Field>
              </div>
              <div style={{ display: "flex", gap: 8, marginTop: 4 }}>
                <button onClick={() => { setEditingFood(null); setEditFoodDraft(null); }} style={{ flex: 1, padding: "10px", borderRadius: 18, border: "1px solid var(--border)", background: "transparent", color: "var(--text)", fontWeight: 600, fontSize: 13, cursor: "pointer" }}>Atrás</button>
                <button onClick={saveFoodEdit} style={{ flex: 2, padding: "10px", borderRadius: 18, border: "none", background: "var(--accent2)", color: "#0E1116", fontWeight: 600, fontSize: 13, cursor: "pointer" }}>Guardar corrección</button>
              </div>
            </>
          )}
        </ModalShell>
      )}

      {/* -------------------- MODAL: ESCANEAR CÓDIGO DE BARRAS -------------------- */}
      {showScanner && (
        <ModalShell title="Escanear código de barras" onClose={closeScanner}>
          {scanError && (
            <div style={{ fontSize: 12.5, color: "var(--danger)", background: "var(--panel2)", border: "1px solid var(--border)", borderRadius: 18, padding: "10px 12px", marginBottom: 12, lineHeight: 1.5 }}>
              {scanError}
            </div>
          )}

          {!scannedProduct && !scanError && (
            <>
              <div style={{ position: "relative", width: "100%", aspectRatio: "1", borderRadius: 20, overflow: "hidden", background: "#000", marginBottom: 10 }}>
                <video ref={videoRef} muted playsInline style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                <div style={{ position: "absolute", inset: "20% 8%", border: "2px solid var(--accent)", borderRadius: 18, boxShadow: "0 0 0 999px rgba(0,0,0,0.35)" }} />
              </div>
              <div style={{ fontSize: 11.5, color: "var(--text-dim)", textAlign: "center" }}>
                {scanLoading ? "Buscando producto..." : "Apunta la cámara al código de barras del producto"}
              </div>
            </>
          )}

          {scannedProduct && (
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 14 }}>
                {scannedProduct.image ? (
                  <img src={scannedProduct.image} alt="" style={{ width: 48, height: 48, borderRadius: 18, objectFit: "cover", border: "1px solid var(--border)" }} />
                ) : (
                  <div style={{ width: 48, height: 48, borderRadius: 18, background: "var(--panel2)", border: "1px solid var(--border)" }} />
                )}
                <div style={{ fontSize: 14, fontWeight: 600, minWidth: 0 }}>{scannedProduct.name}</div>
              </div>
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap", fontFamily: "var(--font)", fontSize: 12, marginBottom: 14, color: "var(--text-dim)" }}>
                <span style={{ color: "var(--text)" }}>{round(scannedProduct.kcal)} kcal /100g</span>
                <span style={{ color: "var(--protein)" }}>P {round(scannedProduct.p)}g</span>
                <span style={{ color: "var(--carbs)" }}>C {round(scannedProduct.c)}g</span>
                <span style={{ color: "var(--fat)" }}>G {round(scannedProduct.f)}g</span>
                <span style={{ color: "var(--accent2)" }}>F {round(scannedProduct.fiber)}g</span>
              </div>
              <Field label="Gramos">
                <input type="number" style={inputStyle} value={scanPortionDraft} onChange={(e) => setScanPortionDraft(e.target.value)} />
              </Field>
              <button onClick={confirmScannedProduct} style={primaryButtonStyle}><Plus size={16} /> Agregar</button>
            </div>
          )}
        </ModalShell>
      )}

      {/* -------------------- MODAL: PORCIÓN (desde "Usados recientemente") -------------------- */}
      {recentPortionFood && (
        <ModalShell title={`Cantidad de ${recentPortionFood.name}`} onClose={() => setRecentPortionFood(null)}>
          <Field label="Gramos">
            <input type="number" style={inputStyle} value={recentPortionDraft} onChange={(e) => setRecentPortionDraft(e.target.value)} />
          </Field>
          {(() => {
            const g = Number(recentPortionDraft) || 0;
            const factor = g / 100;
            return (
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap", fontFamily: "var(--font)", fontSize: 12, marginBottom: 14, color: "var(--text-dim)" }}>
                <span style={{ color: "var(--text)" }}>{round(recentPortionFood.kcal * factor)} kcal</span>
                <span style={{ color: "var(--protein)" }}>P {round(recentPortionFood.p * factor)}g</span>
                <span style={{ color: "var(--carbs)" }}>C {round(recentPortionFood.c * factor)}g</span>
                <span style={{ color: "var(--fat)" }}>G {round(recentPortionFood.f * factor)}g</span>
                <span style={{ color: "var(--accent2)" }}>F {round((recentPortionFood.fiber || 0) * factor)}g</span>
              </div>
            );
          })()}
          <button
            onClick={() => addFoodFromPicker(recentPortionFood, Number(recentPortionDraft))}
            style={primaryButtonStyle}
          >
            <Plus size={16} /> Agregar
          </button>
        </ModalShell>
      )}

      {/* -------------------- MODAL: EDITAR GRAMOS (swipe) -------------------- */}
      {editGramsItem && (
        <ModalShell title="Editar cantidad" onClose={() => setEditGramsItem(null)}>
          <Field label="Gramos">
            <input type="number" style={inputStyle} value={editGramsDraft} onChange={(e) => setEditGramsDraft(e.target.value)} />
          </Field>
          <button
            onClick={() => { updateItemGrams(editGramsItem.mealId, editGramsItem.itemId, Number(editGramsDraft)); setEditGramsItem(null); toast("Cantidad actualizada"); }}
            style={primaryButtonStyle}
          >
            Guardar
          </button>
        </ModalShell>
      )}

      {/* -------------------- MODAL: GUARDAR PLANTILLA -------------------- */}
      {saveTemplateMealId && (
        <ModalShell title="Guardar como plantilla" onClose={() => setSaveTemplateMealId(null)}>
          <Field label="Nombre de la plantilla">
            <input style={selectStyle} value={templateNameDraft} onChange={(e) => setTemplateNameDraft(e.target.value)} placeholder='Ej. "Mi desayuno de siempre"' />
          </Field>
          <button onClick={confirmSaveTemplate} style={primaryButtonStyle}><Plus size={16} /> Guardar plantilla</button>
        </ModalShell>
      )}

      {/* -------------------- MODAL: USAR PLANTILLA GUARDADA -------------------- */}
      {templatePickerMealId && (
        <ModalShell title="Comidas guardadas" onClose={() => setTemplatePickerMealId(null)}>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {mealTemplates.map((t) => {
              const kcal = t.items.reduce((s, i) => s + i.kcal, 0);
              return (
                <div key={t.id} style={{ border: "1px solid var(--border)", borderRadius: 18, padding: "10px 12px", background: "var(--panel2)" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
                    <div style={{ fontSize: 13.5, fontWeight: 600 }}>{t.name}</div>
                    <button onClick={() => deleteTemplate(t.id)} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--danger)" }}><Trash2 size={14} /></button>
                  </div>
                  <div style={{ fontSize: 11, color: "var(--text-dim)", marginBottom: 8 }}>{t.items.length} ingrediente{t.items.length !== 1 ? "s" : ""} · {round(kcal)} kcal</div>
                  <button
                    onClick={() => applyTemplate(templatePickerMealId, t)}
                    style={{ width: "100%", padding: "8px", borderRadius: 18, border: "none", background: "var(--accent2)", color: "#0E1116", fontWeight: 600, fontSize: 12.5, cursor: "pointer" }}
                  >
                    Usar esta comida
                  </button>
                </div>
              );
            })}
          </div>
        </ModalShell>
      )}

      {/* -------------------- MODAL: NUEVO BLOQUE -------------------- */}
      {showNewBlockModal && (
        <ModalShell title="Nuevo bloque" onClose={() => setShowNewBlockModal(false)}>
          <Field label="Nombre">
            <input style={selectStyle} value={newBlockForm.name} onChange={(e) => setNewBlockForm((f) => ({ ...f, name: e.target.value }))} placeholder="Ej. Mesociclo fuerza — jul/ago" />
          </Field>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <Field label="Inicio"><input type="date" style={inputStyle} value={newBlockForm.startDate} onChange={(e) => setNewBlockForm((f) => ({ ...f, startDate: e.target.value }))} /></Field>
            <Field label="Fin (opcional)"><input type="date" style={inputStyle} value={newBlockForm.endDate} onChange={(e) => setNewBlockForm((f) => ({ ...f, endDate: e.target.value }))} /></Field>
          </div>
          <Field label="Objetivo actual">
            <ToggleGroup options={GOAL_OPTIONS} value={newBlockForm.goal} onChange={(g) => setNewBlockForm((f) => ({ ...f, goal: g }))} />
          </Field>
          <button onClick={createBlock} style={primaryButtonStyle}><Plus size={16} /> Crear bloque</button>
        </ModalShell>
      )}

      {/* -------------------- MODAL: EDITAR BLOQUE -------------------- */}
      {editBlockId && (
        <ModalShell title="Editar bloque" onClose={() => setEditBlockId(null)}>
          <Field label="Nombre">
            <input style={selectStyle} value={editBlockForm.name} onChange={(e) => setEditBlockForm((f) => ({ ...f, name: e.target.value }))} />
          </Field>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <Field label="Inicio"><input type="date" style={inputStyle} value={editBlockForm.startDate} onChange={(e) => setEditBlockForm((f) => ({ ...f, startDate: e.target.value }))} /></Field>
            <Field label="Fin (opcional)"><input type="date" style={inputStyle} value={editBlockForm.endDate} onChange={(e) => setEditBlockForm((f) => ({ ...f, endDate: e.target.value }))} /></Field>
          </div>
          <button onClick={confirmEditBlock} style={primaryButtonStyle}>Guardar cambios</button>
        </ModalShell>
      )}

      {/* -------------------- MODAL: DUPLICAR BLOQUE -------------------- */}
      {duplicateBlockId && (
        <ModalShell title="Duplicar bloque" onClose={() => setDuplicateBlockId(null)}>
          <div style={{ fontSize: 11.5, color: "var(--text-dim)", marginBottom: 12, lineHeight: 1.5 }}>
            Clona las semanas, días y ejercicios de este bloque (sin series registradas) para no armar la rutina desde cero.
          </div>
          <Field label="Nombre del nuevo bloque">
            <input style={selectStyle} value={duplicateBlockForm.name} onChange={(e) => setDuplicateBlockForm((f) => ({ ...f, name: e.target.value }))} />
          </Field>
          <Field label="Fecha de inicio">
            <input type="date" style={inputStyle} value={duplicateBlockForm.startDate} onChange={(e) => setDuplicateBlockForm((f) => ({ ...f, startDate: e.target.value }))} />
          </Field>
          <button onClick={confirmDuplicateBlock} style={primaryButtonStyle}><Copy size={16} /> Duplicar bloque</button>
        </ModalShell>
      )}

      {/* -------------------- MODAL: COMPARTIR BLOQUE -------------------- */}
      {shareBlockId && (() => {
        const code = generateBlockShareCode(shareBlockId);
        return (
          <ModalShell title="Compartir bloque" onClose={() => setShareBlockId(null)}>
            <div style={{ fontSize: 11.5, color: "var(--text-dim)", marginBottom: 12, lineHeight: 1.5 }}>
              Este código incluye la estructura del bloque, los ejercicios y cuántas series tiene cada uno.
              <strong style={{ color: "var(--text)" }}> No incluye tus pesos, repeticiones ni RIR</strong> — quien lo importe recibe las series vacías, listas para llenar con sus propios números.
            </div>
            <textarea
              readOnly
              value={code}
              onClick={(e) => e.target.select()}
              style={{ width: "100%", minHeight: 120, padding: 10, borderRadius: 18, border: "1px solid var(--border)", background: "var(--field)", color: "var(--text-dim)", fontFamily: "var(--font)", fontSize: 10.5, resize: "vertical", marginBottom: 12, boxSizing: "border-box" }}
            />
            <button
              onClick={async () => {
                try { await navigator.clipboard.writeText(code); toast("Código copiado"); }
                catch { toast("No se pudo copiar — selecciona el texto manualmente"); }
              }}
              style={primaryButtonStyle}
            >
              <Copy size={16} /> Copiar código
            </button>
          </ModalShell>
        );
      })()}

      {/* -------------------- MODAL: IMPORTAR BLOQUE POR CÓDIGO -------------------- */}
      {showImportBlockModal && (
        <ModalShell title="Importar bloque por código" onClose={() => setShowImportBlockModal(false)}>
          <div style={{ fontSize: 11.5, color: "var(--text-dim)", marginBottom: 12, lineHeight: 1.5 }}>
            Pega el código que te compartieron. Se crea un bloque nuevo con los mismos ejercicios y número de series, con los campos de peso/reps/RIR vacíos para que los llenes tú.
          </div>
          <Field label="Código">
            <textarea
              value={importBlockCode}
              onChange={(e) => setImportBlockCode(e.target.value)}
              placeholder="Pega aquí el código..."
              style={{ width: "100%", minHeight: 100, padding: 10, borderRadius: 18, border: "1px solid var(--border)", background: "var(--field)", color: "var(--text)", fontFamily: "var(--font)", fontSize: 11, resize: "vertical", boxSizing: "border-box" }}
            />
          </Field>
          <Field label="Nombre del bloque (opcional)">
            <input style={selectStyle} value={importBlockName} onChange={(e) => setImportBlockName(e.target.value)} placeholder="Se usa el nombre original si lo dejas vacío" />
          </Field>
          <Field label="Fecha de inicio">
            <input type="date" style={inputStyle} value={importBlockStartDate} onChange={(e) => setImportBlockStartDate(e.target.value)} />
          </Field>
          <button onClick={() => importBlockFromCode(importBlockCode, importBlockName, importBlockStartDate)} disabled={!importBlockCode.trim()} style={{ ...primaryButtonStyle, opacity: importBlockCode.trim() ? 1 : 0.5 }}>
            <Upload size={16} /> Importar bloque
          </button>
        </ModalShell>
      )}

      {/* -------------------- MODAL: NUEVA SEMANA -------------------- */}
      {newWeekBlockId && (
        <ModalShell title="Nueva semana" onClose={() => setNewWeekBlockId(null)}>
          <Field label="Nombre">
            <input style={selectStyle} value={newWeekName} onChange={(e) => setNewWeekName(e.target.value)} />
          </Field>
          <button onClick={confirmNewWeek} style={primaryButtonStyle}><Plus size={16} /> Crear semana</button>
        </ModalShell>
      )}

      {/* -------------------- MODAL: DUPLICAR SEMANA -------------------- */}
      {duplicateWeekId && (
        <ModalShell title="Duplicar semana" onClose={() => setDuplicateWeekId(null)}>
          <Field label="Nombre de la nueva semana">
            <input style={selectStyle} value={duplicateWeekName} onChange={(e) => setDuplicateWeekName(e.target.value)} />
          </Field>
          <button onClick={confirmDuplicateWeek} style={primaryButtonStyle}><Copy size={16} /> Duplicar</button>
        </ModalShell>
      )}

      {/* -------------------- MODAL: COPIAR DÍA -------------------- */}
      {copyDayId && (() => {
        const sourceDay = days.find((d) => d.id === copyDayId);
        const blockId = weeks.find((w) => w.id === sourceDay?.weekId)?.blockId;
        const blockWeeks = blockId ? getWeeksForBlock(blockId) : [];
        const otherWeeks = blockWeeks.filter((w) => w.id !== sourceDay?.weekId);
        return (
          <ModalShell title={`Copiar "${sourceDay?.name || "Día"}"`} onClose={() => setCopyDayId(null)}>
            <div style={{ fontSize: 11.5, color: "var(--text-dim)", marginBottom: 14, lineHeight: 1.5 }}>
              Se copian el nombre, los ejercicios y sus series con peso/reps/RIR tal como están ahora.
            </div>
            <Field label="Destino">
              <ToggleGroup
                options={[{ value: "same", label: "Esta semana" }, { value: "other", label: "Otra semana" }]}
                value={copyDayScope}
                onChange={(v) => { setCopyDayScope(v); setCopyDayTargetWeekId(v === "same" ? sourceDay.weekId : otherWeeks[0]?.id ?? null); }}
              />
            </Field>
            {copyDayScope === "other" && (
              otherWeeks.length === 0 ? (
                <div style={{ fontSize: 12, color: "var(--text-dim)", marginBottom: 14 }}>No hay otra semana en este bloque todavía.</div>
              ) : (
                <Field label="Semana destino">
                  <select style={selectStyle} value={copyDayTargetWeekId ?? ""} onChange={(e) => setCopyDayTargetWeekId(e.target.value)}>
                    {otherWeeks.map((w) => <option key={w.id} value={w.id}>{w.label}</option>)}
                  </select>
                </Field>
              )
            )}
            <Field label="Fecha del nuevo día">
              <input type="date" style={inputStyle} value={copyDayDate} onChange={(e) => setCopyDayDate(e.target.value)} />
            </Field>
            <button onClick={confirmCopyDay} disabled={!copyDayTargetWeekId} style={{ ...primaryButtonStyle, opacity: copyDayTargetWeekId ? 1 : 0.5 }}>
              <Copy size={16} /> Copiar día
            </button>
          </ModalShell>
        );
      })()}

      {/* -------------------- MODAL: EDITAR DÍA (swipe derecha) -------------------- */}
      {editDayItem && (
        <ModalShell title="Editar día" onClose={() => setEditDayItem(null)}>
          <Field label="Nombre">
            <input style={selectStyle} value={editDayDraft.name} onChange={(e) => setEditDayDraft((d) => ({ ...d, name: e.target.value }))} />
          </Field>
          <Field label="Fecha">
            <input type="date" style={inputStyle} value={editDayDraft.date} onChange={(e) => setEditDayDraft((d) => ({ ...d, date: e.target.value }))} />
          </Field>
          <Field label="Tipo de día">
            <ToggleGroup
              options={[{ value: false, label: "Entrenamiento" }, { value: true, label: "Descanso" }]}
              value={editDayDraft.isRestDay}
              onChange={(v) => setEditDayDraft((d) => ({ ...d, isRestDay: v }))}
            />
          </Field>
          <button onClick={confirmEditDay} style={primaryButtonStyle}>Guardar cambios</button>
        </ModalShell>
      )}

      {/* -------------------- MODAL: AGREGAR DÍA -------------------- */}
      {addDayWeekId && (
        <ModalShell title="Agregar día" onClose={() => setAddDayWeekId(null)}>
          <Field label="Tipo de día">
            <ToggleGroup
              options={[{ value: false, label: "Entrenamiento" }, { value: true, label: "Descanso" }]}
              value={addDayIsRest}
              onChange={setAddDayIsRest}
            />
          </Field>
          <Field label="Nombre">
            <input style={selectStyle} value={addDayName} onChange={(e) => setAddDayName(e.target.value)} placeholder={addDayIsRest ? 'Ej. "Descanso"' : 'Ej. "Empuje", "Pierna"'} />
          </Field>
          <Field label="Fecha">
            <input type="date" style={inputStyle} value={addDayDate} onChange={(e) => setAddDayDate(e.target.value)} />
          </Field>
          <button onClick={confirmAddDay} style={primaryButtonStyle}><Plus size={16} /> Agregar día</button>
        </ModalShell>
      )}

      {/* -------------------- MODAL: AGREGAR EJERCICIO -------------------- */}
      {exercisePickerDayId && (
        <ModalShell title="Agregar ejercicio" onClose={() => setExercisePickerDayId(null)} wide>
          <div style={{ display: "flex", alignItems: "center", gap: 8, background: "var(--field)", border: "1px solid var(--border)", borderRadius: 18, padding: "8px 12px", marginBottom: 10 }}>
            <Search size={15} color="var(--text-dim)" />
            <input value={exerciseSearch} onChange={(e) => setExerciseSearch(e.target.value)} placeholder="Buscar ejercicio..." style={{ border: "none", background: "transparent", outline: "none", color: "var(--text)", fontSize: 13.5, width: "100%" }} />
            <button onClick={() => { setShowExerciseEditor(true); setEditExerciseSearch(""); setEditingExercise(null); }} title="Editar músculos de un ejercicio" style={{ background: "color-mix(in srgb, var(--accent2) 10%, transparent)", border: "1px solid color-mix(in srgb, var(--accent2) 33%, transparent)", borderRadius: 6, cursor: "pointer", color: "var(--accent2)", padding: 4, display: "flex", flexShrink: 0 }}>
              <Pencil size={14} />
            </button>
          </div>

          <div style={{ display: "flex", gap: 6, overflowX: "auto", paddingBottom: 4, marginBottom: 12 }}>
            {[null, ...Object.keys(MUSCLE_FILTER_GROUPS)].map((g) => {
              const active = exerciseMuscleFilter === g;
              return (
                <button
                  key={g ?? "todos"}
                  onClick={() => setExerciseMuscleFilter(g)}
                  style={{
                    flexShrink: 0, padding: "6px 12px", borderRadius: 28,
                    border: `1px solid ${active ? "var(--accent)" : "var(--border)"}`,
                    background: active ? "color-mix(in srgb, var(--accent) 13%, transparent)" : "var(--panel2)",
                    color: active ? "var(--accent)" : "var(--text-dim)",
                    fontSize: 12, fontWeight: 600, cursor: "pointer",
                  }}
                >
                  {g ?? "Todos"}
                </button>
              );
            })}
          </div>

          <button onClick={() => setShowCustomExerciseForm((s) => !s)} style={{ width: "100%", padding: "10px", borderRadius: 18, border: "1px dashed var(--border)", background: "transparent", color: "var(--accent2)", fontWeight: 600, fontSize: 13, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 6, marginBottom: 12 }}>
            {showCustomExerciseForm ? <ChevronUp size={15} /> : <ChevronDown size={15} />} Crear ejercicio nuevo en el catálogo
          </button>

          {showCustomExerciseForm && (
            <div style={{ marginBottom: 14, padding: 14, border: "1px solid var(--border)", borderRadius: 18, background: "var(--panel2)" }}>
              <Field label="Nombre general">
                <input style={selectStyle} value={customExerciseForm.name} onChange={(e) => setCustomExerciseForm((f) => ({ ...f, name: e.target.value }))} placeholder="Ej. Hack squat" />
              </Field>
              <Field label="Grupo muscular principal">
                <select
                  style={selectStyle}
                  value={customExerciseForm.muscleGroup}
                  onChange={(e) => setCustomExerciseForm((f) => ({ ...f, muscleGroup: e.target.value, secondaries: f.secondaries.filter((g) => g !== e.target.value) }))}
                >
                  {MUSCLE_GROUPS.map((g) => <option key={g} value={g}>{g}</option>)}
                </select>
              </Field>
              <Field label="Músculos secundarios (opcional)">
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                  {MUSCLE_GROUPS.filter((g) => g !== customExerciseForm.muscleGroup).map((g) => {
                    const active = customExerciseForm.secondaries.includes(g);
                    return (
                      <button
                        key={g}
                        onClick={() => setCustomExerciseForm((f) => ({ ...f, secondaries: active ? f.secondaries.filter((x) => x !== g) : [...f.secondaries, g] }))}
                        style={{
                          padding: "5px 10px", borderRadius: 28, fontSize: 11.5, cursor: "pointer",
                          border: `1px solid ${active ? "var(--accent2)" : "var(--border)"}`,
                          background: active ? "color-mix(in srgb, var(--accent2) 10%, transparent)" : "var(--panel2)",
                          color: active ? "var(--accent2)" : "var(--text-dim)",
                        }}
                      >
                        {g}
                      </button>
                    );
                  })}
                </div>
              </Field>
              <button onClick={addCustomCatalogExercise} style={{ ...primaryButtonStyle, background: "var(--accent2)" }}>
                <Plus size={16} /> Guardar en el catálogo
              </button>
            </div>
          )}

          <div style={{ display: "flex", flexDirection: "column", gap: 8, maxHeight: "40vh", overflowY: "auto", marginBottom: 14 }}>
            {filteredCatalog.map((c) => (
              <div key={c.id} style={{ border: "1px solid var(--border)", borderRadius: 18, padding: "10px 12px", background: "var(--panel2)" }}>
                <div style={{ fontSize: 13.5, fontWeight: 600, marginBottom: 2 }}>
                  {c.name} {c.isCustom && <span style={{ fontSize: 9.5, color: "var(--accent2)", border: "1px solid var(--accent2)", borderRadius: 5, padding: "1px 5px", marginLeft: 6 }}>PROPIO</span>}
                </div>
                <div style={{ fontSize: 11, color: "var(--text-dim)", marginBottom: 8 }}>{targetsLabel(c)}</div>
                <div style={{ display: "flex", gap: 6 }}>
                  <input
                    value={variantDrafts[c.id] ?? c.name}
                    onChange={(e) => setVariantDrafts((prev) => ({ ...prev, [c.id]: e.target.value }))}
                    placeholder="Nombre de la variante"
                    style={{ ...selectStyle, flex: 1, padding: "7px 9px", fontSize: 12.5 }}
                  />
                  <button onClick={() => addExerciseFromPicker(c)} style={{ background: "var(--accent)", border: "none", borderRadius: 18, padding: "0 12px", display: "flex", alignItems: "center", gap: 4, cursor: "pointer", color: "#0E1116", fontWeight: 600, fontSize: 12, flexShrink: 0 }}>
                    <Plus size={13} /> Agregar
                  </button>
                </div>
              </div>
            ))}
            {filteredCatalog.length === 0 && <div style={{ fontSize: 12.5, color: "var(--text-dim)", textAlign: "center", padding: "12px 0" }}>Sin resultados.</div>}
          </div>
        </ModalShell>
      )}

      {confirmState && (
        <ConfirmDialog
          message={confirmState.message}
          title={confirmState.title}
          confirmLabel={confirmState.confirmLabel}
          tone={confirmState.tone}
          onCancel={() => setConfirmState(null)}
          onConfirm={() => { confirmState.onConfirm(); setConfirmState(null); }}
        />
      )}

      {toastMsg && (
        <div style={{
          position: "fixed", bottom: 92, left: "50%", transform: "translateX(-50%)", zIndex: 100,
          background: "#2F3033", border: "none", color: "var(--text)",
          padding: "10px 18px", borderRadius: 20, fontSize: 13, fontWeight: 600,
          boxShadow: "0 8px 24px rgba(0,0,0,0.5)", display: "flex", alignItems: "center", gap: 8,
          maxWidth: "90vw", textAlign: "center",
        }}>
          <CheckCircle2 size={16} color="var(--success)" style={{ flexShrink: 0 }} /> {toastMsg}
        </div>
      )}

      {/* -------------------- MODAL: EDITOR DE MÚSCULOS DE EJERCICIOS -------------------- */}
      {showExerciseEditor && (
        <ModalShell
          title={editingExercise ? `Editar músculos de "${editingExercise.name}"` : "Editar músculos de ejercicios"}
          onClose={() => { setShowExerciseEditor(false); setEditingExercise(null); setEditExerciseDraft(null); }}
        >
          {!editingExercise ? (
            <>
              <div style={{ display: "flex", alignItems: "center", gap: 8, background: "var(--field)", border: "1px solid var(--border)", borderRadius: 18, padding: "8px 12px", marginBottom: 12 }}>
                <Search size={15} color="var(--text-dim)" />
                <input value={editExerciseSearch} onChange={(e) => setEditExerciseSearch(e.target.value)} placeholder="Buscar ejercicio a corregir..." style={{ border: "none", background: "transparent", outline: "none", color: "var(--text)", fontSize: 13.5, width: "100%" }} />
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 6, maxHeight: "50vh", overflowY: "auto" }}>
                {catalog.filter((c) => c.name.toLowerCase().includes(editExerciseSearch.toLowerCase())).map((c) => (
                  <button
                    key={c.id}
                    onClick={() => startEditingExercise(c)}
                    style={{ width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, padding: "9px 10px", borderRadius: 18, border: "1px solid var(--border)", background: "var(--panel2)", cursor: "pointer", color: "var(--text)" }}
                  >
                    <div style={{ textAlign: "left", minWidth: 0 }}>
                      <div style={{ fontSize: 13, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{c.name}</div>
                      <div style={{ fontSize: 10.5, color: "var(--text-dim)" }}>{targetsLabel(c)}</div>
                    </div>
                    <Pencil size={13} color="var(--text-dim)" style={{ flexShrink: 0 }} />
                  </button>
                ))}
              </div>
            </>
          ) : (
            <>
              <Field label="Músculo principal">
                <select style={selectStyle} value={editExerciseDraft.primary} onChange={(e) => setEditExerciseDraft((d) => ({ primary: e.target.value, secondaries: d.secondaries.filter((g) => g !== e.target.value) }))}>
                  {MUSCLE_GROUPS.map((g) => <option key={g} value={g}>{g}</option>)}
                </select>
              </Field>
              <Field label="Músculos secundarios">
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                  {MUSCLE_GROUPS.filter((g) => g !== editExerciseDraft.primary).map((g) => {
                    const active = editExerciseDraft.secondaries.includes(g);
                    return (
                      <button
                        key={g}
                        onClick={() => setEditExerciseDraft((d) => ({ ...d, secondaries: active ? d.secondaries.filter((x) => x !== g) : [...d.secondaries, g] }))}
                        style={{
                          padding: "5px 10px", borderRadius: 28, fontSize: 11.5, cursor: "pointer",
                          border: `1px solid ${active ? "var(--accent2)" : "var(--border)"}`,
                          background: active ? "color-mix(in srgb, var(--accent2) 10%, transparent)" : "var(--panel2)",
                          color: active ? "var(--accent2)" : "var(--text-dim)",
                        }}
                      >
                        {g}
                      </button>
                    );
                  })}
                </div>
              </Field>
              <div style={{ display: "flex", gap: 8, marginTop: 4 }}>
                <button onClick={() => { setEditingExercise(null); setEditExerciseDraft(null); }} style={{ flex: 1, padding: "10px", borderRadius: 18, border: "1px solid var(--border)", background: "transparent", color: "var(--text)", fontWeight: 600, fontSize: 13, cursor: "pointer" }}>Atrás</button>
                <button onClick={saveExerciseEdit} style={{ flex: 2, padding: "10px", borderRadius: 18, border: "none", background: "var(--accent2)", color: "#0E1116", fontWeight: 600, fontSize: 13, cursor: "pointer" }}>Guardar corrección</button>
              </div>
            </>
          )}
        </ModalShell>
      )}

      <BottomBar active={appView} onNavigate={setAppView} />
    </div>
  );
}
