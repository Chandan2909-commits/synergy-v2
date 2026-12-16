'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import {
  Bot,
  Check,
  ChevronRight,
  Cpu,
  KeyRound,
  Sparkles,
  Wand2,
  X,
  Zap,
} from 'lucide-react';

export type RewriteActionMode = 'text_only' | 'restyle_only' | 'both';
export type RewriteTonePreset = 'business' | 'harsh_truth' | 'motivational' | 'analytical';
export type RewriteLengthPreset = 'shorter' | 'standard' | 'longer';
export type RewriteScope = 'single_slide' | 'entire_carousel';

export interface ConfiguredAiModelOption {
  id: string;
  provider: string;
  model: string;
  label: string;
  providerTitle: string;
  subtitle: string;
  apiKey?: string;
  systemInstructions?: string;
}

interface PersonaLite {
  role?: string;
  title?: string;
  provider?: string;
  model?: string;
  apiKey?: string;
  systemInstructions?: string;
  isEnabled?: boolean;
}

interface RewriteSlideAiModalProps {
  isOpen: boolean;
  onClose: () => void;
  slideNumber: number;
  totalSlides?: number;
  showScopeSelector?: boolean;
  currentSlideHeadline: string;
  modalTitle?: string;
  contextPreviewLabel?: string;
  hideModeSelector?: boolean;
  promptPlaceholder?: string;
  globalAiKeys: Record<string, string>;
  configuredEnvProviders: Record<string, boolean>;
  personas: PersonaLite[];
  isGenerating: boolean;
  onExecuteRewrite: (params: {
    provider: string;
    model: string;
    apiKey?: string;
    systemInstructions?: string;
    prompt: string;
    scope: RewriteScope;
    action: RewriteActionMode;
    tone: RewriteTonePreset;
    length: RewriteLengthPreset;
    inspirationImage?: string;
    slideCount?: number;
  }) => Promise<void>;
}

const PROVIDER_MODELS_CATALOG: Record<
  string,
  { title: string; models: Array<{ id: string; label: string; hint: string }> }
> = {
  gemini: {
    title: 'Google Gemini',
    models: [
      { id: 'gemini-3.5-flash', label: 'Gemini 3.5 Flash', hint: 'Fast & flagship generation' },
      { id: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash-Lite', hint: 'Ultra-fast & low token cost' },
      { id: 'gemini-flash-latest', label: 'Gemini Flash Latest', hint: 'Always-current Flash alias' },
    ],
  },
  openai: {
    title: 'OpenAI',
    models: [
      { id: 'gpt-4o-mini', label: 'GPT-4o Mini', hint: 'Token-efficient & sharp' },
      { id: 'gpt-4o', label: 'GPT-4o', hint: 'Flagship copywriting' },
    ],
  },
  anthropic: {
    title: 'Anthropic Claude',
    models: [
      { id: 'claude-3-5-sonnet-20241022', label: 'Claude 3.5 Sonnet', hint: 'Nuanced editorial voice' },
      { id: 'claude-3-5-haiku-20241022', label: 'Claude 3.5 Haiku', hint: 'Ultra-fast & economical' },
    ],
  },
  groq: {
    title: 'Groq Cloud',
    models: [
      { id: 'openai/gpt-oss-120b', label: 'GPT-OSS 120B (Groq)', hint: 'High-reasoning LPU model' },
      { id: 'openai/gpt-oss-20b', label: 'GPT-OSS 20B (Groq)', hint: 'Ultra-fast compact LPU' },
      { id: 'qwen/qwen3.8-27b', label: 'Qwen 3.8 27B (Groq)', hint: 'Sharp structured writing' },
    ],
  },
  openrouter: {
    title: 'OpenRouter',
    models: [
      { id: 'openai/gpt-4o-mini', label: 'OR: GPT-4o Mini', hint: 'Unified gateway model' },
      { id: 'anthropic/claude-3.5-sonnet', label: 'OR: Claude 3.5 Sonnet', hint: 'Unified gateway model' },
    ],
  },
};

function normalizeLegacyModel(provider: string, rawModel: string): string {
  const m = (rawModel || '').trim();
  if (provider === 'gemini' && /^gemini-(1\.5|2\.0|2\.5)-flash/i.test(m)) {
    return 'gemini-3.5-flash-lite';
  }
  if (provider === 'groq' && /^llama-3\.(1|3)-/i.test(m)) {
    return 'openai/gpt-oss-120b';
  }
  return m;
}

export const RewriteSlideAiModal: React.FC<RewriteSlideAiModalProps> = ({
  isOpen,
  onClose,
  slideNumber,
  totalSlides = 1,
  showScopeSelector = false,
  currentSlideHeadline,
  modalTitle,
  contextPreviewLabel,
  hideModeSelector = false,
  promptPlaceholder,
  globalAiKeys,
  configuredEnvProviders,
  personas,
  isGenerating,
  onExecuteRewrite,
}) => {
  const [selectedModelId, setSelectedModelId] = useState<string>('');
  const [prompt, setPrompt] = useState<string>('');
  const [scope, setScope] = useState<RewriteScope>('single_slide');
  const [action, setAction] = useState<RewriteActionMode>('text_only');
  const [tone, setTone] = useState<RewriteTonePreset>('business');
  const [length, setLength] = useState<RewriteLengthPreset>('standard');
  const [products, setProducts] = useState<Array<{ id: string; title: string; description: string }>>([]);
  const [mentionQuery, setMentionQuery] = useState<string | null>(null);
  const [inspirationImage, setInspirationImage] = useState<string | null>(null);
  const [targetSlideCount, setTargetSlideCount] = useState<number>(totalSlides || 3);
  const promptRef = useRef<HTMLTextAreaElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen || typeof window === 'undefined') return;
    setTargetSlideCount(Math.max(2, Math.min(10, totalSlides || 3)));
    try {
      const bizId = localStorage.getItem('synergy_active_biz_id') || 'biz-crosstech';
      const raw = localStorage.getItem(`synergy_brandkit_${bizId}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed?.products)) {
          setProducts(parsed.products.filter((p: any) => p?.title));
          return;
        }
      }
      setProducts([]);
    } catch {
      setProducts([]);
    }
  }, [isOpen]);

  const matchingProducts = useMemo(() => {
    if (mentionQuery === null) return [];
    const q = mentionQuery.toLowerCase();
    return products.filter((p) => p.title.toLowerCase().includes(q));
  }, [mentionQuery, products]);

  const handlePromptChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value;
    setPrompt(val);
    const cursor = e.target.selectionStart ?? val.length;
    const beforeCursor = val.slice(0, cursor);
    const match = beforeCursor.match(/@([^\s@]*)$/);
    setMentionQuery(match ? match[1] : null);
  };

  const insertProductMention = (title: string) => {
    const el = promptRef.current;
    if (mentionQuery !== null && el) {
      const cursor = el.selectionStart ?? prompt.length;
      const beforeCursor = prompt.slice(0, cursor);
      const afterCursor = prompt.slice(cursor);
      const replacedBefore = beforeCursor.replace(/@([^\s@]*)$/, `@${title} `);
      setPrompt(replacedBefore + afterCursor);
      setMentionQuery(null);
      setTimeout(() => {
        el.focus();
        el.setSelectionRange(replacedBefore.length, replacedBefore.length);
      }, 0);
      return;
    }
    const separator = prompt && !prompt.endsWith(' ') && !prompt.endsWith('\n') ? ' ' : '';
    setPrompt(`${prompt}${separator}@${title} `);
    setMentionQuery(null);
    setTimeout(() => promptRef.current?.focus(), 0);
  };

  const configuredModels = useMemo<ConfiguredAiModelOption[]>(() => {
    const list: ConfiguredAiModelOption[] = [];
    const seenKeys = new Set<string>();

    const hasProviderCredential = (provider: string, personaKey?: string) => {
      const p = provider.toLowerCase();
      return (
        Boolean(personaKey && personaKey.trim()) ||
        Boolean(globalAiKeys[p] && globalAiKeys[p].trim()) ||
        Boolean(configuredEnvProviders[p])
      );
    };

    // 1. Configured AI Workforce Personas first
    for (const p of personas) {
      if (p.isEnabled === false || !p.provider || !p.model) continue;
      const prov = p.provider.toLowerCase();
      if (!hasProviderCredential(prov, p.apiKey)) continue;
      const resolvedModel = normalizeLegacyModel(prov, p.model);

      const dedupeKey = `${prov}::${resolvedModel}::${p.role || p.title || ''}`;
      if (seenKeys.has(dedupeKey)) continue;
      seenKeys.add(dedupeKey);

      list.push({
        id: `persona-${p.role || p.title || prov}-${resolvedModel}`,
        provider: prov,
        model: resolvedModel,
        label: resolvedModel,
        providerTitle: p.title || PROVIDER_MODELS_CATALOG[prov]?.title || prov.toUpperCase(),
        subtitle: p.apiKey?.trim()
          ? 'Configured Persona Agent Key'
          : 'Workspace Persona + API Key',
        apiKey: p.apiKey?.trim() || globalAiKeys[prov] || '',
        systemInstructions: p.systemInstructions,
      });
    }

    // 2. All configured global / env AI providers & models
    for (const [prov, meta] of Object.entries(PROVIDER_MODELS_CATALOG)) {
      if (!hasProviderCredential(prov)) continue;
      for (const m of meta.models) {
        const alreadyCovered = list.some(
          (item) => item.provider === prov && item.model === m.id
        );
        if (alreadyCovered) continue;

        list.push({
          id: `global-${prov}-${m.id}`,
          provider: prov,
          model: m.id,
          label: m.label,
          providerTitle: meta.title,
          subtitle: m.hint,
          apiKey: globalAiKeys[prov] || '',
        });
      }
    }

    return list;
  }, [personas, globalAiKeys, configuredEnvProviders]);

  useEffect(() => {
    if (isOpen) {
      setSelectedModelId('');
      setPrompt('');
      setScope('single_slide');
      setAction('text_only');
    }
  }, [isOpen, slideNumber]);

  if (!isOpen) return null;

  const selectedModel = configuredModels.find((m) => m.id === selectedModelId) || null;

  const handleSelectModel = (modelOpt: ConfiguredAiModelOption) => {
    setSelectedModelId(modelOpt.id);
    requestAnimationFrame(() => {
      promptRef.current?.focus();
    });
  };

  const handleSubmit = async () => {
    if (!selectedModel || (!prompt.trim() && !inspirationImage) || isGenerating) return;
    const effectivePrompt =
      prompt.trim() ||
      'Analyze the attached inspiration image and adapt its core message, structure, and hook to our brand.';
    await onExecuteRewrite({
      provider: selectedModel.provider,
      model: selectedModel.model,
      apiKey: selectedModel.apiKey,
      systemInstructions: selectedModel.systemInstructions,
      prompt: effectivePrompt,
      scope: showScopeSelector ? scope : 'single_slide',
      action: scope === 'entire_carousel' ? 'text_only' : action,
      tone,
      length,
      inspirationImage: inspirationImage || undefined,
      slideCount: scope === 'entire_carousel' ? targetSlideCount : undefined,
    });
    setInspirationImage(null);
  };

  const modalContent = (
    <div className="fixed inset-0 z-[1200] bg-neutral-950/60 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in">
      <div className="bg-white w-full max-w-2xl rounded-2xl border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-purple-600 text-white flex items-center justify-center shadow-sm">
              <Wand2 className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-heading font-extrabold text-base text-neutral-900">
                {modalTitle || `Rewrite Slide ${slideNumber} with AI`}
              </h2>
              <p className="text-[11px] text-slate-500">
                Select a configured AI model and enter your prompt — your Brand Identity is automatically referenced.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isGenerating}
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 disabled:opacity-40"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-5">
          {/* Step 1: Configured AI Models */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold uppercase tracking-wider text-neutral-800 flex items-center gap-1.5">
                <Cpu className="w-3.5 h-3.5 text-purple-600" />
                <span>Step 1 · Select Configured AI Model</span>
              </span>
              {selectedModel && (
                <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                  Selected: {selectedModel.label}
                </span>
              )}
            </div>

            {configuredModels.length === 0 ? (
              <div className="p-5 rounded-xl bg-amber-50/80 border border-amber-200 text-center space-y-2.5">
                <div className="w-10 h-10 rounded-full bg-amber-100 text-amber-700 mx-auto flex items-center justify-center">
                  <KeyRound className="w-5 h-5" />
                </div>
                <p className="text-xs font-bold text-amber-950">
                  No AI API Keys Configured Yet
                </p>
                <p className="text-[11px] text-amber-800 max-w-md mx-auto">
                  Add a Gemini, OpenAI, Anthropic, Groq, or OpenRouter key in Settings to unlock AI slide rewriting.
                </p>
                <Link
                  href="/settings"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-neutral-900 text-white text-xs font-bold hover:bg-neutral-800 transition-colors"
                >
                  <span>Configure AI Keys in Settings</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {configuredModels.map((m) => {
                  const isChosen = selectedModelId === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      disabled={isGenerating}
                      onClick={() => handleSelectModel(m)}
                      className={`p-3 rounded-xl border text-left transition-all flex items-start justify-between gap-2.5 ${
                        isChosen
                          ? 'border-purple-600 bg-purple-50/70 ring-2 ring-purple-500/20 shadow-sm'
                          : 'border-slate-200 bg-white hover:border-purple-300 hover:bg-slate-50/70'
                      }`}
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        <div
                          className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                            isChosen
                              ? 'bg-purple-600 text-white'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          <Bot className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-extrabold text-neutral-900 truncate">
                            {m.label}
                          </div>
                          <div className="text-[10px] font-semibold text-purple-700">
                            {m.providerTitle}
                          </div>
                          <div className="text-[10px] text-slate-500 truncate mt-0.5">
                            {m.subtitle}
                          </div>
                        </div>
                      </div>

                      {isChosen && (
                        <span className="w-5 h-5 rounded-full bg-purple-600 text-white flex items-center justify-center shrink-0">
                          <Check className="w-3 h-3 stroke-[3]" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Step 2: Write Prompt (shown after selecting a configured AI model) */}
          {selectedModel && (
            <div className="pt-4 border-t border-slate-100 space-y-4 animate-fade-in">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold uppercase tracking-wider text-neutral-800 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-purple-600" />
                  <span>Step 2 · Write Your Prompt</span>
                </span>

                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                  <Zap className="w-3 h-3" />
                  <span>Brand Identity Active</span>
                </span>
              </div>

              {currentSlideHeadline && (
                <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-[11px] text-slate-600">
                  <span className="font-bold text-slate-700">
                    {contextPreviewLabel || 'Current Headline:'}
                  </span>{' '}
                  {currentSlideHeadline}
                </div>
              )}

              <div className="relative">
                <textarea
                  ref={promptRef}
                  rows={4}
                  value={prompt}
                  disabled={isGenerating}
                  onChange={handlePromptChange}
                  placeholder={
                    promptPlaceholder ||
                    "Describe what you want generated or rewritten for this slide (type @ to reference a saved Business/Product)..."
                  }
                  className="w-full p-3.5 bg-white border border-slate-300 rounded-xl text-xs font-medium text-neutral-900 focus:border-purple-600 focus:ring-2 focus:ring-purple-500/20 outline-none resize-y leading-relaxed"
                />

                {mentionQuery !== null && matchingProducts.length > 0 && (
                  <div className="absolute left-0 right-0 z-20 mt-1 max-h-44 overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-lg p-1.5 space-y-1">
                    {matchingProducts.map((prod) => (
                      <button
                        key={prod.id}
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          insertProductMention(prod.title);
                        }}
                        className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-purple-50 transition-colors flex flex-col gap-0.5"
                      >
                        <span className="text-xs font-bold text-purple-700">@{prod.title}</span>
                        {prod.description && (
                          <span className="text-[11px] text-slate-500 line-clamp-1">
                            {prod.description}
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                )}

                {products.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 mt-2">
                    <span className="text-[10px] font-bold uppercase text-slate-400 mr-1">
                      @Mention:
                    </span>
                    {products.map((prod) => (
                      <button
                        key={prod.id}
                        type="button"
                        disabled={isGenerating}
                        onClick={() => insertProductMention(prod.title)}
                        title={prod.description || prod.title}
                        className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-100 transition-colors"
                      >
                        @{prod.title}
                      </button>
                    ))}
                  </div>
                )}

                {/* Inspiration Image Upload (in-memory only, never stored) */}
                <div className="mt-2.5 flex items-center gap-2.5 flex-wrap">
                  <input
                    ref={imageInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const reader = new FileReader();
                      reader.onload = () => {
                        if (typeof reader.result === 'string') {
                          setInspirationImage(reader.result);
                        }
                      };
                      reader.readAsDataURL(file);
                      e.target.value = '';
                    }}
                  />
                  <button
                    type="button"
                    disabled={isGenerating}
                    onClick={() => imageInputRef.current?.click()}
                    className="px-2.5 py-1 rounded-lg text-[11px] font-semibold border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 transition-colors"
                  >
                    + Attach Inspiration Image
                  </button>
                  {inspirationImage && (
                    <div className="flex items-center gap-2 px-2 py-1 rounded-lg border border-purple-200 bg-purple-50/60">
                      <img
                        src={inspirationImage}
                        alt="Inspiration preview"
                        className="w-7 h-7 rounded object-cover border border-purple-200"
                      />
                      <span className="text-[11px] font-medium text-purple-800">
                        Image attached
                      </span>
                      <button
                        type="button"
                        disabled={isGenerating}
                        onClick={() => setInspirationImage(null)}
                        className="text-[11px] font-bold text-rose-600 hover:text-rose-700 px-1"
                      >
                        ×
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {showScopeSelector && totalSlides > 1 && (
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-bold uppercase text-slate-500">
                    Generation Target
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={isGenerating}
                      onClick={() => setScope('single_slide')}
                      className={`px-3 py-2 rounded-xl text-xs font-bold border transition-all ${
                        scope === 'single_slide'
                          ? 'bg-neutral-900 text-white border-neutral-900 shadow-sm'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      Current Slide Only (Slide {slideNumber})
                    </button>
                    <button
                      type="button"
                      disabled={isGenerating}
                      onClick={() => setScope('entire_carousel')}
                      className={`px-3 py-2 rounded-xl text-xs font-bold border transition-all ${
                        scope === 'entire_carousel'
                          ? 'bg-purple-600 text-white border-purple-600 shadow-sm'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      Entire Carousel ({targetSlideCount} Slides)
                    </button>
                  </div>
                  {scope === 'entire_carousel' && (
                    <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-purple-50/70 border border-purple-200">
                      <span className="text-xs font-semibold text-purple-900">
                        Number of Slides to Generate
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={isGenerating || targetSlideCount <= 2}
                          onClick={() => setTargetSlideCount((c) => Math.max(2, c - 1))}
                          className="w-7 h-7 rounded-lg bg-white border border-purple-200 text-purple-800 font-bold text-sm hover:bg-purple-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                        >
                          -
                        </button>
                        <span className="w-16 text-center text-xs font-bold text-purple-950">
                          {targetSlideCount} Slides
                        </span>
                        <button
                          type="button"
                          disabled={isGenerating || targetSlideCount >= 10}
                          onClick={() => setTargetSlideCount((c) => Math.min(10, c + 1))}
                          className="w-7 h-7 rounded-lg bg-white border border-purple-200 text-purple-800 font-bold text-sm hover:bg-purple-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Action Mode + Tone + Length */}
              <div className={`grid grid-cols-1 ${hideModeSelector || scope === 'entire_carousel' ? 'sm:grid-cols-2' : 'sm:grid-cols-3'} gap-2.5`}>
                {!hideModeSelector && scope !== 'entire_carousel' && (
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                      Mode
                    </label>
                    <select
                      value={action}
                      disabled={isGenerating}
                      onChange={(e) => setAction(e.target.value as RewriteActionMode)}
                      className="w-full h-8 px-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-semibold text-neutral-800 outline-none focus:border-purple-600"
                    >
                      <option value="text_only">Rewrite Copy Only</option>
                      <option value="restyle_only">Restyle CSS Only</option>
                      <option value="both">Both (Copy + CSS)</option>
                    </select>
                  </div>
                )}

                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                    Tone
                  </label>
                  <select
                    value={tone}
                    disabled={isGenerating}
                    onChange={(e) => setTone(e.target.value as RewriteTonePreset)}
                    className="w-full h-8 px-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-semibold text-neutral-800 outline-none focus:border-purple-600"
                  >
                    <option value="business">Business</option>
                    <option value="harsh_truth">Harsh Truth</option>
                    <option value="motivational">Motivational</option>
                    <option value="analytical">Analytical</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                    Length
                  </label>
                  <select
                    value={length}
                    disabled={isGenerating}
                    onChange={(e) => setLength(e.target.value as RewriteLengthPreset)}
                    className="w-full h-8 px-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-semibold text-neutral-800 outline-none focus:border-purple-600"
                  >
                    <option value="shorter">Shorter</option>
                    <option value="standard">Standard</option>
                    <option value="longer">Longer</option>
                  </select>
                </div>
              </div>

              {isGenerating && (
                <div className="p-3 rounded-xl bg-purple-50 border border-purple-200 flex items-center gap-2.5 text-xs font-semibold text-purple-900">
                  <Sparkles className="w-4 h-4 text-purple-600 animate-spin shrink-0" />
                  <span>
                    Referring to your Brand Identity &amp; generating content with{' '}
                    <span className="font-extrabold">{selectedModel.label}</span>...
                  </span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-100 bg-slate-50/70 flex items-center justify-between gap-3">
          <p className="text-[11px] text-slate-500">
            Sends your exact prompt directly to the model alongside your Brand Identity in Settings.
          </p>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onClose}
              disabled={isGenerating}
              className="px-3.5 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-200/70 transition-colors disabled:opacity-40"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!selectedModel || (!prompt.trim() && !inspirationImage) || isGenerating}
              onClick={handleSubmit}
              className="btn btn-primary text-xs px-4 py-2 flex items-center gap-1.5 bg-purple-600 hover:bg-purple-700 text-white font-bold rounded-xl shadow-md disabled:opacity-40"
            >
              <Sparkles className={`w-3.5 h-3.5 ${isGenerating ? 'animate-spin' : ''}`} />
              <span>{isGenerating ? 'Generating...' : 'Generate Content'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  if (typeof document === 'undefined') return null;
  return createPortal(modalContent, document.body);
};
