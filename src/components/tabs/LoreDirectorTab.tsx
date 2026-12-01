"use client";

import React, { useState } from "react";
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Film,
  KeyRound,
  Lock,
  Plus,
  Sparkles,
  Trash2,
  Unlock,
  Upload,
  UserCheck,
  Volume2,
  Wand2,
} from "lucide-react";
import { BRAND_STAMP, CAMERA_MOVES, NOIR_STYLE_LOCK, SFX_LIBRARY } from "@/lib/constants";
import { analyzeScriptLocally } from "@/lib/script-director";
import { buildDefaultPublishCopy } from "@/lib/demo-data";
import type {
  CameraMoveId,
  CastMember,
  Chapter,
  LocalCredentials,
  Scene,
  SeriesProject,
  SfxTagId,
} from "@/types/studio";

interface LoreDirectorTabProps {
  project: SeriesProject;
  chapter: Chapter;
  credentials: LocalCredentials;
  proMode: boolean;
  onUpdateProject: (updated: SeriesProject) => void;
  onUpdateChapter: (updated: Chapter) => void;
  onUpdateCredentials: (next: LocalCredentials) => void;
  onNotify: (msg: string, tone?: "gold" | "crimson" | "steel") => void;
  onGoToVisual: () => void;
}

export function LoreDirectorTab({
  project,
  chapter,
  credentials,
  proMode,
  onUpdateProject,
  onUpdateChapter,
  onUpdateCredentials,
  onNotify,
  onGoToVisual,
}: LoreDirectorTabProps) {
  const [analyzing, setAnalyzing] = useState(false);
  const [directorReport, setDirectorReport] = useState<string>("");
  const [showKeyBox, setShowKeyBox] = useState(false);
  const [showLoreAndCast, setShowLoreAndCast] = useState(false);
  const loreOpen = proMode || showLoreAndCast;

  const updateCastMember = (index: number, patch: Partial<CastMember>) => {
    const nextCast = project.cast.map((c, idx) => (idx === index ? { ...c, ...patch } : c));
    onUpdateProject({ ...project, cast: nextCast });
  };

  const handleCastPhoto = (index: number, file?: File) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      updateCastMember(index, { referenceImage: String(reader.result || "") });
      onNotify(`Referencia visual cargada para ${project.cast[index].handle}.`, "gold");
    };
    reader.readAsDataURL(file);
  };

  const handleAnalyzeScript = async () => {
    if (!chapter.rawScript.trim()) {
      onNotify("Escribe primero el guion completo del capítulo.", "crimson");
      return;
    }

    setAnalyzing(true);
    try {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (credentials.geminiApiKey.trim()) {
        headers["x-gemini-key"] = credentials.geminiApiKey.trim();
      }

      const res = await fetch("/api/director", {
        method: "POST",
        headers,
        body: JSON.stringify({
          rawScript: chapter.rawScript,
          targetDurationSec: chapter.targetDurationSec,
          chapterTitle: chapter.title,
          cast: project.cast,
          lore: project.lore,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Error al analizar guion.");
      }

      // Only keep an existing image if that scene's narration didn't change
      const normalize = (s: string) => s.trim().toLowerCase();
      const mergedScenes: Scene[] = (data.scenes as Scene[]).map((sc, idx) => {
        const prev = chapter.scenes[idx];
        const sameScene = prev && normalize(prev.narration) === normalize(sc.narration);
        return {
          ...sc,
          imageUrl: sameScene ? prev.imageUrl : undefined,
          imageProvider: sameScene ? prev.imageProvider : undefined,
        };
      });

      const hookText = mergedScenes[0]?.narration || chapter.title;
      onUpdateChapter({
        ...chapter,
        scenes: mergedScenes,
        publishCopy: buildDefaultPublishCopy(project.title, chapter.title, hookText),
      });

      setDirectorReport(data.warning ? `${data.notes} (${data.warning})` : data.notes);
      onNotify(
        `Director IA (${data.engine}) generó ${mergedScenes.length} escenas listas para imágenes.`,
        "gold"
      );
    } catch {
      // Pure offline fallback
      const local = analyzeScriptLocally({
        rawScript: chapter.rawScript,
        targetDurationSec: chapter.targetDurationSec,
        cast: project.cast,
        lore: project.lore,
        chapterTitle: chapter.title,
      });
      const normalize = (s: string) => s.trim().toLowerCase();
      const mergedLocal: Scene[] = local.scenes.map((sc, idx) => {
        const prev = chapter.scenes[idx];
        const sameScene = prev && normalize(prev.narration) === normalize(sc.narration);
        return {
          ...sc,
          imageUrl: sameScene ? prev.imageUrl : undefined,
          imageProvider: sameScene ? prev.imageProvider : undefined,
        };
      });
      onUpdateChapter({
        ...chapter,
        scenes: mergedLocal,
        publishCopy: buildDefaultPublishCopy(
          project.title,
          chapter.title,
          mergedLocal[0]?.narration || chapter.title
        ),
      });
      setDirectorReport(`${local.notes} (Modo 100% offline).`);
      onNotify("Sin conexión: Director IA aplicó el motor de respaldo local.", "steel");
    } finally {
      setAnalyzing(false);
    }
  };

  const updateScene = (sceneId: string, patch: Partial<Scene>) => {
    const nextScenes = chapter.scenes.map((sc) =>
      sc.id === sceneId ? { ...sc, ...patch } : sc
    );
    onUpdateChapter({ ...chapter, scenes: nextScenes });
  };

  const addScene = () => {
    const order = chapter.scenes.length;
    const newScene: Scene = {
      id: `sc-manual-${Date.now()}`,
      order,
      role: "body",
      durationSec: 4,
      narration: "Nuevo corte narrativo de tensión nocturna…",
      visualPrompt: "Atmospheric 90s noir panel, wet dark street, stark yellow lamp light",
      cameraMove: "zoom-in",
      sfxTag: "lluvia",
      castMentions: [],
    };
    onUpdateChapter({ ...chapter, scenes: [...chapter.scenes, newScene] });
  };

  const deleteScene = (sceneId: string) => {
    if (chapter.scenes.length <= 1) return;
    const filtered = chapter.scenes
      .filter((s) => s.id !== sceneId)
      .map((s, idx) => ({ ...s, order: idx }));
    onUpdateChapter({ ...chapter, scenes: filtered });
  };

  const totalSec = chapter.scenes.reduce((sum, s) => sum + s.durationSec, 0);

  return (
    <div className="w-full min-w-0 space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#FFD400]">
            Paso 1 · Guion y Cortes Automáticos
          </p>
          <h1 className="font-display text-2xl font-bold uppercase tracking-wide sm:text-4xl">
            {proMode ? "Lore, Elenco y Director IA" : "Tu Historia → Escenas"}
          </h1>
          <p className="mt-1 text-xs text-[#98A0B0] sm:text-sm">
            {proMode
              ? `Bloquea hasta 3 personajes (@Personaje1..3) y convierte tu guion en cortes de 3-5s con Gancho 0-2s + sello ${BRAND_STAMP}.`
              : "Escribe o pega tu historia y toca el botón amarillo. La app crea todas las escenas automáticamente."}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {proMode && (
            <button
              type="button"
              onClick={() => setShowKeyBox((v) => !v)}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-white/10 bg-[#12141B] px-3 py-1.5 text-xs font-semibold text-[#F2EFE9] transition hover:border-[#FFD400]/50"
            >
              <KeyRound className="h-3.5 w-3.5 text-[#FFD400]" />
              {credentials.geminiApiKey ? "Gemini Key Activa" : "Gemini API Key"}
            </button>
          )}
          <button
            type="button"
            onClick={onGoToVisual}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#2B4C7E] px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider text-[#F2EFE9]"
          >
            Ir a Google Flow →
          </button>
        </div>
      </div>

      {showKeyBox && (
        <div className="noir-surface rounded-xl p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <label className="min-w-0 flex-1">
              <span className="mb-1 block font-mono text-[11px] uppercase tracking-wider text-[#FFD400]">
                Gemini API Key (Free Tier — solo se guarda en tu navegador)
              </span>
              <input
                type="password"
                value={credentials.geminiApiKey}
                onChange={(e) =>
                  onUpdateCredentials({ ...credentials, geminiApiKey: e.target.value })
                }
                placeholder="AIzaSy… (opcional; sin clave usa el respaldo local automático)"
                className="w-full min-w-0 rounded-lg border border-white/10 bg-[#08090C] px-3 py-2 font-mono text-xs text-[#F2EFE9] focus:border-[#FFD400] focus:outline-none"
              />
            </label>
            <button
              type="button"
              onClick={() => {
                setShowKeyBox(false);
                onNotify("Clave local de Gemini guardada en este dispositivo.", "gold");
              }}
              className="min-h-[38px] rounded-lg bg-[#FFD400] px-4 py-2 text-xs font-bold uppercase text-[#08090C]"
            >
              Guardar Local
            </button>
          </div>
        </div>
      )}

      {/* Collapsible Lore + Fixed 3-Person Cast (open automatically in Pro Mode) */}
      <div className="noir-surface rounded-xl">
        <button
          type="button"
          onClick={() => setShowLoreAndCast((v) => !v)}
          className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left"
        >
          <div className="flex min-w-0 items-center gap-2">
            <UserCheck className="h-4 w-4 shrink-0 text-[#FFD400]" />
            <span className="truncate font-display text-sm font-bold uppercase tracking-wider text-[#F2EFE9]">
              Elenco Fijo (@Personaje1..3) y Lore Noir {loreOpen ? "" : "(Opcional)"}
            </span>
          </div>
          {loreOpen ? (
            <ChevronUp className="h-4 w-4 shrink-0 text-[#98A0B0]" />
          ) : (
            <ChevronDown className="h-4 w-4 shrink-0 text-[#98A0B0]" />
          )}
        </button>

        {loreOpen && (
          <div className="space-y-5 border-t border-white/8 p-4">
            {/* Series Lore & Style Lock */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-lg font-bold uppercase tracking-wide">
                  Biblia del Universo Noir
                </h2>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateProject({
                      ...project,
                      lore: { ...project.lore, styleLockEnabled: !project.lore.styleLockEnabled },
                    })
                  }
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-mono text-[10px] font-semibold transition ${
                    project.lore.styleLockEnabled
                      ? "bg-[#FFD400]/15 text-[#FFD400]"
                      : "bg-white/5 text-[#98A0B0]"
                  }`}
                >
                  {project.lore.styleLockEnabled ? (
                    <Lock className="h-3 w-3" />
                  ) : (
                    <Unlock className="h-3 w-3" />
                  )}
                  Candado 90s {project.lore.styleLockEnabled ? "ACTIVO" : "LIBRE"}
                </button>
              </div>

              <div className="grid gap-3 md:grid-cols-2">
                <label className="block min-w-0">
                  <span className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-[#98A0B0]">
                    Sinopsis de la Serie
                  </span>
                  <textarea
                    rows={2}
                    value={project.lore.synopsis}
                    onChange={(e) =>
                      onUpdateProject({
                        ...project,
                        lore: { ...project.lore, synopsis: e.target.value },
                      })
                    }
                    className="w-full min-w-0 rounded-lg border border-white/10 bg-[#08090C] p-2.5 text-xs text-[#F2EFE9] focus:border-[#FFD400] focus:outline-none"
                  />
                </label>

                <label className="block min-w-0">
                  <span className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-[#98A0B0]">
                    Escenario y Atmósfera Recurrente
                  </span>
                  <textarea
                    rows={2}
                    value={project.lore.setting}
                    onChange={(e) =>
                      onUpdateProject({
                        ...project,
                        lore: { ...project.lore, setting: e.target.value },
                      })
                    }
                    className="w-full min-w-0 rounded-lg border border-white/10 bg-[#08090C] p-2.5 text-xs text-[#F2EFE9] focus:border-[#FFD400] focus:outline-none"
                  />
                </label>
              </div>

              <div className="break-words rounded-lg border border-[#2B4C7E]/40 bg-[#08090C]/90 px-3 py-2 font-mono text-[10px] text-[#98A0B0]">
                <span className="text-[#FFD400]">CANDADO VISUAL:</span>{" "}
                {project.lore.styleLockPrompt || NOIR_STYLE_LOCK}
              </div>
            </div>

            {/* Fixed Cast (Max 3: @Personaje1..3) */}
            <div className="grid gap-3 md:grid-cols-3">
              {project.cast.slice(0, 3).map((member, idx) => (
                <div key={member.id} className="flex min-w-0 flex-col rounded-xl border border-white/8 bg-[#08090C]/80 p-3">
                  <div className="flex items-start gap-2.5">
                    <label className="group relative h-14 w-14 shrink-0 cursor-pointer overflow-hidden rounded-lg border border-white/15 bg-[#12141B]">
                      {member.referenceImage ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={member.referenceImage}
                          alt={member.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full flex-col items-center justify-center text-[10px] text-[#98A0B0]">
                          <Upload className="mb-0.5 h-3.5 w-3.5" />
                          Ref
                        </div>
                      )}
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => handleCastPhoto(idx, e.target.files?.[0])}
                        className="hidden"
                      />
                    </label>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="rounded bg-[#FFD400]/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#FFD400]">
                          {member.handle}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            updateCastMember(idx, { styleLocked: !member.styleLocked })
                          }
                          className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[10px] ${
                            member.styleLocked
                              ? "bg-[#2B4C7E]/50 text-[#F2EFE9]"
                              : "bg-white/5 text-[#98A0B0]"
                          }`}
                        >
                          {member.styleLocked ? <Lock className="h-2.5 w-2.5" /> : <Unlock className="h-2.5 w-2.5" />}
                          {member.styleLocked ? "Fijo" : "Libre"}
                        </button>
                      </div>

                      <input
                        type="text"
                        value={member.name}
                        onChange={(e) => updateCastMember(idx, { name: e.target.value })}
                        className="mt-1.5 w-full min-w-0 rounded border border-white/10 bg-[#12141B] px-2 py-1 text-xs font-semibold text-[#F2EFE9] focus:border-[#FFD400] focus:outline-none"
                        placeholder="Nombre"
                      />
                    </div>
                  </div>

                  <div className="mt-2.5 space-y-1.5">
                    <input
                      type="text"
                      value={member.visualTraits}
                      onChange={(e) => updateCastMember(idx, { visualTraits: e.target.value })}
                      placeholder="Rasgos físicos…"
                      className="w-full min-w-0 rounded border border-white/10 bg-[#12141B] px-2 py-1 text-[11px] text-[#F2EFE9]"
                    />
                    <input
                      type="text"
                      value={member.wardrobe}
                      onChange={(e) => updateCastMember(idx, { wardrobe: e.target.value })}
                      placeholder="Vestuario fijo…"
                      className="w-full min-w-0 rounded border border-white/10 bg-[#12141B] px-2 py-1 text-[11px] text-[#98A0B0]"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Full Script + Director IA Engine */}
      <section className="noir-surface w-full min-w-0 rounded-xl p-4 sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="font-mono text-[10px] uppercase tracking-wider text-[#FFD400]">
              Capítulo Activo · {chapter.arcLabel}
            </span>
            <h2 className="font-display text-xl font-bold uppercase tracking-wide">
              Guion Completo — {chapter.title}
            </h2>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {project.cast.slice(0, 3).map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() =>
                  onUpdateChapter({
                    ...chapter,
                    rawScript: `${chapter.rawScript}${chapter.rawScript.endsWith(" ") ? "" : " "}${c.handle} `,
                  })
                }
                className="rounded border border-white/10 bg-[#08090C] px-2 py-1 font-mono text-[10px] text-[#FFD400] hover:border-[#FFD400]"
              >
                + {c.handle}
              </button>
            ))}
          </div>
        </div>

        <textarea
          rows={6}
          value={chapter.rawScript}
          onChange={(e) => onUpdateChapter({ ...chapter, rawScript: e.target.value })}
          placeholder="Pega o escribe tu guion completo en español latino neutro…"
          className="w-full rounded-xl border border-white/10 bg-[#08090C] p-3.5 text-sm leading-relaxed text-[#F2EFE9] focus:border-[#FFD400] focus:outline-none"
        />

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <div className="font-mono text-[11px] text-[#98A0B0]">
            Meta: ~{chapter.targetDurationSec}s · Actual: <span className="text-[#FFD400]">{totalSec}s</span> ({chapter.scenes.length} escenas)
          </div>

          <button
            type="button"
            onClick={handleAnalyzeScript}
            disabled={analyzing}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#FFD400] px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-[#08090C] transition hover:brightness-110 disabled:opacity-60"
          >
            <Wand2 className="h-4 w-4" />
            {analyzing ? "Analizando Guion Noir…" : "Analizar Guion con Director IA"}
          </button>
        </div>

        {directorReport && (
          <div className="mt-3 flex flex-col gap-2.5 rounded-lg border border-[#FFD400]/40 bg-[#FFD400]/10 p-3 text-xs text-[#F2EFE9] sm:flex-row sm:items-center sm:justify-between">
            <div>
              <Sparkles className="mr-1.5 inline h-3.5 w-3.5 text-[#FFD400]" />
              {directorReport}
            </div>
            <button
              type="button"
              onClick={onGoToVisual}
              className="inline-flex min-h-[38px] shrink-0 items-center justify-center rounded-lg bg-[#FFD400] px-4 py-1.5 text-xs font-bold uppercase tracking-wider text-[#08090C]"
            >
              Paso 2: Ir a Fotos →
            </button>
          </div>
        )}
      </section>

      {/* Scene Breakdown Cards */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Film className="h-5 w-5 text-[#FFD400]" />
            <h2 className="font-display text-xl font-bold uppercase tracking-wide">
              Desglose Cinematográfico ({chapter.scenes.length} Cortes)
            </h2>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={addScene}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#12141B] px-3 py-2 text-xs font-semibold text-[#F2EFE9] hover:border-[#FFD400]/50"
            >
              <Plus className="h-3.5 w-3.5" /> Agregar Corte
            </button>
            <button
              type="button"
              onClick={onGoToVisual}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#2B4C7E] px-3.5 py-2 text-xs font-bold uppercase tracking-wider text-[#F2EFE9] hover:brightness-110"
            >
              Ir a Fábrica Visual →
            </button>
          </div>
        </div>

        <div className="space-y-3">
          {chapter.scenes.map((scene, index) => {
            const roleBadge =
              scene.role === "hook"
                ? { label: `GANCHO 0-2s · SELLO ${BRAND_STAMP}`, cls: "bg-[#FFD400] text-[#08090C]" }
                : scene.role === "cliffhanger"
                  ? { label: "CLIFFHANGER + CTA", cls: "bg-[#D92638] text-[#F2EFE9]" }
                  : { label: `CORTE ${index} · 3-5s`, cls: "bg-[#2B4C7E]/50 text-[#F2EFE9]" };

            return (
              <div key={scene.id} className="noir-surface rounded-xl p-4">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`rounded px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${roleBadge.cls}`}>
                      {roleBadge.label}
                    </span>
                    {scene.castMentions.map((h) => (
                      <span
                        key={h}
                        className="rounded border border-[#FFD400]/30 bg-[#08090C] px-1.5 py-0.5 font-mono text-[10px] text-[#FFD400]"
                      >
                        {h}
                      </span>
                    ))}
                  </div>

                  <div className="flex items-center gap-2">
                    <label className="flex items-center gap-1.5 font-mono text-[11px] text-[#98A0B0]">
                      Duración:
                      <input
                        type="number"
                        min={2}
                        max={8}
                        value={scene.durationSec}
                        onChange={(e) =>
                          updateScene(scene.id, {
                            durationSec: Math.max(2, Math.min(8, Number(e.target.value) || 3)),
                          })
                        }
                        className="w-12 rounded border border-white/10 bg-[#08090C] px-1.5 py-0.5 text-center text-xs text-[#FFD400]"
                      />
                      s
                    </label>
                    {chapter.scenes.length > 1 && (
                      <button
                        type="button"
                        onClick={() => deleteScene(scene.id)}
                        className="rounded p-1 text-[#98A0B0] hover:bg-[#D92638]/20 hover:text-[#D92638]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid gap-3 md:grid-cols-2">
                  <label className="block">
                    <span className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-[#98A0B0]">
                      Narración / Subtítulo (ES-419)
                    </span>
                    <textarea
                      rows={2}
                      value={scene.narration}
                      onChange={(e) => updateScene(scene.id, { narration: e.target.value })}
                      className="w-full rounded-lg border border-white/10 bg-[#08090C] p-2.5 text-xs text-[#F2EFE9] focus:border-[#FFD400] focus:outline-none"
                    />
                  </label>

                  <label className="block">
                    <span className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-[#98A0B0]">
                      Prompt Visual de Escena
                    </span>
                    <textarea
                      rows={2}
                      value={scene.visualPrompt}
                      onChange={(e) => updateScene(scene.id, { visualPrompt: e.target.value })}
                      className="w-full rounded-lg border border-white/10 bg-[#08090C] p-2.5 font-mono text-[11px] text-[#F2EFE9] focus:border-[#FFD400] focus:outline-none"
                    />
                  </label>
                </div>

                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <label className="flex items-center gap-2 rounded-lg border border-white/8 bg-[#08090C] px-3 py-1.5">
                    <Camera className="h-3.5 w-3.5 shrink-0 text-[#FFD400]" />
                    <span className="font-mono text-[10px] uppercase text-[#98A0B0]">Cámara 35mm</span>
                    <select
                      value={scene.cameraMove}
                      onChange={(e) =>
                        updateScene(scene.id, { cameraMove: e.target.value as CameraMoveId })
                      }
                      className="ml-auto bg-transparent text-xs font-medium text-[#F2EFE9] focus:outline-none"
                    >
                      {CAMERA_MOVES.map((m) => (
                        <option key={m.id} value={m.id} className="bg-[#12141B]">
                          {m.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="flex items-center gap-2 rounded-lg border border-white/8 bg-[#08090C] px-3 py-1.5">
                    <Volume2 className="h-3.5 w-3.5 shrink-0 text-[#2B4C7E]" />
                    <span className="font-mono text-[10px] uppercase text-[#98A0B0]">SFX Auto</span>
                    <select
                      value={scene.sfxTag}
                      onChange={(e) =>
                        updateScene(scene.id, { sfxTag: e.target.value as SfxTagId })
                      }
                      className="ml-auto bg-transparent text-xs font-medium text-[#F2EFE9] focus:outline-none"
                    >
                      {SFX_LIBRARY.map((s) => (
                        <option key={s.id} value={s.id} className="bg-[#12141B]">
                          {s.label}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
