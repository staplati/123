(function () {
  "use strict";

  const STORAGE_KEY = "intl_econ_zh_tw_state_v1";

  const PARTS = [
    { id: 1, name: "第一篇：國際貿易理論", sub: "Ch. 1–8", cls: "p1" },
    { id: 2, name: "第二篇：國際貿易政策", sub: "Ch. 9–12", cls: "p2" },
    { id: 3, name: "第三篇：匯率與開放總體經濟學", sub: "Ch. 13–18", cls: "p3" },
    { id: 4, name: "第四篇：國際總體經濟政策", sub: "Ch. 19–22", cls: "p4" },
  ];

  function loadState() {
    const defaultSidebar = typeof window !== "undefined" ? window.innerWidth > 960 : true;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          quizAnswers: parsed.quizAnswers || {},
          theme: parsed.theme === "dark" ? "dark" : "light",
          script: parsed.script === "hans" ? "hans" : "hant",
          activeView: parsed.activeView || "overview",
          sidebarOpen: typeof parsed.sidebarOpen === "boolean" ? parsed.sidebarOpen : defaultSidebar,
        };
      }
    } catch (_) {}
    return {
      quizAnswers: {},
      theme: "light",
      script: "hant",
      activeView: "overview",
      sidebarOpen: defaultSidebar,
    };
  }

  let state = loadState();
  let activeModal = null; // null | 'search' | 'formulas' | 'glossary' | 'figure'
  let activeFigure = null; // { id, figNum, titleZh, captionZh }
  let searchQuery = "";
  let glossaryQuery = "";
  let glossaryPartFilter = 0;

  function tStr(str) {
    if (state.script === "hans" && typeof window.toSimplifiedZh === "function") {
      return window.toSimplifiedZh(str);
    }
    return str;
  }

  window.applyChineseScript = function (root) {
    if (!root || state.script !== "hans" || typeof window.toSimplifiedZh !== "function") return;
    const conv = window.toSimplifiedZh;
    const skipTags = new Set(["SCRIPT", "STYLE"]);
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        const parent = node.parentElement;
        if (!parent) return NodeFilter.FILTER_REJECT;
        if (skipTags.has(parent.tagName)) return NodeFilter.FILTER_REJECT;
        if (parent.closest(".katex, .katex-mathml, [data-no-t2s]")) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      },
    });
    const textNodes = [];
    let cur;
    while ((cur = walker.nextNode())) textNodes.push(cur);
    for (let i = 0; i < textNodes.length; i++) {
      const n = textNodes[i];
      if (/[\u4e00-\u9fff]/.test(n.nodeValue)) {
        n.nodeValue = conv(n.nodeValue);
      }
    }
    root.querySelectorAll("[placeholder], [title], [aria-label]").forEach((el) => {
      if (el.closest("[data-no-t2s]")) return;
      ["placeholder", "title", "aria-label"].forEach((attr) => {
        const v = el.getAttribute(attr);
        if (v && /[\u4e00-\u9fff]/.test(v)) el.setAttribute(attr, conv(v));
      });
    });
  };

  window.renderIntlMath = function (el) {
    if (!el) return;
    window.applyChineseScript(el);
    if (typeof window.renderMathInElement !== "function") return;
    try {
      window.renderMathInElement(el, {
        delimiters: [
          { left: "\\[", right: "\\]", display: true },
          { left: "\\(", right: "\\)", display: false },
        ],
        throwOnError: false,
      });
    } catch (_) {}
  };

  function renderDisplayFormula(eq) {
    const tex = eq && eq.latex ? tStr(eq.latex) : "";
    if (tex && window.katex && typeof window.katex.renderToString === "function") {
      try {
        return window.katex.renderToString(tex, { displayMode: true, throwOnError: false });
      } catch (_) {}
    }
    return tex ? `\\[${escHtml(tex)}\\]` : "";
  }

  function getFigureSrc(figId) {
    return (window.INTL_FIGURES || {})[figId] || "";
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {}
  }

  function escHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function formatParagraphs(text) {
    return String(text || "")
      .split(/\n{2,}/)
      .map((p) => p.trim())
      .filter(Boolean)
      .map((p) => `<p>${escHtml(p)}</p>`)
      .join("");
  }

  function getChapters() {
    return (window.INTL_CHAPTERS || []).slice().sort((a, b) => a.id - b.id);
  }

  function getChapter(id) {
    return getChapters().find((c) => c.id === Number(id));
  }

  function applyThemeAndBody() {
    const html = document.documentElement;
    html.classList.toggle("dark", state.theme === "dark");
    html.lang = state.script === "hans" ? "zh-Hans" : "zh-Hant";
    document.title = tStr("國際經濟學視覺化系統學習指南｜Krugman · Obstfeld · Melitz");

    document.body.classList.remove("part-1", "part-2", "part-3", "part-4");
    if (state.activeView !== "overview") {
      const ch = getChapter(state.activeView);
      if (ch) document.body.classList.add("part-" + ch.part);
    } else {
      document.body.classList.add("part-1");
    }
  }

  function setActiveView(view) {
    state.activeView = view;
    saveState();
    render();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function renderTopbar() {
    const isOv = state.activeView === "overview";
    return `
      <header class="topbar">
        <div class="topbar-left">
          <button class="icon-btn" id="btn-toggle-sidebar" title="切換章節目錄">☰ 目錄</button>
          <button class="brand-btn" id="btn-brand">
            <span class="brand-mark">IE</span>
            <span>
              <span class="brand-title">國際經濟學視覺化學習系統</span>
              <span class="brand-sub">Krugman · Obstfeld · Melitz · 全 22 章互動精解</span>
            </span>
          </button>
        </div>
        <div class="topbar-actions">
          <button class="pill-btn ${isOv ? "active" : ""}" id="btn-overview">🗺️ 全局地圖</button>
          <button class="pill-btn" id="btn-search">🔍 搜尋 <span class="kbd-hint">Ctrl+K</span></button>
          <button class="pill-btn" id="btn-formulas">📐 公式總表</button>
          <button class="pill-btn" id="btn-glossary">📖 詞彙表</button>
          <button class="icon-btn" id="btn-script" data-no-t2s="1" title="切換繁體／簡體中文">${state.script === "hans" ? "🌐 简 → 繁" : "🌐 繁 → 简"}</button>
          <button class="icon-btn" id="btn-theme" title="切換深淺主題">${state.theme === "dark" ? "☀️ 淺色" : "🌙 深色"}</button>
        </div>
      </header>
    `;
  }

  function renderSidebar() {
    const chapters = getChapters();

    const groupsHtml = PARTS.map((p) => {
      const chs = chapters.filter((c) => c.part === p.id);
      const items = chs
        .map((c) => {
          const isActive = Number(state.activeView) === c.id;
          return `
            <button class="nav-item ${isActive ? "active" : ""}" data-ch="${c.id}">
              <span class="nav-num">${c.id}</span>
              <span class="nav-meta">
                <span class="nav-zh">${escHtml(c.titleZh)}</span>
                <span class="nav-en">${escHtml(c.titleEn)}</span>
              </span>
            </button>
          `;
        })
        .join("");
      return `
        <div class="part-group">
          <div class="part-label"><span class="part-dot ${p.cls}"></span>${escHtml(p.name)}</div>
          ${items}
        </div>
      `;
    }).join("");

    return `
      <aside class="sidebar ${state.sidebarOpen ? "" : "collapsed"}" id="sidebar">
        ${groupsHtml}
      </aside>
    `;
  }

  function renderOverviewSvg(chapters) {
    const colColors = { 1: "#4F46E5", 2: "#0D9488", 3: "#D97706", 4: "#9333EA" };
    const partBoxes = [
      { id: 1, x: 20, y: 20, w: 430, h: 226, title: "第一篇：國際貿易理論（Ch. 1–8）", sub: "引力模型・李嘉圖・特定要素・H-O・規模經濟" },
      { id: 2, x: 20, y: 274, w: 430, h: 148, title: "第二篇：國際貿易政策（Ch. 9–12）", sub: "關稅與配額・政治經濟・幼稚工業・策略性貿易" },
      { id: 3, x: 500, y: 20, w: 440, h: 188, title: "第三篇：匯率與開放總體經濟學（Ch. 13–18）", sub: "國際收支・利率平價・PPP・DD-AA・固定匯率" },
      { id: 4, x: 500, y: 236, w: 440, h: 186, title: "第四篇：國際總體經濟政策（Ch. 19–22）", sub: "貨幣體系・金融全球化・最適通貨區・新興市場" },
    ];

    let nodesSvg = "";
    partBoxes.forEach((pb) => {
      const col = colColors[pb.id];
      const chs = chapters.filter((c) => c.part === pb.id);
      nodesSvg += `
        <g>
          <rect x="${pb.x}" y="${pb.y}" width="${pb.w}" height="${pb.h}" rx="14"
            fill="var(--surface)" stroke="${col}" stroke-width="2" />
          <rect x="${pb.x}" y="${pb.y}" width="${pb.w}" height="46" rx="14"
            fill="${col}" fill-opacity="0.14" />
          <text x="${pb.x + 14}" y="${pb.y + 21}" font-size="13" font-weight="800" fill="${col}">${escHtml(pb.title)}</text>
          <text x="${pb.x + 14}" y="${pb.y + 38}" font-size="10.5" fill="var(--ink-muted)">${escHtml(pb.sub)}</text>
      `;
      chs.forEach((c, idx) => {
        const colsCount = 2;
        const colIdx = idx % colsCount;
        const rowIdx = Math.floor(idx / colsCount);
        const btnW = (pb.w - 36) / 2;
        const bx = pb.x + 14 + colIdx * (btnW + 8);
        const by = pb.y + 58 + rowIdx * 40;
        const shortTitle = c.titleZh.length > 12 ? c.titleZh.slice(0, 12) + "…" : c.titleZh;
        nodesSvg += `
          <g class="svg-ch-node" data-ch="${c.id}" style="cursor:pointer">
            <rect x="${bx}" y="${by}" width="${btnW}" height="32" rx="7"
              fill="var(--surface-alt)" fill-opacity="1"
              stroke="var(--border-strong)" stroke-width="1.2" />
            <text x="${bx + 9}" y="${by + 20}" font-size="11.5" font-weight="700" fill="var(--ink)">
              ${c.id}. ${escHtml(shortTitle)}
            </text>
          </g>
        `;
      });
      nodesSvg += `</g>`;
    });

    return `
      <svg viewBox="0 0 960 442" style="width:100%;height:auto;display:block" aria-label="國際經濟學知識架構圖">
        <defs>
          <marker id="arrowHead" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
            <path d="M0,0 L8,4 L0,8 Z" fill="var(--ink-subtle)" />
          </marker>
        </defs>
        <path d="M235,246 L235,274" fill="none" stroke="var(--ink-subtle)" stroke-width="2" marker-end="url(#arrowHead)" />
        <path d="M450,115 C475,115 475,115 500,115" fill="none" stroke="var(--ink-subtle)" stroke-width="2" marker-end="url(#arrowHead)" />
        <path d="M720,208 L720,236" fill="none" stroke="var(--ink-subtle)" stroke-width="2" marker-end="url(#arrowHead)" />
        <path d="M450,348 C475,348 475,328 500,328" fill="none" stroke="var(--ink-subtle)" stroke-width="2" stroke-dasharray="4 3" marker-end="url(#arrowHead)" />
        ${nodesSvg}
      </svg>
    `;
  }

  function renderOverview() {
    const chapters = getChapters();
    const partsCards = PARTS.map((p) => {
      const chs = chapters.filter((c) => c.part === p.id);
      const btns = chs
        .map(
          (c) => `
            <button class="mini-ch-btn" data-ch="${c.id}">
              <span><strong>Ch.${c.id}</strong> ${escHtml(c.titleZh)}</span>
              <span style="color:var(--ink-subtle);font-weight:700">→</span>
            </button>
          `
        )
        .join("");
      return `
        <div class="part-overview-card ${p.cls}">
          <h3>${escHtml(p.name)}</h3>
          <div class="mini-ch-list">${btns}</div>
        </div>
      `;
    }).join("");

    return `
      <div class="container">
        <div class="hero-banner">
          <div class="hero-badge">📚 繁／簡雙語互動式學習指南 · 全 22 章結構化精解</div>
          <h1>系統掌握《國際經濟學》：從比較利益貿易到全球貨幣金融</h1>
          <p>
            本指南依據 Krugman、Obstfeld 與 Melitz《International Economics: Theory and Policy (12/e)》全 22 章編排，整合原書圖表擷取、KaTeX 數學推導、白話直覺比喻與互動式模擬實驗室。可依照下方學習路徑循序掌握，或直接點擊知識地圖中的任意章節切入。
          </p>
        </div>

        <div class="paths-grid">
          <button class="path-card" data-ch="1">
            <h3>🧭 路徑一：從零系統學習</h3>
            <p>依照教材完整脈絡，從國際經濟雙支柱與引力模型起步，貫通貿易理論、貿易政策與開放總體經濟。</p>
            <span class="path-tag">從第 1 章開始 →</span>
          </button>
          <button class="path-card" data-ch="3">
            <h3>🚢 路徑二：國際貿易與關稅博弈</h3>
            <p>深入李嘉圖、特定要素、赫克歇爾－歐林與規模經濟模型，剖析關稅福利損益與貿易戰賽局。</p>
            <span class="path-tag">直奔第 3–12 章 →</span>
          </button>
          <button class="path-card" data-ch="13">
            <h3>💱 路徑三：匯率、央行干預與金融危機</h3>
            <p>掌握國際收支、未拋補利率平價、購買力平價、DD–AA 短期均衡、不可能三角與歐元區整合。</p>
            <span class="path-tag">直奔第 13–22 章 →</span>
          </button>
        </div>

        <div class="map-card">
          <h2>🗺️ 全書知識架構關聯圖（點擊章節方塊可直接跳轉）</h2>
          <p class="sub">左側為個體層面的「國際貿易理論與政策（Ch. 1–12）」，右側為總體層面的「匯率與國際貨幣金融（Ch. 13–22）」。</p>
          ${renderOverviewSvg(chapters)}
        </div>

        <div class="parts-overview-grid">
          ${partsCards}
        </div>
      </div>
    `;
  }

  function renderChapter(ch) {
    const chapters = getChapters();
    const idx = chapters.findIndex((c) => c.id === ch.id);
    const prevCh = idx > 0 ? chapters[idx - 1] : null;
    const nextCh = idx < chapters.length - 1 ? chapters[idx + 1] : null;

    const nodesHtml = (ch.mindMapNodes || [])
      .map((n) => `<span class="mind-node">${escHtml(n)}</span>`)
      .join("");

    const causalHtml = (ch.causalChain || [])
      .map((item, i, arr) => {
        const arrow = i < arr.length - 1 ? `<div class="causal-arrow">→</div>` : "";
        return `
          <div class="causal-step">
            <div class="causal-step-num">步驟 ${i + 1}</div>
            <div class="causal-step-title">${escHtml(item.step)}</div>
            <div class="causal-step-detail">${escHtml(item.detail)}</div>
          </div>
          ${arrow}
        `;
      })
      .join("");

    const sectionsHtml = (ch.sections || [])
      .map((sec, i) => {
        const pts = (sec.keyPoints || []).map((pt) => `<li>${escHtml(pt)}</li>`).join("");
        const analogy = sec.analogy
          ? `<div class="analogy-box"><strong>💡 白話比喻：</strong>${escHtml(sec.analogy)}</div>`
          : "";
        const figs = (sec.figures || [])
          .map((fig) => {
            const src = getFigureSrc(fig.id);
            if (!src) return "";
            return `
              <figure class="pdf-figure-card" data-fig-id="${escHtml(fig.id)}" data-fig-num="${escHtml(fig.figNum)}" data-fig-title="${escHtml(fig.titleZh)}" data-fig-cap="${escHtml(fig.captionZh)}" tabindex="0" role="button" aria-label="放大檢視原書圖示">
                <div class="pdf-fig-head">
                  <span class="pdf-fig-badge">📊 原書圖示 · ${escHtml(fig.figNum)}</span>
                  <span class="pdf-fig-zoom">🔍 點擊放大</span>
                </div>
                <div class="pdf-fig-title">${escHtml(fig.titleZh)}</div>
                <div class="pdf-fig-img-wrap"><img src="${src}" alt="${escHtml(fig.figNum + " " + fig.titleZh)}" loading="lazy" /></div>
                <figcaption class="pdf-fig-cap">${escHtml(fig.captionZh)}</figcaption>
              </figure>
            `;
          })
          .join("");
        return `
          <div class="sec-card ${i === 0 ? "open" : ""}" data-sec-idx="${i}">
            <button class="sec-trigger" type="button">
              <span class="sec-title-wrap">
                <span class="sec-num">${escHtml(sec.num)}</span>
                <span class="sec-zh">${escHtml(sec.titleZh)}</span>
                <span class="sec-en">${escHtml(sec.titleEn)}</span>
              </span>
              <span class="sec-chevron">▼</span>
            </button>
            <div class="sec-body">
              ${formatParagraphs(sec.summary)}
              ${pts ? `<ul class="sec-points">${pts}</ul>` : ""}
              ${analogy}
              ${figs ? `<div class="sec-figures-grid">${figs}</div>` : ""}
            </div>
          </div>
        `;
      })
      .join("");

    const allChFigs = [];
    const seenFigIds = new Set();
    (ch.sections || []).forEach((sec) => {
      (sec.figures || []).forEach((fig) => {
        if (getFigureSrc(fig.id) && !seenFigIds.has(fig.id)) {
          seenFigIds.add(fig.id);
          allChFigs.push({ ...fig, secNum: sec.num });
        }
      });
    });

    const figGalleryHtml = allChFigs.length
      ? `<section class="section-block">
          <h2 class="block-heading">🖼️ 本章原書圖示精選 <span class="sub-hint">擷取自原書 PDF，點擊可放大對照（共 ${allChFigs.length} 幅）</span></h2>
          <div class="fig-gallery-grid">
            ${allChFigs
              .map(
                (fig) => `
              <div class="fig-thumb-card" data-fig-id="${escHtml(fig.id)}" data-fig-num="${escHtml(fig.figNum)}" data-fig-title="${escHtml(fig.titleZh)}" data-fig-cap="${escHtml(fig.captionZh)}" tabindex="0" role="button">
                <div class="fig-thumb-meta">
                  <span class="pdf-fig-badge">${escHtml(fig.figNum)}</span>
                  <span class="fig-sec-ref">§${escHtml(fig.secNum)}</span>
                </div>
                <div class="fig-thumb-img-wrap"><img src="${getFigureSrc(fig.id)}" alt="${escHtml(fig.titleZh)}" loading="lazy" /></div>
                <div class="fig-thumb-title">${escHtml(fig.titleZh)}</div>
              </div>
            `
              )
              .join("")}
          </div>
        </section>`
      : "";

    const eqHtml = (ch.equations || [])
      .map((eq) => {
        const vars = (eq.variables || [])
          .map((v) => `<div class="eq-var"><span class="eq-var-sym">${escHtml(v.sym)}</span><span>${escHtml(v.desc)}</span></div>`)
          .join("");
        return `
          <div class="eq-card">
            <div class="eq-name">${escHtml(eq.name)}</div>
            <div class="eq-formula">${renderDisplayFormula(eq)}</div>
            <div class="eq-meaning">${escHtml(eq.meaning)}</div>
            ${vars ? `<div class="eq-vars">${vars}</div>` : ""}
          </div>
        `;
      })
      .join("");

    const mythsHtml = (ch.misconceptions || [])
      .map(
        (m) => `
          <div class="myth-card">
            <div class="myth-line">❌ ${escHtml(m.myth)}</div>
            <div class="reality-line">✅ ${escHtml(m.reality)}</div>
          </div>
        `
      )
      .join("");

    const termsHtml = (ch.terms || [])
      .map(
        (t, i) => `
          <div class="term-card" data-term-idx="${i}" tabindex="0" role="button" aria-label="翻轉詞彙卡">
            <div class="term-front">
              <div class="term-zh">${escHtml(t.zh)}</div>
              <div class="term-en">${escHtml(t.en)}</div>
            </div>
            <div class="term-def" style="display:none">${escHtml(t.def)}</div>
            <div class="term-hint">點擊查看定義 ↻</div>
          </div>
        `
      )
      .join("");

    const quizList = ch.quiz || [];
    let answeredCount = 0;
    let correctCount = 0;
    quizList.forEach((q, qIdx) => {
      const picked = state.quizAnswers[`${ch.id}-${qIdx}`];
      if (picked !== undefined) {
        answeredCount++;
        if (picked === q.answer) correctCount++;
      }
    });

    const quizHtml = quizList
      .map((q, qIdx) => {
        const key = `${ch.id}-${qIdx}`;
        const picked = state.quizAnswers[key];
        const answered = picked !== undefined;
        const opts = (q.options || [])
          .map((opt, oIdx) => {
            let cls = "";
            if (answered) {
              if (oIdx === q.answer) cls = "correct";
              else if (oIdx === picked) cls = "wrong";
            }
            return `<button class="quiz-opt ${cls}" data-qidx="${qIdx}" data-oidx="${oIdx}" ${answered ? "disabled" : ""}>${String.fromCharCode(65 + oIdx)}. ${escHtml(opt)}</button>`;
          })
          .join("");
        return `
          <div class="quiz-card" data-quiz-card="${qIdx}">
            <div class="quiz-q">Q${qIdx + 1}. ${escHtml(q.q)}</div>
            <div class="quiz-opts">${opts}</div>
            ${answered ? `<div class="quiz-exp"><strong>${picked === q.answer ? "答對了！" : "解析："}</strong>${escHtml(q.explanation)}</div>` : ""}
          </div>
        `;
      })
      .join("");

    const sim = (window.INTL_SIMULATORS || {})[ch.id];

    return `
      <div class="container">
        <div class="ch-header">
          <div class="ch-breadcrumb">
            <span class="part-chip">${escHtml(ch.partName)}</span>
          </div>
          <div class="ch-title-row">
            <div>
              <h1>第 ${ch.id} 章：${escHtml(ch.titleZh)}</h1>
              <div class="ch-en-title">Chapter ${ch.id}: ${escHtml(ch.titleEn)}</div>
            </div>
          </div>
        </div>

        <div class="big-idea-card">
          <div class="big-idea-label">💡 本章核心洞見（THE BIG IDEA）</div>
          <p class="big-idea-text">${escHtml(ch.bigIdea)}</p>
          <div class="mind-nodes">${nodesHtml}</div>
        </div>

        <section class="section-block">
          <h2 class="block-heading">🔗 核心因果傳導鏈 <span class="sub-hint">從經濟前提、機制推導到全球均衡</span></h2>
          <div class="causal-chain">${causalHtml}</div>
        </section>

        ${
          sim
            ? `<section class="section-block">
                <h2 class="block-heading">🎛️ 互動式視覺模擬實驗室 <span class="sub-hint">拖動參數滑桿，即時觀察貿易與匯率均衡變化</span></h2>
                <div class="sim-panel">
                  <div class="sim-header">
                    <div>
                      <h3>${escHtml(sim.title)}</h3>
                      <p>${escHtml(sim.subtitle)}</p>
                    </div>
                  </div>
                  <div id="sim-mount"></div>
                </div>
              </section>`
            : ""
        }

        <section class="section-block">
          <h2 class="block-heading">
            <span>📖 章節系統精講</span>
            <button class="pill-btn" id="btn-toggle-all-secs" type="button">展開 / 收合全部小節</button>
          </h2>
          <div id="sections-list">${sectionsHtml}</div>
        </section>

        ${figGalleryHtml}

        ${
          eqHtml
            ? `<section class="section-block">
                <h2 class="block-heading">📐 核心公式與直覺解讀 <span class="sub-hint">對照原書符號體系</span></h2>
                <div class="eq-grid">${eqHtml}</div>
              </section>`
            : ""
        }

        ${
          mythsHtml
            ? `<section class="section-block">
                <h2 class="block-heading">🧠 常見迷思破解</h2>
                <div class="myth-grid">${mythsHtml}</div>
              </section>`
            : ""
        }

        <section class="section-block">
          <h2 class="block-heading">🃏 核心名詞記憶卡 <span class="sub-hint">點擊卡片翻面查看白話定義</span></h2>
          <div class="terms-grid">${termsHtml}</div>
        </section>

        <section class="section-block">
          <h2 class="block-heading">
            <span>✅ 章節自我檢測（5 題選擇題）</span>
            <span class="heading-actions">
              ${answeredCount > 0 ? `<span class="quiz-score-badge">已答 ${answeredCount}/${quizList.length} · 答對 ${correctCount} 題</span>` : ""}
              ${answeredCount > 0 ? `<button class="pill-btn" id="btn-reset-quiz" type="button">↻ 重置測驗</button>` : ""}
            </span>
          </h2>
          <div>${quizHtml}</div>
        </section>

        <div class="ch-footer-nav">
          ${
            prevCh
              ? `<button class="nav-page-btn" data-ch="${prevCh.id}">
                  <span class="nav-page-dir">← 上一章</span>
                  <span class="nav-page-name">第 ${prevCh.id} 章：${escHtml(prevCh.titleZh)}</span>
                </button>`
              : `<div></div>`
          }
          ${
            nextCh
              ? `<button class="nav-page-btn next" data-ch="${nextCh.id}">
                  <span class="nav-page-dir">下一章 →</span>
                  <span class="nav-page-name">第 ${nextCh.id} 章：${escHtml(nextCh.titleZh)}</span>
                </button>`
              : `<div></div>`
          }
        </div>
      </div>
    `;
  }

  function renderModal() {
    if (!activeModal) return "";
    const chapters = getChapters();

    const norm = (s) => {
      const low = String(s || "").toLowerCase();
      return typeof window.toSimplifiedZh === "function" ? window.toSimplifiedZh(low) : low;
    };

    const safeSnippet = (txt, maxLen) => {
      if (!txt || txt.length <= maxLen) return txt || "";
      let cut = maxLen;
      const head = txt.slice(0, cut);
      const lastOpen = head.lastIndexOf("\\(");
      const lastClose = head.lastIndexOf("\\)");
      if (lastOpen > lastClose) {
        const nextClose = txt.indexOf("\\)", lastOpen);
        if (nextClose !== -1 && nextClose < maxLen + 60) {
          cut = nextClose + 2;
        } else {
          cut = lastOpen;
        }
      }
      return txt.slice(0, cut).trimEnd() + "…";
    };

    if (activeModal === "search") {
      const q = norm(searchQuery.trim());
      const hits = [];
      if (q) {
        chapters.forEach((c) => {
          if (
            norm(c.titleZh).includes(q) ||
            norm(c.titleEn).includes(q) ||
            norm(c.bigIdea).includes(q)
          ) {
            hits.push({ chId: c.id, type: `第 ${c.id} 章`, title: `${c.titleZh} (${c.titleEn})`, snippet: safeSnippet(c.bigIdea, 120) });
          }
          (c.sections || []).forEach((s) => {
            if (
              norm(s.titleZh).includes(q) ||
              norm(s.titleEn).includes(q) ||
              norm(s.summary).includes(q)
            ) {
              hits.push({
                chId: c.id,
                type: `第 ${c.id} 章 · ${s.num}`,
                title: `${s.titleZh} (${s.titleEn})`,
                snippet: safeSnippet(s.summary, 110),
              });
            }
          });
          (c.terms || []).forEach((t) => {
            if (norm(t.zh).includes(q) || norm(t.en).includes(q) || norm(t.def).includes(q)) {
              hits.push({
                chId: c.id,
                type: `詞彙 · Ch.${c.id}`,
                title: `${t.zh} (${t.en})`,
                snippet: t.def,
              });
            }
          });
        });
      }

      const listHtml = q
        ? hits.length
          ? hits
              .slice(0, 30)
              .map(
                (h) => `
              <button class="search-item" data-jump-ch="${h.chId}">
                <div><span class="search-item-type">${escHtml(h.type)}</span><strong>${escHtml(h.title)}</strong></div>
                <div style="font-size:0.82rem;color:var(--ink-muted);margin-top:3px">${escHtml(h.snippet)}</div>
              </button>
            `
              )
              .join("")
          : `<p style="color:var(--ink-muted)">找不到符合「${escHtml(searchQuery)}」的內容，請嘗試其他關鍵字（例如：李嘉圖、關稅、匯率、DD、PPP、歐元）。</p>`
        : `<p style="color:var(--ink-muted)">請輸入中文或英文關鍵字，搜尋全書 22 章的核心概念、小節標題與名詞定義。</p>`;

      return `
        <div class="modal-backdrop" id="modal-backdrop">
          <div class="modal-box">
            <div class="modal-head">
              <h2>🔍 全書關鍵字搜尋</h2>
              <button class="modal-close" id="btn-close-modal">關閉 (Esc)</button>
            </div>
            <div class="modal-body">
              <input class="search-input" id="search-input" type="text" placeholder="輸入關鍵字，如：比較利益、引力模型、關稅、利率平價、PPP、DD-AA…" value="${escHtml(searchQuery)}" autofocus />
              <div>${listHtml}</div>
            </div>
          </div>
        </div>
      `;
    }

    if (activeModal === "formulas") {
      const blocks = chapters
        .filter((c) => c.equations && c.equations.length)
        .map(
          (c) => `
          <div style="margin-bottom:20px">
            <h3 style="margin:0 0 8px;font-size:1rem">
              <button class="pill-btn" data-jump-ch="${c.id}">Ch.${c.id} ${escHtml(c.titleZh)} →</button>
            </h3>
            <div class="eq-grid">
              ${c.equations
                .map(
                  (eq) => `
                <div class="eq-card">
                  <div class="eq-name">${escHtml(eq.name)}</div>
                  <div class="eq-formula">${renderDisplayFormula(eq)}</div>
                  <div class="eq-meaning">${escHtml(eq.meaning)}</div>
                </div>
              `
                )
                .join("")}
            </div>
          </div>
        `
        )
        .join("");

      return `
        <div class="modal-backdrop" id="modal-backdrop">
          <div class="modal-box" style="max-width:920px">
            <div class="modal-head">
              <h2>📐 全書核心公式總表</h2>
              <button class="modal-close" id="btn-close-modal">關閉 (Esc)</button>
            </div>
            <div class="modal-body">${blocks}</div>
          </div>
        </div>
      `;
    }

    if (activeModal === "glossary") {
      const gq = norm(glossaryQuery.trim());
      const rows = [];
      chapters.forEach((c) => {
        if (glossaryPartFilter && c.part !== glossaryPartFilter) return;
        (c.terms || []).forEach((t) => {
          if (
            !gq ||
            norm(t.zh).includes(gq) ||
            norm(t.en).includes(gq) ||
            norm(t.def).includes(gq)
          ) {
            rows.push({ chId: c.id, ...t });
          }
        });
      });

      const partBtns = [{ id: 0, label: "全部" }]
        .concat(PARTS.map((p) => ({ id: p.id, label: `第 ${p.id} 篇` })))
        .map(
          (b) =>
            `<button class="preset-btn ${glossaryPartFilter === b.id ? "active" : ""}" data-gpart="${b.id}">${b.label}</button>`
        )
        .join("");

      return `
        <div class="modal-backdrop" id="modal-backdrop">
          <div class="modal-box" style="max-width:880px">
            <div class="modal-head">
              <h2>📖 國際經濟雙語詞彙表（共 ${rows.length} 條）</h2>
              <button class="modal-close" id="btn-close-modal">關閉 (Esc)</button>
            </div>
            <div class="modal-body">
              <input class="search-input" id="glossary-input" type="text" placeholder="篩選中文或英文術語…" value="${escHtml(glossaryQuery)}" />
              <div class="sim-presets">${partBtns}</div>
              <div style="display:grid;gap:8px">
                ${rows
                  .map(
                    (r) => `
                  <div class="search-item" data-jump-ch="${r.chId}" style="margin:0">
                    <div style="display:flex;justify-content:space-between;gap:10px">
                      <strong>${escHtml(r.zh)} <span style="color:var(--ink-subtle);font-weight:500">(${escHtml(r.en)})</span></strong>
                      <span class="search-item-type">Ch.${r.chId}</span>
                    </div>
                    <div style="font-size:0.84rem;color:var(--ink-muted);margin-top:4px">${escHtml(r.def)}</div>
                  </div>
                `
                  )
                  .join("")}
              </div>
            </div>
          </div>
        </div>
      `;
    }

    if (activeModal === "figure" && activeFigure) {
      const src = getFigureSrc(activeFigure.id);
      return `
        <div class="modal-backdrop" id="modal-backdrop">
          <div class="modal-box lightbox-box" style="max-width:960px">
            <div class="modal-head">
              <h2>📊 ${escHtml(activeFigure.figNum)}：${escHtml(activeFigure.titleZh)}</h2>
              <button class="modal-close" id="btn-close-modal">關閉 (Esc)</button>
            </div>
            <div class="modal-body">
              <div class="lightbox-img-wrap">
                ${src ? `<img src="${src}" alt="${escHtml(activeFigure.titleZh)}" />` : ""}
              </div>
              <p class="lightbox-cap">${escHtml(activeFigure.captionZh)}</p>
            </div>
          </div>
        </div>
      `;
    }

    return "";
  }

  function bindEvents() {
    const app = document.getElementById("app");
    if (!app) return;

    const btnSidebar = document.getElementById("btn-toggle-sidebar");
    if (btnSidebar) {
      btnSidebar.onclick = () => {
        state.sidebarOpen = !state.sidebarOpen;
        saveState();
        document.getElementById("sidebar")?.classList.toggle("collapsed", !state.sidebarOpen);
      };
    }

    document.getElementById("btn-brand")?.addEventListener("click", () => setActiveView("overview"));
    document.getElementById("btn-overview")?.addEventListener("click", () => setActiveView("overview"));
    document.getElementById("btn-search")?.addEventListener("click", () => {
      activeModal = "search";
      render();
      document.getElementById("search-input")?.focus();
    });
    document.getElementById("btn-formulas")?.addEventListener("click", () => {
      activeModal = "formulas";
      render();
    });
    document.getElementById("btn-glossary")?.addEventListener("click", () => {
      activeModal = "glossary";
      render();
    });
    document.getElementById("btn-script")?.addEventListener("click", () => {
      state.script = state.script === "hans" ? "hant" : "hans";
      saveState();
      render();
    });
    document.getElementById("btn-theme")?.addEventListener("click", () => {
      state.theme = state.theme === "dark" ? "light" : "dark";
      saveState();
      render();
    });

    app.querySelectorAll("[data-ch]").forEach((el) => {
      el.addEventListener("click", () => {
        const id = Number(el.getAttribute("data-ch"));
        if (id) {
          if (window.innerWidth <= 960) state.sidebarOpen = false;
          setActiveView(id);
        }
      });
    });

    app.querySelectorAll(".sec-trigger").forEach((btn) => {
      btn.addEventListener("click", () => {
        btn.closest(".sec-card")?.classList.toggle("open");
      });
    });

    document.getElementById("btn-toggle-all-secs")?.addEventListener("click", () => {
      const cards = Array.from(app.querySelectorAll(".sec-card"));
      const anyClosed = cards.some((c) => !c.classList.contains("open"));
      cards.forEach((c) => c.classList.toggle("open", anyClosed));
    });

    document.getElementById("btn-reset-quiz")?.addEventListener("click", () => {
      const chId = Number(state.activeView);
      const ch = getChapter(chId);
      if (!ch || !ch.quiz) return;
      ch.quiz.forEach((_, qIdx) => {
        delete state.quizAnswers[`${chId}-${qIdx}`];
      });
      saveState();
      render();
    });

    app.querySelectorAll(".term-card").forEach((card) => {
      const flip = () => {
        const flipped = card.classList.toggle("flipped");
        const front = card.querySelector(".term-front");
        const def = card.querySelector(".term-def");
        const hint = card.querySelector(".term-hint");
        if (front && def && hint) {
          front.style.display = flipped ? "none" : "block";
          def.style.display = flipped ? "block" : "none";
          hint.textContent = tStr(flipped ? "點擊返回詞彙 ↺" : "點擊查看定義 ↻");
        }
      };
      card.addEventListener("click", flip);
      card.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          flip();
        }
      });
    });

    app.querySelectorAll(".quiz-opt").forEach((btn) => {
      btn.addEventListener("click", () => {
        const qIdx = Number(btn.getAttribute("data-qidx"));
        const oIdx = Number(btn.getAttribute("data-oidx"));
        const chId = Number(state.activeView);
        const ch = getChapter(chId);
        if (!ch || !ch.quiz || !ch.quiz[qIdx]) return;
        state.quizAnswers[`${chId}-${qIdx}`] = oIdx;
        saveState();
        render();
      });
    });

    app.querySelectorAll("[data-fig-id]").forEach((figEl) => {
      const openFig = () => {
        activeFigure = {
          id: figEl.getAttribute("data-fig-id"),
          figNum: figEl.getAttribute("data-fig-num"),
          titleZh: figEl.getAttribute("data-fig-title"),
          captionZh: figEl.getAttribute("data-fig-cap"),
        };
        activeModal = "figure";
        render();
      };
      figEl.addEventListener("click", openFig);
      figEl.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          openFig();
        }
      });
    });

    document.getElementById("btn-close-modal")?.addEventListener("click", () => {
      activeModal = null;
      render();
    });
    document.getElementById("modal-backdrop")?.addEventListener("click", (e) => {
      if (e.target.id === "modal-backdrop") {
        activeModal = null;
        render();
      }
    });
    const sInput = document.getElementById("search-input");
    if (sInput) {
      sInput.focus();
      sInput.setSelectionRange(sInput.value.length, sInput.value.length);
      sInput.addEventListener("input", (e) => {
        searchQuery = e.target.value;
        render();
      });
    }
    const gInput = document.getElementById("glossary-input");
    if (gInput) {
      gInput.focus();
      gInput.setSelectionRange(gInput.value.length, gInput.value.length);
      gInput.addEventListener("input", (e) => {
        glossaryQuery = e.target.value;
        render();
      });
    }
    app.querySelectorAll("[data-gpart]").forEach((b) => {
      b.addEventListener("click", () => {
        glossaryPartFilter = Number(b.getAttribute("data-gpart"));
        render();
      });
    });
    app.querySelectorAll("[data-jump-ch]").forEach((b) => {
      b.addEventListener("click", () => {
        const id = Number(b.getAttribute("data-jump-ch"));
        activeModal = null;
        setActiveView(id);
      });
    });
  }

  function render() {
    applyThemeAndBody();
    const app = document.getElementById("app");
    if (!app) return;

    const ch = state.activeView === "overview" ? null : getChapter(state.activeView);
    const mainHtml = ch ? renderChapter(ch) : renderOverview();

    app.innerHTML = `
      <div class="app-shell">
        ${renderTopbar()}
        <div class="workspace">
          ${renderSidebar()}
          <main class="main-content">${mainHtml}</main>
        </div>
        ${renderModal()}
      </div>
    `;

    if (ch) {
      const mount = document.getElementById("sim-mount");
      const sim = (window.INTL_SIMULATORS || {})[ch.id];
      if (mount && sim && typeof sim.render === "function") {
        sim.render(mount);
      }
    }

    bindEvents();
    window.renderIntlMath(app);
  }

  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      activeModal = activeModal === "search" ? null : "search";
      render();
    } else if (e.key === "Escape" && activeModal) {
      activeModal = null;
      render();
    }
  });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", render);
  } else {
    render();
  }
})();
