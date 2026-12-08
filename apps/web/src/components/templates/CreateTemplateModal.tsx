'use client';

import React, { useState, useEffect, useRef } from 'react';
import { X, Save, Sparkles, Layout, Code2, Palette, RefreshCw } from 'lucide-react';
import {
  CANVAS_PRESETS,
  CanvasAspectKey,
  InhouseTemplate,
  InhouseTemplateSlide,
  TEMPLATE_VARIABLES,
  TemplateAuthorProfile,
  applyCanvasDimensionsToHtml,
  buildPlaceholderTemplateHtml,
  combineHtmlAndCss,
  compileTemplateWithVariables,
  extractSlideDimensions,
  splitHtmlAndCss,
} from '@/lib/carouselTemplates';
import { ScaledSlidePreview } from './ScaledSlidePreview';

interface CreateTemplateModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaveTemplate: (template: InhouseTemplate) => void;
  authorProfile: TemplateAuthorProfile;
  initialTemplate?: Partial<InhouseTemplate> & { initialHtml?: string };
  mode?: 'create' | 'save_as' | 'edit';
}

const SAMPLE_PREVIEW_SLIDE: InhouseTemplateSlide = {
  id: 'preview-slide',
  title: 'Preview',
  tag: 'Strategic Insight',
  stat: '+312%',
  headline: 'Your Saved Design, Fresh Copy Every Day',
  body: 'Edit your HTML and CSS once using {{placeholders}}. AI generation only fills these variable values without touching your layout.',
  footerText: 'My Brand Framework',
  footerBadge: '01 / 03',
};

export const CreateTemplateModal: React.FC<CreateTemplateModalProps> = ({
  isOpen,
  onClose,
  onSaveTemplate,
  authorProfile,
  initialTemplate,
  mode = 'create',
}) => {
  const [name, setName] = useState('My Custom Template');
  const [badge, setBadge] = useState('Custom Design');
  const [description, setDescription] = useState(
    'Custom reusable HTML & CSS carousel template with dynamic placeholders.'
  );
  const [canvasPreset, setCanvasPreset] = useState<CanvasAspectKey>('4:5');
  const [canvasWidth, setCanvasWidth] = useState<number>(360);
  const [canvasHeight, setCanvasHeight] = useState<number>(450);
  const [accentColor, setAccentColor] = useState<string>('#60a5fa');
  const [includeAuthor, setIncludeAuthor] = useState<boolean>(true);
  const [cssCode, setCssCode] = useState<string>('');
  const [htmlCode, setHtmlCode] = useState<string>('');
  const [codeTab, setCodeTab] = useState<'html' | 'css'>('html');
  const [compileNonce, setCompileNonce] = useState<number>(0);
  const [justRecompiled, setJustRecompiled] = useState<boolean>(false);
  const htmlTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const cssTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    const preset = initialTemplate?.canvasPreset || '4:5';
    const w = initialTemplate?.canvasWidth || (preset !== 'custom' ? CANVAS_PRESETS[preset].width : 360);
    const h = initialTemplate?.canvasHeight || (preset !== 'custom' ? CANVAS_PRESETS[preset].height : 450);

    setName(
      mode === 'save_as'
        ? `${initialTemplate?.name || 'Custom'} (My Copy)`
        : initialTemplate?.name || 'My Custom Template'
    );
    setBadge(initialTemplate?.badge || 'Custom Design');
    setDescription(
      initialTemplate?.description ||
        'Custom reusable HTML & CSS carousel template with dynamic placeholders.'
    );
    setCanvasPreset(preset);
    setCanvasWidth(w);
    setCanvasHeight(h);
    setAccentColor(initialTemplate?.accentColors?.[0] || '#60a5fa');
    setIncludeAuthor(initialTemplate?.showAuthorHeader ?? true);

    const starterRaw =
      initialTemplate?.initialHtml ||
      initialTemplate?.htmlTemplate ||
      buildPlaceholderTemplateHtml(
        initialTemplate?.themeStyle || {
          bg: 'linear-gradient(135deg, #0b1120 0%, #111827 55%, #172554 100%)',
          text: '#ffffff',
          accent: '#60a5fa',
          tagBg: 'rgba(96, 165, 250, 0.14)',
          tagBorder: 'rgba(96, 165, 250, 0.25)',
        },
        initialTemplate?.accentColors?.[0] || '#60a5fa',
        w,
        h,
        true
      );

    const { css, markup } = splitHtmlAndCss(starterRaw);
    setCssCode(css);
    setHtmlCode(markup);
  }, [isOpen, initialTemplate, mode]);

  if (!isOpen) return null;

  const handleCanvasPresetChange = (key: CanvasAspectKey) => {
    setCanvasPreset(key);
    if (key !== 'custom') {
      const p = CANVAS_PRESETS[key];
      setCanvasWidth(p.width);
      setCanvasHeight(p.height);
      const updated = applyCanvasDimensionsToHtml(
        combineHtmlAndCss(cssCode, htmlCode),
        p.width,
        p.height
      );
      setCssCode(splitHtmlAndCss(updated).css);
    }
  };

  const handleDimensionChange = (w: number, h: number) => {
    const safeW = Math.max(200, Math.min(2000, w || 360));
    const safeH = Math.max(200, Math.min(2400, h || 450));
    setCanvasPreset('custom');
    setCanvasWidth(safeW);
    setCanvasHeight(safeH);
    const updated = applyCanvasDimensionsToHtml(
      combineHtmlAndCss(cssCode, htmlCode),
      safeW,
      safeH
    );
    setCssCode(splitHtmlAndCss(updated).css);
  };

  const insertToken = (token: string) => {
    const targetRef = codeTab === 'html' ? htmlTextareaRef.current : cssTextareaRef.current;
    const setter = codeTab === 'html' ? setHtmlCode : setCssCode;
    const current = codeTab === 'html' ? htmlCode : cssCode;

    if (targetRef && typeof targetRef.selectionStart === 'number') {
      const start = targetRef.selectionStart;
      const end = targetRef.selectionEnd ?? start;
      const next = current.slice(0, start) + token + current.slice(end);
      setter(next);
      requestAnimationFrame(() => {
        targetRef.focus();
        targetRef.setSelectionRange(start + token.length, start + token.length);
      });
    } else {
      setter(`${current}${current.endsWith('\n') ? '' : ' '}${token}`);
    }
  };

  const combinedRawTemplate = combineHtmlAndCss(cssCode, htmlCode);
  const detectedDims = extractSlideDimensions(combinedRawTemplate);
  const compiledPreviewHtml = compileTemplateWithVariables(
    combinedRawTemplate,
    SAMPLE_PREVIEW_SLIDE,
    {
      avatar: authorProfile.avatar || '',
      name: authorProfile.name || 'CrossTech',
      handle: authorProfile.handle || '@crosstech',
    },
    accentColor
  );

  const handleRecompilePreview = () => {
    const parsed = splitHtmlAndCss(combineHtmlAndCss(cssCode, htmlCode));
    if (parsed.css !== cssCode || parsed.markup !== htmlCode) {
      setCssCode(parsed.css);
      setHtmlCode(parsed.markup);
    }
    const nextDims = extractSlideDimensions(combineHtmlAndCss(parsed.css, parsed.markup));
    setCanvasWidth(nextDims.width);
    setCanvasHeight(nextDims.height);
    setCompileNonce((n) => n + 1);
    setJustRecompiled(true);
    setTimeout(() => setJustRecompiled(false), 1800);
  };

  const handleSave = () => {
    const templateId =
      mode === 'edit' && initialTemplate?.id
        ? initialTemplate.id
        : `custom-${Date.now()}`;

    const slidesToSave: InhouseTemplateSlide[] =
      initialTemplate?.slides && initialTemplate.slides.length > 0
        ? initialTemplate.slides.map((s) => ({
            ...s,
            customHtml: combinedRawTemplate,
          }))
        : [
            {
              id: `${templateId}-1`,
              title: 'Hook Slide',
              tag: 'Overview',
              stat: '',
              headline: 'Your Headline Goes Here',
              body: 'Write or generate copy with AI. Your saved HTML & CSS stays locked and intact.',
              footerText: authorProfile.name || 'My Brand',
              footerBadge: '01 / 03',
              customHtml: combinedRawTemplate,
            },
            {
              id: `${templateId}-2`,
              title: 'Core Pillar',
              tag: 'Key Insight',
              stat: '',
              headline: 'Second Slide Core Takeaway',
              body: 'Each slide fills the exact same template placeholders cleanly.',
              footerText: authorProfile.name || 'My Brand',
              footerBadge: '02 / 03',
              customHtml: combinedRawTemplate,
            },
            {
              id: `${templateId}-3`,
              title: 'Call to Action',
              tag: 'Next Steps',
              stat: '',
              headline: 'Save & Share This Framework',
              body: 'Consistent design builds instant brand recognition across every platform.',
              footerText: authorProfile.handle || '@brand',
              footerBadge: '03 / 03',
              customHtml: combinedRawTemplate,
            },
          ];

    const newTemplate: InhouseTemplate = {
      id: templateId,
      name: name.trim() || 'My Custom Template',
      badge: badge.trim() || 'Custom Design',
      category: 'Custom',
      description:
        description.trim() ||
        'Custom reusable HTML & CSS carousel template with dynamic placeholders.',
      accentColors: [accentColor, '#60a5fa', '#10b981', '#f59e0b', '#f43f5e'],
      themeStyle: initialTemplate?.themeStyle || {
        bg: 'linear-gradient(135deg, #0b1120 0%, #111827 55%, #172554 100%)',
        text: '#ffffff',
        accent: accentColor,
        tagBg: 'rgba(96, 165, 250, 0.14)',
        tagBorder: 'rgba(96, 165, 250, 0.25)',
      },
      slides: slidesToSave,
      isCustom: true,
      canvasPreset,
      canvasWidth: detectedDims.width,
      canvasHeight: detectedDims.height,
      htmlTemplate: combinedRawTemplate,
      showAuthorHeader: includeAuthor,
      createdAt: initialTemplate?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    onSaveTemplate(newTemplate);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-300 max-w-6xl w-full max-h-[92vh] flex flex-col overflow-hidden animate-scale-up">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50/70 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-neutral-900 text-white flex items-center justify-center shadow-sm">
              <Layout className="w-4 h-4 text-blue-400" />
            </div>
            <div>
              <h2 className="font-heading font-extrabold text-base text-neutral-900">
                {mode === 'edit'
                  ? 'Edit Custom Template'
                  : mode === 'save_as'
                  ? 'Save Current Design as My Template'
                  : 'Create New Reusable Template'}
              </h2>
              <p className="text-xs text-slate-500">
                Build with HTML, CSS &amp; dynamic placeholders. Saved templates stay completely intact when AI generates copy.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 grid grid-cols-12 gap-6">
          {/* Left: Metadata + HTML/CSS Code Editor */}
          <div className="col-span-12 lg:col-span-7 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                  Template Name *
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full h-9 px-3 bg-white border border-slate-300 rounded-lg text-xs font-bold text-neutral-900 focus:border-blue-600 outline-none"
                  placeholder="e.g., Founder Dark Authority"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                  Badge Label
                </label>
                <input
                  type="text"
                  value={badge}
                  onChange={(e) => setBadge(e.target.value)}
                  className="w-full h-9 px-3 bg-white border border-slate-300 rounded-lg text-xs font-semibold text-neutral-900 focus:border-blue-600 outline-none"
                  placeholder="e.g., Custom Brand"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                Description
              </label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full h-9 px-3 bg-white border border-slate-300 rounded-lg text-xs text-neutral-900 focus:border-blue-600 outline-none"
                placeholder="Short summary of when to use this template..."
              />
            </div>

            {/* Canvas Aspect Ratio & Size Controls */}
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                  Canvas Aspect Ratio &amp; Size
                </span>
                <div className="flex items-center gap-2">
                  <label className="text-[11px] text-slate-500 font-semibold flex items-center gap-1.5">
                    <span>Accent:</span>
                    <input
                      type="color"
                      value={accentColor}
                      onChange={(e) => setAccentColor(e.target.value)}
                      className="w-6 h-6 rounded border border-slate-300 cursor-pointer p-0 bg-transparent"
                    />
                  </label>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {Object.values(CANVAS_PRESETS).map((preset) => (
                  <button
                    key={preset.key}
                    type="button"
                    onClick={() => handleCanvasPresetChange(preset.key)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all ${
                      canvasPreset === preset.key
                        ? 'bg-neutral-900 text-white border-neutral-900'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {preset.shortLabel}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-0.5">
                    Width (px)
                  </label>
                  <input
                    type="number"
                    min={200}
                    max={2000}
                    value={canvasWidth}
                    onChange={(e) => handleDimensionChange(Number(e.target.value), canvasHeight)}
                    className="w-full h-8 px-2.5 bg-white border border-slate-300 rounded-lg text-xs font-mono font-bold text-neutral-900"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-0.5">
                    Height (px)
                  </label>
                  <input
                    type="number"
                    min={200}
                    max={2400}
                    value={canvasHeight}
                    onChange={(e) => handleDimensionChange(canvasWidth, Number(e.target.value))}
                    className="w-full h-8 px-2.5 bg-white border border-slate-300 rounded-lg text-xs font-mono font-bold text-neutral-900"
                  />
                </div>
              </div>
            </div>

            {/* Variable Chips */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-slate-600 uppercase">
                  Click to Insert Variable Placeholder
                </span>
                <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setCodeTab('html')}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-bold flex items-center gap-1 ${
                      codeTab === 'html'
                        ? 'bg-white text-neutral-900 shadow-sm'
                        : 'text-slate-600'
                    }`}
                  >
                    <Code2 className="w-3 h-3" />
                    <span>HTML Markup</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setCodeTab('css')}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-bold flex items-center gap-1 ${
                      codeTab === 'css'
                        ? 'bg-white text-neutral-900 shadow-sm'
                        : 'text-slate-600'
                    }`}
                  >
                    <Palette className="w-3 h-3" />
                    <span>CSS Styles</span>
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap gap-1">
                {TEMPLATE_VARIABLES.map((v) => (
                  <button
                    key={v.token}
                    type="button"
                    onClick={() => insertToken(v.token)}
                    className="px-2 py-0.5 rounded-md bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 font-mono text-[10px] font-bold transition-colors"
                    title={`Insert ${v.label}`}
                  >
                    {v.token}
                  </button>
                ))}
              </div>
            </div>

            {/* Code Editor */}
            {codeTab === 'html' ? (
              <textarea
                ref={htmlTextareaRef}
                rows={12}
                value={htmlCode}
                onChange={(e) => setHtmlCode(e.target.value)}
                className="w-full p-3.5 !bg-slate-900 !text-emerald-400 font-mono text-xs rounded-xl !border-slate-700 focus:!border-blue-500 outline-none leading-relaxed resize-y"
                placeholder='<div class="carousel-slide">...</div>'
              />
            ) : (
              <textarea
                ref={cssTextareaRef}
                rows={12}
                value={cssCode}
                onChange={(e) => setCssCode(e.target.value)}
                className="w-full p-3.5 !bg-slate-900 !text-sky-300 font-mono text-xs rounded-xl !border-slate-700 focus:!border-blue-500 outline-none leading-relaxed resize-y"
                placeholder=".carousel-slide { width: 360px; height: 450px; ... }"
              />
            )}
          </div>

          {/* Right: Live Scaled Preview */}
          <div className="col-span-12 lg:col-span-5 flex flex-col space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-purple-600" />
                <span>Live Template Preview</span>
              </span>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-mono font-semibold text-slate-500">
                  {detectedDims.width} × {detectedDims.height}px
                </span>
                <button
                  type="button"
                  onClick={handleRecompilePreview}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border flex items-center gap-1 transition-all ${
                    justRecompiled
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                      : 'bg-blue-50 hover:bg-blue-100 text-blue-700 border-blue-200'
                  }`}
                  title="Force recompile HTML, CSS & dimensions into Live Preview"
                >
                  <RefreshCw className={`w-3 h-3 ${justRecompiled ? 'animate-spin' : ''}`} />
                  <span>{justRecompiled ? 'Recompiled!' : 'Recompile'}</span>
                </button>
              </div>
            </div>

            <ScaledSlidePreview
              html={compiledPreviewHtml}
              maxHeight={460}
              showDimensionBadge
              compileKey={compileNonce}
            />

            <p className="text-[11px] text-slate-500 leading-relaxed">
              Preview uses sample values to test your <code className="font-mono text-slate-700">{'{{variables}}'}</code> and profile identity (<code className="font-mono text-slate-700">{'{{avatar}}'}</code>, <code className="font-mono text-slate-700">{'{{name}}'}</code>, <code className="font-mono text-slate-700">{'{{handle}}'}</code>).
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-slate-200 bg-slate-50/70 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="btn btn-secondary text-xs"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="btn btn-primary text-xs flex items-center gap-2"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{mode === 'edit' ? 'Update Saved Template' : 'Save Template & Use'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
