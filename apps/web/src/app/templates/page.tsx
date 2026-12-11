'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import Link from 'next/link';
import {
  Palette,
  Sparkles,
  Play,
  Send,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Plus,
  Copy,
  Trash2,
  Download,
  Eye,
  Image as ImageIcon,
  Code2,
  X,
  Search,
  ArrowRight,
  CheckCircle2,
  RotateCcw,
  Lock,
  Unlock,
  History,
  BookmarkPlus,
  UserCircle2,
  Upload,
  Maximize2,
  Wand2,
  Pencil,
  RefreshCw,
} from 'lucide-react';
import { SignatureHeroCard } from '@/components/hero/SignatureHeroCard';
import { InstagramAutomationModal } from '@/components/instagram/InstagramAutomationModal';
import { ExtensionDownloadModal } from '@/components/instagram/ExtensionDownloadModal';
import { ScaledSlidePreview, ScaledImagePreview } from '@/components/templates/ScaledSlidePreview';
import { CreateTemplateModal } from '@/components/templates/CreateTemplateModal';
import { useWorkspaceStore } from '@/stores/workspaceStore';
import {
  checkExtensionHealth,
  ExtensionHealthResult,
} from '@/lib/extensionBridge';
import { SocialPlatform } from '@synergy/types';
import {
  CANVAS_PRESETS,
  CanvasAspectKey,
  DEFAULT_AUTHOR_PROFILE,
  INHOUSE_TEMPLATES,
  InhouseTemplate,
  InhouseTemplateSlide,
  StyleVariation,
  TEMPLATE_VARIABLES,
  TemplateAuthorProfile,
  TemplateVersionSnapshot,
  applyCanvasDimensionsToHtml,
  buildPlaceholderTemplateHtml,
  combineHtmlAndCss,
  compileTemplateWithVariables,
  extractSlideDimensions,
  generateFullCarouselCopyFromAi,
  generateTemplateSlideHtml,
  isValidPngDataUrl,
  renderSlideViaIframe,
  scopeSlideHtml,
  splitHtmlAndCss,
} from '@/lib/carouselTemplates';

type CategoryFilter = 'All' | InhouseTemplate['category'];
type RewriteAction = 'text_only' | 'restyle_only' | 'both';
type TonePreset = 'business' | 'harsh_truth' | 'motivational' | 'analytical';
type LengthPreset = 'shorter' | 'standard' | 'longer';

export default function TemplatesPage() {
  const { getCurrentBusiness, setTopbarLoading } = useWorkspaceStore();
  const business = getCurrentBusiness();
  const bizId = business?.id || 'biz-crosstech';

  // Custom Templates persisted in localStorage
  const [customTemplates, setCustomTemplates] = useState<Record<string, InhouseTemplate>>({});
  const [selectedCategory, setSelectedCategory] = useState<CategoryFilter>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('executiveDark');

  // Create / Edit / Save-As Template Modal
  const [templateModalOpen, setTemplateModalOpen] = useState(false);
  const [templateModalMode, setTemplateModalMode] = useState<'create' | 'save_as' | 'edit'>('create');
  const [templateModalInitial, setTemplateModalInitial] = useState<
    (Partial<InhouseTemplate> & { initialHtml?: string }) | undefined
  >(undefined);

  // Author Profile Variables ({{avatar}}, {{name}}, {{handle}})
  const [authorProfile, setAuthorProfile] = useState<TemplateAuthorProfile>(DEFAULT_AUTHOR_PROFILE);
  const [showAuthorHeader, setShowAuthorHeader] = useState<boolean>(false);
  const [isAuthorPanelOpen, setIsAuthorPanelOpen] = useState(false);
  const rawHtmlTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  // Active Template Customization State
  const initialTemplate = INHOUSE_TEMPLATES.executiveDark;
  const [templateAccentColor, setTemplateAccentColor] = useState<string>(
    initialTemplate.accentColors[0]
  );
  const [templateSlides, setTemplateSlides] = useState<InhouseTemplateSlide[]>(
    initialTemplate.slides.map((s) => ({ ...s }))
  );
  const [activeSlideIdx, setActiveSlideIdx] = useState<number>(0);
  const [isRawHtmlMode, setIsRawHtmlMode] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<'preview' | 'compiled'>('preview');
  const [previewCompileKey, setPreviewCompileKey] = useState<number>(0);

  // Canvas Dimensions & Design Lock
  const [canvasPreset, setCanvasPreset] = useState<CanvasAspectKey>('4:5');
  const [canvasWidth, setCanvasWidth] = useState<number>(360);
  const [canvasHeight, setCanvasHeight] = useState<number>(450);
  const [isDesignLocked, setIsDesignLocked] = useState<boolean>(true);

  // Version History (Undo support)
  const [versionHistory, setVersionHistory] = useState<TemplateVersionSnapshot[]>([]);
  const [isHistoryOpen, setIsHistoryOpen] = useState<boolean>(false);

  // Compilation & Rasterization State
  const [compiledImages, setCompiledImages] = useState<string[]>([]);
  const [activeCompiledIdx, setActiveCompiledIdx] = useState<number>(0);
  const [isCompiling, setIsCompiling] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // AI Content Objective State
  const [aiPrompt, setAiPrompt] = useState<string>(
    'Business fundamentals: sales, pricing, positioning, cash flow, leverage, systems.\nMoney: earning, saving, investing early, income vs. wealth.\nDecisions and mindset: discipline, patience, resilience, harsh truths.'
  );
  const [aiTone, setAiTone] = useState<TonePreset>('business');
  const [aiLength, setAiLength] = useState<LengthPreset>('standard');
  const [selectedPlatforms, setSelectedPlatforms] = useState<SocialPlatform[]>([
    'instagram',
    'linkedin',
  ]);
  const [isGeneratingAi, setIsGeneratingAi] = useState<boolean>(false);
  const [aiEngineStatus, setAiEngineStatus] = useState<string | null>(null);

  // Rewrite Slide with AI Options Panel & Style Variations Picker
  const [isRewritePanelOpen, setIsRewritePanelOpen] = useState<boolean>(false);
  const [rewriteAction, setRewriteAction] = useState<RewriteAction>('text_only');
  const [rewriteTone, setRewriteTone] = useState<TonePreset>('business');
  const [rewriteLength, setRewriteLength] = useState<LengthPreset>('standard');
  const [rewriteInstruction, setRewriteInstruction] = useState<string>('');
  const [styleVariations, setStyleVariations] = useState<StyleVariation[]>([]);
  const [applyStyleToAllSlides, setApplyStyleToAllSlides] = useState<boolean>(true);

  // Publishing / Scheduling Modal State
  const [isPublishModalOpen, setIsPublishModalOpen] = useState(false);
  const [isInstagramModalOpen, setIsInstagramModalOpen] = useState(false);
  const [publishCaption, setPublishCaption] = useState('');
  const [publishPlatforms, setPublishPlatforms] = useState<SocialPlatform[]>([
    'instagram',
    'linkedin',
  ]);
  const [publishDate, setPublishDate] = useState('');
  useEffect(() => {
    const dt = new Date(Date.now() + 60 * 60 * 1000);
    const localIso = new Date(dt.getTime() - dt.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 16);
    setPublishDate(localIso);
  }, []);
  const [isScheduling, setIsScheduling] = useState(false);
  const [publishSuccessMsg, setPublishSuccessMsg] = useState<string | null>(null);
  const [publishErrorMsg, setPublishErrorMsg] = useState<string | null>(null);
  const [publishLogs, setPublishLogs] = useState<string[]>([]);
  const activeDispatchPostIdRef = useRef<string | null>(null);
  const dispatchAckTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [extensionDownloadOpen, setExtensionDownloadOpen] = useState(false);
  const [extensionHealth, setExtensionHealth] = useState<ExtensionHealthResult | null>(null);
  const [pendingPublishImmediate, setPendingPublishImmediate] = useState<boolean | null>(null);

  // AI Caption Refinement State
  const [isRefiningCaption, setIsRefiningCaption] = useState(false);
  const [previousPublishCaption, setPreviousPublishCaption] = useState<string | null>(null);
  const [captionAgentBadge, setCaptionAgentBadge] = useState<string | null>(null);

  const showToast = useCallback((msg: string, duration = 3500) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), duration);
  }, []);

  // Load persisted custom templates & author profile from localStorage then sync with Supabase
  useEffect(() => {
    if (typeof window === 'undefined') return;
    let hasLocalAuthor = false;
    try {
      const savedCustom = localStorage.getItem(`synergy_custom_templates_${bizId}`);
      if (savedCustom) {
        const parsed = JSON.parse(savedCustom);
        if (parsed && typeof parsed === 'object') {
          setCustomTemplates(parsed);
        }
      }
    } catch {}

    try {
      const savedAuthor = localStorage.getItem(`synergy_author_profile_${bizId}`);
      if (savedAuthor) {
        hasLocalAuthor = true;
        setAuthorProfile({ ...DEFAULT_AUTHOR_PROFILE, ...JSON.parse(savedAuthor) });
      } else {
        // Initialize defaults from Brand Kit if available
        const savedBrand = localStorage.getItem(`synergy_brandkit_${bizId}`);
        if (savedBrand) {
          const bk = JSON.parse(savedBrand);
          const brandName = bk.brandName || business?.name || 'CrossTech';
          setAuthorProfile({
            avatar: bk.iconUrl || bk.logoUrl || '',
            name: brandName,
            handle: `@${brandName.toLowerCase().replace(/[^a-z0-9]/g, '') || 'brand'}`,
          });
        }
      }
    } catch {}

    let cancelled = false;
    fetch(`/api/workspace/settings?businessId=${encodeURIComponent(bizId)}`, {
      cache: 'no-store',
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data?.success) return;
        if (
          data.customTemplates &&
          typeof data.customTemplates === 'object' &&
          Object.keys(data.customTemplates).length > 0
        ) {
          setCustomTemplates(data.customTemplates);
          localStorage.setItem(
            `synergy_custom_templates_${bizId}`,
            JSON.stringify(data.customTemplates)
          );
        }
        if (data.brandKit) {
          localStorage.setItem(`synergy_brandkit_${bizId}`, JSON.stringify(data.brandKit));
        }
        if (data.globalAiKeys) {
          localStorage.setItem('synergy_global_ai_keys', JSON.stringify(data.globalAiKeys));
        }
        if (Array.isArray(data.personas) && data.personas.length > 0) {
          localStorage.setItem(`synergy_personas_${bizId}`, JSON.stringify(data.personas));
        }
        if (data.authorProfile && Object.keys(data.authorProfile).length > 0) {
          setAuthorProfile({ ...DEFAULT_AUTHOR_PROFILE, ...data.authorProfile });
          localStorage.setItem(
            `synergy_author_profile_${bizId}`,
            JSON.stringify(data.authorProfile)
          );
        } else if (!hasLocalAuthor && data.brandKit) {
          const brandName = data.brandKit.brandName || business?.name || 'CrossTech';
          setAuthorProfile({
            avatar: data.brandKit.iconUrl || data.brandKit.logoUrl || '',
            name: brandName,
            handle: `@${brandName.toLowerCase().replace(/[^a-z0-9]/g, '') || 'brand'}`,
          });
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [bizId, business?.name]);

  const persistAuthorProfile = (next: TemplateAuthorProfile) => {
    setAuthorProfile(next);
    if (typeof window !== 'undefined') {
      localStorage.setItem(`synergy_author_profile_${bizId}`, JSON.stringify(next));
    }
    fetch('/api/workspace/settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ businessId: bizId, authorProfile: next }),
    }).catch(() => {});
  };

  const persistCustomTemplates = (nextMap: Record<string, InhouseTemplate>) => {
    setCustomTemplates(nextMap);
    if (typeof window !== 'undefined') {
      localStorage.setItem(`synergy_custom_templates_${bizId}`, JSON.stringify(nextMap));
    }
    fetch('/api/workspace/settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ businessId: bizId, customTemplates: nextMap }),
    }).catch(() => {});
  };

  const allTemplatesMap: Record<string, InhouseTemplate> = {
    ...customTemplates,
    ...INHOUSE_TEMPLATES,
  };
  const currentTemplate = allTemplatesMap[selectedTemplateId] || INHOUSE_TEMPLATES.executiveDark;
  const currentSlide = templateSlides[activeSlideIdx] || templateSlides[0];

  // Helper: get the active placeholder HTML+CSS for a slide (never hardcoded copy!)
  const getPlaceholderCodeForSlide = useCallback(
    (slide: InhouseTemplateSlide): string => {
      if (slide.customHtml && slide.customHtml.trim()) {
        return slide.customHtml;
      }
      if (currentTemplate.htmlTemplate && currentTemplate.htmlTemplate.trim()) {
        return currentTemplate.htmlTemplate;
      }
      return buildPlaceholderTemplateHtml(
        currentTemplate.themeStyle,
        templateAccentColor,
        canvasWidth,
        canvasHeight,
        showAuthorHeader
      );
    },
    [currentTemplate, templateAccentColor, canvasWidth, canvasHeight, showAuthorHeader]
  );

  // Helper: render final HTML for a slide with all {{variables}} substituted
  const renderCompiledSlideHtml = useCallback(
    (slide: InhouseTemplateSlide): string => {
      const raw = getPlaceholderCodeForSlide(slide);
      const dims = extractSlideDimensions(raw);
      return generateTemplateSlideHtml(slide, currentTemplate.themeStyle, templateAccentColor, {
        templateHtml: raw,
        authorProfile,
        width: dims.width || canvasWidth,
        height: dims.height || canvasHeight,
        includeAuthorHeader: showAuthorHeader,
      });
    },
    [getPlaceholderCodeForSlide, canvasWidth, canvasHeight, currentTemplate, templateAccentColor, authorProfile, showAuthorHeader]
  );

  // Helper: push snapshot to Version History
  const pushVersionSnapshot = useCallback(
    (label: string) => {
      const snap: TemplateVersionSnapshot = {
        id: `ver-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
        label,
        slides: templateSlides.map((s) => ({ ...s })),
        templateHtml: currentTemplate.htmlTemplate,
        accentColor: templateAccentColor,
        canvasPreset,
        canvasWidth,
        canvasHeight,
      };
      setVersionHistory((prev) => [snap, ...prev].slice(0, 20));
    },
    [templateSlides, currentTemplate.htmlTemplate, templateAccentColor, canvasPreset, canvasWidth, canvasHeight]
  );

  const handleRestoreSnapshot = (snap: TemplateVersionSnapshot) => {
    setTemplateSlides(snap.slides.map((s) => ({ ...s })));
    setTemplateAccentColor(snap.accentColor);
    setCanvasPreset(snap.canvasPreset);
    setCanvasWidth(snap.canvasWidth);
    setCanvasHeight(snap.canvasHeight);
    setCompiledImages([]);
    setStyleVariations([]);
    setIsHistoryOpen(false);
    showToast(`↩️ Restored snapshot: "${snap.label}" (${snap.timestamp})`);
  };

  // Helper: Read AI credentials & Brand Kit from localStorage
  const readLocalAiPayload = useCallback(() => {
    if (typeof window === 'undefined') return { brandKit: {}, aiConfig: {} };
    let brandKit: any = { brandName: business?.name || 'CrossTech' };
    let aiConfig: any = {};

    try {
      const savedBrand = localStorage.getItem(`synergy_brandkit_${bizId}`);
      if (savedBrand) brandKit = JSON.parse(savedBrand);
    } catch {}

    try {
      const savedGlobal = localStorage.getItem('synergy_global_ai_keys');
      const globalKeys = savedGlobal ? JSON.parse(savedGlobal) : {};
      const savedPersonas = localStorage.getItem(`synergy_personas_${bizId}`);
      const personas = savedPersonas ? JSON.parse(savedPersonas) : [];
      const writer = Array.isArray(personas)
        ? personas.find((p: any) => p.role === 'content_writer')
        : null;

      aiConfig = {
        provider: writer?.provider || 'gemini',
        model: writer?.model,
        apiKey: writer?.apiKey || '',
        systemInstructions: writer?.systemInstructions || '',
        globalKeys,
      };
    } catch {}

    return { brandKit, aiConfig };
  }, [bizId, business?.name]);

  // Filter templates list based on category & search
  const filteredTemplates = Object.values(allTemplatesMap).filter((tpl) => {
    const matchesCategory = selectedCategory === 'All' || tpl.category === selectedCategory;
    const matchesQuery =
      searchQuery.trim() === '' ||
      tpl.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      tpl.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      tpl.badge.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesQuery;
  });

  // Switch Active Template (loads saved HTML/CSS & dimensions if custom)
  const handleSelectTemplate = (tplId: string) => {
    const tpl = allTemplatesMap[tplId];
    if (!tpl) return;
    setSelectedTemplateId(tplId);
    setTemplateAccentColor(tpl.accentColors[0]);
    setTemplateSlides(
      tpl.slides.map((s) => ({
        ...s,
        customHtml: s.customHtml || tpl.htmlTemplate,
      }))
    );
    const preset = tpl.canvasPreset || '4:5';
    const w = tpl.canvasWidth || (preset !== 'custom' ? CANVAS_PRESETS[preset].width : 360);
    const h = tpl.canvasHeight || (preset !== 'custom' ? CANVAS_PRESETS[preset].height : 450);
    setCanvasPreset(preset);
    setCanvasWidth(w);
    setCanvasHeight(h);
    setShowAuthorHeader(tpl.showAuthorHeader ?? false);
    setActiveSlideIdx(0);
    setCompiledImages([]);
    setStyleVariations([]);
    setActiveTab('preview');
    setIsRawHtmlMode(false);
    showToast(`Loaded template: ${tpl.name}`);

    const editorElem = document.getElementById('template-editor-section');
    if (editorElem) {
      editorElem.scrollIntoView({ behavior: 'smooth' });
    }
  };

  // Save / Update Custom Template from Modal
  const handleSaveCustomTemplate = (saved: InhouseTemplate) => {
    const nextMap = { ...customTemplates, [saved.id]: saved };
    persistCustomTemplates(nextMap);
    setSelectedTemplateId(saved.id);
    setTemplateAccentColor(saved.accentColors[0]);
    setTemplateSlides(saved.slides.map((s) => ({ ...s, customHtml: saved.htmlTemplate })));
    const preset = saved.canvasPreset || '4:5';
    setCanvasPreset(preset);
    setCanvasWidth(saved.canvasWidth || 360);
    setCanvasHeight(saved.canvasHeight || 450);
    setShowAuthorHeader(saved.showAuthorHeader ?? true);
    setActiveSlideIdx(0);
    setCompiledImages([]);
    setStyleVariations([]);
    showToast(`✅ Saved custom template "${saved.name}"!`);
  };

  // Quick "Save as My Template" from current editor state
  const handleOpenSaveAsModal = () => {
    const currentRaw = applyCanvasDimensionsToHtml(
      getPlaceholderCodeForSlide(currentSlide),
      canvasWidth,
      canvasHeight
    );
    setTemplateModalMode('save_as');
    setTemplateModalInitial({
      ...currentTemplate,
      accentColors: [templateAccentColor, ...currentTemplate.accentColors.filter((c) => c !== templateAccentColor)],
      canvasPreset,
      canvasWidth,
      canvasHeight,
      showAuthorHeader,
      slides: templateSlides.map((s) => ({ ...s, customHtml: currentRaw })),
      initialHtml: currentRaw,
    });
    setTemplateModalOpen(true);
  };

  // Update existing custom template in place
  const handleUpdateCurrentCustomTemplate = () => {
    if (!currentTemplate.isCustom) return;
    const currentRaw = applyCanvasDimensionsToHtml(
      getPlaceholderCodeForSlide(currentSlide),
      canvasWidth,
      canvasHeight
    );
    const updated: InhouseTemplate = {
      ...currentTemplate,
      accentColors: [templateAccentColor, ...currentTemplate.accentColors.filter((c) => c !== templateAccentColor)],
      canvasPreset,
      canvasWidth,
      canvasHeight,
      htmlTemplate: currentRaw,
      slides: templateSlides.map((s) => ({ ...s, customHtml: s.customHtml || currentRaw })),
      updatedAt: new Date().toISOString(),
    };
    persistCustomTemplates({ ...customTemplates, [updated.id]: updated });
    showToast(`💾 Updated saved template "${updated.name}"!`);
  };

  const handleDeleteCustomTemplate = (tplId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const tpl = customTemplates[tplId];
    if (!tpl) return;
    const next = { ...customTemplates };
    delete next[tplId];
    persistCustomTemplates(next);
    if (selectedTemplateId === tplId) {
      handleSelectTemplate('executiveDark');
    }
    showToast(`Deleted custom template "${tpl.name}".`);
  };

  // Change Canvas Size in Editor
  const handleChangeCanvasPreset = (key: CanvasAspectKey) => {
    pushVersionSnapshot(`Before Canvas Resize (${key})`);
    setCanvasPreset(key);
    if (key !== 'custom') {
      const p = CANVAS_PRESETS[key];
      setCanvasWidth(p.width);
      setCanvasHeight(p.height);
      setTemplateSlides((prev) =>
        prev.map((s) =>
          s.customHtml ? { ...s, customHtml: applyCanvasDimensionsToHtml(s.customHtml, p.width, p.height) } : s
        )
      );
      setCompiledImages([]);
      showToast(`Canvas resized to ${p.shortLabel} (${p.width}×${p.height})`);
    }
  };

  // Update Slide Field
  const handleUpdateField = (field: keyof InhouseTemplateSlide, value: string) => {
    setTemplateSlides((prev) =>
      prev.map((s, idx) => (idx === activeSlideIdx ? { ...s, [field]: value } : s))
    );
    if (compiledImages.length > 0) {
      setCompiledImages([]);
    }
  };

  // Reset Raw HTML back to Template Placeholder Structure (NEVER hardcoded copy!)
  const handleResetToPlaceholderStructure = () => {
    pushVersionSnapshot('Before Reset HTML Structure');
    const placeholderHtml = currentTemplate.isCustom && currentTemplate.htmlTemplate
      ? applyCanvasDimensionsToHtml(currentTemplate.htmlTemplate, canvasWidth, canvasHeight)
      : buildPlaceholderTemplateHtml(
          currentTemplate.themeStyle,
          templateAccentColor,
          canvasWidth,
          canvasHeight,
          showAuthorHeader
        );

    handleUpdateField('customHtml', placeholderHtml);
    showToast('Reset slide HTML to clean {{placeholder}} template structure.');
  };

  // Apply active slide's HTML/CSS template to all slides
  const handleApplyHtmlToAllSlides = () => {
    pushVersionSnapshot('Before Apply HTML to All Slides');
    const activeRaw = getPlaceholderCodeForSlide(currentSlide);
    setTemplateSlides((prev) => prev.map((s) => ({ ...s, customHtml: activeRaw })));
    setCompiledImages([]);
    showToast('Applied this HTML & CSS structure to all slides.');
  };

  // Add Slide (inherits active slide's customHtml/template structure!)
  const handleAddSlide = () => {
    if (templateSlides.length >= 10) return;
    const nextNum = templateSlides.length + 1;
    const pad = (n: number) => String(n).padStart(2, '0');
    const templateCode = getPlaceholderCodeForSlide(currentSlide);
    const newSlide: InhouseTemplateSlide = {
      id: `slide-${Date.now()}`,
      title: `Slide ${nextNum}`,
      tag: 'Key Insight',
      stat: '',
      headline: 'Actionable Framework or Insight',
      body: 'Document the specific implementation methodology or outcome here.',
      footerText: authorProfile.name || 'Synergy Framework',
      footerBadge: `${pad(nextNum)} / ${pad(nextNum)}`,
      customHtml: templateCode,
    };
    setTemplateSlides([...templateSlides, newSlide]);
    setActiveSlideIdx(templateSlides.length);
    setCompiledImages([]);
    showToast(`Added Slide ${nextNum}!`);
  };

  // Duplicate Slide
  const handleDuplicateSlide = (idx: number) => {
    const source = templateSlides[idx];
    if (!source) return;
    const newSlide: InhouseTemplateSlide = {
      ...source,
      id: `slide-${Date.now()}`,
      title: `${source.title || `Slide ${idx + 1}`} (Copy)`,
      footerBadge: `0${idx + 2} / 0${templateSlides.length + 1}`,
    };
    const updated = [...templateSlides];
    updated.splice(idx + 1, 0, newSlide);
    setTemplateSlides(updated);
    setActiveSlideIdx(idx + 1);
    setCompiledImages([]);
    showToast(`Duplicated Slide ${idx + 1}!`);
  };

  // Delete Slide
  const handleDeleteSlide = (idx: number) => {
    if (templateSlides.length <= 1) return;
    const filtered = templateSlides.filter((_, i) => i !== idx);
    setTemplateSlides(filtered);
    setActiveSlideIdx(Math.max(0, idx - 1));
    setCompiledImages([]);
    showToast('Slide deleted.');
  };

  const togglePlatform = (p: SocialPlatform) => {
    setSelectedPlatforms((prev) =>
      prev.includes(p) ? prev.filter((item) => item !== p) : [...prev, p]
    );
  };

  // --------------------------------------------------------------------------
  // GENERATE / REGENERATE ALL SLIDES WITH REAL AI
  // Strictly updates ONLY variable values — NEVER replaces saved HTML/CSS!
  // --------------------------------------------------------------------------
  const handleGenerateAiContent = async () => {
    const trimmed = aiPrompt.trim();
    if (!trimmed) return;

    pushVersionSnapshot('Before AI Carousel Generation');
    setIsGeneratingAi(true);
    setTopbarLoading(true);
    setStyleVariations([]);

    try {
      const { brandKit, aiConfig } = readLocalAiPayload();
      const res = await fetch('/api/ai/carousel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'generate_carousel',
          prompt: trimmed,
          slideCount: templateSlides.length || 3,
          platforms: selectedPlatforms,
          brandKit,
          tone: aiTone,
          length: aiLength,
          aiConfig,
        }),
      });

      const data = await res.json();
      if (data.success && Array.isArray(data.slides) && data.slides.length > 0) {
        // CRITICAL: Map ONLY variable fields onto existing slides; preserve customHtml & design 100%!
        const mergedSlides: InhouseTemplateSlide[] = data.slides.map(
          (gen: any, idx: number) => {
            const existing = templateSlides[idx];
            const preservedHtml = existing
              ? existing.customHtml
              : templateSlides[0]?.customHtml || currentTemplate.htmlTemplate || undefined;
            return {
              id: existing?.id || `slide-${Date.now()}-${idx}`,
              title: gen.title || `Slide ${idx + 1}`,
              tag: gen.tag ?? '',
              stat: gen.stat ?? '',
              headline: gen.headline ?? '',
              body: gen.body ?? '',
              footerText: gen.footerText ?? '',
              footerBadge: gen.footerBadge ?? `0${idx + 1} / 0${data.slides.length}`,
              customHtml: preservedHtml,
            };
          }
        );

        setTemplateSlides(mergedSlides);
        setActiveSlideIdx(0);
        setCompiledImages([]);
        setAiEngineStatus(data.provider || 'AI Engine');
        showToast(
          `✨ Generated ${mergedSlides.length} slides via ${data.provider || 'AI'}! Saved HTML & CSS preserved.`
        );
      } else {
        throw new Error(data.error || 'AI generation failed');
      }
    } catch (err: any) {
      console.error('AI generation error:', err);
      // Structured fallback preserving customHtml
      const fallback = generateFullCarouselCopyFromAi(
        trimmed,
        selectedTemplateId,
        templateSlides.length || 3,
        templateSlides
      );
      setTemplateSlides(fallback);
      setCompiledImages([]);
      showToast('Updated slide variables from your objective (saved HTML preserved).');
    } finally {
      setIsGeneratingAi(false);
      setTopbarLoading(false);
    }
  };

  // --------------------------------------------------------------------------
  // REWRITE / RESTYLE CURRENT SLIDE WITH AI
  // Respects Lock Design toggle, Tone presets, Length, & generates 3 CSS variations
  // --------------------------------------------------------------------------
  const handleExecuteRewriteSlide = async () => {
    const trimmed = aiPrompt.trim() || currentSlide.headline;
    const effectiveAction: RewriteAction = isDesignLocked ? 'text_only' : rewriteAction;

    pushVersionSnapshot(
      effectiveAction === 'restyle_only'
        ? `Before Restyle (Slide ${activeSlideIdx + 1})`
        : `Before AI Rewrite (Slide ${activeSlideIdx + 1})`
    );

    setIsGeneratingAi(true);
    setTopbarLoading(true);
    setStyleVariations([]);

    try {
      const { brandKit, aiConfig } = readLocalAiPayload();
      const activeRawHtml = applyCanvasDimensionsToHtml(
        getPlaceholderCodeForSlide(currentSlide),
        canvasWidth,
        canvasHeight
      );

      const res = await fetch('/api/ai/carousel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'rewrite_slide',
          prompt: trimmed,
          slideIndex: activeSlideIdx,
          totalSlides: templateSlides.length,
          currentSlide,
          rewriteAction: effectiveAction,
          tone: rewriteTone,
          length: rewriteLength,
          instruction: rewriteInstruction,
          lockDesign: isDesignLocked,
          currentHtml: activeRawHtml,
          canvasWidth,
          canvasHeight,
          platforms: selectedPlatforms,
          brandKit,
          aiConfig,
        }),
      });

      const data = await res.json();
      if (data.success) {
        if (data.slide && (effectiveAction === 'text_only' || effectiveAction === 'both')) {
          setTemplateSlides((prev) =>
            prev.map((s, idx) =>
              idx === activeSlideIdx
                ? {
                    ...s,
                    title: data.slide.title || s.title,
                    tag: data.slide.tag ?? s.tag,
                    stat: data.slide.stat !== undefined ? data.slide.stat : s.stat,
                    headline: data.slide.headline || s.headline,
                    body: data.slide.body || s.body,
                    footerText: data.slide.footerText ?? s.footerText,
                    footerBadge: data.slide.footerBadge ?? s.footerBadge,
                  }
                : s
            )
          );
          setCompiledImages([]);
        }

        if (!isDesignLocked && Array.isArray(data.variations) && data.variations.length > 0) {
          setStyleVariations(data.variations);
          showToast(`✨ Generated ${data.variations.length} CSS style variations! Pick one below.`);
        } else {
          setIsRewritePanelOpen(false);
          showToast(
            isDesignLocked
              ? `✨ Slide ${activeSlideIdx + 1} copy rewritten (Design Locked — HTML/CSS untouched).`
              : `✨ Slide ${activeSlideIdx + 1} updated via ${data.provider || 'AI'}!`
          );
        }
        setAiEngineStatus(data.provider || 'AI Engine');
      }
    } catch (err) {
      console.error('Rewrite slide error:', err);
      showToast('Could not complete rewrite. Check your settings or try again.');
    } finally {
      setIsGeneratingAi(false);
      setTopbarLoading(false);
    }
  };

  // Apply chosen CSS variation WITHOUT altering HTML markup or {{placeholders}}
  const handleApplyStyleVariation = (variation: StyleVariation) => {
    if (isDesignLocked) {
      showToast('🔒 Design is locked. Unlock design to apply CSS restyles.');
      return;
    }

    pushVersionSnapshot(`Before Style "${variation.name}"`);

    const applyToSlide = (slide: InhouseTemplateSlide) => {
      const currentRaw = getPlaceholderCodeForSlide(slide);
      const { markup } = splitHtmlAndCss(currentRaw);
      const nextHtml = combineHtmlAndCss(variation.css, markup);
      return { ...slide, customHtml: nextHtml };
    };

    if (applyStyleToAllSlides) {
      setTemplateSlides((prev) => prev.map(applyToSlide));
    } else {
      setTemplateSlides((prev) =>
        prev.map((s, idx) => (idx === activeSlideIdx ? applyToSlide(s) : s))
      );
    }

    setCompiledImages([]);
    showToast(`🎨 Applied "${variation.name}" CSS (HTML & placeholders preserved).`);
  };

  // Rasterize All Slides into 2x Retina PNGs
  const handleCompileSlides = async () => {
    setIsCompiling(true);
    setTopbarLoading(true);

    try {
      const { toPng } = await import('html-to-image');
      const images: string[] = [];

      for (let i = 0; i < templateSlides.length; i++) {
        const slide = templateSlides[i];
        const html = renderCompiledSlideHtml(slide);
        const dims = extractSlideDimensions(html);

        let dataUrl = '';

        const slideContainer = document.getElementById(`dedicated-template-sandbox-${i}`);
        if (slideContainer) {
          try {
            const innerSlide =
              (slideContainer.querySelector('.carousel-slide') as HTMLElement) ||
              (Array.from(slideContainer.children).find(
                (c) => c.tagName.toLowerCase() !== 'style'
              ) as HTMLElement) ||
              slideContainer;

            const rect = innerSlide.getBoundingClientRect();
            const measuredWidth = rect.width >= 100 ? Math.round(rect.width) : dims.width;
            const measuredHeight = rect.height >= 100 ? Math.round(rect.height) : dims.height;

            slideContainer.style.width = `${measuredWidth}px`;
            slideContainer.style.height = `${measuredHeight}px`;
            slideContainer.style.overflow = 'hidden';

            const res = await toPng(slideContainer, {
              width: measuredWidth,
              height: measuredHeight,
              pixelRatio: 2,
              skipFonts: true,
              cacheBust: false,
            });

            if (isValidPngDataUrl(res)) {
              dataUrl = res;
            }
          } catch (domErr) {
            console.warn(`DOM rasterization failed for slide ${i + 1}, using iframe fallback:`, domErr);
          }
        }

        if (!isValidPngDataUrl(dataUrl)) {
          dataUrl = await renderSlideViaIframe(html, dims.width, dims.height);
        }

        if (isValidPngDataUrl(dataUrl)) {
          images.push(dataUrl);
        } else {
          throw new Error(`Slide ${i + 1} produced invalid image data.`);
        }
      }

      setCompiledImages(images);
      setActiveCompiledIdx(0);
      setActiveTab('compiled');
      const firstDims = extractSlideDimensions(renderCompiledSlideHtml(templateSlides[0]));
      showToast(`✅ Successfully compiled ${images.length} slides (${firstDims.width}×${firstDims.height} @2x)!`);
      return images;
    } catch (err: any) {
      console.error('Template compilation failed:', err);
      alert(`Compilation failed: ${err.message || 'Unknown error'}`);
    } finally {
      setIsCompiling(false);
      setTopbarLoading(false);
    }
  };

  // Manual Recompile handler for Live Preview & Compiled Images
  const handleManualRecompile = useCallback(async () => {
    const raw = getPlaceholderCodeForSlide(currentSlide);
    const dims = extractSlideDimensions(raw);
    if (dims.width !== canvasWidth || dims.height !== canvasHeight) {
      setCanvasWidth(dims.width);
      setCanvasHeight(dims.height);
    }
    setPreviewCompileKey((k) => k + 1);
    if (activeTab === 'compiled') {
      await handleCompileSlides();
    } else {
      showToast(`🔄 Recompiled preview (${dims.width}×${dims.height}px)!`);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [getPlaceholderCodeForSlide, currentSlide, canvasWidth, canvasHeight, activeTab]);

  // Open Publishing Modal
  const handleOpenPublishModal = async () => {
    if (compiledImages.length === 0) {
      await handleCompileSlides();
    }
    const firstSlide = templateSlides[0];
    const defaultCaption = `🚀 ${firstSlide?.headline || currentTemplate.name}\n\n${firstSlide?.body || currentTemplate.description}\n\nSwipe through for the complete breakdown! #MarketingOps #Synergy #Growth`;
    setPublishCaption(defaultCaption);
    setIsPublishModalOpen(true);
  };

  const handleDownloadSlide = (idx: number) => {
    const imgUrl = compiledImages[idx];
    if (!imgUrl) return;
    const a = document.createElement('a');
    a.href = imgUrl;
    a.download = `${selectedTemplateId}-slide-${idx + 1}.png`;
    a.click();
  };

  const handleDownloadAllSlides = () => {
    compiledImages.forEach((imgUrl, i) => {
      setTimeout(() => {
        const a = document.createElement('a');
        a.href = imgUrl;
        a.download = `${selectedTemplateId}-slide-${i + 1}.png`;
        a.click();
      }, i * 250);
    });
  };

  const handleRefinePublishCaption = async (style: string = 'smart') => {
    setIsRefiningCaption(true);
    setPreviousPublishCaption(publishCaption);

    try {
      const res = await fetch('/api/ai/refine-caption', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          caption: publishCaption,
          style,
          brandName: business?.name || 'Synergy',
        }),
      });
      const data = await res.json();
      if (data.success && data.refinedCaption) {
        setPublishCaption(data.refinedCaption);
        setCaptionAgentBadge(data.agent || 'Content Writer');
      }
    } catch {} finally {
      setIsRefiningCaption(false);
    }
  };

  // Check live extension health whenever Publish Modal opens
  useEffect(() => {
    if (!isPublishModalOpen) return;
    checkExtensionHealth(1200).then((res) => setExtensionHealth(res));
  }, [isPublishModalOpen]);

  // Listen for live progress & final result from Chrome Extension when publishing via Publish Modal
  useEffect(() => {
    const handleExtMsg = (event: MessageEvent) => {
      if (!event.data || event.data.source !== 'SYNERGY_EXTENSION') return;
      const { type, message, success, error, postId } = event.data;
      const activeId = activeDispatchPostIdRef.current;
      if (!activeId) return;

      if (type === 'DISPATCH_ACK') {
        if (postId && postId !== activeId) return;
        if (dispatchAckTimerRef.current) {
          clearTimeout(dispatchAckTimerRef.current);
          dispatchAckTimerRef.current = null;
        }
        setPublishLogs((prev) => [
          ...prev.slice(-12),
          '🔌 Extension Service Worker accepted job. Opening Instagram popup...',
        ]);
      }

      if (type === 'PROGRESS_UPDATE' && message) {
        if (dispatchAckTimerRef.current) {
          clearTimeout(dispatchAckTimerRef.current);
          dispatchAckTimerRef.current = null;
        }
        setPublishLogs((prev) => [...prev.slice(-12), message]);
      }

      if (type === 'POST_RESULT') {
        if (postId && postId !== activeId) return;
        if (dispatchAckTimerRef.current) {
          clearTimeout(dispatchAckTimerRef.current);
          dispatchAckTimerRef.current = null;
        }
        setIsScheduling(false);
        setTopbarLoading(false);
        activeDispatchPostIdRef.current = null;

        const nextStatus = success ? 'published' : 'failed';
        if (typeof window !== 'undefined') {
          try {
            const key = `synergy_scheduled_posts_${bizId}`;
            const list = JSON.parse(localStorage.getItem(key) || '[]');
            const updated = Array.isArray(list)
              ? list.map((p: any) =>
                  p.id === activeId
                    ? {
                        ...p,
                        status: nextStatus,
                        error: success ? undefined : error,
                        publishedAt: success ? new Date().toISOString() : undefined,
                      }
                    : p
                )
              : [];
            localStorage.setItem(key, JSON.stringify(updated));
          } catch {}
        }

        fetch('/api/instagram/schedule', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: activeId,
            status: nextStatus,
            error: success ? undefined : error,
          }),
        }).catch(() => {});

        if (success) {
          setPublishErrorMsg(null);
          setPublishLogs((prev) => [...prev, '🎉 Post published successfully to Instagram!']);
          setPublishSuccessMsg('🎉 Carousel published immediately to Instagram via Extension!');
          setTimeout(() => {
            setPublishSuccessMsg(null);
            setPublishLogs([]);
            setIsPublishModalOpen(false);
          }, 3000);
        } else {
          setPublishSuccessMsg(null);
          setPublishErrorMsg(error || 'Extension failed to publish to Instagram.');
        }
      }
    };

    window.addEventListener('message', handleExtMsg);
    return () => window.removeEventListener('message', handleExtMsg);
  }, [bizId, setTopbarLoading]);

  const handlePostOrSchedule = async (immediate: boolean = false) => {
    setIsScheduling(true);
    setTopbarLoading(true);
    setPublishSuccessMsg(null);
    setPublishErrorMsg(null);
    setPublishLogs([]);

    try {
      let slidesToPublish = compiledImages;
      if (slidesToPublish.length === 0) {
        setPublishLogs(['⚙️ Compiling carousel slides to 2x Retina PNGs...']);
        const compiled = await handleCompileSlides();
        if (Array.isArray(compiled) && compiled.length > 0) {
          slidesToPublish = compiled;
        }
      }

      if (!slidesToPublish || slidesToPublish.length === 0) {
        throw new Error('No compiled slide images found. Please compile slides first.');
      }

      const postId = `post-${Date.now()}`;
      const postTitle = `Template: ${currentTemplate.name} Carousel`;
      const scheduledDateObj = immediate ? new Date() : new Date(publishDate);
      if (!immediate && isNaN(scheduledDateObj.getTime())) {
        throw new Error('Please choose a valid schedule date and time.');
      }
      const scheduledIso = scheduledDateObj.toISOString();

      const targetsInstagram = publishPlatforms.includes('instagram');

      // Live handshake verification: ensure the correct up-to-date Chrome Extension is installed & responsive
      let extHealth: ExtensionHealthResult = {
        installed: false,
        upToDate: false,
        version: null,
        hasInstagramSession: false,
        reason: 'not_installed',
      };
      if (targetsInstagram) {
        setPublishLogs(['🔍 Verifying Synergy Social Assistant Chrome Extension...']);
        extHealth = await checkExtensionHealth(1400);
        setExtensionHealth(extHealth);

        if (!extHealth.installed || !extHealth.upToDate) {
          setIsScheduling(false);
          setTopbarLoading(false);
          setPendingPublishImmediate(immediate);
          setExtensionDownloadOpen(true);
          return;
        }
      }

      const hasExtension = extHealth.installed && extHealth.upToDate;

      const saveLocalEntry = (status: string, extra: Record<string, any> = {}) => {
        if (typeof window === 'undefined') return;
        const key = `synergy_scheduled_posts_${bizId}`;
        const existing = JSON.parse(localStorage.getItem(key) || '[]');
        const newPost = {
          id: postId,
          title: postTitle,
          caption: publishCaption,
          platforms: publishPlatforms,
          scheduledFor: scheduledIso,
          status,
          slideCount: slidesToPublish.length,
          previewUrl: slidesToPublish[0] || null,
          slides: slidesToPublish,
          createdAt: new Date().toISOString(),
          ...extra,
        };
        localStorage.setItem(
          key,
          JSON.stringify([newPost, ...existing.filter((p: any) => p.id !== postId)])
        );
      };

      // Sync with server storage & Supabase (tagged with runner & initial status so Playwright bridge won't hijack Extension jobs)
      fetch('/api/instagram/schedule', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: postId,
          businessId: bizId,
          title: postTitle,
          slides: slidesToPublish,
          caption: publishCaption,
          scheduledFor: scheduledIso,
          platforms: publishPlatforms,
          status: immediate ? 'publishing' : 'scheduled',
          runner: hasExtension ? 'extension' : 'playwright',
        }),
      }).catch(() => {});

      if (targetsInstagram) {
        // Only queue onto Playwright companion bridge when Extension is NOT active and post is scheduled
        if (!hasExtension && !immediate) {
          fetch('http://127.0.0.1:4545/schedule', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              id: postId,
              title: postTitle,
              slides: slidesToPublish,
              caption: publishCaption,
              scheduledFor: scheduledIso,
              platforms: publishPlatforms,
              runner: 'playwright',
            }),
          }).catch(() => {});
        }
      }

      // SCHEDULED MODE
      if (!immediate) {
        saveLocalEntry('scheduled');

        if (targetsInstagram && hasExtension) {
          window.postMessage(
            {
              source: 'SYNERGY_WEB_STUDIO',
              type: 'SCHEDULE_POST',
              payload: {
                id: postId,
                title: postTitle,
                slides: slidesToPublish,
                caption: publishCaption,
                scheduledFor: scheduledIso,
                stealthMode: true,
              },
            },
            '*'
          );
          setPublishLogs((prev) => [
            ...prev,
            '⏰ Registered scheduled alarm in Synergy Social Assistant Chrome Extension.',
          ]);
        }

        setIsScheduling(false);
        setTopbarLoading(false);
        setPublishSuccessMsg(
          `✅ Carousel scheduled for ${scheduledDateObj.toLocaleString()} across ${publishPlatforms.join(', ').toUpperCase()}!`
        );
        setTimeout(() => {
          setPublishSuccessMsg(null);
          setPublishLogs([]);
          setIsPublishModalOpen(false);
        }, 2500);
        return;
      }

      // IMMEDIATE MODE -> Dispatch via Chrome Extension (or Bridge/Playwright fallback)
      if (targetsInstagram) {
        if (hasExtension) {
          activeDispatchPostIdRef.current = postId;
          saveLocalEntry('publishing');
          setPublishLogs((prev) => [
            ...prev,
            `🚀 Dispatching ${slidesToPublish.length} slides to Synergy Social Assistant Extension (v${extHealth.version})...`,
          ]);

          if (dispatchAckTimerRef.current) clearTimeout(dispatchAckTimerRef.current);
          dispatchAckTimerRef.current = setTimeout(() => {
            if (activeDispatchPostIdRef.current !== postId) return;
            activeDispatchPostIdRef.current = null;
            setIsScheduling(false);
            setTopbarLoading(false);
            setPublishErrorMsg(
              'Extension did not acknowledge dispatch within 4.5s. Please reload Synergy Social Assistant in chrome://extensions and refresh this tab.'
            );
            setExtensionDownloadOpen(true);
          }, 4500);

          window.postMessage(
            {
              source: 'SYNERGY_WEB_STUDIO',
              type: 'PUBLISH_INSTAGRAM',
              payload: {
                id: postId,
                title: postTitle,
                slides: slidesToPublish,
                caption: publishCaption,
                stealthMode: true,
              },
            },
            '*'
          );
          return; // Handled asynchronously by POST_RESULT listener
        }

        // Extension not detected -> try Local Companion Bridge then Next.js Playwright API
        saveLocalEntry('publishing');
        setPublishLogs((prev) => [
          ...prev,
          '⚠️ Chrome Extension not detected on this tab. Trying local Playwright runner...',
        ]);

        let dispatched = false;
        let lastErr = '';

        for (const endpoint of ['http://127.0.0.1:4545/publish', '/api/instagram']) {
          try {
            const res = await fetch(endpoint, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                slides: slidesToPublish,
                caption: publishCaption,
                headless: false,
                stealthMode: true,
              }),
            });
            const data = await res.json();
            if (res.ok && data.success) {
              dispatched = true;
              break;
            }
            lastErr = data.error || `Runner failed (${res.status})`;
          } catch (e: any) {
            lastErr = e.message || 'Runner unreachable';
          }
        }

        if (!dispatched) {
          saveLocalEntry('failed', { error: lastErr });
          throw new Error(
            lastErr ||
              'Synergy Chrome Extension is not active on this tab. Please install/reload the extension and refresh the page.'
          );
        }

        saveLocalEntry('published', { publishedAt: new Date().toISOString() });
      } else {
        saveLocalEntry('published', { publishedAt: new Date().toISOString() });
      }

      setIsScheduling(false);
      setTopbarLoading(false);
      setPublishSuccessMsg(
        `🎉 Carousel dispatched immediately to ${publishPlatforms.join(', ').toUpperCase()}!`
      );
      setTimeout(() => {
        setPublishSuccessMsg(null);
        setPublishLogs([]);
        setIsPublishModalOpen(false);
      }, 2500);
    } catch (err: any) {
      setIsScheduling(false);
      setTopbarLoading(false);
      setPublishErrorMsg(err?.message || 'Failed to publish or schedule carousel.');
    }
  };

  const categories: CategoryFilter[] = [
    'All',
    'Custom',
    'Executive & B2B',
    'Thought Leadership',
    'Metrics & Growth',
    'Product Launch',
    'Educational SOP',
    'Quotes & Authority',
  ];

  // Active slide's compiled HTML for Live Preview & Raw HTML editing
  const activeCompiledPreviewHtml = renderCompiledSlideHtml(currentSlide);
  const activeRawPlaceholderHtml = getPlaceholderCodeForSlide(currentSlide);
  const liveCanvasDims = extractSlideDimensions(activeCompiledPreviewHtml);

  return (
    <div className="animate-page-enter space-y-6">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-neutral-900 text-white text-xs font-semibold px-4 py-3 rounded-xl shadow-2xl border border-slate-700 animate-slide-up flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Signature Hero Card */}
      <SignatureHeroCard
        tagBadge={`${business?.name || 'Business'} • Creative Production`}
        title="Carousel Templates Library & Visual Studio"
        description="Create reusable HTML/CSS templates with dynamic variables, lock your design so AI only updates copy, customize canvas dimensions per platform, and compile 2x Retina PNGs."
      />

      {/* ========================================================================
          SECTION 1: TEMPLATE CATALOG SHELF
          ======================================================================== */}
      <div className="space-y-4">
        {/* Search, Category Filter & Create New Template Bar */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
                  selectedCategory === cat
                    ? 'bg-neutral-900 text-white shadow-sm'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {cat}
                {cat === 'Custom' && Object.keys(customTemplates).length > 0 && (
                  <span className="ml-1.5 px-1.5 py-0.2 rounded-full bg-blue-500 text-white text-[10px]">
                    {Object.keys(customTemplates).length}
                  </span>
                )}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <div className="relative min-w-[200px] flex-1 lg:flex-initial">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search templates..."
                className="w-full h-9 pl-8 pr-3 bg-slate-50 border border-slate-200 rounded-lg text-xs text-neutral-900 outline-none focus:bg-white focus:border-blue-600 transition-all font-medium"
              />
            </div>

            <button
              type="button"
              onClick={() => {
                setTemplateModalMode('create');
                setTemplateModalInitial(undefined);
                setTemplateModalOpen(true);
              }}
              className="btn btn-primary text-xs flex items-center gap-1.5 h-9 px-3.5 whitespace-nowrap shadow-sm"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create New Template</span>
            </button>
          </div>
        </div>

        {/* Template Cards Shelf Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {/* Create New Template Card directly next to existing templates */}
          <button
            type="button"
            onClick={() => {
              setTemplateModalMode('create');
              setTemplateModalInitial(undefined);
              setTemplateModalOpen(true);
            }}
            className="p-4 rounded-2xl text-left border-2 border-dashed border-blue-300 bg-blue-50/40 hover:bg-blue-50/90 hover:border-blue-500 transition-all flex flex-col items-center justify-center text-center h-48 group space-y-2.5"
          >
            <div className="w-11 h-11 rounded-2xl bg-blue-600 text-white flex items-center justify-center shadow-md group-hover:scale-105 transition-transform">
              <Plus className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-heading font-extrabold text-sm text-neutral-900">
                Create New Template
              </h3>
              <p className="text-xs text-slate-500 mt-1 max-w-[200px]">
                Build &amp; save your own HTML/CSS design with <code className="font-mono">{'{{variables}}'}</code>.
              </p>
            </div>
          </button>

          {filteredTemplates.map((tpl) => {
            const isSelected = selectedTemplateId === tpl.id;
            return (
              <div
                key={tpl.id}
                role="button"
                tabIndex={0}
                onClick={() => handleSelectTemplate(tpl.id)}
                onKeyDown={(e) => e.key === 'Enter' && handleSelectTemplate(tpl.id)}
                className={`p-4 rounded-2xl text-left border transition-all relative overflow-hidden flex flex-col justify-between h-48 group cursor-pointer ${
                  isSelected
                    ? 'border-blue-600 bg-white ring-2 ring-blue-500/30 shadow-lg scale-[1.01]'
                    : 'border-slate-200 bg-white hover:border-slate-300 hover:shadow-md'
                }`}
              >
                <div
                  className="h-2 w-full rounded-full mb-3 transition-transform group-hover:scale-x-105"
                  style={{ background: tpl.accentColors[0] }}
                />

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full truncate ${
                          tpl.isCustom
                            ? 'bg-purple-100 text-purple-800 border border-purple-200'
                            : 'text-slate-500 bg-slate-100'
                        }`}
                      >
                        {tpl.isCustom ? `My Template • ${tpl.badge}` : tpl.badge}
                      </span>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {tpl.isCustom && (
                        <>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setTemplateModalMode('edit');
                              setTemplateModalInitial(tpl);
                              setTemplateModalOpen(true);
                            }}
                            className="p-1 rounded-md text-slate-400 hover:text-blue-600 hover:bg-blue-50"
                            title="Edit saved template HTML & CSS"
                          >
                            <Pencil className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => handleDeleteCustomTemplate(tpl.id, e)}
                            className="p-1 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50"
                            title="Delete custom template"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </>
                      )}
                      {isSelected && (
                        <span className="w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-sm">
                          <Check className="w-3 h-3 stroke-[3]" />
                        </span>
                      )}
                    </div>
                  </div>

                  <h3 className="font-heading font-extrabold text-sm text-neutral-900 line-clamp-1">
                    {tpl.name}
                  </h3>

                  <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                    {tpl.description}
                  </p>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-slate-100 text-xs font-mono">
                  <span className="text-slate-400">
                    {tpl.slides.length} Slides • {tpl.canvasPreset || '4:5'}
                  </span>
                  <span
                    className={`font-semibold flex items-center gap-1 ${
                      isSelected ? 'text-blue-600' : 'text-slate-600 group-hover:text-blue-600'
                    }`}
                  >
                    <span>{isSelected ? 'Active Template' : 'Use Template'}</span>
                    <ArrowRight className="w-3 h-3" />
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ========================================================================
          SECTION 2: LIVE VISUAL EDITOR & REAL-TIME SCALED PREVIEW
          ======================================================================== */}
      <div id="template-editor-section" className="pt-2 space-y-4">
        <div className="grid grid-cols-12 gap-6 items-start">
          {/* Left Column: AI Objective + Author Profile + Slide Editor */}
          <div className="col-span-12 lg:col-span-7 space-y-4">
            {/* AI Carousel Content Objective Card */}
            <div className="card p-5 space-y-3.5 bg-gradient-to-b from-white via-white to-slate-50/70 border border-slate-200/90 shadow-sm relative overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                <span className="text-xs font-bold uppercase tracking-wider text-neutral-800 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-purple-600" />
                  <span>Content Objective &amp; Prompt</span>
                </span>

                <div className="flex items-center gap-2">
                  {aiEngineStatus && (
                    <span className="text-[10px] font-semibold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">
                      {aiEngineStatus}
                    </span>
                  )}
                  <Link
                    href="/settings"
                    className="text-[10px] font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 px-2.5 py-0.5 rounded-full border border-emerald-200 flex items-center gap-1.5"
                    title="Configure LLM API keys or Brand Kit in Settings"
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    <span>Brand Kit Active</span>
                  </Link>
                </div>
              </div>

              <textarea
                rows={3}
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
                className="w-full p-3.5 bg-white border border-slate-300 rounded-xl text-xs font-medium text-neutral-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-500/20 outline-none transition-all resize-y shadow-sm placeholder:text-slate-400 leading-relaxed"
                placeholder="Paste your content objective, topics, or pillars (e.g. Slide 1: Business fundamentals, Slide 2: Money, Slide 3: Mindset)..."
              />

              {/* Tone & Length & Platform Controls */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex flex-wrap items-center gap-3">
                  {/* Target Platforms */}
                  <div>
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                      Platforms
                    </span>
                    <div className="flex items-center gap-1">
                      {(['instagram', 'linkedin', 'x'] as SocialPlatform[]).map((p) => {
                        const isSelected = selectedPlatforms.includes(p);
                        return (
                          <button
                            key={p}
                            type="button"
                            onClick={() => togglePlatform(p)}
                            className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition-all border ${
                              isSelected
                                ? 'bg-neutral-900 text-white border-neutral-900 shadow-sm'
                                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                            }`}
                          >
                            {p === 'x' ? 'X' : p.charAt(0).toUpperCase() + p.slice(1)}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Tone Preset */}
                  <div>
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                      Tone
                    </span>
                    <select
                      value={aiTone}
                      onChange={(e) => setAiTone(e.target.value as TonePreset)}
                      className="h-7 px-2 rounded-lg bg-white border border-slate-200 text-[11px] font-bold text-slate-700 outline-none focus:border-blue-600"
                    >
                      <option value="business">Business</option>
                      <option value="harsh_truth">Harsh Truth</option>
                      <option value="motivational">Motivational</option>
                      <option value="analytical">Analytical</option>
                    </select>
                  </div>

                  {/* Length Preset */}
                  <div>
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                      Length
                    </span>
                    <select
                      value={aiLength}
                      onChange={(e) => setAiLength(e.target.value as LengthPreset)}
                      className="h-7 px-2 rounded-lg bg-white border border-slate-200 text-[11px] font-bold text-slate-700 outline-none focus:border-blue-600"
                    >
                      <option value="shorter">Shorter</option>
                      <option value="standard">Standard</option>
                      <option value="longer">Longer</option>
                    </select>
                  </div>
                </div>

                {/* Generate / Regenerate Button */}
                <div className="flex items-center gap-2 self-end sm:self-center">
                  <button
                    type="button"
                    onClick={handleGenerateAiContent}
                    disabled={isGeneratingAi || !aiPrompt.trim()}
                    className="btn btn-primary text-xs flex items-center gap-2 py-2 px-4 shadow-md bg-gradient-to-r from-purple-600 via-indigo-600 to-blue-600 hover:from-purple-500 hover:to-blue-500 text-white font-bold disabled:opacity-50 transition-all"
                    title="Fills only slide variables ({{tag}}, {{headline}}, {{body}}, {{footer_left}}). Never overwrites your saved HTML/CSS."
                  >
                    <Sparkles className={`w-3.5 h-3.5 ${isGeneratingAi ? 'animate-spin' : ''}`} />
                    <span>{isGeneratingAi ? 'Generating...' : 'Generate / Regenerate Variables'}</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Author / Profile Identity Bar ({{avatar}}, {{name}}, {{handle}}) */}
            <div className="bg-white border border-slate-200 rounded-xl p-3 shadow-sm">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  {authorProfile.avatar ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={authorProfile.avatar}
                      alt={authorProfile.name}
                      className="w-8 h-8 rounded-full object-cover border border-slate-300"
                    />
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-400">
                      <UserCircle2 className="w-5 h-5" />
                    </div>
                  )}
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-extrabold text-neutral-900">
                        {authorProfile.name || 'Your Name'}
                      </span>
                      <span className="text-[11px] font-mono text-slate-500">
                        {authorProfile.handle || '@handle'}
                      </span>
                    </div>
                    <span className="text-[10px] text-slate-400">
                      Global profile variables: <code className="font-mono">{'{{avatar}}'}</code>, <code className="font-mono">{'{{name}}'}</code>, <code className="font-mono">{'{{handle}}'}</code>
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const next = !showAuthorHeader;
                      setShowAuthorHeader(next);
                      setCompiledImages([]);
                      showToast(
                        next
                          ? '👤 Author header ({{avatar}}, {{name}}, {{handle}}) enabled on slides.'
                          : '👤 Author header hidden on slides.'
                      );
                    }}
                    className={`text-[11px] font-bold px-2.5 py-1 rounded-lg border transition-colors ${
                      showAuthorHeader
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                    title="Show {{avatar}}, {{name}} & {{handle}} at the top of built-in slides"
                  >
                    {showAuthorHeader ? 'Showing on Slides' : 'Show on Slides'}
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsAuthorPanelOpen(!isAuthorPanelOpen)}
                    className="text-xs font-semibold text-blue-600 hover:text-blue-700 px-2.5 py-1 rounded-lg hover:bg-blue-50 transition-colors"
                  >
                    {isAuthorPanelOpen ? 'Done' : 'Edit Profile Vars'}
                  </button>
                </div>
              </div>

              {isAuthorPanelOpen && (
                <div className="mt-3 pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-3 gap-2.5 animate-fade-in">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                      Name ({'{{name}}'})
                    </label>
                    <input
                      type="text"
                      value={authorProfile.name}
                      onChange={(e) =>
                        persistAuthorProfile({ ...authorProfile, name: e.target.value })
                      }
                      className="w-full h-8 px-2.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                      Handle ({'{{handle}}'})
                    </label>
                    <input
                      type="text"
                      value={authorProfile.handle}
                      onChange={(e) =>
                        persistAuthorProfile({ ...authorProfile, handle: e.target.value })
                      }
                      className="w-full h-8 px-2.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                      Avatar DP ({'{{avatar}}'})
                    </label>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="url"
                        value={authorProfile.avatar}
                        onChange={(e) =>
                          persistAuthorProfile({ ...authorProfile, avatar: e.target.value })
                        }
                        placeholder="Image URL or upload"
                        className="w-full h-8 px-2 bg-slate-50 border border-slate-200 rounded-lg text-xs"
                      />
                      <label
                        className="h-8 px-2.5 bg-neutral-900 text-white rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer shrink-0 hover:bg-neutral-800"
                        title="Upload DP image"
                      >
                        <Upload className="w-3 h-3" />
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (!file) return;
                            const reader = new FileReader();
                            reader.onload = () => {
                              if (typeof reader.result === 'string') {
                                persistAuthorProfile({ ...authorProfile, avatar: reader.result });
                              }
                            };
                            reader.readAsDataURL(file);
                          }}
                        />
                      </label>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Slide Navigation Tabs */}
            <div className="flex items-center justify-between bg-white border border-slate-200 rounded-xl p-2 shadow-sm">
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
                {templateSlides.map((slide, idx) => (
                  <button
                    key={slide.id}
                    type="button"
                    onClick={() => setActiveSlideIdx(idx)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 whitespace-nowrap ${
                      activeSlideIdx === idx
                        ? 'bg-neutral-900 text-white shadow-sm'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <span>Slide {idx + 1}</span>
                    <span className="text-[10px] opacity-75 hidden sm:inline">
                      {slide.title ? `• ${slide.title}` : ''}
                    </span>
                  </button>
                ))}

                <button
                  type="button"
                  onClick={handleAddSlide}
                  className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-blue-600 hover:bg-blue-50 border border-dashed border-blue-300 transition-all flex items-center gap-1 shrink-0"
                  title="Add New Slide"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add</span>
                </button>
              </div>

              <div className="flex items-center gap-1 shrink-0 ml-2">
                <button
                  type="button"
                  onClick={() => handleDuplicateSlide(activeSlideIdx)}
                  className="p-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-lg text-xs"
                  title="Duplicate Current Slide"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteSlide(activeSlideIdx)}
                  disabled={templateSlides.length <= 1}
                  className="p-1.5 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-lg text-xs disabled:opacity-30"
                  title="Delete Slide"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Slide Fields & Template Design Editor Card */}
            <div className="card p-5 space-y-4">
              {/* Toolbar Row 1: Canvas Size + Lock Design + History + Save Template */}
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                {/* Canvas Size Selector */}
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-bold text-slate-600 uppercase flex items-center gap-1">
                    <Maximize2 className="w-3.5 h-3.5 text-blue-600" />
                    <span>Canvas:</span>
                  </span>
                  <select
                    value={canvasPreset}
                    onChange={(e) => handleChangeCanvasPreset(e.target.value as CanvasAspectKey)}
                    className="h-8 px-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-bold text-neutral-800 outline-none focus:border-blue-600"
                  >
                    {Object.values(CANVAS_PRESETS).map((p) => (
                      <option key={p.key} value={p.key}>
                        {p.shortLabel} ({p.width}×{p.height})
                      </option>
                    ))}
                    {canvasPreset === 'custom' && (
                      <option value="custom">
                        Custom ({canvasWidth}×{canvasHeight})
                      </option>
                    )}
                  </select>
                </div>

                {/* Design Lock + Version History + Save Template */}
                <div className="flex flex-wrap items-center gap-1.5 relative">
                  {/* Lock Design Toggle */}
                  <button
                    type="button"
                    onClick={() => {
                      const next = !isDesignLocked;
                      setIsDesignLocked(next);
                      if (next && rewriteAction !== 'text_only') {
                        setRewriteAction('text_only');
                      }
                      showToast(
                        next
                          ? '🔒 Design Locked: AI can only edit text variables, never HTML/CSS.'
                          : '🔓 Design Unlocked: AI restyling & CSS variations enabled.'
                      );
                    }}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 border transition-all ${
                      isDesignLocked
                        ? 'bg-amber-50 text-amber-800 border-amber-300 shadow-xs'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                    title="When locked, AI can only edit variable text fields and cannot modify HTML or CSS."
                  >
                    {isDesignLocked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                    <span>{isDesignLocked ? 'Design Locked' : 'Design Unlocked'}</span>
                  </button>

                  {/* Undo / Version History */}
                  <button
                    type="button"
                    disabled={versionHistory.length === 0}
                    onClick={() => handleRestoreSnapshot(versionHistory[0])}
                    className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 disabled:opacity-40 flex items-center gap-1"
                    title="Undo last AI rewrite or restyle"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Undo</span>
                  </button>

                  <button
                    type="button"
                    disabled={versionHistory.length === 0}
                    onClick={() => setIsHistoryOpen(!isHistoryOpen)}
                    className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 disabled:opacity-40 flex items-center gap-1"
                    title="Browse version history"
                  >
                    <History className="w-3 h-3" />
                    <span>History ({versionHistory.length})</span>
                  </button>

                  {/* Save as My Template / Update */}
                  {currentTemplate.isCustom && (
                    <button
                      type="button"
                      onClick={handleUpdateCurrentCustomTemplate}
                      className="px-2.5 py-1.5 rounded-lg text-xs font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 flex items-center gap-1"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Save Changes</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleOpenSaveAsModal}
                    className="px-2.5 py-1.5 rounded-lg text-xs font-bold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 flex items-center gap-1.5"
                    title="Save current HTML, CSS & layout as a reusable template"
                  >
                    <BookmarkPlus className="w-3.5 h-3.5" />
                    <span>Save as My Template</span>
                  </button>

                  {/* Version History Dropdown */}
                  {isHistoryOpen && versionHistory.length > 0 && (
                    <div className="absolute right-0 top-10 z-30 w-72 bg-white border border-slate-200 rounded-xl shadow-xl p-2 space-y-1">
                      <div className="flex items-center justify-between px-2 py-1 border-b border-slate-100">
                        <span className="text-[11px] font-bold text-slate-700 uppercase">
                          Version History
                        </span>
                        <button
                          type="button"
                          onClick={() => setIsHistoryOpen(false)}
                          className="text-slate-400 hover:text-slate-700"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="max-h-56 overflow-y-auto space-y-1">
                        {versionHistory.map((snap) => (
                          <button
                            key={snap.id}
                            type="button"
                            onClick={() => handleRestoreSnapshot(snap)}
                            className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-slate-100 transition-colors flex items-center justify-between gap-2"
                          >
                            <span className="text-xs font-semibold text-neutral-800 truncate">
                              {snap.label}
                            </span>
                            <span className="text-[10px] font-mono text-slate-400 shrink-0">
                              {snap.timestamp}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Toolbar Row 2: Accent Swatches + Rewrite Slide with AI + Raw HTML */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                <div className="flex items-center gap-3">
                  <span className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                    <Palette className="w-3.5 h-3.5 text-blue-600" />
                    <span>Accent:</span>
                  </span>
                  <div className="flex items-center gap-1.5">
                    {currentTemplate.accentColors.map((color) => (
                      <button
                        key={color}
                        type="button"
                        onClick={() => {
                          setTemplateAccentColor(color);
                          if (compiledImages.length > 0) setCompiledImages([]);
                        }}
                        className={`w-6 h-6 rounded-full border-2 transition-all flex items-center justify-center ${
                          templateAccentColor === color
                            ? 'border-neutral-900 scale-110 shadow-sm ring-2 ring-slate-300'
                            : 'border-white hover:scale-105'
                        }`}
                        style={{ backgroundColor: color }}
                        title={color}
                      >
                        {templateAccentColor === color && (
                          <Check className="w-3 h-3 text-white drop-shadow-md stroke-[3]" />
                        )}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsRewritePanelOpen(!isRewritePanelOpen)}
                    disabled={isGeneratingAi}
                    className={`text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1.5 border ${
                      isRewritePanelOpen
                        ? 'bg-purple-600 text-white border-purple-600'
                        : 'text-purple-700 hover:text-purple-800 bg-purple-50 hover:bg-purple-100 border-purple-200'
                    }`}
                  >
                    <Wand2 className="w-3.5 h-3.5" />
                    <span>Rewrite Slide with AI</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsRawHtmlMode(!isRawHtmlMode)}
                    className="text-xs font-semibold text-blue-600 hover:text-blue-700 bg-blue-50 hover:bg-blue-100 px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1.5 border border-blue-200"
                  >
                    <Code2 className="w-3.5 h-3.5" />
                    <span>{isRawHtmlMode ? '← Back to Visual Fields' : 'Edit Raw HTML'}</span>
                  </button>
                </div>
              </div>

              {/* Rewrite Slide with AI Options Panel */}
              {isRewritePanelOpen && (
                <div className="p-4 rounded-xl bg-purple-50/70 border border-purple-200 space-y-3 animate-fade-in">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold text-purple-950 flex items-center gap-1.5">
                      <Wand2 className="w-3.5 h-3.5 text-purple-600" />
                      <span>AI Rewrite &amp; Restyle Options (Slide {activeSlideIdx + 1})</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setIsRewritePanelOpen(false)}
                      className="text-purple-500 hover:text-purple-800"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Mode Selector */}
                  <div className="space-y-1">
                    <span className="block text-[10px] font-bold text-purple-900 uppercase">
                      Action Mode {isDesignLocked && '(Design Locked — Only Text Editable)'}
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                      {[
                        { id: 'text_only', label: 'Rewrite Text Only', disabled: false },
                        { id: 'restyle_only', label: 'Restyle CSS Only', disabled: isDesignLocked },
                        { id: 'both', label: 'Both (Text + Restyle)', disabled: isDesignLocked },
                      ].map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          disabled={opt.disabled}
                          onClick={() => setRewriteAction(opt.id as RewriteAction)}
                          className={`px-3 py-2 rounded-lg text-xs font-bold border transition-all text-center ${
                            rewriteAction === opt.id
                              ? 'bg-purple-700 text-white border-purple-700 shadow-sm'
                              : 'bg-white text-slate-700 border-purple-200 hover:bg-purple-100/60'
                          } disabled:opacity-40 disabled:cursor-not-allowed`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Tone & Length Presets */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <span className="block text-[10px] font-bold text-purple-900 uppercase mb-1">
                        Tone Preset
                      </span>
                      <div className="flex flex-wrap gap-1">
                        {[
                          { id: 'business', label: 'Business' },
                          { id: 'harsh_truth', label: 'Harsh Truth' },
                          { id: 'motivational', label: 'Motivational' },
                          { id: 'analytical', label: 'Analytical' },
                        ].map((t) => (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => setRewriteTone(t.id as TonePreset)}
                            className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                              rewriteTone === t.id
                                ? 'bg-neutral-900 text-white border-neutral-900'
                                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                            }`}
                          >
                            {t.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <span className="block text-[10px] font-bold text-purple-900 uppercase mb-1">
                        Copy Length
                      </span>
                      <div className="flex flex-wrap gap-1">
                        {[
                          { id: 'shorter', label: 'Shorter' },
                          { id: 'standard', label: 'Standard' },
                          { id: 'longer', label: 'Longer' },
                        ].map((l) => (
                          <button
                            key={l.id}
                            type="button"
                            onClick={() => setRewriteLength(l.id as LengthPreset)}
                            className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                              rewriteLength === l.id
                                ? 'bg-neutral-900 text-white border-neutral-900'
                                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                            }`}
                          >
                            {l.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Extra Instruction */}
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={rewriteInstruction}
                      onChange={(e) => setRewriteInstruction(e.target.value)}
                      placeholder="Optional focus (e.g. emphasize cash flow discipline, use minimal dark style)..."
                      className="flex-1 h-9 px-3 bg-white border border-purple-200 rounded-lg text-xs text-neutral-900 outline-none focus:border-purple-600"
                    />
                    <button
                      type="button"
                      onClick={handleExecuteRewriteSlide}
                      disabled={isGeneratingAi}
                      className="btn btn-primary text-xs bg-purple-700 hover:bg-purple-800 px-4 h-9 flex items-center justify-center gap-1.5 shrink-0"
                    >
                      <Sparkles className={`w-3.5 h-3.5 ${isGeneratingAi ? 'animate-spin' : ''}`} />
                      <span>{isGeneratingAi ? 'Working...' : 'Run AI Rewrite'}</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Style Variations Picker (Shown after Restyle generates 3 options) */}
              {styleVariations.length > 0 && !isDesignLocked && (
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3 animate-fade-in">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h4 className="text-xs font-extrabold text-neutral-900">
                        Pick a CSS Style Variation ({styleVariations.length} options)
                      </h4>
                      <p className="text-[11px] text-slate-500">
                        All <code className="font-mono">{'{{placeholders}}'}</code>, field names &amp; HTML markup remain untouched.
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <label className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={applyStyleToAllSlides}
                          onChange={(e) => setApplyStyleToAllSlides(e.target.checked)}
                          className="rounded border-slate-300"
                        />
                        <span>Apply to all slides</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => setStyleVariations([])}
                        className="text-xs text-slate-400 hover:text-slate-700"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {styleVariations.map((variation) => {
                      const { markup } = splitHtmlAndCss(activeRawPlaceholderHtml);
                      const varHtml = compileTemplateWithVariables(
                        combineHtmlAndCss(variation.css, markup),
                        currentSlide,
                        authorProfile,
                        templateAccentColor
                      );
                      return (
                        <div
                          key={variation.id}
                          className="bg-white border border-slate-200 rounded-xl p-2.5 flex flex-col justify-between space-y-2 hover:border-blue-500 transition-all"
                        >
                          <ScaledSlidePreview html={varHtml} maxHeight={180} />
                          <div>
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-xs font-bold text-neutral-900 truncate">
                                {variation.name}
                              </span>
                              <div className="flex items-center gap-0.5 shrink-0">
                                {variation.previewSwatches.map((hex, i) => (
                                  <span
                                    key={i}
                                    className="w-2.5 h-2.5 rounded-full border border-slate-300"
                                    style={{ backgroundColor: hex }}
                                  />
                                ))}
                              </div>
                            </div>
                            <p className="text-[10px] text-slate-500 line-clamp-2 mt-0.5">
                              {variation.description}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleApplyStyleVariation(variation)}
                            className="w-full py-1.5 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-white text-[11px] font-bold transition-colors"
                          >
                            Apply Style
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Form Fields: Visual Mode (Always connected to {{placeholders}}) */}
              {!isRawHtmlMode ? (
                <div className="space-y-3.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                        Tag / Pill Badge <span className="font-mono text-blue-600">{'{{tag}}'}</span>
                      </label>
                      <input
                        type="text"
                        value={currentSlide.tag}
                        onChange={(e) => handleUpdateField('tag', e.target.value)}
                        className="w-full h-10 px-3.5 bg-white border border-slate-300 rounded-lg text-xs font-bold text-neutral-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-500/20 outline-none shadow-sm"
                        placeholder="e.g., Executive Brief, Blueprint"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                        Big Stat / Metric <span className="font-mono text-blue-600">{'{{stat}}'}</span>
                      </label>
                      <input
                        type="text"
                        value={currentSlide.stat || ''}
                        onChange={(e) => handleUpdateField('stat', e.target.value)}
                        className="w-full h-10 px-3.5 bg-white border border-slate-300 rounded-lg text-xs font-mono font-bold text-neutral-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-500/20 outline-none shadow-sm"
                        placeholder="e.g., +312% or 99.4% or leave empty"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                      Slide Headline <span className="font-mono text-blue-600">{'{{headline}}'}</span>
                    </label>
                    <input
                      type="text"
                      value={currentSlide.headline}
                      onChange={(e) => handleUpdateField('headline', e.target.value)}
                      className="w-full h-10 px-3.5 bg-white border border-slate-300 rounded-lg text-sm font-extrabold text-neutral-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-500/20 outline-none shadow-sm"
                      placeholder="Main point or hook"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                      Slide Body / Content Description <span className="font-mono text-blue-600">{'{{body}}'}</span>
                    </label>
                    <textarea
                      rows={4}
                      value={currentSlide.body}
                      onChange={(e) => handleUpdateField('body', e.target.value)}
                      className="w-full p-3.5 bg-white border border-slate-300 rounded-lg text-xs font-medium text-neutral-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-500/20 outline-none shadow-sm leading-relaxed resize-y"
                      placeholder="Detail the operational blueprint or strategic takeaway here..."
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                        Footer Left Text <span className="font-mono text-blue-600">{'{{footer_left}}'}</span>
                      </label>
                      <input
                        type="text"
                        value={currentSlide.footerText}
                        onChange={(e) => handleUpdateField('footerText', e.target.value)}
                        className="w-full h-10 px-3.5 bg-white border border-slate-300 rounded-lg text-xs font-medium text-neutral-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-500/20 outline-none shadow-sm"
                        placeholder="e.g., CrossTech Operations"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                        Footer Right Badge <span className="font-mono text-blue-600">{'{{footer_right}}'}</span>
                      </label>
                      <input
                        type="text"
                        value={currentSlide.footerBadge}
                        onChange={(e) => handleUpdateField('footerBadge', e.target.value)}
                        className="w-full h-10 px-3.5 bg-white border border-slate-300 rounded-lg text-xs font-mono font-bold text-neutral-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-500/20 outline-none shadow-sm"
                        placeholder="e.g., 01 / 03"
                      />
                    </div>
                  </div>
                </div>
              ) : (
                /* Raw HTML & CSS Mode with Placeholder Variables */
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                    <span>
                      Template HTML &amp; CSS for Slide {activeSlideIdx + 1} (uses{' '}
                      <code className="font-mono text-slate-700">{'{{variables}}'}</code>):
                    </span>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={handleManualRecompile}
                        className="text-emerald-600 hover:text-emerald-800 font-bold flex items-center gap-1"
                      >
                        <RefreshCw className="w-3 h-3" />
                        <span>Recompile Preview</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleApplyHtmlToAllSlides}
                        className="text-blue-600 hover:text-blue-800 font-semibold"
                      >
                        Apply HTML to All Slides
                      </button>
                      <button
                        type="button"
                        onClick={handleResetToPlaceholderStructure}
                        className="text-red-500 hover:text-red-700 font-semibold"
                      >
                        Reset to Template Structure
                      </button>
                    </div>
                  </div>

                  {/* Clickable Variable Chips */}
                  <div className="flex flex-wrap gap-1">
                    {TEMPLATE_VARIABLES.map((v) => (
                      <button
                        key={v.token}
                        type="button"
                        onClick={() => {
                          const el = rawHtmlTextareaRef.current;
                          if (el && typeof el.selectionStart === 'number') {
                            const start = el.selectionStart;
                            const end = el.selectionEnd ?? start;
                            const next =
                              activeRawPlaceholderHtml.slice(0, start) +
                              v.token +
                              activeRawPlaceholderHtml.slice(end);
                            handleUpdateField('customHtml', next);
                            requestAnimationFrame(() => {
                              el.focus();
                              el.setSelectionRange(start + v.token.length, start + v.token.length);
                            });
                          } else {
                            handleUpdateField(
                              'customHtml',
                              `${activeRawPlaceholderHtml}\n${v.token}`
                            );
                          }
                        }}
                        className="px-2 py-0.5 rounded-md bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 font-mono text-[10px] font-bold"
                        title={`Insert ${v.label}`}
                      >
                        {v.token}
                      </button>
                    ))}
                  </div>

                  <textarea
                    ref={rawHtmlTextareaRef}
                    rows={15}
                    value={activeRawPlaceholderHtml}
                    onChange={(e) => handleUpdateField('customHtml', e.target.value)}
                    className="w-full p-4 !bg-slate-900 !text-emerald-400 font-mono text-xs rounded-xl outline-none !border-slate-700 focus:!border-blue-500 leading-relaxed resize-y shadow-inner"
                    placeholder="<style>...</style><div class='carousel-slide'>...{{headline}}...</div>"
                  />
                  <p className="text-[11px] text-slate-500">
                    💡 Use <code className="font-mono">{'{{tag}}'}</code>, <code className="font-mono">{'{{stat}}'}</code>, <code className="font-mono">{'{{headline}}'}</code>, <code className="font-mono">{'{{body}}'}</code>, <code className="font-mono">{'{{footer_left}}'}</code>, <code className="font-mono">{'{{footer_right}}'}</code>, <code className="font-mono">{'{{avatar}}'}</code>, <code className="font-mono">{'{{name}}'}</code>, <code className="font-mono">{'{{handle}}'}</code>. Editing visual fields updates these placeholders live!
                  </p>
                </div>
              )}

              {/* Bottom Action Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
                <span className="text-xs text-slate-500">
                  {templateSlides.length} slides • {canvasWidth}×{canvasHeight}px ({canvasPreset})
                </span>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCompileSlides}
                    disabled={isCompiling}
                    className="btn btn-secondary text-xs flex items-center gap-1.5"
                  >
                    <Play className="w-3.5 h-3.5 fill-current text-blue-600" />
                    <span>{isCompiling ? 'Rasterizing...' : 'Compile All Slides'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleOpenPublishModal}
                    disabled={isCompiling}
                    className="btn btn-primary text-xs flex items-center gap-1.5"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Post / Schedule Carousel</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Scaled Live Preview & Compiled Gallery */}
          <div className="col-span-12 lg:col-span-5 space-y-4">
            <div className="card p-5 space-y-4">
              {/* View Switcher Tabs */}
              <div className="flex items-center justify-between border-b border-border pb-3">
                <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setActiveTab('preview')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                      activeTab === 'preview'
                        ? 'bg-white text-neutral-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Eye className="w-3.5 h-3.5 text-blue-600" />
                    <span>Live Preview</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab('compiled')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                      activeTab === 'compiled'
                        ? 'bg-white text-neutral-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <ImageIcon className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Compiled Images</span>
                    {compiledImages.length > 0 && (
                      <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                    )}
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleManualRecompile}
                    disabled={isCompiling}
                    className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 flex items-center gap-1 transition-all disabled:opacity-50"
                    title="Manually recompile HTML/CSS & variables into preview"
                  >
                    <RefreshCw className={`w-3 h-3 ${isCompiling ? 'animate-spin' : ''}`} />
                    <span>Recompile</span>
                  </button>
                  <span className="text-[11px] font-mono font-bold text-slate-500">
                    Slide {activeSlideIdx + 1}/{templateSlides.length}
                  </span>
                </div>
              </div>

              {/* Viewport: Scaled Live Real-Time Preview */}
              {activeTab === 'preview' && (
                <div className="space-y-4">
                  <ScaledSlidePreview
                    html={activeCompiledPreviewHtml}
                    maxHeight={500}
                    showDimensionBadge
                    compileKey={previewCompileKey}
                  />

                  {/* Navigation Arrows */}
                  <div className="flex items-center justify-between pt-2">
                    <button
                      type="button"
                      onClick={() => setActiveSlideIdx((prev) => Math.max(0, prev - 1))}
                      disabled={activeSlideIdx === 0}
                      className="p-2 rounded-xl border border-slate-200 hover:bg-slate-50 disabled:opacity-30 text-slate-600 transition-colors"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>

                    <div className="flex items-center gap-1.5">
                      {templateSlides.map((_, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setActiveSlideIdx(idx)}
                          className={`w-2.5 h-2.5 rounded-full transition-all ${
                            activeSlideIdx === idx
                              ? 'bg-blue-600 w-6'
                              : 'bg-slate-300 hover:bg-slate-400'
                          }`}
                        />
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        setActiveSlideIdx((prev) =>
                          Math.min(templateSlides.length - 1, prev + 1)
                        )
                      }
                      disabled={activeSlideIdx === templateSlides.length - 1}
                      className="p-2 rounded-xl border border-slate-200 hover:bg-slate-50 disabled:opacity-30 text-slate-600 transition-colors"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}

              {/* Viewport: Compiled 2x Retina Images */}
              {activeTab === 'compiled' && (
                <div className="space-y-4">
                  {compiledImages.length > 0 ? (
                    <div className="space-y-4">
                      <ScaledImagePreview
                        src={compiledImages[activeCompiledIdx]}
                        alt={`Compiled Slide ${activeCompiledIdx + 1}`}
                        width={liveCanvasDims.width}
                        height={liveCanvasDims.height}
                        maxHeight={460}
                      />

                      {/* Thumbnail Strip */}
                      <div className="flex items-center justify-center gap-2 mt-2 flex-wrap">
                        {compiledImages.map((img, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => setActiveCompiledIdx(idx)}
                            className={`w-12 h-14 rounded-lg border-2 overflow-hidden transition-all ${
                              activeCompiledIdx === idx
                                ? 'border-blue-600 scale-105 shadow-md ring-2 ring-blue-500/20'
                                : 'border-slate-200 opacity-60 hover:opacity-100'
                            }`}
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={img}
                              alt={`Thumb ${idx + 1}`}
                              className="w-full h-full object-cover"
                            />
                          </button>
                        ))}
                      </div>

                      {/* Download & Publish Actions */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleDownloadSlide(activeCompiledIdx)}
                            className="btn btn-secondary text-xs flex items-center gap-1.5"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>Download Slide</span>
                          </button>
                          <button
                            type="button"
                            onClick={handleDownloadAllSlides}
                            className="btn btn-secondary text-xs flex items-center gap-1.5"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>Download All ({compiledImages.length})</span>
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={handleOpenPublishModal}
                          className="btn btn-primary text-xs flex items-center gap-1.5 shadow-md"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>Post / Schedule</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center justify-center py-16 px-6 text-center bg-slate-50 border border-dashed border-slate-300 rounded-2xl space-y-3 min-h-[450px]">
                      <div className="w-12 h-12 rounded-2xl bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-600 shadow-sm">
                        <Play className="w-5 h-5 fill-current" />
                      </div>
                      <div>
                        <h4 className="font-heading font-bold text-sm text-neutral-800">
                          Slides Not Rasterized Yet
                        </h4>
                        <p className="text-xs text-slate-500 max-w-xs mt-1">
                          Click &ldquo;Compile All Slides&rdquo; to rasterize all slides into 2x Retina PNGs ready for publishing.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={handleCompileSlides}
                        disabled={isCompiling}
                        className="btn btn-primary text-xs flex items-center gap-1.5 mt-2"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                        <span>{isCompiling ? 'Rasterizing...' : 'Compile All Slides'}</span>
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ========================================================================
          DOM SANDBOX CONTAINER (Mounted for reliable rasterization)
          ======================================================================== */}
      <div
        id="dedicated-template-raster-sandbox"
        style={{
          position: 'fixed',
          left: '-9999px',
          top: '0',
          width: 'auto',
          opacity: 1,
          pointerEvents: 'none',
          zIndex: -9999,
          visibility: 'visible',
        }}
      >
        {templateSlides.map((s, idx) => {
          const html = scopeSlideHtml(
            renderCompiledSlideHtml(s),
            `synergy-sandbox-slide-${idx}`
          );
          return (
            <div
              key={s.id}
              id={`dedicated-template-sandbox-${idx}`}
              style={{
                display: 'inline-block',
                position: 'relative',
                verticalAlign: 'top',
                margin: '0 20px 0 0',
                padding: 0,
                boxSizing: 'border-box',
              }}
              dangerouslySetInnerHTML={{ __html: html }}
            />
          );
        })}
      </div>

      {/* ========================================================================
          CREATE / EDIT / SAVE-AS CUSTOM TEMPLATE MODAL
          ======================================================================== */}
      <CreateTemplateModal
        isOpen={templateModalOpen}
        onClose={() => setTemplateModalOpen(false)}
        onSaveTemplate={handleSaveCustomTemplate}
        authorProfile={authorProfile}
        initialTemplate={templateModalInitial}
        mode={templateModalMode}
      />

      {/* ========================================================================
          PUBLISH / SCHEDULE MODAL
          ======================================================================== */}
      {isPublishModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-300 max-w-lg w-full p-6 space-y-5 animate-scale-up">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-600">
                  <Send className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-heading font-bold text-base text-neutral-900">
                    Publish or Schedule Carousel
                  </h3>
                  <p className="text-xs text-slate-500">
                    Publish immediately or schedule deterministic dispatch to Instagram, LinkedIn, and X.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsPublishModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="settings-label">Target Social Platforms</label>
                <div className="flex items-center gap-2">
                  {(['instagram', 'linkedin', 'x'] as SocialPlatform[]).map((plat) => {
                    const isSelected = publishPlatforms.includes(plat);
                    return (
                      <button
                        key={plat}
                        type="button"
                        onClick={() =>
                          setPublishPlatforms((prev) =>
                            prev.includes(plat)
                              ? prev.filter((p) => p !== plat)
                              : [...prev, plat]
                          )
                        }
                        className={`px-3 py-1.5 rounded-pill text-xs font-bold transition-all border ${
                          isSelected
                            ? 'bg-neutral-900 text-white border-neutral-900 shadow-sm'
                            : 'bg-white text-slate-600 border-border hover:bg-slate-100'
                        }`}
                      >
                        {plat === 'x' ? 'X (Twitter)' : plat.charAt(0).toUpperCase() + plat.slice(1)}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <label className="settings-label mb-0">Post Caption / Accompanying Copy</label>
                    {previousPublishCaption && (
                      <button
                        type="button"
                        onClick={() => {
                          setPublishCaption(previousPublishCaption);
                          setPreviousPublishCaption(null);
                          setCaptionAgentBadge(null);
                        }}
                        className="text-[10px] font-semibold text-slate-500 hover:text-slate-800 flex items-center gap-1 transition-colors px-1.5 py-0.5 rounded bg-slate-100 hover:bg-slate-200"
                      >
                        <RotateCcw className="w-2.5 h-2.5" />
                        <span>Undo</span>
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleRefinePublishCaption('smart')}
                    disabled={isRefiningCaption}
                    className="px-2.5 py-1 rounded-lg bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white text-[11px] font-bold flex items-center gap-1.5 shadow-xs transition-all disabled:opacity-50"
                  >
                    <Sparkles className={`w-3 h-3 text-amber-300 ${isRefiningCaption ? 'animate-spin' : ''}`} />
                    <span>{isRefiningCaption ? 'Refining...' : '✨ Fix with AI'}</span>
                  </button>
                </div>

                {captionAgentBadge && (
                  <div className="flex items-center justify-between px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-[11px] text-emerald-900">
                    <div className="flex items-center gap-1.5">
                      <Sparkles className="w-3 h-3 text-emerald-600" />
                      <span>Refined by <strong>{captionAgentBadge}</strong></span>
                    </div>
                  </div>
                )}

                <textarea
                  rows={4}
                  value={publishCaption}
                  onChange={(e) => setPublishCaption(e.target.value)}
                  disabled={isRefiningCaption}
                  className="settings-input !bg-white leading-relaxed"
                  placeholder="Enter the post caption or thread introduction..."
                />
              </div>

              <div>
                <label className="settings-label">Schedule Date &amp; Time (Local)</label>
                <input
                  type="datetime-local"
                  value={publishDate}
                  onChange={(e) => setPublishDate(e.target.value)}
                  className="settings-input !bg-white font-mono text-xs"
                />
              </div>

              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between text-slate-600 text-xs">
                <span>Slides Attached:</span>
                <span className="font-mono font-bold text-neutral-900">
                  {compiledImages.length || templateSlides.length} Images Ready
                </span>
              </div>

              {publishPlatforms.includes('instagram') && extensionHealth && (
                <div
                  className={`p-3 rounded-xl border flex items-center justify-between gap-2 text-xs ${
                    extensionHealth.upToDate
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : 'bg-amber-50 border-amber-200 text-amber-900'
                  }`}
                >
                  <div className="flex items-center gap-2 font-semibold">
                    <span>
                      {extensionHealth.upToDate
                        ? `✅ Synergy Extension v${extensionHealth.version} Ready`
                        : extensionHealth.reason === 'outdated'
                        ? `⚠️ Extension Update Needed (v${extensionHealth.version})`
                        : '⚠️ Chrome Extension Not Detected'}
                    </span>
                  </div>
                  {!extensionHealth.upToDate && (
                    <button
                      type="button"
                      onClick={() => setExtensionDownloadOpen(true)}
                      className="px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold shrink-0"
                    >
                      Install / Update
                    </button>
                  )}
                </div>
              )}

              {publishLogs.length > 0 && (
                <div className="p-3 bg-slate-900 text-emerald-300 font-mono text-[11px] rounded-xl border border-slate-700 space-y-1 max-h-32 overflow-y-auto">
                  {publishLogs.map((line, i) => (
                    <div key={i} className="leading-snug">{line}</div>
                  ))}
                </div>
              )}

              {publishErrorMsg && (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-xs font-medium space-y-2">
                  <div>❌ {publishErrorMsg}</div>
                  <button
                    type="button"
                    onClick={() => {
                      setIsPublishModalOpen(false);
                      setIsInstagramModalOpen(true);
                    }}
                    className="underline font-bold text-rose-900"
                  >
                    Open Extension Setup / Verify Flow Integrity →
                  </button>
                </div>
              )}

              {publishSuccessMsg && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl font-medium">
                  {publishSuccessMsg}
                </div>
              )}
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-slate-200">
              <button
                type="button"
                onClick={() => {
                  if (dispatchAckTimerRef.current) clearTimeout(dispatchAckTimerRef.current);
                  activeDispatchPostIdRef.current = null;
                  setIsScheduling(false);
                  setTopbarLoading(false);
                  setIsPublishModalOpen(false);
                }}
                className="btn btn-secondary text-xs"
              >
                Cancel
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handlePostOrSchedule(false)}
                  disabled={isScheduling}
                  className="btn btn-secondary text-xs flex items-center gap-1.5"
                >
                  <Calendar className="w-3.5 h-3.5" />
                  <span>{isScheduling ? 'Scheduling...' : 'Schedule to Calendar'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handlePostOrSchedule(true)}
                  disabled={isScheduling}
                  className="btn btn-primary text-xs flex items-center gap-1.5"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{isScheduling ? 'Publishing...' : 'Publish Immediately'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <ExtensionDownloadModal
        isOpen={extensionDownloadOpen}
        onClose={() => setExtensionDownloadOpen(false)}
        health={extensionHealth}
        onVerifiedReady={(res) => {
          setExtensionHealth(res);
          setExtensionDownloadOpen(false);
          if (pendingPublishImmediate !== null) {
            const imm = pendingPublishImmediate;
            setPendingPublishImmediate(null);
            handlePostOrSchedule(imm);
          }
        }}
      />

      <InstagramAutomationModal
        isOpen={isInstagramModalOpen}
        onClose={() => setIsInstagramModalOpen(false)}
        compiledSlides={compiledImages}
        initialCaption={publishCaption}
        onCompileRequest={handleCompileSlides}
      />
    </div>
  );
}
