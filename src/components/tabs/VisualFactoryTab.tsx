"use client";

import React, { useState } from "react";
import {
  ArrowRightLeft,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  ImagePlus,
  KeyRound,
  Lock,
  Mail,
  Paintbrush,
  Plus,
  RefreshCcw,
  Sparkles,
  Trash2,
  Upload,
  UserRoundCheck,
} from "lucide-react";
import {
  NOIR_STYLE_LOCK,
  buildGoogleFlowSwitchUrl,
  todayIsoDate,
} from "@/lib/constants";
import { buildMasterVisualPrompt } from "@/lib/script-director";
import { generateOfflineNoirStoryboard } from "@/lib/canvas-renderer";
import type {
  Chapter,
  GoogleFlowAccount,
  LocalCredentials,
  Scene,
  SeriesProject,
  VisualProvider,
  VisualProviderMode,
} from "@/types/studio";

interface VisualFactoryTabProps {
  project: SeriesProject;
  chapter: Chapter;
  providers: VisualProvider[];
  googleAccounts: GoogleFlowAccount[];
  credentials: LocalCredentials;
  proMode: boolean;
  onUpdateChapter: (updated: Chapter) => void;
  onUpdateProvider: (provider: VisualProvider) => void;
  onAddProvider: (provider: VisualProvider) => void;
  onDeleteProvider: (providerId: string) => void;
  onUpdateGoogleAccounts: (accounts: GoogleFlowAccount[]) => void;
  onUpdateCredentials: (next: LocalCredentials) => void;
  onNotify: (msg: string, tone?: "gold" | "crimson" | "steel") => void;
  onGoToVoice: () => void;
}

export function VisualFactoryTab({
  project,
  chapter,
  providers,
  googleAccounts,
  credentials,
  proMode,
  onUpdateChapter,
  onUpdateProvider,
  onAddProvider,
  onDeleteProvider,
  onUpdateGoogleAccounts,
  onUpdateCredentials,
  onNotify,
  onGoToVoice,
}: VisualFactoryTabProps) {
  const [activeGoogleId, setActiveGoogleId] = useState<string>(
    googleAccounts.find((a) => !a.exhaustedToday)?.id || googleAccounts[0]?.id || ""
  );
  const [showAddGmail, setShowAddGmail] = useState(false);
  const [newGmailEmail, setNewGmailEmail] = useState("");
  const [newGmailLabel, setNewGmailLabel] = useState("");
  const [newGmailQuota, setNewGmailQuota] = useState(20);

  const [activeProviderId, setActiveProviderId] = useState<string>(
    providers[0]?.id || "google-flow"
  );
  const [generatingSceneId, setGeneratingSceneId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showAdvancedRelay, setShowAdvancedRelay] = useState(false);
  const [showAddAi, setShowAddAi] = useState(false);
  const [showApiKeys, setShowApiKeys] = useState(false);

  const [customName, setCustomName] = useState("");
  const [customQuota, setCustomQuota] = useState(30);
  const [customUrl, setCustomUrl] = useState("https://");
  const [customMode, setCustomMode] = useState<VisualProviderMode>("web-relay");
  const [customEndpoint, setCustomEndpoint] = useState("");

  const isProOpen = proMode || showAdvancedRelay;
  const activeGoogleAccount =
    googleAccounts.find((a) => a.id === activeGoogleId) || googleAccounts[0];

  const activeProvider =
    providers.find((p) => p.id === activeProviderId) || providers[0];

  const availableGoogleCount = googleAccounts.filter((a) => !a.exhaustedToday).length;

  const markGoogleCreditUsed = (account: GoogleFlowAccount) => {
    const nextUsed = account.usedToday + 1;
    const exhausted = nextUsed >= account.dailyQuota;
    const updated = googleAccounts.map((a) =>
      a.id === account.id
        ? { ...a, usedToday: nextUsed, exhaustedToday: exhausted, lastResetDate: todayIsoDate() }
        : a
    );
    onUpdateGoogleAccounts(updated);
  };

  // Core feature requested: Switch to another Google profile when credits run out!
  const handleSwitchGoogleProfile = (markCurrentExhausted: boolean, openChooserNow = true) => {
    const currentIdx = googleAccounts.findIndex((a) => a.id === activeGoogleAccount?.id);
    const updatedList = googleAccounts.map((acc, idx) =>
      markCurrentExhausted && idx === currentIdx
        ? { ...acc, exhaustedToday: true, usedToday: acc.dailyQuota }
        : acc
    );

    if (markCurrentExhausted) {
      onUpdateGoogleAccounts(updatedList);
    }

    let nextAcc: GoogleFlowAccount | undefined;
    for (let offset = 1; offset <= updatedList.length; offset++) {
      const candidate = updatedList[(Math.max(0, currentIdx) + offset) % updatedList.length];
      if (candidate && !candidate.exhaustedToday) {
        nextAcc = candidate;
        break;
      }
    }

    if (nextAcc) {
      setActiveGoogleId(nextAcc.id);
      const displayName = nextAcc.email || nextAcc.label;
      onNotify(
        `Cambiaste a ${displayName}. Se abrirá Google para entrar con ese perfil en Google Flow.`,
        "gold"
      );
      if (openChooserNow) {
        const url = buildGoogleFlowSwitchUrl(nextAcc.email, !nextAcc.email);
        window.open(url, "_blank", "noopener,noreferrer");
      }
    } else {
      onNotify(
        "Marcaste todas tus cuentas Gmail guardadas como agotadas hoy. Abriendo selector de Google para elegir otro correo o agrega más Gmails.",
        "steel"
      );
      if (openChooserNow) {
        window.open(buildGoogleFlowSwitchUrl("", true), "_blank", "noopener,noreferrer");
      }
    }
  };

  const handleOpenGoogleFlowForScene = async (scene: Scene) => {
    const masterPrompt = buildMasterVisualPrompt(scene, project.cast, project.lore);
    try {
      await navigator.clipboard.writeText(masterPrompt);
      setCopiedId(scene.id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // ignore clipboard restriction
    }

    if (activeGoogleAccount) {
      markGoogleCreditUsed(activeGoogleAccount);
    }

    const url = buildGoogleFlowSwitchUrl(
      activeGoogleAccount?.email,
      !activeGoogleAccount?.email
    );
    window.open(url, "_blank", "noopener,noreferrer");

    onNotify(
      `Prompt copiado. Abriendo Google Flow (${activeGoogleAccount?.email || activeGoogleAccount?.label || "Elegir Gmail"}). Pega el prompt, guarda la foto y súbela aquí.`,
      "gold"
    );
  };

  const handleAddGmail = (e: React.FormEvent) => {
    e.preventDefault();
    const email = newGmailEmail.trim();
    const label = newGmailLabel.trim() || `Cuenta Google #${googleAccounts.length + 1}`;
    const created: GoogleFlowAccount = {
      id: `gf-acc-${Date.now()}`,
      label,
      email,
      dailyQuota: Math.max(1, Number(newGmailQuota) || 20),
      usedToday: 0,
      exhaustedToday: false,
      lastResetDate: todayIsoDate(),
    };
    const next = [...googleAccounts, created];
    onUpdateGoogleAccounts(next);
    setActiveGoogleId(created.id);
    setNewGmailEmail("");
    setNewGmailLabel("");
    setShowAddGmail(false);
    onNotify(`Perfil "${email || label}" guardado para rotar créditos en Google Flow.`, "gold");
  };

  const handleDeleteGmail = (id: string) => {
    if (googleAccounts.length <= 1) return;
    const next = googleAccounts.filter((a) => a.id !== id);
    onUpdateGoogleAccounts(next);
    if (activeGoogleId === id && next[0]) setActiveGoogleId(next[0].id);
  };

  const handleResetAllGmails = () => {
    const today = todayIsoDate();
    onUpdateGoogleAccounts(
      googleAccounts.map((a) => ({
        ...a,
        usedToday: 0,
        exhaustedToday: false,
        lastResetDate: today,
      }))
    );
    onNotify("Créditos diarios de todas tus cuentas Google reiniciados.", "gold");
  };

  const updateSceneImage = (sceneId: string, imageUrl: string, providerName: string) => {
    const nextScenes = chapter.scenes.map((s) =>
      s.id === sceneId ? { ...s, imageUrl, imageProvider: providerName } : s
    );
    onUpdateChapter({ ...chapter, scenes: nextScenes });
  };

  const handleLocalUpload = (sceneId: string, file?: File) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      updateSceneImage(sceneId, String(reader.result || ""), "Galería / Google Flow");
      onNotify("Imagen cargada en la escena.", "gold");
    };
    reader.readAsDataURL(file);
  };

  const handleCopyPrompt = async (scene: Scene) => {
    const masterPrompt = buildMasterVisualPrompt(scene, project.cast, project.lore);
    try {
      await navigator.clipboard.writeText(masterPrompt);
      setCopiedId(scene.id);
      setTimeout(() => setCopiedId(null), 1800);
      onNotify("Prompt Noir copiado al portapapeles.", "gold");
    } catch {
      onNotify("No se pudo copiar automáticamente.", "crimson");
    }
  };

  const handleDirectFreeGenerate = async (scene: Scene, providerOverride?: VisualProvider) => {
    const targetProvider =
      providerOverride ||
      providers.find((p) => p.mode === "api-pollinations") ||
      activeProvider;
    if (!targetProvider) return;

    const masterPrompt = buildMasterVisualPrompt(scene, project.cast, project.lore);

    if (targetProvider.mode === "web-relay") {
      if (targetProvider.id === "google-flow") {
        await handleOpenGoogleFlowForScene(scene);
        return;
      }
      try {
        await navigator.clipboard.writeText(masterPrompt);
      } catch {
        // ignore
      }
      onUpdateProvider({
        ...targetProvider,
        usedToday: targetProvider.usedToday + 1,
        lastResetDate: todayIsoDate(),
      });
      window.open(targetProvider.launchUrl, "_blank", "noopener,noreferrer");
      onNotify(`Prompt copiado y abierto ${targetProvider.name}.`, "gold");
      return;
    }

    setGeneratingSceneId(scene.id);
    try {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (credentials.cloudflareAccountId) headers["x-cf-account-id"] = credentials.cloudflareAccountId;
      if (credentials.cloudflareApiToken) headers["x-cf-api-token"] = credentials.cloudflareApiToken;
      if (credentials.leonardoApiKey) headers["x-leonardo-key"] = credentials.leonardoApiKey;
      if (credentials.aiHordeApiKey) headers["x-horde-key"] = credentials.aiHordeApiKey;

      const res = await fetch("/api/visual/generate", {
        method: "POST",
        headers,
        body: JSON.stringify({
          providerId: targetProvider.id,
          providerMode: targetProvider.mode,
          prompt: masterPrompt,
          customEndpoint: targetProvider.customEndpoint,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.imageUrl) {
        throw new Error(data.error || "No se pudo generar imagen.");
      }

      updateSceneImage(scene.id, data.imageUrl, targetProvider.name);
      onUpdateProvider({
        ...targetProvider,
        usedToday: targetProvider.usedToday + 1,
        lastResetDate: todayIsoDate(),
      });
      onNotify(`Imagen generada con ${targetProvider.name}.`, "gold");
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : "Error generando. Usa Google Flow o Boceto Offline.",
        "crimson"
      );
    } finally {
      setGeneratingSceneId(null);
    }
  };

  const handleOfflineStoryboard = (scene: Scene) => {
    const dataUrl = generateOfflineNoirStoryboard(scene);
    if (dataUrl) {
      updateSceneImage(scene.id, dataUrl, "Boceto Noir Offline");
      onNotify(`Boceto noir 9:16 listo para Escena #${scene.order + 1}.`, "steel");
    }
  };

  const handleAddCustomAi = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customName.trim()) return;
    const provider: VisualProvider = {
      id: `custom-ai-${Date.now()}`,
      name: customName.trim(),
      mode: customMode,
      dailyQuota: Math.max(1, Number(customQuota) || 20),
      usedToday: 0,
      lastResetDate: todayIsoDate(),
      launchUrl: customUrl.trim() || "https://",
      customEndpoint: customMode === "custom-api" ? customEndpoint.trim() : undefined,
      badge: customMode === "custom-api" ? "API Propia" : "Posta Custom",
      notes: "Proveedor añadido manualmente.",
      enabled: true,
    };
    onAddProvider(provider);
    setActiveProviderId(provider.id);
    setCustomName("");
    setCustomEndpoint("");
    setShowAddAi(false);
    onNotify(`Nueva IA "${provider.name}" añadida.`, "gold");
  };

  const framesReady = chapter.scenes.filter((s) => Boolean(s.imageUrl)).length;

  return (
    <div className="w-full min-w-0 space-y-5">
      {/* Compact Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#FFD400]">
            Paso 2 · Imágenes 9:16 ({framesReady}/{chapter.scenes.length} listas)
          </p>
          <h1 className="font-display text-2xl font-bold uppercase tracking-wide sm:text-3xl">
            Fábrica Visual · Google Flow
          </h1>
          <p className="mt-1 text-xs text-[#98A0B0] sm:text-sm">
            Abre Google Flow con tus cuentas Gmail, rota de perfil cuando se acaben los créditos y sube tus fotos en 1 toque.
          </p>
        </div>

        <button
          type="button"
          onClick={onGoToVoice}
          className="inline-flex min-h-[42px] shrink-0 items-center justify-center rounded-lg bg-[#2B4C7E] px-4 py-2 text-xs font-bold uppercase tracking-wider text-[#F2EFE9] hover:brightness-110"
        >
          Siguiente: Voz →
        </button>
      </div>

      {/* GOOGLE FLOW MULTI-GMAIL PROFILE SWITCHER CARD */}
      <section className="noir-surface w-full min-w-0 space-y-3.5 rounded-xl border-l-4 border-l-[#FFD400] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <UserRoundCheck className="h-5 w-5 shrink-0 text-[#FFD400]" />
            <div>
              <h2 className="font-display text-lg font-bold uppercase tracking-wide text-[#F2EFE9]">
                Mis Cuentas de Google Flow ({availableGoogleCount}/{googleAccounts.length} con créditos)
              </h2>
              <p className="text-[11px] text-[#98A0B0]">
                Activa:{" "}
                <span className="font-mono text-[#FFD400]">
                  {activeGoogleAccount?.email || activeGoogleAccount?.label}
                </span>{" "}
                ({activeGoogleAccount?.usedToday ?? 0}/{activeGoogleAccount?.dailyQuota ?? 20} hoy)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleResetAllGmails}
              title="Reiniciar créditos de hoy"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-[#08090C] text-[#98A0B0] hover:text-[#FFD400]"
            >
              <RefreshCcw className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setShowAddGmail((v) => !v)}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#FFD400]/40 bg-[#FFD400]/10 px-2.5 py-1 text-[11px] font-bold text-[#FFD400]"
            >
              <Plus className="h-3.5 w-3.5" />
              Agregar Gmail
            </button>
          </div>
        </div>

        {/* Gmail Account Chips */}
        <div className="flex flex-wrap gap-2">
          {googleAccounts.map((acc) => {
            const isSelected = acc.id === activeGoogleAccount?.id;
            return (
              <div
                key={acc.id}
                onClick={() => setActiveGoogleId(acc.id)}
                className={`flex max-w-full cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs transition ${
                  acc.exhaustedToday
                    ? "border-[#D92638]/40 bg-[#D92638]/10 text-[#98A0B0] line-through"
                    : isSelected
                      ? "border-[#FFD400] bg-[#FFD400]/15 text-[#FFD400]"
                      : "border-white/10 bg-[#08090C] text-[#F2EFE9] hover:border-white/25"
                }`}
              >
                <Mail className="h-3.5 w-3.5 shrink-0" />
                <span className="max-w-[155px] truncate font-medium">
                  {acc.email || acc.label}
                </span>
                <span className="font-mono text-[10px] opacity-80">
                  {acc.exhaustedToday ? "0" : `${acc.dailyQuota - acc.usedToday}`}
                </span>
                {googleAccounts.length > 1 && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteGmail(acc.id);
                    }}
                    className="ml-0.5 text-[#98A0B0] hover:text-[#D92638]"
                    title="Quitar correo"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* Add Gmail Inline Form */}
        {showAddGmail && (
          <form
            onSubmit={handleAddGmail}
            className="grid min-w-0 gap-2 rounded-lg border border-white/10 bg-[#08090C] p-3 sm:grid-cols-3"
          >
            <input
              type="email"
              value={newGmailEmail}
              onChange={(e) => setNewGmailEmail(e.target.value)}
              placeholder="tu.correo@gmail.com"
              className="min-h-[40px] w-full min-w-0 rounded-lg border border-white/10 bg-[#12141B] px-3 py-1.5 text-xs text-[#F2EFE9] focus:border-[#FFD400] focus:outline-none"
            />
            <input
              type="text"
              value={newGmailLabel}
              onChange={(e) => setNewGmailLabel(e.target.value)}
              placeholder="Alias (ej. Gmail 4)"
              className="min-h-[40px] w-full min-w-0 rounded-lg border border-white/10 bg-[#12141B] px-3 py-1.5 text-xs text-[#F2EFE9] focus:border-[#FFD400] focus:outline-none"
            />
            <div className="flex gap-2">
              <input
                type="number"
                min={1}
                value={newGmailQuota}
                onChange={(e) => setNewGmailQuota(Number(e.target.value))}
                className="min-h-[40px] w-16 rounded-lg border border-white/10 bg-[#12141B] px-2 text-center font-mono text-xs text-[#FFD400]"
                title="Créditos diarios estimados"
              />
              <button
                type="submit"
                className="min-h-[40px] flex-1 rounded-lg bg-[#FFD400] px-3 text-xs font-bold uppercase text-[#08090C]"
              >
                Guardar
              </button>
            </div>
          </form>
        )}

        {/* Quick Switch Google Profile Actions */}
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => handleSwitchGoogleProfile(true, true)}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#FFD400] px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-[#08090C] transition hover:brightness-110"
          >
            <ArrowRightLeft className="h-4 w-4 shrink-0" />
            Se acabaron créditos → Cambiar Perfil Google
          </button>

          <button
            type="button"
            onClick={() =>
              window.open(buildGoogleFlowSwitchUrl("", true), "_blank", "noopener,noreferrer")
            }
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#2B4C7E] bg-[#2B4C7E]/30 px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-[#F2EFE9] transition hover:bg-[#2B4C7E]/50"
          >
            <ExternalLink className="h-4 w-4 shrink-0 text-[#FFD400]" />
            Elegir otro Gmail en Google Flow
          </button>
        </div>
      </section>

      {/* SCENE CARDS (Clean, Fast, Mobile-Adapted) */}
      <section className="space-y-3">
        {chapter.scenes.map((scene) => {
          const masterPrompt = buildMasterVisualPrompt(scene, project.cast, project.lore);
          const isBusy = generatingSceneId === scene.id;

          return (
            <div
              key={scene.id}
              className="noir-surface flex w-full min-w-0 flex-col gap-3 rounded-xl p-3.5 sm:flex-row sm:p-4"
            >
              {/* Thumbnail + Scene Title row on mobile */}
              <div className="flex gap-3 sm:contents">
                <div className="relative aspect-[9/16] w-24 shrink-0 overflow-hidden rounded-lg border border-white/10 bg-[#08090C] sm:w-32">
                  {scene.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={scene.imageUrl}
                      alt={`Escena ${scene.order + 1}`}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center p-2 text-center text-[#98A0B0]">
                      <ImagePlus className="mb-1 h-5 w-5 text-[#2B4C7E]" />
                      <span className="font-mono text-[9px]">SIN FOTO</span>
                    </div>
                  )}
                  <span className="absolute left-1 top-1 rounded bg-[#08090C]/85 px-1.5 py-0.5 font-mono text-[9px] font-bold text-[#FFD400]">
                    #{scene.order + 1} · {scene.durationSec}s
                  </span>
                </div>

                <div className="min-w-0 flex-1 sm:hidden">
                  <span className="font-mono text-[10px] uppercase text-[#FFD400]">
                    {scene.role === "hook"
                      ? "Gancho 0-2s"
                      : scene.role === "cliffhanger"
                        ? "Final / CTA"
                        : `Escena ${scene.order + 1}`}
                  </span>
                  <p className="mt-1 line-clamp-4 text-xs leading-relaxed text-[#F2EFE9]">
                    &ldquo;{scene.narration}&rdquo;
                  </p>
                </div>
              </div>

              {/* Action Controls */}
              <div className="flex min-w-0 flex-1 flex-col justify-between gap-2.5">
                <p className="hidden text-xs font-medium text-[#F2EFE9] sm:line-clamp-2 sm:block">
                  &ldquo;{scene.narration}&rdquo;
                </p>

                {isProOpen && (
                  <div className="break-words rounded-lg border border-white/8 bg-[#08090C] p-2 font-mono text-[10px] leading-relaxed text-[#98A0B0]">
                    <span className="text-[#FFD400]">PROMPT NOIR:</span> {masterPrompt}
                  </div>
                )}

                {/* Primary 2-button mobile action row */}
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => handleOpenGoogleFlowForScene(scene)}
                    className="inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-lg bg-[#FFD400] px-3 py-2 text-xs font-bold uppercase tracking-wider text-[#08090C] transition hover:brightness-110"
                  >
                    <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                    Copiar y Abrir Google Flow
                  </button>

                  <label className="inline-flex min-h-[42px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#FFD400]/50 bg-[#08090C] px-3 py-2 text-xs font-bold uppercase tracking-wider text-[#F2EFE9] hover:border-[#FFD400]">
                    <Upload className="h-3.5 w-3.5 shrink-0 text-[#FFD400]" />
                    Subir Foto de Galería
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleLocalUpload(scene.id, e.target.files?.[0])}
                      className="hidden"
                    />
                  </label>
                </div>

                {/* Secondary 1-tap utilities */}
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleDirectFreeGenerate(scene)}
                    className="inline-flex min-h-[36px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-[#2B4C7E]/60 bg-[#2B4C7E]/25 px-2.5 py-1.5 text-[11px] font-semibold text-[#F2EFE9] disabled:opacity-50"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-[#FFD400]" />
                    {isBusy ? "Generando…" : "Generar Aquí Gratis"}
                  </button>

                  <button
                    type="button"
                    onClick={() => handleCopyPrompt(scene)}
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-white/10 bg-[#08090C] px-2.5 py-1.5 text-[11px] text-[#F2EFE9]"
                  >
                    {copiedId === scene.id ? (
                      <Check className="h-3.5 w-3.5 text-[#FFD400]" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    Copiar
                  </button>

                  <button
                    type="button"
                    onClick={() => handleOfflineStoryboard(scene)}
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-white/10 bg-[#08090C] px-2.5 py-1.5 text-[11px] text-[#98A0B0] hover:text-[#F2EFE9]"
                  >
                    <Paintbrush className="h-3.5 w-3.5" />
                    Boceto
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </section>

      {/* BOTTOM QUICK GOOGLE PROFILE SWITCH BAR (Easy thumb access at bottom of list) */}
      <div className="noir-surface flex flex-col gap-2 rounded-xl p-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="text-xs text-[#98A0B0]">
          ¿Te quedaste sin créditos en{" "}
          <strong className="text-[#F2EFE9]">
            {activeGoogleAccount?.email || activeGoogleAccount?.label}
          </strong>
          ?
        </div>
        <button
          type="button"
          onClick={() => handleSwitchGoogleProfile(true, true)}
          className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg bg-[#FFD400] px-4 py-2 text-xs font-bold uppercase tracking-wider text-[#08090C]"
        >
          <ArrowRightLeft className="h-4 w-4" />
          Cambiar a otro perfil de Google
        </button>
      </div>

      {/* COLLAPSIBLE PRO SECTION: Other AIs, Style Lock Details & API Keys */}
      <div className="noir-surface rounded-xl">
        <button
          type="button"
          onClick={() => setShowAdvancedRelay((v) => !v)}
          className="flex w-full items-center justify-between px-4 py-3 text-left"
        >
          <div className="flex items-center gap-2">
            <Lock className="h-4 w-4 text-[#FFD400]" />
            <span className="font-display text-sm font-bold uppercase tracking-wider text-[#F2EFE9]">
              Otras IAs (Meta AI, Leonardo, Cloudflare, AI Horde) y Claves Pro
            </span>
          </div>
          {isProOpen ? (
            <ChevronUp className="h-4 w-4 text-[#98A0B0]" />
          ) : (
            <ChevronDown className="h-4 w-4 text-[#98A0B0]" />
          )}
        </button>

        {isProOpen && (
          <div className="space-y-4 border-t border-white/8 p-4">
            <div className="rounded-lg border border-white/8 bg-[#08090C] p-3 font-mono text-[11px] text-[#98A0B0]">
              <span className="text-[#FFD400]">CANDADO NOIR 90s:</span> &ldquo;{NOIR_STYLE_LOCK}&rdquo;
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setShowApiKeys((v) => !v)}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-white/10 bg-[#08090C] px-3 py-1.5 text-xs font-semibold text-[#F2EFE9]"
              >
                <KeyRound className="h-3.5 w-3.5 text-[#FFD400]" />
                Claves API Locales
              </button>
              <button
                type="button"
                onClick={() => setShowAddAi((v) => !v)}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#2B4C7E] bg-[#2B4C7E]/25 px-3 py-1.5 text-xs font-semibold text-[#F2EFE9]"
              >
                <Plus className="h-3.5 w-3.5" />
                Agregar Nueva IA
              </button>
            </div>

            {showApiKeys && (
              <div className="grid gap-2.5 sm:grid-cols-2">
                <input
                  type="text"
                  value={credentials.cloudflareAccountId}
                  onChange={(e) =>
                    onUpdateCredentials({ ...credentials, cloudflareAccountId: e.target.value })
                  }
                  placeholder="Cloudflare Account ID"
                  className="w-full min-w-0 rounded-lg border border-white/10 bg-[#08090C] px-3 py-2 font-mono text-xs text-[#F2EFE9]"
                />
                <input
                  type="password"
                  value={credentials.cloudflareApiToken}
                  onChange={(e) =>
                    onUpdateCredentials({ ...credentials, cloudflareApiToken: e.target.value })
                  }
                  placeholder="Cloudflare API Token"
                  className="w-full min-w-0 rounded-lg border border-white/10 bg-[#08090C] px-3 py-2 font-mono text-xs text-[#F2EFE9]"
                />
                <input
                  type="password"
                  value={credentials.leonardoApiKey}
                  onChange={(e) =>
                    onUpdateCredentials({ ...credentials, leonardoApiKey: e.target.value })
                  }
                  placeholder="Leonardo.Ai API Key"
                  className="w-full min-w-0 rounded-lg border border-white/10 bg-[#08090C] px-3 py-2 font-mono text-xs text-[#F2EFE9]"
                />
                <input
                  type="text"
                  value={credentials.aiHordeApiKey}
                  onChange={(e) =>
                    onUpdateCredentials({ ...credentials, aiHordeApiKey: e.target.value })
                  }
                  placeholder="AI Horde Key (0000000000)"
                  className="w-full min-w-0 rounded-lg border border-white/10 bg-[#08090C] px-3 py-2 font-mono text-xs text-[#F2EFE9]"
                />
              </div>
            )}

            {showAddAi && (
              <form onSubmit={handleAddCustomAi} className="grid gap-2 sm:grid-cols-2">
                <input
                  type="text"
                  required
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  placeholder="Nombre IA (ej. Ideogram)"
                  className="w-full min-w-0 rounded-lg border border-white/10 bg-[#08090C] px-3 py-2 text-xs text-[#F2EFE9]"
                />
                <input
                  type="number"
                  min={1}
                  value={customQuota}
                  onChange={(e) => setCustomQuota(Number(e.target.value))}
                  placeholder="Cuota diaria"
                  className="w-full min-w-0 rounded-lg border border-white/10 bg-[#08090C] px-3 py-2 font-mono text-xs text-[#F2EFE9]"
                />
                <select
                  value={customMode}
                  onChange={(e) => setCustomMode(e.target.value as VisualProviderMode)}
                  className="w-full min-w-0 rounded-lg border border-white/10 bg-[#08090C] px-3 py-2 text-xs text-[#F2EFE9]"
                >
                  <option value="web-relay">Posta Web</option>
                  <option value="custom-api">Endpoint API POST</option>
                </select>
                <input
                  type="url"
                  value={customMode === "custom-api" ? customEndpoint : customUrl}
                  onChange={(e) =>
                    customMode === "custom-api"
                      ? setCustomEndpoint(e.target.value)
                      : setCustomUrl(e.target.value)
                  }
                  placeholder="https://..."
                  className="w-full min-w-0 rounded-lg border border-white/10 bg-[#08090C] px-3 py-2 font-mono text-xs text-[#F2EFE9]"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-[#FFD400] px-4 py-2 text-xs font-bold uppercase text-[#08090C] sm:col-span-2"
                >
                  Guardar Nueva IA
                </button>
              </form>
            )}

            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {providers.map((p) => {
                const isSelected = p.id === activeProvider?.id;
                const remaining = Math.max(0, p.dailyQuota - p.usedToday);
                return (
                  <div
                    key={p.id}
                    onClick={() => setActiveProviderId(p.id)}
                    className={`cursor-pointer rounded-xl border p-3 transition ${
                      isSelected
                        ? "border-[#FFD400] bg-[#181C28]"
                        : "border-white/8 bg-[#08090C] hover:border-white/20"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-bold text-[#F2EFE9]">{p.name}</span>
                      <div className="flex items-center gap-1">
                        <span className="font-mono text-[10px] text-[#FFD400]">
                          {remaining}/{p.dailyQuota}
                        </span>
                        {p.id.startsWith("custom-ai-") && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onDeleteProvider(p.id);
                            }}
                            className="text-[#98A0B0] hover:text-[#D92638]"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="mt-2 flex gap-1.5">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (chapter.scenes[0]) {
                            handleDirectFreeGenerate(chapter.scenes[0], p);
                          }
                        }}
                        className="flex-1 rounded bg-[#2B4C7E]/40 py-1 font-mono text-[10px] text-[#F2EFE9]"
                      >
                        Usar en Escena #1
                      </button>
                      <a
                        href={p.launchUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="rounded border border-white/10 px-2 py-1 text-[#98A0B0] hover:text-[#FFD400]"
                      >
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
