import type { InhouseTemplate } from './carouselTemplates';

const SVG_STARBURST_BLACK = `<svg width="28" height="28" viewBox="0 0 40 40" fill="none"><circle cx="20" cy="20" r="20" fill="#111111"/><path d="M20 5L22.2 16.5L33.5 11.5L23.5 19.5L35 22L23.5 23.5L31 33L21 24.5L19 35L17.8 24L7 30.5L16.2 21.5L5.5 18L16.5 16.8L11 7.5L18.5 15.8Z" fill="#ffffff"/></svg>`;

const SVG_PAPERCLIP = `<svg width="26" height="44" viewBox="0 0 26 44" fill="none"><path d="M18 11V30C18 35.5 13.5 40 8 40C2.5 40 2 35.5 2 30V10C2 5.5 5.6 2 10 2C14.4 2 18 5.5 18 10V27C18 29.8 15.8 32 13 32C10.2 32 8 29.8 8 27V11" stroke="#cbd5e1" stroke-width="2.4" stroke-linecap="round"/><path d="M17 11V30C17 35 13 39 8 39" stroke="#475569" stroke-width="1" stroke-linecap="round"/></svg>`;

// ----------------------------------------------------------------------------
// 1. BEIGE & CRIMSON EDITORIAL COURSE
// ----------------------------------------------------------------------------
const beigeRedCoverHtml = `<style>
  .carousel-slide {
    width: 360px; height: 450px; background: #f2f1ed; color: #2b2927;
    font-family: 'Inter', -apple-system, sans-serif; padding: 28px 26px;
    display: flex; flex-direction: column; justify-content: space-between;
    position: relative; overflow: hidden; box-sizing: border-box;
  }
  .top-bar { display: flex; justify-content: space-between; align-items: center; }
  .kicker-pill { font-size: 9.5px; letter-spacing: 0.14em; text-transform: uppercase; color: #78716c; font-weight: 700; }
  .arrow-pill { background: #c9c7c3; color: #ffffff; border-radius: 999px; padding: 4px 11px; font-size: 12px; font-weight: 700; }
  .hero-wrap { display: flex; align-items: center; gap: 14px; flex: 1; padding: 12px 0; }
  .hero-left { flex: 1; z-index: 2; }
  .eyebrow { font-family: 'Georgia', serif; font-style: italic; font-size: 19px; color: #57534e; margin-bottom: 4px; line-height: 1.15; }
  .headline { font-family: 'Georgia', serif; font-style: italic; font-weight: 800; font-size: 34px; color: {{accent}}; line-height: 0.98; margin: 0 0 14px 0; letter-spacing: -0.02em; }
  .body { font-size: 14px; color: #44403c; line-height: 1.45; margin: 0; font-weight: 500; }
  .tablet-edge {
    position: absolute; right: -42px; top: 108px; width: 112px; height: 215px;
    background: #1c1917; border-radius: 16px; padding: 6px;
    transform: rotate(7deg); box-shadow: -8px 16px 28px rgba(0,0,0,0.18);
  }
  .tablet-screen {
    width: 100%; height: 100%; border-radius: 10px;
    background: linear-gradient(160deg, #e7e5e4 0%, #d6d3d1 100%);
    padding: 12px 10px; display: flex; flex-direction: column; justify-content: space-between;
  }
  .tablet-stat { font-family: 'Georgia', serif; font-size: 22px; font-weight: 800; color: {{accent}}; }
  .tablet-caption { font-size: 9px; color: #57534e; font-weight: 600; text-transform: uppercase; letter-spacing: 0.08em; }
  .slide-footer { display: flex; align-items: center; gap: 12px; font-size: 11px; color: #57534e; font-weight: 500; }
  .brand-lockup { display: inline-flex; align-items: center; gap: 7px; }
  .brand-logo { width: 20px; height: 20px; border-radius: 5px; object-fit: cover; flex-shrink: 0; }
  .footer-rule { flex: 1; height: 1px; background: #44403c; opacity: 0.55; }
</style>
<div class="carousel-slide">
  <div class="top-bar">
    <span class="kicker-pill">{{tag}}</span>
    <span class="arrow-pill">→</span>
  </div>
  <div class="hero-wrap">
    <div class="hero-left">
      <div class="eyebrow brand-lockup">{{#if avatar}}<img class="brand-logo" src="{{avatar}}" alt="{{name}}" />{{/if}}<span>{{name}} Presents</span></div>
      <h1 class="headline">{{headline}}</h1>
      <p class="body">{{body}}</p>
    </div>
    <div class="tablet-edge">
      <div class="tablet-screen">
        <span class="tablet-caption">{{footer_right}}</span>
        <span class="tablet-stat">{{stat}}</span>
      </div>
    </div>
  </div>
  <div class="slide-footer">
    <span class="brand-lockup">{{#if avatar}}<img class="brand-logo" src="{{avatar}}" alt="{{name}}" />{{/if}}<span>{{footer_left}}</span></span>
    <div class="footer-rule"></div>
  </div>
</div>`;

const beigeRedInnerHtml = `<style>
  .carousel-slide {
    width: 360px; height: 450px; background: #f2f1ed; color: #2b2927;
    font-family: 'Inter', -apple-system, sans-serif; padding: 28px 26px;
    display: flex; flex-direction: column; justify-content: space-between;
    position: relative; overflow: hidden; box-sizing: border-box;
  }
  .top-wrap { display: flex; flex-direction: column; gap: 14px; }
  .top-bar { display: flex; justify-content: space-between; align-items: center; }
  .tag { font-size: 10px; letter-spacing: 0.14em; text-transform: uppercase; color: #78716c; font-weight: 700; }
  .arrow-pill { background: #c9c7c3; color: #ffffff; border-radius: 999px; padding: 4px 11px; font-size: 12px; font-weight: 700; }
  .top-rule { height: 1px; width: 100%; background: #44403c; opacity: 0.45; }
  .mid-wrap { display: flex; align-items: center; justify-content: flex-end; flex: 1; position: relative; }
  .tablet-left {
    position: absolute; left: -56px; width: 112px; height: 205px;
    background: #1c1917; border-radius: 16px; padding: 6px; transform: rotate(6deg);
    box-shadow: 8px 14px 26px rgba(0,0,0,0.16);
  }
  .tablet-screen { width: 100%; height: 100%; border-radius: 10px; background: linear-gradient(150deg, #e7e5e4, #d6d3d1); padding: 12px; display: flex; align-items: flex-end; justify-content: flex-end; }
  .tablet-num { font-family: 'Georgia', serif; font-size: 20px; font-weight: 800; color: {{accent}}; }
  .content-right { width: 72%; text-align: right; z-index: 2; }
  .headline { font-family: 'Georgia', serif; font-style: italic; font-weight: 800; font-size: 26px; color: {{accent}}; line-height: 1.1; margin: 0 0 12px 0; }
  .body { font-size: 14.5px; color: #3f3b37; line-height: 1.5; margin: 0; font-weight: 400; }
  .slide-footer { display: flex; align-items: center; gap: 12px; font-size: 11px; color: #57534e; }
  .brand-lockup { display: inline-flex; align-items: center; gap: 7px; }
  .brand-logo { width: 18px; height: 18px; border-radius: 5px; object-fit: cover; flex-shrink: 0; }
  .footer-rule { flex: 1; height: 1px; background: #44403c; opacity: 0.55; }
</style>
<div class="carousel-slide">
  <div class="top-wrap">
    <div class="top-bar">
      <span class="tag">{{tag}}</span>
      <span class="arrow-pill">{{footer_right}}</span>
    </div>
    <div class="top-rule"></div>
  </div>
  <div class="mid-wrap">
    <div class="tablet-left">
      <div class="tablet-screen"><span class="tablet-num">{{stat}}</span></div>
    </div>
    <div class="content-right">
      <h2 class="headline">{{headline}}</h2>
      <p class="body">{{body}}</p>
    </div>
  </div>
  <div class="slide-footer">
    <div class="footer-rule"></div>
    <span class="brand-lockup">{{#if avatar}}<img class="brand-logo" src="{{avatar}}" alt="{{name}}" />{{/if}}<span>{{footer_left}}</span></span>
  </div>
</div>`;

// ----------------------------------------------------------------------------
// 2. SAGE & CREAM STICKY MINIMALIST
// ----------------------------------------------------------------------------
const sageCoverHtml = `<style>
  .carousel-slide {
    width: 360px; height: 450px; background: #f6efe4; color: #111111;
    font-family: 'Inter', -apple-system, sans-serif; padding: 28px;
    display: flex; flex-direction: column; justify-content: space-between;
    position: relative; box-sizing: border-box;
  }
  .top-row { display: flex; justify-content: space-between; align-items: center; }
  .brand-logo { width: 28px; height: 28px; border-radius: 8px; object-fit: cover; flex-shrink: 0; }
  .tag { font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.1em; color: #4b5563; }
  .hero { flex: 1; display: flex; flex-direction: column; justify-content: center; gap: 6px; }
  .kicker { font-size: 24px; font-weight: 500; letter-spacing: -0.02em; color: #111111; }
  .highlight-box {
    display: inline-block; width: fit-content; background: {{accent}};
    padding: 3px 10px; font-size: 26px; font-weight: 800; letter-spacing: -0.03em; line-height: 1.1; color: #111111;
  }
  .headline { font-size: 27px; font-weight: 600; line-height: 1.12; letter-spacing: -0.03em; margin: 4px 0 6px 0; }
  .body { font-size: 13px; color: #374151; line-height: 1.48; margin: 0; max-width: 92%; }
  .slide-footer { display: flex; justify-content: space-between; align-items: center; font-size: 11px; font-weight: 700; color: #111111; }
</style>
<div class="carousel-slide">
  <div class="top-row">
    <span class="tag">{{tag}}</span>
    {{#if avatar}}<img class="brand-logo" src="{{avatar}}" alt="{{name}}" />{{else}}${SVG_STARBURST_BLACK}{{/if}}
  </div>
  <div class="hero">
    <div class="kicker">{{name}} Guide</div>
    {{#if stat}}<div class="highlight-box">{{stat}}</div>{{/if}}
    <h1 class="headline">{{headline}}</h1>
    <p class="body">{{body}}</p>
  </div>
  <div class="slide-footer">
    <span>{{footer_left}}</span>
    <span>{{footer_right}}</span>
  </div>
</div>`;

const sageStickyInnerHtml = `<style>
  .carousel-slide {
    width: 360px; height: 450px; background: #f6efe4; color: #111111;
    font-family: 'Inter', -apple-system, sans-serif; padding: 28px;
    display: flex; flex-direction: column; justify-content: space-between;
    position: relative; box-sizing: border-box;
  }
  .top-row { display: flex; justify-content: space-between; align-items: center; }
  .brand-logo { width: 28px; height: 28px; border-radius: 8px; object-fit: cover; flex-shrink: 0; }
  .tag { font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.1em; color: #4b5563; }
  .headline { font-size: 21px; font-weight: 700; letter-spacing: -0.02em; line-height: 1.22; margin: 10px 0 14px 0; }
  .sticky-card {
    background: #b5ca99; padding: 22px 20px; border-radius: 4px;
    transform: rotate(-1.5deg); box-shadow: 0 10px 22px rgba(0,0,0,0.08);
    position: relative; margin: auto 0;
  }
  .tape {
    position: absolute; top: -12px; left: 44%; width: 34px; height: 22px;
    background: rgba(210, 224, 185, 0.85); transform: rotate(10deg);
  }
  .sticky-stat { font-family: 'Georgia', serif; font-weight: 800; font-size: 16px; color: #111111; margin-bottom: 6px; }
  .body { font-family: 'Georgia', serif; font-size: 14.5px; line-height: 1.5; color: #1f2937; margin: 0; }
  .slide-footer { display: flex; justify-content: space-between; font-size: 11px; font-weight: 700; color: #111111; }
</style>
<div class="carousel-slide">
  <div class="top-row">
    <span class="tag">{{tag}}</span>
    {{#if avatar}}<img class="brand-logo" src="{{avatar}}" alt="{{name}}" />{{else}}${SVG_STARBURST_BLACK}{{/if}}
  </div>
  <div>
    <h2 class="headline">{{headline}}</h2>
  </div>
  <div class="sticky-card">
    <div class="tape"></div>
    {{#if stat}}<div class="sticky-stat">{{stat}}</div>{{/if}}
    <p class="body">{{body}}</p>
  </div>
  <div class="slide-footer">
    <span>{{footer_left}}</span>
    <span>{{footer_right}}</span>
  </div>
</div>`;

// ----------------------------------------------------------------------------
// 3. SWISS BLACK & HIGHLIGHTER FONT PAIRINGS
// ----------------------------------------------------------------------------
const editorialFontHtml = `<style>
  .carousel-slide {
    width: 360px; height: 450px; background: #ffffff; color: #18181b;
    font-family: 'Inter', -apple-system, sans-serif; padding: 30px 28px;
    display: flex; flex-direction: column; justify-content: space-between;
    text-align: center; box-sizing: border-box; border: 1px solid #e5e7eb;
  }
  .top-micro { font-size: 10.5px; letter-spacing: 0.14em; text-transform: uppercase; color: #3f3f46; font-weight: 600; }
  .center-stack { display: flex; flex-direction: column; align-items: center; gap: 12px; margin: auto 0; }
  .burst { color: #18181b; font-size: 32px; line-height: 1; }
  .brand-logo { width: 34px; height: 34px; border-radius: 8px; object-fit: cover; }
  .headline { font-size: 30px; font-weight: 800; line-height: 1.04; letter-spacing: -0.04em; margin: 0; color: #111827; }
  .highlight-chip {
    background: {{accent}}; color: #18181b; font-weight: 700; font-size: 13px;
    padding: 4px 12px; transform: rotate(-1.5deg); display: inline-block;
  }
  .body { font-family: 'Georgia', serif; font-size: 13.5px; line-height: 1.5; color: #3f3f46; margin: 4px 0 0 0; max-width: 92%; }
  .slide-footer { display: flex; justify-content: space-between; align-items: center; font-size: 10.5px; font-weight: 600; color: #3f3f46; letter-spacing: 0.04em; }
</style>
<div class="carousel-slide">
  <div class="top-micro">{{tag}}</div>
  <div class="center-stack">
    {{#if avatar}}<img class="brand-logo" src="{{avatar}}" alt="{{name}}" />{{else}}<div class="burst">✳</div>{{/if}}
    <h1 class="headline">{{headline}}</h1>
    {{#if stat}}<div class="highlight-chip">[ {{stat}} ]</div>{{/if}}
    <p class="body">{{body}}</p>
  </div>
  <div class="slide-footer">
    <span>{{handle}}</span>
    <span>{{footer_left}} • {{footer_right}}</span>
  </div>
</div>`;

// ----------------------------------------------------------------------------
// 4. COBALT BLUE & LIME GRID MICROBLOG
// ----------------------------------------------------------------------------
const cobaltGridHtml = `<style>
  .carousel-slide {
    width: 360px; height: 450px; background-color: #1126b8;
    background-image: linear-gradient(rgba(0,0,0,0.22) 1px, transparent 1px), linear-gradient(90deg, rgba(0,0,0,0.22) 1px, transparent 1px);
    background-size: 20px 20px; color: #ffffff;
    font-family: 'Montserrat', 'Inter', sans-serif; padding: 28px;
    display: flex; flex-direction: column; justify-content: space-between;
    position: relative; overflow: hidden; box-sizing: border-box;
  }
  .top-row { display: flex; justify-content: space-between; align-items: center; font-size: 10.5px; letter-spacing: 0.16em; text-transform: uppercase; font-weight: 700; }
  .center-wrap { display: flex; flex-direction: column; gap: 12px; margin: auto 0; z-index: 2; }
  .num-row { display: flex; align-items: flex-start; gap: 12px; }
  .lime-badge {
    background: {{accent}}; color: #1126b8; font-weight: 900; font-size: 20px;
    padding: 8px 13px; border-radius: 10px; line-height: 1; flex-shrink: 0;
  }
  .headline { font-size: 27px; font-weight: 900; text-transform: uppercase; line-height: 0.98; letter-spacing: -0.02em; margin: 0; color: #ffffff; }
  .body { font-family: 'Inter', sans-serif; font-size: 13.5px; line-height: 1.5; color: rgba(255,255,255,0.92); margin: 0; font-weight: 400; }
  .swoosh { position: absolute; right: -12px; top: 155px; opacity: 0.92; }
  .slide-footer { display: flex; align-items: center; justify-content: space-between; font-size: 10.5px; letter-spacing: 0.14em; text-transform: uppercase; font-weight: 700; }
  .brand-lockup { display: inline-flex; align-items: center; gap: 7px; }
  .brand-logo { width: 20px; height: 20px; border-radius: 5px; object-fit: cover; flex-shrink: 0; }
  .star-lime { color: {{accent}}; font-size: 18px; margin-right: 6px; }
</style>
<div class="carousel-slide">
  <div class="top-row">
    <span class="brand-lockup">{{#if avatar}}<img class="brand-logo" src="{{avatar}}" alt="{{name}}" />{{/if}}<span>{{name}}</span></span>
    <span>{{tag}}</span>
  </div>
  <svg class="swoosh" width="90" height="120" viewBox="0 0 90 120" fill="none"><path d="M12 36C34 4 64 18 46 66C32 104 52 118 88 92" stroke="{{accent}}" stroke-width="7" stroke-linecap="round"/></svg>
  <div class="center-wrap">
    <div class="num-row">
      {{#if stat}}<div class="lime-badge">{{stat}}</div>{{/if}}
      <h1 class="headline">{{headline}}</h1>
    </div>
    <p class="body">{{body}}</p>
  </div>
  <div class="slide-footer">
    <div class="brand-lockup">{{#if avatar}}<img class="brand-logo" src="{{avatar}}" alt="{{name}}" />{{else}}<span class="star-lime">✳</span>{{/if}}<span>{{footer_left}}</span></div>
    <span>{{footer_right}}</span>
  </div>
</div>`;

// ----------------------------------------------------------------------------
// 5. ESPRESSO & CREAM POLAROID FOLDER
// ----------------------------------------------------------------------------
const espressoFolderHtml = `<style>
  .carousel-slide {
    width: 360px; height: 450px; background: #2c1719; color: #2c1719;
    font-family: 'Inter', -apple-system, sans-serif; padding: 22px 20px 0 0;
    display: flex; flex-direction: column; justify-content: space-between;
    position: relative; overflow: hidden; box-sizing: border-box;
  }
  .top-meta { padding: 0 18px 12px 24px; display: flex; justify-content: space-between; align-items: center; font-size: 9.5px; color: #f5efe6; text-transform: uppercase; letter-spacing: 0.08em; line-height: 1.3; }
  .brand-lockup { display: inline-flex; align-items: center; gap: 6px; }
  .brand-logo-xs { width: 16px; height: 16px; border-radius: 4px; object-fit: cover; flex-shrink: 0; }
  .folder-shell {
    flex: 1; background: #dad1bd; border-top-right-radius: 16px; border-top-left-radius: 16px;
    margin-left: 34px; padding: 20px 22px 22px 22px;
    display: flex; flex-direction: column; justify-content: space-between; position: relative;
    box-shadow: -8px 0 0 #ffffff, -16px 8px 0 #dad1bd;
  }
  .step-tab {
    position: absolute; left: -34px; top: 44px; writing-mode: vertical-rl; transform: rotate(180deg);
    background: #dad1bd; color: #2c1719; padding: 12px 6px; border-radius: 10px 0 0 10px;
    font-size: 10px; font-weight: 800; letter-spacing: 0.1em; text-transform: uppercase;
  }
  .polaroid {
    align-self: flex-end; width: 126px; background: #ffffff; padding: 8px 8px 18px 8px;
    box-shadow: 0 10px 20px rgba(0,0,0,0.18); transform: rotate(2.5deg); position: relative;
  }
  .clip-wrap { position: absolute; top: -18px; left: 16px; }
  .polaroid-inner {
    width: 100%; height: 96px; background: linear-gradient(135deg, #4b2b2f, #2c1719);
    display: flex; align-items: center; justify-content: center; color: #f5efe6; font-weight: 800; font-size: 20px; overflow: hidden;
  }
  .polaroid-inner img { width: 100%; height: 100%; object-fit: cover; }
  .badge-circle {
    width: 38px; height: 38px; border-radius: 999px; background: {{accent}}; color: #ffffff;
    display: flex; align-items: center; justify-content: center; font-weight: 900; font-size: 17px; margin-bottom: 8px;
  }
  .headline { font-family: 'Georgia', serif; font-size: 25px; font-weight: 600; line-height: 1.08; color: #1f1213; margin: 0 0 8px 0; letter-spacing: -0.02em; }
  .body { font-size: 10.5px; text-transform: uppercase; letter-spacing: 0.05em; line-height: 1.45; color: #2c1719; margin: 0; font-weight: 600; }
  .folder-foot { display: flex; justify-content: space-between; font-size: 10px; font-weight: 700; color: #574845; padding-top: 8px; }
</style>
<div class="carousel-slide">
  <div class="top-meta">
    <span>{{tag}}</span>
    <span class="brand-lockup">{{#if avatar}}<img class="brand-logo-xs" src="{{avatar}}" alt="{{name}}" />{{/if}}<span>BY: <strong>{{name}}</strong></span></span>
  </div>
  <div class="folder-shell">
    <div class="step-tab">{{footer_right}}</div>
    <div class="polaroid">
      <div class="clip-wrap">${SVG_PAPERCLIP}</div>
      <div class="polaroid-inner">
        {{#if avatar}}<img src="{{avatar}}" alt="{{name}}" />{{else}}<span>{{stat}}</span>{{/if}}
      </div>
    </div>
    <div>
      {{#if stat}}<div class="badge-circle">{{stat}}</div>{{/if}}
      <h1 class="headline">{{headline}}</h1>
      <p class="body">{{body}}</p>
    </div>
    <div class="folder-foot">
      <span>{{handle}}</span>
      <span>{{footer_left}}</span>
    </div>
  </div>
</div>`;

// ----------------------------------------------------------------------------
// 6. CRINKLED PAPER & ELECTRIC NEON VOLT
// ----------------------------------------------------------------------------
const neonPaperHtml = `<style>
  .carousel-slide {
    width: 360px; height: 450px; background: linear-gradient(155deg, #f3f3f3 0%, #e5e5e5 55%, #ebebeb 100%);
    color: #09090b; font-family: 'Inter', -apple-system, sans-serif; padding: 28px;
    display: flex; flex-direction: column; justify-content: space-between;
    position: relative; overflow: hidden; box-sizing: border-box;
  }
  .halftone-br {
    position: absolute; right: -45px; bottom: -45px; width: 170px; height: 170px; border-radius: 999px;
    background-image: radial-gradient(#09090b 2.2px, transparent 2.2px); background-size: 9px 9px; opacity: 0.45;
  }
  .top-row { display: flex; justify-content: space-between; align-items: center; }
  .brand-lockup { display: inline-flex; align-items: center; gap: 7px; }
  .brand-logo { width: 20px; height: 20px; border-radius: 5px; object-fit: cover; flex-shrink: 0; }
  .author { font-size: 11px; font-weight: 800; letter-spacing: 0.06em; text-transform: uppercase; }
  .arrow-big { font-size: 28px; font-weight: 800; line-height: 1; }
  .center-wrap { display: flex; flex-direction: column; gap: 10px; z-index: 2; margin: auto 0; }
  .tag { font-size: 10px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.12em; color: #52525b; }
  .headline { font-size: 31px; font-weight: 800; line-height: 1.06; letter-spacing: -0.03em; margin: 0; }
  .neon-bar { display: inline-block; width: fit-content; background: {{accent}}; color: #09090b; padding: 4px 10px; font-size: 23px; font-weight: 900; letter-spacing: -0.02em; line-height: 1.1; }
  .body { font-size: 13.5px; line-height: 1.5; color: #27272a; margin: 6px 0 0 0; max-width: 92%; }
  .slide-footer { display: flex; justify-content: space-between; font-size: 10.5px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; z-index: 2; }
</style>
<div class="carousel-slide">
  <div class="halftone-br"></div>
  <div class="top-row">
    <div class="brand-lockup">{{#if avatar}}<img class="brand-logo" src="{{avatar}}" alt="{{name}}" />{{/if}}<span class="author">{{name}}</span></div>
    <span class="arrow-big">→</span>
  </div>
  <div class="center-wrap">
    <span class="tag">{{tag}}</span>
    <h1 class="headline">{{headline}}</h1>
    {{#if stat}}<div class="neon-bar">{{stat}}</div>{{/if}}
    <p class="body">{{body}}</p>
  </div>
  <div class="slide-footer">
    <span>{{footer_left}}</span>
    <span>{{footer_right}}</span>
  </div>
</div>`;

// ----------------------------------------------------------------------------
// 7. VERMILLION POP GRID MICROBLOG
// ----------------------------------------------------------------------------
const vermillionGridHtml = `<style>
  .carousel-slide {
    width: 360px; height: 450px; background-color: #ffffff;
    background-image: linear-gradient(#eeeeee 1px, transparent 1px), linear-gradient(90deg, #eeeeee 1px, transparent 1px);
    background-size: 24px 24px; color: #0f172a;
    font-family: 'Montserrat', 'Inter', sans-serif; padding: 26px;
    display: flex; flex-direction: column; justify-content: space-between;
    position: relative; overflow: hidden; box-sizing: border-box;
  }
  .top-row { display: flex; justify-content: space-between; align-items: center; }
  .brand-lockup { display: inline-flex; align-items: center; gap: 7px; }
  .brand-logo { width: 20px; height: 20px; border-radius: 5px; object-fit: cover; flex-shrink: 0; }
  .author { font-size: 10.5px; font-weight: 800; letter-spacing: 0.1em; text-transform: uppercase; }
  .tag-pill { background: #111111; color: #ffffff; padding: 5px 12px; border-radius: 999px; font-size: 9.5px; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase; }
  .center-wrap { display: flex; flex-direction: column; gap: 12px; margin: auto 0; z-index: 2; }
  .headline { font-size: 29px; font-weight: 900; text-transform: uppercase; line-height: 0.98; letter-spacing: -0.02em; margin: 0; color: #09090b; }
  .pop-box {
    background: {{accent}}; color: #ffffff; padding: 12px 15px; border-radius: 12px;
    font-family: 'Inter', sans-serif; font-size: 13px; line-height: 1.45; font-weight: 600;
    box-shadow: 0 8px 18px rgba(232, 62, 31, 0.22);
  }
  .pop-stat { font-size: 20px; font-weight: 900; font-style: italic; text-transform: uppercase; display: block; margin-bottom: 4px; }
  .slide-footer { display: flex; justify-content: space-between; align-items: center; font-size: 10.5px; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase; }
  .pill-arrow { border: 1.5px solid #111111; border-radius: 999px; padding: 4px 12px; font-size: 13px; font-weight: 800; }
</style>
<div class="carousel-slide">
  <div class="top-row">
    <div class="brand-lockup">{{#if avatar}}<img class="brand-logo" src="{{avatar}}" alt="{{name}}" />{{/if}}<span class="author">{{name}}</span></div>
    <span class="tag-pill">{{tag}}</span>
  </div>
  <div class="center-wrap">
    <h1 class="headline">{{headline}}</h1>
    <div class="pop-box">
      {{#if stat}}<span class="pop-stat">{{stat}}</span>{{/if}}
      <span>{{body}}</span>
    </div>
  </div>
  <div class="slide-footer">
    <span>{{footer_left}}</span>
    <span class="pill-arrow">{{footer_right}} →</span>
  </div>
</div>`;

// ----------------------------------------------------------------------------
// 8. TANGERINE DOT-MATRIX BOLD TIMELINE
// ----------------------------------------------------------------------------
const tangerineTimelineHtml = `<style>
  .carousel-slide {
    width: 360px; height: 450px; background-color: #eb4c25;
    background-image: radial-gradient(rgba(0,0,0,0.12) 2px, transparent 2px);
    background-size: 14px 14px; color: #0a102e;
    font-family: 'Montserrat', 'Inter', sans-serif; padding: 28px;
    display: flex; flex-direction: column; justify-content: space-between;
    position: relative; box-sizing: border-box;
  }
  .top-row { display: flex; justify-content: space-between; align-items: center; }
  .outline-pill { border: 1.5px solid #ffffff; color: #ffffff; border-radius: 999px; padding: 5px 14px; font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.1em; }
  .big-num { font-size: 28px; font-weight: 900; color: #ffffff; line-height: 1; }
  .center-wrap { display: flex; flex-direction: column; gap: 10px; margin: auto 0; }
  .stat-white { font-size: 24px; font-weight: 900; color: #ffffff; text-transform: uppercase; line-height: 1; }
  .headline { font-size: 28px; font-weight: 900; text-transform: uppercase; line-height: 1.02; letter-spacing: -0.02em; margin: 0; color: #0a102e; }
  .body { font-family: 'Inter', sans-serif; font-size: 13.5px; line-height: 1.5; color: #0a102e; font-weight: 600; margin: 0; }
  .timeline { display: flex; align-items: center; justify-content: space-between; padding-top: 8px; }
  .dot { width: 16px; height: 16px; border-radius: 999px; border: 3px solid #0a102e; background: #eb4c25; }
  .dot.filled { background: #ffffff; }
  .line { flex: 1; height: 3px; background: #0a102e; }
  .foot-meta { display: flex; justify-content: space-between; align-items: center; font-size: 10.5px; font-weight: 700; color: #0a102e; }
  .brand-lockup { display: inline-flex; align-items: center; gap: 6px; }
  .brand-logo-sm { width: 18px; height: 18px; border-radius: 5px; object-fit: cover; flex-shrink: 0; }
</style>
<div class="carousel-slide">
  <div class="top-row">
    <span class="outline-pill">{{tag}}</span>
    <span class="big-num">{{footer_right}}</span>
  </div>
  <div class="center-wrap">
    {{#if stat}}<div class="stat-white">{{stat}}</div>{{/if}}
    <h1 class="headline">{{headline}}</h1>
    <p class="body">{{body}}</p>
  </div>
  <div>
    <div class="timeline">
      <div class="dot filled"></div><div class="line"></div>
      <div class="dot"></div><div class="line"></div>
      <div class="dot"></div><div class="line"></div>
      <div class="dot filled"></div>
    </div>
    <div class="foot-meta" style="margin-top:8px;">
      <span class="brand-lockup">{{#if avatar}}<img class="brand-logo-sm" src="{{avatar}}" alt="{{name}}" />{{/if}}<span>{{name}}</span></span>
      <span>{{footer_left}}</span>
    </div>
  </div>
</div>`;

// ----------------------------------------------------------------------------
// 9. CRIMSON MEET THE FOUNDER STORY
// ----------------------------------------------------------------------------
const crimsonFounderHtml = `<style>
  .carousel-slide {
    width: 360px; height: 450px; background: #efeeec; color: #111111;
    font-family: 'Inter', -apple-system, sans-serif; padding: 28px;
    display: flex; flex-direction: column; justify-content: space-between;
    position: relative; overflow: hidden; box-sizing: border-box;
  }
  .aura-grid {
    position: absolute; right: 16px; top: 105px; width: 190px; height: 190px; border-radius: 999px;
    background-image: linear-gradient(rgba(0,0,0,0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(0,0,0,0.06) 1px, transparent 1px);
    background-size: 16px 16px; pointer-events: none;
  }
  .brand-row { display: flex; align-items: center; gap: 8px; font-size: 12px; font-weight: 800; color: #111111; }
  .brand-logo { width: 22px; height: 22px; border-radius: 6px; object-fit: cover; flex-shrink: 0; }
  .brand-mark { width: 16px; height: 16px; border-radius: 4px; background: {{accent}}; display: inline-block; }
  .center-wrap { display: flex; flex-direction: column; gap: 10px; z-index: 2; margin: auto 0; }
  .eyebrow { font-size: 17px; font-weight: 600; color: #111111; letter-spacing: -0.02em; }
  .headline { font-size: 36px; font-weight: 900; color: {{accent}}; line-height: 0.96; letter-spacing: -0.03em; margin: 0; }
  .meta-row { display: flex; align-items: center; gap: 8px; margin-top: 6px; }
  .chip { border: 1px solid #18181b; border-radius: 999px; padding: 4px 12px; font-size: 10px; font-weight: 700; }
  .chip-circle { width: 24px; height: 24px; border-radius: 999px; border: 1px solid #18181b; display: inline-flex; align-items: center; justify-content: center; font-size: 11px; }
  .body { font-size: 12.5px; line-height: 1.48; color: #27272a; margin: 4px 0 0 0; }
  .slide-footer { display: flex; justify-content: space-between; font-size: 10.5px; color: #18181b; font-weight: 600; }
</style>
<div class="carousel-slide">
  <div class="aura-grid"></div>
  <div class="brand-row">
    {{#if avatar}}<img class="brand-logo" src="{{avatar}}" alt="{{name}}" />{{else}}<span class="brand-mark"></span>{{/if}}
    <span>{{name}}</span>
  </div>
  <div class="center-wrap">
    {{#if stat}}<div class="eyebrow">{{stat}}</div>{{/if}}
    <h1 class="headline">{{headline}}</h1>
    <div class="meta-row">
      <span class="chip">{{tag}}</span>
      <span class="chip-circle">↗</span>
    </div>
    <p class="body">{{body}}</p>
  </div>
  <div class="slide-footer">
    <span>{{handle}}</span>
    <span>{{footer_left}} • {{footer_right}}</span>
  </div>
</div>`;

// ----------------------------------------------------------------------------
// 10. AMBER RIBBON & PAPER MICROBLOG
// ----------------------------------------------------------------------------
const amberPaperHtml = `<style>
  .carousel-slide {
    width: 360px; height: 450px; background: linear-gradient(160deg, #f7f7f7 0%, #eaeaea 100%);
    color: #09090b; font-family: 'Montserrat', 'Inter', sans-serif; padding: 26px;
    display: flex; flex-direction: column; justify-content: space-between;
    position: relative; box-sizing: border-box;
  }
  .top-row { display: flex; justify-content: space-between; align-items: center; font-size: 10.5px; font-weight: 700; color: #18181b; }
  .brand-lockup { display: inline-flex; align-items: center; gap: 7px; }
  .brand-logo { width: 20px; height: 20px; border-radius: 5px; object-fit: cover; flex-shrink: 0; }
  .center-wrap { display: flex; flex-direction: column; gap: 12px; margin: auto 0; }
  .ribbon {
    background: {{accent}}; color: #09090b; padding: 9px 14px;
    transform: rotate(-1.5deg); width: fit-content; max-width: 95%;
    font-size: 20px; font-weight: 900; text-transform: uppercase; letter-spacing: -0.01em; line-height: 1.05;
  }
  .headline-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
  .headline { font-size: 28px; font-weight: 900; text-transform: uppercase; line-height: 0.98; letter-spacing: -0.02em; margin: 0; color: #09090b; }
  .arrow-amber { font-size: 28px; font-weight: 900; color: {{accent}}; flex-shrink: 0; }
  .body { font-family: 'Inter', sans-serif; font-size: 13px; line-height: 1.48; color: #27272a; margin: 0; font-weight: 500; }
  .slide-footer { display: flex; align-items: center; gap: 12px; font-size: 10.5px; font-weight: 700; color: #18181b; }
  .amber-line { flex: 1; height: 4px; border-radius: 999px; background: {{accent}}; }
</style>
<div class="carousel-slide">
  <div class="top-row">
    <span class="brand-lockup">{{#if avatar}}<img class="brand-logo" src="{{avatar}}" alt="{{name}}" />{{/if}}<span>{{name}}</span></span>
    <span>{{footer_right}}</span>
  </div>
  <div class="center-wrap">
    <div class="ribbon">{{tag}}</div>
    <div class="headline-row">
      <h1 class="headline">{{headline}}</h1>
      <span class="arrow-amber">→</span>
    </div>
    {{#if stat}}<div style="font-size:15px;font-weight:800;color:#18181b;">{{stat}}</div>{{/if}}
    <p class="body">{{body}}</p>
  </div>
  <div class="slide-footer">
    <span>{{footer_left}}</span>
    <div class="amber-line"></div>
  </div>
</div>`;

export const NEW_INHOUSE_TEMPLATES: Record<string, InhouseTemplate> = {
  beigeRedCourse: {
    id: 'beigeRedCourse',
    name: 'Crimson Editorial',
    badge: 'Editorial & Course',
    category: 'Editorial & Story',
    description: 'Warm bone paper aesthetic with deep crimson serif typography and framed tablet device accents.',
    accentColors: ['#700d0d', '#991b1b', '#1e3a8a', '#0f766e', '#18181b'],
    canvasPreset: '4:5',
    canvasWidth: 360,
    canvasHeight: 450,
    htmlTemplate: beigeRedInnerHtml,
    themeStyle: {
      bg: '#f2f1ed',
      text: '#2b2927',
      accent: '#700d0d',
      tagBg: '#e7e5e4',
      tagBorder: '#d6d3d1',
      border: '1px solid #e7e5e4',
    },
    slides: [
      {
        id: 'brc-1',
        title: 'Cover Hook',
        tag: 'Framework Guide',
        stat: '5x',
        headline: 'What You Will Master Inside',
        body: 'Built for serious operators scaling with repeatable clarity.',
        footerText: 'crosstechsolutions.in',
        footerBadge: '01 / 04',
        customHtml: beigeRedCoverHtml,
      },
      {
        id: 'brc-2',
        title: 'Clear Direction',
        tag: 'Pillar 01',
        stat: '01',
        headline: 'Clear Direction',
        body: 'Know exactly what to execute first, in the right sequence — no more guessing.',
        footerText: 'crosstechsolutions.in',
        footerBadge: '02 / 04',
        customHtml: beigeRedInnerHtml,
      },
      {
        id: 'brc-3',
        title: 'Real Strategy',
        tag: 'Pillar 02',
        stat: '02',
        headline: 'Repeatable Systems',
        body: 'Proven positioning workflows tailored directly to your company identity and ideal buyers.',
        footerText: 'crosstechsolutions.in',
        footerBadge: '03 / 04',
        customHtml: beigeRedInnerHtml,
      },
      {
        id: 'brc-4',
        title: 'Final CTA',
        tag: 'Next Step',
        stat: 'Go',
        headline: 'Save & Apply Today',
        body: 'Put these steps in motion across your next sprint and measure compounding output.',
        footerText: 'crosstechsolutions.in',
        footerBadge: '04 / 04',
        customHtml: beigeRedInnerHtml,
      },
    ],
  },

  sageMinimal: {
    id: 'sageMinimal',
    name: 'Sage Notes Minimalist',
    badge: 'Minimal & Notes',
    category: 'Minimal & Editorial',
    description: 'Cream paper background paired with highlighted callout bars and taped sage sticky notes.',
    accentColors: ['#cbd968', '#b5ca99', '#fde047', '#93c5fd', '#fca5a5'],
    canvasPreset: '4:5',
    canvasWidth: 360,
    canvasHeight: 450,
    htmlTemplate: sageStickyInnerHtml,
    themeStyle: {
      bg: '#f6efe4',
      text: '#111111',
      accent: '#cbd968',
      tagBg: '#e8e2d5',
      tagBorder: '#d6cfc2',
    },
    slides: [
      {
        id: 'sage-1',
        title: 'Cover Hook',
        tag: 'Focus Field Notes',
        stat: 'Stay Focused',
        headline: 'How to Build Systems That Last',
        body: 'Simple daily habits outperform complex playbooks when consistency matters most.',
        footerText: 'crosstechsolutions.in',
        footerBadge: '01 / 04',
        customHtml: sageCoverHtml,
      },
      {
        id: 'sage-2',
        title: 'Sticky Note 1',
        tag: 'Step 01',
        stat: 'Eliminate Noise',
        headline: 'You sit down to ship... then distractions take over.',
        body: 'Audit what breaks deep execution first: notifications, unclear briefs, and reactive requests.',
        footerText: 'crosstechsolutions.in',
        footerBadge: '02 / 04',
        customHtml: sageStickyInnerHtml,
      },
      {
        id: 'sage-3',
        title: 'Sticky Note 2',
        tag: 'Step 02',
        stat: 'One Core Priority',
        headline: 'Focus on the single lever that compounds daily.',
        body: 'Lock your core message once in Brand Kit so every post reinforces the same narrative.',
        footerText: 'crosstechsolutions.in',
        footerBadge: '03 / 04',
        customHtml: sageStickyInnerHtml,
      },
      {
        id: 'sage-4',
        title: 'Takeaway',
        tag: 'Summary',
        stat: 'Start Simple',
        headline: 'Save this note for Monday morning.',
        body: 'Pick one high-leverage workflow and run it consistently all week.',
        footerText: 'crosstechsolutions.in',
        footerBadge: '04 / 04',
        customHtml: sageStickyInnerHtml,
      },
    ],
  },

  editorialFontPair: {
    id: 'editorialFontPair',
    name: 'Swiss Highlighter',
    badge: 'Swiss Clean',
    category: 'Minimal & Editorial',
    description: 'Clean white Swiss editorial canvas with starburst icon and highlighter yellow contrast tags.',
    accentColors: ['#fef69b', '#bef264', '#bae6fd', '#fecdd3', '#fed7aa'],
    canvasPreset: '4:5',
    canvasWidth: 360,
    canvasHeight: 450,
    htmlTemplate: editorialFontHtml,
    themeStyle: {
      bg: '#ffffff',
      text: '#18181b',
      accent: '#fef69b',
      tagBg: '#fef9c3',
      tagBorder: '#e5e7eb',
      border: '1px solid #e5e7eb',
    },
    slides: [
      {
        id: 'efp-1',
        title: 'Cover',
        tag: 'DESIGN & POSITIONING BRIEF',
        stat: 'updated for 2026',
        headline: 'Sharp Identity Systems',
        body: 'Swipe through the principles separating forgettable brands from category leaders.',
        footerText: 'Save Guide',
        footerBadge: '01 / 03',
        customHtml: editorialFontHtml,
      },
      {
        id: 'efp-2',
        title: 'Contrast Rule',
        tag: 'PRINCIPLE 01',
        stat: 'high-contrast clarity',
        headline: 'Lead With One Big Idea',
        body: 'Every slide needs one unmistakable focal point backed by tight, readable proof.',
        footerText: 'Brand Strategy',
        footerBadge: '02 / 03',
        customHtml: editorialFontHtml,
      },
      {
        id: 'efp-3',
        title: 'Wrap Up',
        tag: 'FOLLOW FOR MORE',
        stat: 'bookmark this framework',
        headline: 'Ship With Confidence',
        body: 'Generate tailored variations from your Brand Kit without losing visual discipline.',
        footerText: 'Follow Us',
        footerBadge: '03 / 03',
        customHtml: editorialFontHtml,
      },
    ],
  },

  cobaltGridMicroblog: {
    id: 'cobaltGridMicroblog',
    name: 'Cobalt Grid Microblog',
    badge: 'Microblog Bold',
    category: 'Microblog & Bold',
    description: 'Royal cobalt dot-grid blueprint canvas with condensed uppercase type and electric lime accents.',
    accentColors: ['#d9e600', '#38bdf8', '#fde047', '#4ade80', '#f472b6'],
    canvasPreset: '4:5',
    canvasWidth: 360,
    canvasHeight: 450,
    htmlTemplate: cobaltGridHtml,
    themeStyle: {
      bg: '#1126b8',
      text: '#ffffff',
      accent: '#d9e600',
      tagBg: 'rgba(217, 230, 0, 0.16)',
      tagBorder: '#d9e600',
    },
    slides: [
      {
        id: 'cgm-1',
        title: 'Cover Hook',
        tag: '2026 Playbook',
        stat: '01',
        headline: 'Crafting Content With Impact',
        body: 'Turn expertise into high-retention social carousels built around clear customer outcomes.',
        footerText: 'crosstechsolutions.in',
        footerBadge: '01 / 04',
        customHtml: cobaltGridHtml,
      },
      {
        id: 'cgm-2',
        title: 'Intention',
        tag: 'Rule #1',
        stat: '01',
        headline: 'Start With Intention',
        body: 'Know what you want your buyer to feel, think, or do after reading slide one.',
        footerText: 'crosstechsolutions.in',
        footerBadge: '02 / 04',
        customHtml: cobaltGridHtml,
      },
      {
        id: 'cgm-3',
        title: 'Structure',
        tag: 'Rule #2',
        stat: '02',
        headline: 'Keep Structure Tight',
        body: 'Replace dense paragraphs with scannable steps, metrics, and decisive takeaways.',
        footerText: 'crosstechsolutions.in',
        footerBadge: '03 / 04',
        customHtml: cobaltGridHtml,
      },
      {
        id: 'cgm-4',
        title: 'Execute',
        tag: 'Rule #3',
        stat: '→',
        headline: 'Publish & Measure',
        body: 'Consistency beats occasional brilliance. Save this grid and launch your next post.',
        footerText: 'crosstechsolutions.in',
        footerBadge: '04 / 04',
        customHtml: cobaltGridHtml,
      },
    ],
  },

  espressoFolder: {
    id: 'espressoFolder',
    name: 'Espresso Folder Tips',
    badge: 'Personal Brand',
    category: 'Personal Brand & Story',
    description: 'Deep espresso container with layered cream folder tabs, paperclip polaroid frame, and editorial serif headings.',
    accentColors: ['#3f1d21', '#7c2d12', '#1e3a8a', '#14532d', '#701a75'],
    canvasPreset: '4:5',
    canvasWidth: 360,
    canvasHeight: 450,
    htmlTemplate: espressoFolderHtml,
    themeStyle: {
      bg: '#2c1719',
      text: '#f5efe6',
      accent: '#3f1d21',
      tagBg: '#dad1bd',
      tagBorder: '#ffffff',
    },
    slides: [
      {
        id: 'ef-1',
        title: 'Folder Cover',
        tag: 'Brand Creation Insights',
        stat: '3',
        headline: 'Easy Steps to Build Your Brand',
        body: 'Start simple. Stay consistent across every touchpoint.',
        footerText: 'Swipe Folder',
        footerBadge: 'COVER',
        customHtml: espressoFolderHtml,
      },
      {
        id: 'ef-2',
        title: 'Step 1',
        tag: 'Personal Branding',
        stat: '1',
        headline: 'Know Your Niche',
        body: 'Focus on the exact problem you love solving and make your positioning unmistakable.',
        footerText: 'Step One',
        footerBadge: 'STEP 1',
        customHtml: espressoFolderHtml,
      },
      {
        id: 'ef-3',
        title: 'Step 2',
        tag: 'Personal Branding',
        stat: '2',
        headline: 'Share Real Proof',
        body: 'Document decisions, failures, and measurable results in your own voice.',
        footerText: 'Step Two',
        footerBadge: 'STEP 2',
        customHtml: espressoFolderHtml,
      },
    ],
  },

  neonPaperMicroblog: {
    id: 'neonPaperMicroblog',
    name: 'Neon Volt Paper',
    badge: 'Microblog Bold',
    category: 'Microblog & Bold',
    description: 'Tactile grey paper finish with halftone dot circles and electric volt highlight bars.',
    accentColors: ['#ccff00', '#fde047', '#38bdf8', '#fb923c', '#f472b6'],
    canvasPreset: '4:5',
    canvasWidth: 360,
    canvasHeight: 450,
    htmlTemplate: neonPaperHtml,
    themeStyle: {
      bg: '#ececec',
      text: '#09090b',
      accent: '#ccff00',
      tagBg: '#ccff00',
      tagBorder: '#d4d4d8',
    },
    slides: [
      {
        id: 'npm-1',
        title: 'Cover Hook',
        tag: 'Revenue Microblog',
        stat: 'That Actually Converts',
        headline: 'How to Create Content',
        body: 'Stop chasing vanity views and start publishing sharp insights your buyers bookmark.',
        footerText: 'crosstechsolutions.in',
        footerBadge: '01 / 04',
        customHtml: neonPaperHtml,
      },
      {
        id: 'npm-2',
        title: 'Audience',
        tag: 'Step 01',
        stat: 'Know Your Audience',
        headline: 'Speak Directly to Pain',
        body: 'Understand their bottlenecks and motivations — the clearer your angle, the faster trust builds.',
        footerText: 'crosstechsolutions.in',
        footerBadge: '02 / 04',
        customHtml: neonPaperHtml,
      },
      {
        id: 'npm-3',
        title: 'Offer Link',
        tag: 'Step 02',
        stat: 'Show Real Proof',
        headline: 'Turn Insights Into Pipeline',
        body: 'End every carousel with one clear next step connected directly to what your company delivers.',
        footerText: 'crosstechsolutions.in',
        footerBadge: '03 / 04',
        customHtml: neonPaperHtml,
      },
      {
        id: 'npm-4',
        title: 'CTA',
        tag: 'Takeaway',
        stat: 'Save & Share',
        headline: 'Execute With Precision',
        body: 'Bookmark this template and generate fresh ideas straight from your Brand Identity.',
        footerText: 'crosstechsolutions.in',
        footerBadge: '04 / 04',
        customHtml: neonPaperHtml,
      },
    ],
  },

  vermillionGridMicroblog: {
    id: 'vermillionGridMicroblog',
    name: 'Vermillion Grid Pop',
    badge: 'Business Grid',
    category: 'Microblog & Bold',
    description: 'Clean square grid paper with bold uppercase display headings and vibrant vermillion callout cards.',
    accentColors: ['#e83e1f', '#2563eb', '#16a34a', '#9333ea', '#09090b'],
    canvasPreset: '4:5',
    canvasWidth: 360,
    canvasHeight: 450,
    htmlTemplate: vermillionGridHtml,
    themeStyle: {
      bg: '#ffffff',
      text: '#09090b',
      accent: '#e83e1f',
      tagBg: '#111111',
      tagBorder: '#e5e7eb',
      border: '1px solid #e5e7eb',
    },
    slides: [
      {
        id: 'vgm-1',
        title: 'Cover Hook',
        tag: 'Business',
        stat: 'THAT WORKS',
        headline: 'Build A Business',
        body: 'Systems, positioning, and repeatable execution built around real customer pain points.',
        footerText: 'crosstechsolutions.in',
        footerBadge: '01 / 04',
        customHtml: vermillionGridHtml,
      },
      {
        id: 'vgm-2',
        title: 'Problem',
        tag: 'Lesson 01',
        stat: 'Solve Real Pain',
        headline: 'Start With The Problem',
        body: 'Great businesses solve costly problems. Before pitching features, clarify what bottleneck disappears.',
        footerText: 'crosstechsolutions.in',
        footerBadge: '02 / 04',
        customHtml: vermillionGridHtml,
      },
      {
        id: 'vgm-3',
        title: 'Systems',
        tag: 'Lesson 02',
        stat: 'Scale Cleanly',
        headline: 'Build Repeatable Loops',
        body: 'Standardize strategy, production, and analytics so output scales without adding manual chaos.',
        footerText: 'crosstechsolutions.in',
        footerBadge: '03 / 04',
        customHtml: vermillionGridHtml,
      },
      {
        id: 'vgm-4',
        title: 'Action',
        tag: 'Takeaway',
        stat: 'Ship Weekly',
        headline: 'Momentum Beats Guesswork',
        body: 'Save this framework and turn your next company insight into a 4-slide visual post.',
        footerText: 'crosstechsolutions.in',
        footerBadge: '04 / 04',
        customHtml: vermillionGridHtml,
      },
    ],
  },

  tangerineTimeline: {
    id: 'tangerineTimeline',
    name: 'Tangerine Bold Track',
    badge: 'Framework Bold',
    category: 'Frameworks & Growth',
    description: 'High-impact tangerine dot-matrix canvas with midnight navy headlines and a 4-node progress track.',
    accentColors: ['#0a102e', '#ffffff', '#fde047', '#18181b', '#e0f2fe'],
    canvasPreset: '4:5',
    canvasWidth: 360,
    canvasHeight: 450,
    htmlTemplate: tangerineTimelineHtml,
    themeStyle: {
      bg: '#eb4c25',
      text: '#ffffff',
      accent: '#0a102e',
      tagBg: 'rgba(255,255,255,0.18)',
      tagBorder: '#ffffff',
    },
    slides: [
      {
        id: 'tt-1',
        title: 'Cover Track',
        tag: 'Start Here',
        stat: 'WINS EVERY TIME',
        headline: 'First Step Execution',
        body: 'Decide clearly, start fast, refine in public, and finish every cycle.',
        footerText: 'Save & Swipe',
        footerBadge: '01',
        customHtml: tangerineTimelineHtml,
      },
      {
        id: 'tt-2',
        title: 'Step 02',
        tag: 'Start Here',
        stat: 'BEFORE YOU FEEL READY',
        headline: 'Ship Fast Today',
        body: 'There will always be reasons to wait for better timing. Clarity comes directly from launching.',
        footerText: 'Momentum',
        footerBadge: '02',
        customHtml: tangerineTimelineHtml,
      },
      {
        id: 'tt-3',
        title: 'Step 03',
        tag: 'Close Loop',
        stat: 'COMPOUNDING WINS',
        headline: 'Stay Consistent Daily',
        body: 'One focused playbook executed cleanly beats ten fragmented experiments.',
        footerText: 'Keep Going',
        footerBadge: '03',
        customHtml: tangerineTimelineHtml,
      },
    ],
  },

  crimsonFounder: {
    id: 'crimsonFounder',
    name: 'Crimson Founder Story',
    badge: 'Founder & Brand',
    category: 'Personal Brand & Story',
    description: 'Crisp off-white editorial grid with bold crimson headlines, pill chips, and founder narrative framing.',
    accentColors: ['#d80b0b', '#09090b', '#1d4ed8', '#047857', '#7c3aed'],
    canvasPreset: '4:5',
    canvasWidth: 360,
    canvasHeight: 450,
    htmlTemplate: crimsonFounderHtml,
    themeStyle: {
      bg: '#efeeec',
      text: '#111111',
      accent: '#d80b0b',
      tagBg: '#e4e4e7',
      tagBorder: '#18181b',
    },
    slides: [
      {
        id: 'cf-1',
        title: 'Founder Intro',
        tag: 'Founder Brief',
        stat: 'Meet The Vision',
        headline: 'Built To Last',
        body: 'The story behind a company built on curiosity, speed, and customer obsession.',
        footerText: 'crosstechsolutions.in',
        footerBadge: '01 / 04',
        customHtml: crimsonFounderHtml,
      },
      {
        id: 'cf-2',
        title: 'Why We Started',
        tag: 'Chapter 01',
        stat: 'The Gap We Saw',
        headline: 'Fixing Broken Ops',
        body: 'Teams spent more time wrestling disconnected tools than talking to real buyers.',
        footerText: 'crosstechsolutions.in',
        footerBadge: '02 / 04',
        customHtml: crimsonFounderHtml,
      },
      {
        id: 'cf-3',
        title: 'What Changed',
        tag: 'Chapter 02',
        stat: 'Our Approach',
        headline: 'Clarity Over Hype',
        body: 'Every workflow pairs your true brand identity with fast execution.',
        footerText: 'crosstechsolutions.in',
        footerBadge: '03 / 04',
        customHtml: crimsonFounderHtml,
      },
      {
        id: 'cf-4',
        title: 'Connect',
        tag: 'Join Us',
        stat: 'What Next',
        headline: 'Follow The Journey',
        body: 'Save this post or visit our site to see how we help operators scale cleanly.',
        footerText: 'crosstechsolutions.in',
        footerBadge: '04 / 04',
        customHtml: crimsonFounderHtml,
      },
    ],
  },

  amberActionPaper: {
    id: 'amberActionPaper',
    name: 'Amber Action Paper',
    badge: 'Strategy Paper',
    category: 'Frameworks & Growth',
    description: 'Light crinkled studio paper with angled golden-amber ribbon banners and bold condensed headlines.',
    accentColors: ['#faa600', '#f59e0b', '#10b981', '#3b82f6', '#ef4444'],
    canvasPreset: '4:5',
    canvasWidth: 360,
    canvasHeight: 450,
    htmlTemplate: amberPaperHtml,
    themeStyle: {
      bg: '#f2f2f2',
      text: '#09090b',
      accent: '#faa600',
      tagBg: '#fef3c7',
      tagBorder: '#f59e0b',
    },
    slides: [
      {
        id: 'aap-1',
        title: 'Cover Hook',
        tag: 'TURNING',
        stat: 'Strategy Playbook',
        headline: 'IDEAS INTO ACTION',
        body: 'Turn rough strategy notes into crisp, publish-ready execution across every channel.',
        footerText: 'crosstechsolutions.in',
        footerBadge: '01 / 04',
        customHtml: amberPaperHtml,
      },
      {
        id: 'aap-2',
        title: 'Step 1',
        tag: 'FOCUS FIRST',
        stat: '01 • Alignment',
        headline: 'AUDIT YOUR OFFER',
        body: 'Anchor every piece of content in the exact transformation your customers pay for.',
        footerText: 'crosstechsolutions.in',
        footerBadge: '02 / 04',
        customHtml: amberPaperHtml,
      },
      {
        id: 'aap-3',
        title: 'Step 2',
        tag: 'SYSTEMIZE',
        stat: '02 • Velocity',
        headline: 'SHIP EVERY WEEK',
        body: 'Consistent clarity builds compounding inbound demand far better than viral spikes.',
        footerText: 'crosstechsolutions.in',
        footerBadge: '03 / 04',
        customHtml: amberPaperHtml,
      },
      {
        id: 'aap-4',
        title: 'Takeaway',
        tag: 'SAVE THIS',
        stat: 'Ready To Launch',
        headline: 'TAKE THE FIRST STEP',
        body: 'Save this breakdown and customize the variables for your next campaign.',
        footerText: 'crosstechsolutions.in',
        footerBadge: '04 / 04',
        customHtml: amberPaperHtml,
      },
    ],
  },
};
