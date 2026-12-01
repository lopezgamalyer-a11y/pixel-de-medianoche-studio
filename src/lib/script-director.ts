import {
  BRAND_STAMP,
  NOIR_STYLE_LOCK,
  SFX_LIBRARY,
} from "@/lib/constants";
import type {
  CameraMoveId,
  CastHandle,
  CastMember,
  Scene,
  SeriesLore,
  SfxTagId,
} from "@/types/studio";

const CAST_HANDLES: CastHandle[] = ["@Personaje1", "@Personaje2", "@Personaje3"];

export function detectCastMentions(text: string): CastHandle[] {
  const found: CastHandle[] = [];
  for (const handle of CAST_HANDLES) {
    if (text.toLowerCase().includes(handle.toLowerCase())) {
      found.push(handle);
    }
  }
  return found;
}

export function detectSfxFromText(text: string, role: Scene["role"]): SfxTagId {
  const lower = text.toLowerCase();
  for (const item of SFX_LIBRARY) {
    if (item.id === "none") continue;
    if (item.keywords.some((kw) => lower.includes(kw))) {
      return item.id;
    }
  }
  if (role === "hook") return "golpe-sub";
  if (role === "cliffhanger") return "latido";
  return "lluvia";
}

export function pickCameraMove(index: number, role: Scene["role"], text: string): CameraMoveId {
  const lower = text.toLowerCase();
  if (role === "hook") return "dutch-push";
  if (role === "cliffhanger") return "handheld-tense";
  if (lower.includes("pasillo") || lower.includes("callejón") || lower.includes("andén") || lower.includes("carretera")) {
    return index % 2 === 0 ? "pan-right" : "pan-left";
  }
  if (lower.includes("miedo") || lower.includes("sombra") || lower.includes("detrás") || lower.includes("volante") || lower.includes("esquivar")) {
    return "handheld-tense";
  }
  const cycle: CameraMoveId[] = ["zoom-in", "pan-right", "zoom-out", "pan-left", "dutch-push", "handheld-tense"];
  return cycle[index % cycle.length];
}

const SPANISH_VISUAL_LEXICON: Array<[RegExp, string]> = [
  [/niñ[ao]s?|pequeñ[ao]/gi, "eerie pale child in dark vintage clothes standing motionless"],
  [/mujer|chica|señora|madre/gi, "shadowy woman with haunting eyes"],
  [/hombre|tipo|señor|padre|detective|conductor/gi, "weary man in dark coat in stark shadows"],
  [/auto|carro|coche|veh[ií]culo|camioneta/gi, "vintage car at midnight with bright headlights cutting through darkness"],
  [/volante|manubrio|conduc|manej|esquiv|fren/gi, "first-person POV inside car cabin, hands gripping steering wheel, headlights illuminating wet asphalt road"],
  [/carretera|ruta|autopista|camino/gi, "lonely dark wet highway at midnight surrounded by fog"],
  [/calle|callej[oó]n|vereda|acera/gi, "rain-slicked dark city alley with dramatic streetlamp shadows"],
  [/bosque|[aá]rboles|monte/gi, "twisted dark forest silhouette shrouded in midnight mist"],
  [/casa|caba[ñn]a|hogar|cuarto|habitaci[oó]n|dormitorio/gi, "shadowy dilapidated house interior lit by a single flickering bulb"],
  [/pasillo|corredor/gi, "long claustrophobic dark hallway with stark overhead light"],
  [/puerta|port[oó]n/gi, "creaking wooden door slightly ajar revealing pitch-black void"],
  [/ventana|vidrio|cristal/gi, "rain-streaked window at night with pale silhouette outside"],
  [/espejo|reflejo/gi, "cracked dusty mirror showing a terrifying shadowy reflection"],
  [/tel[eé]fono|celular|llamada/gi, "hand holding glowing phone or vintage telephone in dark room"],
  [/cama|s[aá]bana|despert/gi, "unmade bed in pitch-dark bedroom with shadow looming at the foot"],
  [/s[oó]tano|escalera|subterr[aá]neo/gi, "steep dark concrete stairs descending into cold steel-blue abyss"],
  [/ascensor|elevador/gi, "dimly lit vintage elevator interior with flickering red floor indicator"],
  [/hospital|cl[ií]nica|morgue/gi, "abandoned cold hospital corridor with flickering fluorescent tube"],
  [/lluvia|llover|tormenta|charco/gi, "heavy diagonal rain and wet reflective pavement"],
  [/sangre|herida|rojo/gi, "stark crimson #D92638 bloodstain contrast against black ink"],
  [/sombra|silueta|figura|fantasma|ente|alguien/gi, "tall menacing shadow silhouette emerging from fog"],
  [/grit[ao]|boca|ojos|mirar|mira|mirando/gi, "extreme close-up of terrified wide eyes illuminated by harsh amber rim light"],
  [/reloj|medianoche|00:00|hora/gi, "antique clock face struck at 00:00 midnight"],
  [/t[uú]nel|metro|subte|tren|vag[oó]n|and[eé]n/gi, "abandoned underground subway tunnel with flickering yellow lamp"],
  [/radio|grabadora|cinta|est[aá]tica/gi, "vintage reel-to-reel tape recorder glowing in shadowy booth"],
];

const SPECIFIC_LOCATION_REGEX =
  /auto|carro|coche|volante|carretera|ruta|autopista|casa|caba[ñn]a|bosque|hospital|ascensor|elevador|cama|habitaci[oó]n|espejo|calle/i;

export function translateSpanishSceneToNoirEnglish(
  spanishText: string,
  role: Scene["role"]
): string {
  const cues: string[] = [];
  for (const [pattern, englishCue] of SPANISH_VISUAL_LEXICON) {
    if (pattern.test(spanishText)) {
      cues.push(englishCue);
    }
  }

  const framing =
    role === "hook"
      ? "extreme dramatic close-up shot, stark yellow #FFD400 rim light"
      : role === "cliffhanger"
        ? "chilling suspenseful reveal shot, sudden crimson #D92638 glow in deep shadow"
        : "cinematic medium shot, moody high-contrast shadows";

  if (cues.length === 0) {
    return `${framing}, mysterious midnight noir scene depicting "${spanishText.trim()}", wet pavement, deep ink shadows`;
  }

  // Deduplicate and combine concrete visual cues
  const uniqueCues = Array.from(new Set(cues)).slice(0, 4);
  return `${framing}, ${uniqueCues.join(", ")}`;
}

export function buildMasterVisualPrompt(
  scene: Scene,
  cast: CastMember[],
  lore: SeriesLore
): string {
  const parts: string[] = [];

  if (lore.styleLockEnabled) {
    parts.push(lore.styleLockPrompt.trim() || NOIR_STYLE_LOCK);
  } else {
    parts.push(NOIR_STYLE_LOCK);
  }

  parts.push("vertical 9:16 comic panel, dramatic low-key lighting");

  // Put the specific scene action FIRST so image models prioritize what is actually happening
  parts.push(scene.visualPrompt.trim() || translateSpanishSceneToNoirEnglish(scene.narration, scene.role));

  const mentions = scene.castMentions.length
    ? scene.castMentions
    : detectCastMentions(`${scene.narration} ${scene.visualPrompt}`);

  for (const handle of mentions) {
    const member = cast.find((c) => c.handle === handle);
    if (member && member.styleLocked && (member.visualTraits || member.wardrobe)) {
      const desc = [member.name, member.visualTraits, member.wardrobe]
        .filter(Boolean)
        .join(", ");
      parts.push(`character ${handle}: ${desc}`);
    }
  }

  // Only inject series lore.setting if the scene mentions a series character OR doesn't already have its own distinct location
  const hasOwnLocation = SPECIFIC_LOCATION_REGEX.test(
    `${scene.narration} ${scene.visualPrompt}`
  );
  if (lore.setting.trim() && (mentions.length > 0 || !hasOwnLocation)) {
    parts.push(`atmosphere: ${lore.setting.trim()}`);
  }

  parts.push("no speech bubbles, no text, no watermarks, heavy black ink shadows");

  return parts.filter(Boolean).join(", ");
}

export function analyzeScriptLocally(params: {
  rawScript: string;
  targetDurationSec: number;
  cast: CastMember[];
  lore: SeriesLore;
  chapterTitle: string;
}): {
  scenes: Scene[];
  engine: "local-fallback";
  notes: string;
} {
  const { rawScript, targetDurationSec } = params;
  const cleaned = rawScript
    .replace(/\r/g, "")
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);

  // Split long lines into punchy 3-5 second sentences
  const sentences: string[] = [];
  for (const line of cleaned) {
    const parts = line
      .split(/(?<=[.!?…])\s+/)
      .map((p) => p.trim())
      .filter((p) => p.length > 3);
    if (parts.length === 0) {
      sentences.push(line);
    } else {
      sentences.push(...parts);
    }
  }

  const effectiveSentences =
    sentences.length > 0
      ? sentences
      : [
          `A las 00:00, el silencio de la carretera se rompió frente a tus faros.`,
          `@Personaje1 giró el volante con fuerza bajo la lluvia helada.`,
          `Cuando miró por el espejo retrovisor, ya estaba dentro del auto.`,
        ];

  const isTrailer = targetDurationSec <= 50;
  const maxBody = isTrailer ? 8 : 18;
  const scenes: Scene[] = [];

  // 1) Mandatory Hook 0-2s + PIXEL DE MEDIANOCHE stamp
  const hookLine = effectiveSentences[0];
  scenes.push({
    id: `scene-hook-${Date.now()}-0`,
    order: 0,
    role: "hook",
    durationSec: 2,
    narration: hookLine,
    visualPrompt: translateSpanishSceneToNoirEnglish(hookLine, "hook"),
    cameraMove: "dutch-push",
    sfxTag: detectSfxFromText(hookLine, "hook"),
    castMentions: detectCastMentions(hookLine),
  });

  // 2) Body cuts (strictly 3-5 seconds each) — handle 2-sentence scripts cleanly without inventing unrelated filler
  const bodyLines =
    effectiveSentences.length >= 3
      ? effectiveSentences.slice(1, effectiveSentences.length - 1).slice(0, maxBody)
      : [];

  bodyLines.forEach((line, idx) => {
    const wordCount = line.split(/\s+/).length;
    const durationSec = Math.max(3, Math.min(5, Math.round(wordCount / 3.4) || 4));
    scenes.push({
      id: `scene-body-${Date.now()}-${idx + 1}`,
      order: idx + 1,
      role: "body",
      durationSec,
      narration: line,
      visualPrompt: translateSpanishSceneToNoirEnglish(line, "body"),
      cameraMove: pickCameraMove(idx + 1, "body", line),
      sfxTag: detectSfxFromText(line, "body"),
      castMentions: detectCastMentions(line),
    });
  });

  // 3) Mandatory Cliffhanger + CTA final scene (3-5s)
  if (effectiveSentences.length >= 2) {
    const lastRaw = effectiveSentences[effectiveSentences.length - 1];
    const hasCta = /suscr|comenta|parte|cap[ií]tulo|sigue|guarda/i.test(lastRaw);
    const cliffText = hasCta
      ? lastRaw
      : `${lastRaw} Comenta tu teoría y sigue a Pixel de Medianoche.`;

    scenes.push({
      id: `scene-cliff-${Date.now()}-${scenes.length}`,
      order: scenes.length,
      role: "cliffhanger",
      durationSec: 4,
      narration: lastRaw,
      visualPrompt: translateSpanishSceneToNoirEnglish(cliffText, "cliffhanger"),
      cameraMove: "handheld-tense",
      sfxTag: detectSfxFromText(lastRaw, "cliffhanger"),
      castMentions: detectCastMentions(lastRaw),
    });
  }

  return {
    scenes,
    engine: "local-fallback",
    notes: `Guion dividido en ${scenes.length} escenas fieles a tu historia (Gancho 0-2s + ${BRAND_STAMP}, cortes 3-5s, SFX y cámara 35mm).`,
  };
}
