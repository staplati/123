(function () {
  "use strict";

  const STORAGE_KEY = "cantonese_app_v1";
  const DATA = window.CANTONESE_DATA || { meta: { lessons: [], levels: {} }, intro: null, lessons: {}, searchIndex: [] };

  const DEFAULT_STATE = {
    theme: "light",
    showPinyin: true,
    showMandarin: true,
    showToneColors: true,
    rate: 1,
    voiceURI: "",
    voiceNoticeDismissed: false,
    completedLessons: [],
    starredWords: [],
    lastLessonId: 1,
    reflections: {},
    collapsedLevels: {},
  };

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { ...DEFAULT_STATE };
      const parsed = JSON.parse(raw);
      return {
        ...DEFAULT_STATE,
        ...parsed,
        completedLessons: Array.isArray(parsed.completedLessons) ? parsed.completedLessons : [],
        starredWords: Array.isArray(parsed.starredWords) ? parsed.starredWords : [],
        reflections: parsed.reflections && typeof parsed.reflections === "object" ? parsed.reflections : {},
        collapsedLevels: parsed.collapsedLevels && typeof parsed.collapsedLevels === "object" ? parsed.collapsedLevels : {},
      };
    } catch (_e) {
      return { ...DEFAULT_STATE };
    }
  }

  let state = loadState();
  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_e) {
      // Ignore storage quota errors
    }
  }

  // Utilities
  function esc(str) {
    if (str === null || str === undefined) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatPinyin(str) {
    if (!str) return "";
    const safe = esc(str);
    return safe.replace(/([A-Za-zéêüÉÊÜ]+)([1-6])/g, '<span class="syl tone-$2">$1<sup class="tone-num">$2</sup></span>');
  }

  function showToast(msg) {
    const container = document.getElementById("toast-container");
    if (!container) return;
    const el = document.createElement("div");
    el.className = "toast";
    el.textContent = msg;
    container.appendChild(el);
    setTimeout(() => {
      el.remove();
    }, 2400);
  }

  function speakBtnHtml(text, label = "🔊") {
    return `<button type="button" class="speak-btn" data-speak="${esc(text)}" title="粵語朗讀">${esc(label)}</button>`;
  }

  function isStarred(word) {
    return state.starredWords.some((w) => w.word === word);
  }

  function toggleStar(item) {
    const idx = state.starredWords.findIndex((w) => w.word === item.word);
    if (idx >= 0) {
      state.starredWords.splice(idx, 1);
      showToast(`已從生詞本移除「${item.word}」`);
    } else {
      state.starredWords.unshift({
        word: item.word,
        pinyin: item.pinyin || "",
        mandarin: item.mandarin || "",
        source: item.source || "",
      });
      showToast(`已加入生詞本「${item.word}」`);
    }
    saveState();
    updateVocabCountBadge();
  }

  function starBtnHtml(word, pinyin, mandarin, source) {
    const starred = isStarred(word);
    return `<button type="button" class="star-btn ${starred ? "starred" : ""}" data-star-word="${esc(word)}" data-star-pinyin="${esc(pinyin || "")}" data-star-mandarin="${esc(mandarin || "")}" data-star-source="${esc(source || "")}" title="收藏到生詞本">${starred ? "★ 已收藏" : "☆ 收藏"}</button>`;
  }

  // Cantonese TTS Engine
  const SpeechManager = {
    voices: [],
    loopTimer: null,
    loopText: null,
    seqActive: false,
    seqCancel: false,

    init() {
      if (!("speechSynthesis" in window)) {
        this.showVoiceNotice();
        return;
      }
      const load = () => {
        this.voices = window.speechSynthesis.getVoices() || [];
        this.populateSelect();
      };
      load();
      if (typeof window.speechSynthesis.onvoiceschanged !== "undefined") {
        window.speechSynthesis.onvoiceschanged = load;
      }
    },

    scoreVoice(v) {
      const lang = (v.lang || "").toLowerCase();
      const name = (v.name || "").toLowerCase();
      if (lang === "zh-hk" || lang.startsWith("yue")) return 100;
      if (name.includes("cantonese") || name.includes("hong kong") || name.includes("粵語") || name.includes("香港") || name.includes("sinji") || name.includes("tracy") || name.includes("danny") || name.includes("wanlung") || name.includes("hiugaai")) return 90;
      if (lang === "zh-tw") return 30;
      if (lang.startsWith("zh")) return 20;
      return 0;
    },

    populateSelect() {
      const sel = document.getElementById("voice-select");
      if (!sel) return;
      const sorted = [...this.voices].sort((a, b) => this.scoreVoice(b) - this.scoreVoice(a));
      const zhVoices = sorted.filter((v) => this.scoreVoice(v) > 0);
      const list = zhVoices.length ? zhVoices : sorted.slice(0, 8);

      const hasCantonese = sorted.some((v) => this.scoreVoice(v) >= 90);
      if (this.voices.length > 0 && !hasCantonese && !state.voiceNoticeDismissed) {
        this.showVoiceNotice();
      } else {
        this.hideVoiceNotice();
      }

      if (!list.length) {
        sel.innerHTML = '<option value="">預設語音</option>';
        return;
      }
      if (!state.voiceURI || !list.some((v) => v.voiceURI === state.voiceURI)) {
        state.voiceURI = list[0].voiceURI;
      }
      sel.innerHTML = list
        .map((v) => `<option value="${esc(v.voiceURI)}" ${v.voiceURI === state.voiceURI ? "selected" : ""}>${esc(v.name)} (${esc(v.lang)})</option>`)
        .join("");
    },

    showVoiceNotice() {
      const el = document.getElementById("voice-notice");
      if (el && !state.voiceNoticeDismissed) el.classList.remove("hidden");
    },

    hideVoiceNotice() {
      const el = document.getElementById("voice-notice");
      if (el) el.classList.add("hidden");
    },

    getSelectedVoice() {
      if (!this.voices.length) return null;
      return this.voices.find((v) => v.voiceURI === state.voiceURI) || this.voices.find((v) => this.scoreVoice(v) >= 90) || null;
    },

    stop() {
      this.seqCancel = true;
      this.seqActive = false;
      this.loopText = null;
      if (this.loopTimer) {
        clearTimeout(this.loopTimer);
        this.loopTimer = null;
      }
      if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
      document.querySelectorAll(".playing, .speaking").forEach((el) => el.classList.remove("playing", "speaking"));
      const stopBtn = document.getElementById("audio-stop");
      if (stopBtn) stopBtn.classList.add("hidden");
    },

    speak(text, onEnd) {
      if (!text || !("speechSynthesis" in window)) {
        showToast("目前瀏覽器不支援語音朗讀");
        if (onEnd) onEnd();
        return;
      }
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      const voice = this.getSelectedVoice();
      if (voice) utter.voice = voice;
      utter.lang = voice && voice.lang ? voice.lang : "zh-HK";
      utter.rate = Number(state.rate) || 1;

      const stopBtn = document.getElementById("audio-stop");
      if (stopBtn) stopBtn.classList.remove("hidden");

      utter.onend = () => {
        if (!this.seqActive && !this.loopText && stopBtn) stopBtn.classList.add("hidden");
        if (onEnd) onEnd();
      };
      utter.onerror = () => {
        if (stopBtn) stopBtn.classList.add("hidden");
        if (onEnd) onEnd();
      };
      window.speechSynthesis.speak(utter);
    },

    toggleLoop(text, btn) {
      if (this.loopText === text) {
        this.stop();
        return;
      }
      this.stop();
      this.loopText = text;
      if (btn) btn.classList.add("speaking");
      const run = () => {
        if (this.loopText !== text) return;
        this.speak(text, () => {
          if (this.loopText === text) {
            this.loopTimer = setTimeout(run, 450);
          }
        });
      };
      run();
    },

    playSequence(items, cardSelectorPrefix) {
      if (!items || !items.length) return;
      this.stop();
      this.seqActive = true;
      this.seqCancel = false;
      let idx = 0;

      const next = () => {
        if (this.seqCancel || idx >= items.length) {
          this.stop();
          return;
        }
        document.querySelectorAll(".playing").forEach((el) => el.classList.remove("playing"));
        const card = document.getElementById(`${cardSelectorPrefix}${idx}`);
        if (card) {
          card.classList.add("playing");
          card.scrollIntoView({ behavior: "smooth", block: "nearest" });
        }
        const txt = items[idx].yue || items[idx];
        idx += 1;
        this.speak(txt, () => {
          if (!this.seqCancel) setTimeout(next, 260);
        });
      };
      next();
    },
  };

  // App State & Preferences Sync
  function applyBodyPrefs() {
    document.documentElement.setAttribute("data-theme", state.theme === "dark" ? "dark" : "light");
    document.body.classList.toggle("show-pinyin", !!state.showPinyin);
    document.body.classList.toggle("show-mandarin", !!state.showMandarin);
    document.body.classList.toggle("show-tone-colors", !!state.showToneColors);

    const setActive = (id, on) => {
      const el = document.getElementById(id);
      if (el) el.classList.toggle("active", !!on);
    };
    setActive("toggle-pinyin", state.showPinyin);
    setActive("toggle-mandarin", state.showMandarin);
    setActive("toggle-tone-colors", state.showToneColors);

    const themeBtn = document.getElementById("toggle-theme");
    if (themeBtn) themeBtn.textContent = state.theme === "dark" ? "☀️" : "🌙";

    const rateSel = document.getElementById("rate-select");
    if (rateSel) rateSel.value = String(state.rate || 1);
  }

  function updateVocabCountBadge() {
    const el = document.getElementById("vocab-book-count");
    if (el) el.textContent = String(state.starredWords.length);
  }

  function updateProgressUI() {
    const done = state.completedLessons.length;
    const total = (DATA.meta.lessons || []).length || 30;
    const pct = Math.round((done / total) * 100);
    const txt = document.getElementById("sidebar-progress-text");
    const bar = document.getElementById("sidebar-progress-bar");
    if (txt) txt.textContent = `${done} / ${total} 課`;
    if (bar) bar.style.width = `${pct}%`;
  }

  // Sidebar Rendering
  function renderSidebarLessons(activeRoute) {
    const container = document.getElementById("sidebar-lessons");
    if (!container) return;
    const lessons = DATA.meta.lessons || [];
    const groups = [
      { key: "beginner", title: "初級 · 第 1–10 課" },
      { key: "intermediate", title: "中級 · 第 11–20 課" },
      { key: "advanced", title: "高級 · 第 21–30 課" },
    ];

    container.innerHTML = groups
      .map((g) => {
        const list = lessons.filter((l) => l.level === g.key);
        const collapsed = !!state.collapsedLevels[g.key];
        const itemsHtml = list
          .map((l) => {
            const isDone = state.completedLessons.includes(l.id);
            const isActive = activeRoute.view === "lesson" && activeRoute.lessonId === l.id;
            return `
              <a href="#lesson-${l.id}" class="lesson-nav-item ${isDone ? "completed" : ""} ${isActive ? "active" : ""}">
                <span class="lesson-num">${isDone ? "✓" : l.id}</span>
                <span class="lesson-nav-meta">
                  <span class="lesson-nav-title">${esc(l.title)}</span>
                  <span class="lesson-nav-py">${esc(l.pinyin)}</span>
                </span>
              </a>
            `;
          })
          .join("");

        return `
          <div class="level-group">
            <button type="button" class="level-toggle" data-level-toggle="${g.key}">
              <span><span class="level-dot ${g.key}"></span>${g.title}</span>
              <span>${collapsed ? "▸" : "▾"}</span>
            </button>
            <div class="level-list ${collapsed ? "collapsed" : ""}">${itemsHtml}</div>
          </div>
        `;
      })
      .join("");

    // Highlight top nav items
    document.querySelectorAll(".sidebar-nav .nav-item").forEach((el) => {
      el.classList.toggle("active", el.getAttribute("data-route") === activeRoute.view);
    });
  }

  // Route Parsing
  function parseRoute() {
    const raw = (window.location.hash || "#dashboard").replace(/^#/, "");
    if (!raw || raw === "dashboard") return { view: "dashboard" };
    if (raw === "phonetics") return { view: "phonetics" };
    if (raw === "common-words") return { view: "common-words" };
    if (raw === "vocab-book") return { view: "vocab-book" };
    if (raw.startsWith("search")) {
      const q = decodeURIComponent((raw.split("=")[1] || ""));
      return { view: "search", query: q };
    }
    const lm = raw.match(/^lesson-(\d+)(?:\/([a-z]+))?$/);
    if (lm) {
      const lid = Math.max(1, Math.min(30, parseInt(lm[1], 10)));
      return { view: "lesson", lessonId: lid, tab: lm[2] || "text" };
    }
    return { view: "dashboard" };
  }

  function navigate(hash) {
    window.location.hash = hash;
  }

  // Modal Lightbox for Original Scanned Pages
  const PageModal = {
    currentPage: 1,
    zoomed: false,

    open(pageNum) {
      this.currentPage = Math.max(1, Math.min(370, Number(pageNum) || 1));
      this.zoomed = false;
      this.render();
      document.getElementById("page-modal").classList.remove("hidden");
    },

    close() {
      document.getElementById("page-modal").classList.add("hidden");
    },

    step(delta) {
      this.currentPage = Math.max(1, Math.min(370, this.currentPage + delta));
      this.render();
    },

    toggleZoom() {
      this.zoomed = !this.zoomed;
      this.render();
    },

    render() {
      const pad = String(this.currentPage).padStart(3, "0");
      const img = document.getElementById("modal-img");
      const lbl = document.getElementById("modal-page-label");
      const zoomBtn = document.getElementById("modal-zoom");
      if (img) {
        img.src = `pages/p${pad}.webp`;
        img.classList.toggle("zoomed", this.zoomed);
      }
      if (lbl) lbl.textContent = `原書第 ${this.currentPage} 頁 / 共 370 頁`;
      if (zoomBtn) zoomBtn.textContent = this.zoomed ? "🔍 適合視窗" : "🔍 放大";
    },
  };

  // Flashcard Widget Controller
  let flashcardState = {
    deck: [],
    index: 0,
    flipped: false,
    known: 0,
    reviewAgain: 0,
    sourceLabel: "",
  };

  function startFlashcardDeck(deck, sourceLabel) {
    flashcardState = {
      deck: deck.filter((x) => x && x.word),
      index: 0,
      flipped: false,
      known: 0,
      reviewAgain: 0,
      sourceLabel: sourceLabel || "詞彙練習",
    };
  }

  function renderFlashcardWidget(containerId) {
    const el = document.getElementById(containerId);
    if (!el) return;
    const st = flashcardState;
    if (!st.deck.length) {
      el.innerHTML = `<div class="card"><p>目前沒有可練習的詞卡。</p></div>`;
      return;
    }
    const cur = st.deck[st.index % st.deck.length];
    el.innerHTML = `
      <div class="flashcard-stage">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;font-size:13px;color:var(--text-muted);">
          <span>${esc(st.sourceLabel)} · 第 ${(st.index % st.deck.length) + 1} / ${st.deck.length} 張</span>
          <span>✓ 已記住: <strong>${st.known}</strong> · ↻ 再練: <strong>${st.reviewAgain}</strong></span>
        </div>
        <div class="flashcard" id="fc-card-box" title="點擊翻面（快捷鍵 Space）">
          <div class="flashcard-front-word">${esc(cur.word)}</div>
          <div>${speakBtnHtml(cur.word, "🔊 粵語發音")}</div>
          ${
            st.flipped
              ? `<div class="flashcard-back">
                  <div class="pinyin-text" style="font-size:20px;margin-bottom:6px;">${formatPinyin(cur.pinyin)}</div>
                  <div style="font-size:16px;color:var(--text-muted);">普通話：<strong>${esc(cur.mandarin || "—")}</strong></div>
                  ${cur.note ? `<div style="font-size:13px;color:var(--text-subtle);margin-top:4px;">${esc(cur.note)}</div>` : ""}
                </div>`
              : `<div style="margin-top:14px;font-size:13px;color:var(--text-subtle);">點擊卡片或按空白鍵顯示拼音與釋義</div>`
          }
        </div>
        <div class="flashcard-controls">
          <button type="button" class="btn btn-sm" id="fc-prev">◀ 上一張</button>
          <button type="button" class="btn btn-sm" id="fc-flip">${st.flipped ? "隱藏背面" : "翻看背面"}</button>
          <button type="button" class="btn btn-sm" id="fc-again">↻ 再練一次</button>
          <button type="button" class="btn btn-sm btn-accent" id="fc-known">✓ 記住了</button>
          <button type="button" class="btn btn-sm" id="fc-shuffle">🔀 洗牌</button>
          <button type="button" class="btn btn-sm" id="fc-next">下一張 ▶</button>
        </div>
      </div>
    `;

    el.querySelector("#fc-card-box").addEventListener("click", (e) => {
      if (e.target.closest("[data-speak]")) return;
      st.flipped = !st.flipped;
      renderFlashcardWidget(containerId);
    });
    el.querySelector("#fc-flip").addEventListener("click", () => {
      st.flipped = !st.flipped;
      renderFlashcardWidget(containerId);
    });
    el.querySelector("#fc-prev").addEventListener("click", () => {
      st.index = (st.index - 1 + st.deck.length) % st.deck.length;
      st.flipped = false;
      renderFlashcardWidget(containerId);
    });
    el.querySelector("#fc-next").addEventListener("click", () => {
      st.index = (st.index + 1) % st.deck.length;
      st.flipped = false;
      renderFlashcardWidget(containerId);
    });
    el.querySelector("#fc-again").addEventListener("click", () => {
      st.reviewAgain += 1;
      st.index = (st.index + 1) % st.deck.length;
      st.flipped = false;
      renderFlashcardWidget(containerId);
    });
    el.querySelector("#fc-known").addEventListener("click", () => {
      st.known += 1;
      st.index = (st.index + 1) % st.deck.length;
      st.flipped = false;
      renderFlashcardWidget(containerId);
    });
    el.querySelector("#fc-shuffle").addEventListener("click", () => {
      for (let i = st.deck.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [st.deck[i], st.deck[j]] = [st.deck[j], st.deck[i]];
      }
      st.index = 0;
      st.flipped = false;
      renderFlashcardWidget(containerId);
    });
  }

  // View: Dashboard
  function renderDashboard(main) {
    const lessons = DATA.meta.lessons || [];
    const done = state.completedLessons;
    const countLevel = (lv) => {
      const all = lessons.filter((l) => l.level === lv);
      const d = all.filter((l) => done.includes(l.id));
      return `${d.length} / ${all.length}`;
    };
    const lastId = state.lastLessonId || 1;
    const lastLesson = lessons.find((l) => l.id === lastId) || lessons[0];

    // Pick daily sentence
    const sentences = (DATA.searchIndex || []).filter((x) => x.type === "sentence");
    const randSentence = sentences.length ? sentences[Math.floor(Math.random() * sentences.length)] : null;

    main.innerHTML = `
      <section class="hero-card">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:16px;flex-wrap:wrap;">
          <div>
            <span class="badge badge-advanced">廣州話拼音方案 · 全書 30 課互動教材</span>
            <h2 style="margin:10px 0 6px;font-size:26px;">歡迎使用《粵語教程》互動學習平台</h2>
            <p style="margin:0;color:var(--text-muted);max-width:680px;">
              完整收錄粵語語音系統（19 聲母、54 韻母、六調九聲）、常用字表與初／中／高級共 30 課課文、詞彙、語法講解、練習及 370 頁原書掃描對照。
            </p>
          </div>
          ${
            lastLesson
              ? `<a href="#lesson-${lastLesson.id}" class="btn btn-primary">繼續學習：第${lastLesson.id}課 ${esc(lastLesson.title)} →</a>`
              : ""
          }
        </div>
      </section>

      <section class="stats-grid">
        <div class="stat-box">
          <div class="stat-label">總體完成進度</div>
          <div class="stat-val">${done.length} / ${lessons.length}</div>
          <div class="stat-label">初級 ${countLevel("beginner")} · 中級 ${countLevel("intermediate")} · 高級 ${countLevel("advanced")}</div>
        </div>
        <div class="stat-box">
          <div class="stat-label">已收藏生詞</div>
          <div class="stat-val" style="color:var(--accent);">${state.starredWords.length}</div>
          <div class="stat-label">可隨時在生詞本進行翻卡複習</div>
        </div>
        <div class="stat-box">
          <div class="stat-label">收錄索引詞條</div>
          <div class="stat-val" style="color:var(--gold);">${(DATA.searchIndex || []).length}</div>
          <div class="stat-label">支援繁體粵字、廣州話拼音及普通話檢索</div>
        </div>
      </section>

      ${
        randSentence
          ? `<section class="card" id="daily-sentence-card">
              <div class="card-title">
                <span>💬 粵語每日一句</span>
                <div style="display:flex;gap:8px;">
                  ${speakBtnHtml(randSentence.title, "🔊 聽發音")}
                  <button type="button" class="btn btn-sm" id="refresh-daily">🔄 換一句</button>
                </div>
              </div>
              <div class="sentence-yue">${esc(randSentence.title)}</div>
              <div class="pinyin-block pinyin-text" style="margin-top:4px;font-size:15px;">${formatPinyin(randSentence.pinyin)}</div>
              <div class="mandarin-block" style="color:var(--text-muted);margin-top:4px;font-size:14px;">普通話：${esc(randSentence.mandarin)}</div>
              <div style="margin-top:8px;font-size:12.5px;color:var(--text-subtle);">
                出處：<a href="#${esc(randSentence.unit)}/${esc(randSentence.tab)}" style="color:var(--primary);text-decoration:underline;">${esc(randSentence.context)}</a>
              </div>
            </section>`
          : ""
      }

      <section class="quick-grid">
        <a href="#phonetics" class="quick-card">
          <h3 style="margin:0 0 6px;">🔊 粵語語音系統</h3>
          <p style="margin:0;font-size:13.5px;color:var(--text-muted);">19 聲母、54 韻母及五度標記法六調九聲互動圖表與發音。</p>
        </a>
        <a href="#common-words" class="quick-card">
          <h3 style="margin:0 0 6px;">📋 粵語常用字表</h3>
          <p style="margin:0;font-size:13.5px;color:var(--text-muted);">十大分類高頻粵語詞彙（代詞、動詞、時間、交際語等）。</p>
        </a>
        <a href="#vocab-book" class="quick-card">
          <h3 style="margin:0 0 6px;">⭐ 生詞本與翻卡</h3>
          <p style="margin:0;font-size:13.5px;color:var(--text-muted);">複習已收藏生詞，或自選任意課程／級別進行翻卡測驗。</p>
        </a>
      </section>

      <section class="card">
        <div class="card-title"><span>📚 全書 30 課總覽</span></div>
        <div class="vocab-grid">
          ${lessons
            .map((l) => {
              const isDone = done.includes(l.id);
              const badgeCls = `badge-${l.level}`;
              const lvLabel = l.level === "beginner" ? "初級" : l.level === "intermediate" ? "中級" : "高級";
              return `
                <a href="#lesson-${l.id}" class="vocab-card" style="transition:border-color .15s;">
                  <div style="display:flex;justify-content:space-between;align-items:center;">
                    <span class="badge ${badgeCls}">${lvLabel} · 第${l.id}課</span>
                    <span style="font-size:12px;color:${isDone ? "var(--accent)" : "var(--text-subtle)"};">${isDone ? "✓ 已學" : `pp.${l.pages[0]}–${l.pages[1]}`}</span>
                  </div>
                  <div style="font-size:18px;font-weight:700;margin-top:4px;">${esc(l.title)}</div>
                  <div class="pinyin-text" style="font-size:13px;">${formatPinyin(l.pinyin)}</div>
                </a>
              `;
            })
            .join("")}
        </div>
      </section>
    `;

    const refBtn = document.getElementById("refresh-daily");
    if (refBtn) {
      refBtn.addEventListener("click", () => renderDashboard(main));
    }
  }

  // View: Phonetics Lab
  function renderPhonetics(main) {
    const ph = (DATA.intro && DATA.intro.phonetics) || {};
    const initials = ph.initials || [];
    const finals = ph.finals || [];
    const tones = ph.tones || [];

    const toneSvg = `
      <svg viewBox="0 0 360 220" width="100%" aria-label="粵語六調五度標記法圖表">
        <defs>
          <style>
            .grid-line { stroke: currentColor; stroke-opacity: 0.14; stroke-dasharray: 4 4; }
            .axis-lbl { font-size: 11px; fill: currentColor; opacity: 0.65; }
            .tone-lbl { font-size: 11.5px; font-weight: 700; }
          </style>
        </defs>
        ${[5, 4, 3, 2, 1]
          .map((lvl, i) => {
            const y = 30 + i * 38;
            return `<line x1="40" y1="${y}" x2="340" y2="${y}" class="grid-line" />
                    <text x="18" y="${y + 4}" class="axis-lbl">${lvl}度</text>`;
          })
          .join("")}
        <!-- Tone 1: 53/55 (y=30 to 30/68) -->
        <path d="M 55 30 L 105 30" stroke="var(--tone-1)" stroke-width="3.5" fill="none" stroke-linecap="round"/>
        <text x="58" y="21" fill="var(--tone-1)" class="tone-lbl">1 陰平 55/53</text>
        <!-- Tone 2: 35 (y=106 to 30) -->
        <path d="M 110 106 Q 130 85 148 30" stroke="var(--tone-2)" stroke-width="3.5" fill="none" stroke-linecap="round"/>
        <text x="115" y="124" fill="var(--tone-2)" class="tone-lbl">2 陰上 35</text>
        <!-- Tone 3: 33 (y=106) -->
        <path d="M 168 106 L 208 106" stroke="var(--tone-3)" stroke-width="3.5" fill="none" stroke-linecap="round"/>
        <text x="164" y="97" fill="var(--tone-3)" class="tone-lbl">3 陰去 33</text>
        <!-- Tone 4: 21/11 (y=144 to 182) -->
        <path d="M 218 144 L 254 182" stroke="var(--tone-4)" stroke-width="3.5" fill="none" stroke-linecap="round"/>
        <text x="210" y="198" fill="var(--tone-4)" class="tone-lbl">4 陽平 21</text>
        <!-- Tone 5: 13 (y=182 to 106) -->
        <path d="M 264 182 Q 282 155 298 106" stroke="var(--tone-5)" stroke-width="3.5" fill="none" stroke-linecap="round"/>
        <text x="256" y="96" fill="var(--tone-5)" class="tone-lbl">5 陽上 13</text>
        <!-- Tone 6: 22 (y=144) -->
        <path d="M 306 144 L 342 144" stroke="var(--tone-6)" stroke-width="3.5" fill="none" stroke-linecap="round"/>
        <text x="298" y="135" fill="var(--tone-6)" class="tone-lbl">6 陽去 22</text>
      </svg>
    `;

    main.innerHTML = `
      <div class="card">
        <div class="card-title">
          <span>🔊 粵語語音系統（廣州話拼音方案）</span>
          <button type="button" class="btn btn-sm" data-open-page="1">📄 查看原書 pp.1–2</button>
        </div>
        ${ph.intro ? `<p style="margin:0;color:var(--text-muted);">${esc(ph.intro)}</p>` : ""}
      </div>

      <div class="card">
        <div class="card-title"><span>一、聲母表（共 ${initials.length} 個 · 點擊卡片聽例字發音）</span></div>
        <div class="phonetic-grid">
          ${initials
            .map(
              (ini) => `
            <div class="phonetic-cell" data-speak="${esc(ini.examples)}">
              <div>
                <span class="phonetic-symbol">${esc(ini.symbol)}</span>
                ${ini.alt ? `<span class="phonetic-alt">(${esc(ini.alt)})</span>` : ""}
              </div>
              <div class="phonetic-examples">${esc(ini.examples)}</div>
              <div class="pinyin-text" style="font-size:13px;">${formatPinyin(ini.pinyin)}</div>
              ${ini.note ? `<div class="phonetic-note">${esc(ini.note)}</div>` : ""}
            </div>
          `
            )
            .join("")}
        </div>
      </div>

      <div class="card">
        <div class="card-title"><span>二、韻母表（點擊各韻母聽例字發音）</span></div>
        ${finals
          .map(
            (grp) => `
          <div class="finals-group">
            <div class="finals-group-head">${esc(grp.group)} 組韻母（${(grp.items || []).length} 個）</div>
            <div class="phonetic-grid">
              ${(grp.items || [])
                .map(
                  (fn) => `
                <div class="phonetic-cell" data-speak="${esc(fn.examples)}">
                  <div class="phonetic-symbol">${esc(fn.symbol)}</div>
                  <div class="phonetic-examples">${esc(fn.examples)}</div>
                  <div class="pinyin-text" style="font-size:13px;">${formatPinyin(fn.pinyin)}</div>
                </div>
              `
                )
                .join("")}
            </div>
          </div>
        `
          )
          .join("")}
        ${ph.finalsNote ? `<p style="margin:8px 0 0;font-size:13.5px;color:var(--text-muted);">📝 ${esc(ph.finalsNote)}</p>` : ""}
      </div>

      <div class="card">
        <div class="card-title"><span>三、聲調表（六調九聲）</span></div>
        <div class="tone-layout">
          <div style="overflow-x:auto;">
            <table class="data-table">
              <thead>
                <tr>
                  <th>調號</th>
                  <th>調類</th>
                  <th>調值</th>
                  <th>例字／拼音</th>
                  <th>對應入聲</th>
                </tr>
              </thead>
              <tbody>
                ${tones
                  .map((t) => {
                    const ent = t.entering || {};
                    const entHtml = ent.name
                      ? `<strong>${esc(ent.name)}</strong> (${esc(ent.value)})<br>${esc(ent.examples)} <span class="pinyin-text">${formatPinyin(ent.pinyin)}</span> ${speakBtnHtml(ent.examples, "🔊")}`
                      : "—";
                    return `
                      <tr>
                        <td><span class="syl tone-${t.num}" style="font-weight:700;font-size:16px;">${t.num}</span></td>
                        <td><strong>${esc(t.name)}</strong></td>
                        <td>${esc(t.value)}</td>
                        <td>
                          <strong>${esc(t.examples)}</strong>
                          <span class="pinyin-text">${formatPinyin(t.pinyin)}</span>
                          ${speakBtnHtml(t.examples, "🔊")}
                        </td>
                        <td>${entHtml}</td>
                      </tr>
                    `;
                  })
                  .join("")}
              </tbody>
            </table>
          </div>
          <div class="tone-svg-wrap">
            <div style="font-weight:700;font-size:14px;margin-bottom:8px;">五度標記法聲調走勢</div>
            ${toneSvg}
            ${ph.tonesNote ? `<p style="margin:8px 0 0;font-size:12.5px;color:var(--text-muted);">${esc(ph.tonesNote)}</p>` : ""}
          </div>
        </div>
      </div>
    `;
  }

  // View: Common Words
  let commonFilter = "all";
  let commonSearch = "";

  function renderCommonWords(main) {
    const cats = (DATA.intro && DATA.intro.commonWords) || [];
    const activeCats = commonFilter === "all" ? cats : cats.filter((c) => String(c.id) === String(commonFilter));
    const q = commonSearch.trim().toLowerCase();

    main.innerHTML = `
      <div class="card">
        <div class="card-title">
          <span>📋 粵語常用字表（十大分類）</span>
          <button type="button" class="btn btn-sm" data-open-page="3">📄 查看原書 pp.3–6</button>
        </div>
        <div class="filter-pills">
          <button type="button" class="filter-pill ${commonFilter === "all" ? "active" : ""}" data-cw-cat="all">全部 (${cats.length}類)</button>
          ${cats
            .map(
              (c) =>
                `<button type="button" class="filter-pill ${String(commonFilter) === String(c.id) ? "active" : ""}" data-cw-cat="${esc(c.id)}">${esc(c.category)}</button>`
            )
            .join("")}
        </div>
        <input type="search" id="cw-search-input" class="exercise-input" style="max-width:420px;margin-top:0;" placeholder="表內篩選（粵字 / 拼音 / 普通話）..." value="${esc(commonSearch)}">
      </div>

      ${activeCats
        .map((c) => {
          const rows = (c.items || []).filter((it) => {
            if (!q) return true;
            const pyBare = (it.pinyin || "").replace(/[1-6]/g, "").toLowerCase();
            return (
              (it.yue || "").toLowerCase().includes(q) ||
              (it.pinyin || "").toLowerCase().includes(q) ||
              pyBare.includes(q) ||
              (it.mandarin || "").toLowerCase().includes(q)
            );
          });
          if (!rows.length) return "";
          return `
            <div class="card">
              <div class="card-title"><span>${esc(c.category)}</span><span style="font-size:13px;color:var(--text-subtle);">${rows.length} 條</span></div>
              <div style="overflow-x:auto;">
                <table class="data-table">
                  <thead>
                    <tr>
                      <th>粵語</th>
                      <th>廣州話拼音</th>
                      <th>普通話對譯</th>
                      <th>備註</th>
                      <th style="width:140px;">操作</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${rows
                      .map(
                        (it) => `
                      <tr>
                        <td style="font-size:17px;font-weight:700;">${esc(it.yue)}</td>
                        <td class="pinyin-text">${formatPinyin(it.pinyin)}</td>
                        <td>${esc(it.mandarin)}</td>
                        <td style="font-size:12.5px;color:var(--text-muted);">${esc(it.note || "")}</td>
                        <td>
                          <div style="display:flex;gap:6px;flex-wrap:wrap;">
                            ${speakBtnHtml(it.yue, "🔊")}
                            ${starBtnHtml(it.yue, it.pinyin, it.mandarin, c.category)}
                          </div>
                        </td>
                      </tr>
                    `
                      )
                      .join("")}
                  </tbody>
                </table>
              </div>
            </div>
          `;
        })
        .join("")}
    `;

    main.querySelectorAll("[data-cw-cat]").forEach((btn) => {
      btn.addEventListener("click", () => {
        commonFilter = btn.getAttribute("data-cw-cat");
        renderCommonWords(main);
      });
    });

    const cwInput = document.getElementById("cw-search-input");
    if (cwInput) {
      cwInput.addEventListener("input", (e) => {
        commonSearch = e.target.value;
        renderCommonWords(main);
        const again = document.getElementById("cw-search-input");
        if (again) {
          again.focus();
          again.setSelectionRange(again.value.length, again.value.length);
        }
      });
    }
  }

  // View: Lesson Detail
  let showLessonFlashcard = false;
  let blindListening = false;

  function renderLesson(main, lessonId, activeTab) {
    const les = DATA.lessons[lessonId];
    if (!les) {
      main.innerHTML = `<div class="card"><p>找不到第 ${lessonId} 課的資料。</p></div>`;
      return;
    }

    state.lastLessonId = lessonId;
    saveState();

    const isDone = state.completedLessons.includes(lessonId);
    const lvLabel = les.level === "beginner" ? "初級" : les.level === "intermediate" ? "中級" : "高級";
    const startPage = (les.pages && les.pages[0]) || 1;
    const endPage = (les.pages && les.pages[1]) || startPage;

    const teaserHtml =
      les.teaser && les.teaser.length
        ? `<div class="lesson-teaser">
            <div style="font-size:12px;font-weight:700;color:var(--primary);margin-bottom:4px;">課前導讀</div>
            ${les.teaser
              .map(
                (t) => `
              <div style="margin-bottom:4px;">
                ${t.speaker ? `<span class="sentence-speaker">${esc(t.speaker)}</span>` : ""}
                <strong>${esc(t.yue)}</strong>
                <span class="pinyin-inline pinyin-text" style="margin-left:6px;">${formatPinyin(t.pinyin)}</span>
                ${t.mandarin ? `<span class="mandarin-inline" style="color:var(--text-muted);margin-left:6px;">（${esc(t.mandarin)}）</span>` : ""}
                ${speakBtnHtml(t.yue, "🔊")}
              </div>`
              )
              .join("")}
          </div>`
        : "";

    const tabs = [
      { id: "text", label: "一 課文精讀" },
      { id: "vocab", label: "二·三 詞彙與翻卡" },
      { id: "notes", label: "四·五·六 重點與講解" },
      { id: "practice", label: "練習·朗讀與討論" },
      { id: "pages", label: `原書頁面 (pp.${startPage}–${endPage})` },
    ];

    main.innerHTML = `
      <section class="lesson-header">
        <div class="lesson-header-top">
          <div>
            <span class="badge badge-${esc(les.level)}">${lvLabel} · 第 ${les.id} 課 · pp.${startPage}–${endPage}</span>
            <h2>${esc(les.title)} <span class="pinyin-inline pinyin-text" style="font-size:18px;font-weight:500;margin-left:8px;">${formatPinyin(les.pinyin)}</span></h2>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
            ${lessonId > 1 ? `<a href="#lesson-${lessonId - 1}/${activeTab}" class="btn btn-sm">◀ 上一課</a>` : ""}
            ${lessonId < 30 ? `<a href="#lesson-${lessonId + 1}/${activeTab}" class="btn btn-sm">下一課 ▶</a>` : ""}
            <button type="button" class="btn btn-sm ${isDone ? "btn-accent" : ""}" id="btn-toggle-complete">
              ${isDone ? "✓ 已標記完成" : "○ 標記已完成"}
            </button>
            <button type="button" class="btn btn-sm" id="btn-jump-pages">📄 原書頁面</button>
          </div>
        </div>
        ${teaserHtml}
      </section>

      <div class="lesson-tabs" role="tablist">
        ${tabs
          .map(
            (tb) =>
              `<a href="#lesson-${lessonId}/${tb.id}" class="tab-btn ${activeTab === tb.id ? "active" : ""}" role="tab">${tb.label}</a>`
          )
          .join("")}
      </div>

      <div id="lesson-tab-content"></div>
    `;

    document.getElementById("btn-toggle-complete").addEventListener("click", () => {
      const idx = state.completedLessons.indexOf(lessonId);
      if (idx >= 0) {
        state.completedLessons.splice(idx, 1);
        showToast(`已取消完成標記：第${lessonId}課`);
      } else {
        state.completedLessons.push(lessonId);
        showToast(`恭喜完成第${lessonId}課！`);
      }
      saveState();
      updateProgressUI();
      renderSidebarLessons({ view: "lesson", lessonId });
      renderLesson(main, lessonId, activeTab);
    });

    document.getElementById("btn-jump-pages").addEventListener("click", () => {
      navigate(`#lesson-${lessonId}/pages`);
    });

    const contentEl = document.getElementById("lesson-tab-content");
    if (activeTab === "text") renderLessonTextTab(contentEl, les);
    else if (activeTab === "vocab") renderLessonVocabTab(contentEl, les);
    else if (activeTab === "notes") renderLessonNotesTab(contentEl, les);
    else if (activeTab === "practice") renderLessonPracticeTab(contentEl, les);
    else if (activeTab === "pages") renderLessonPagesTab(contentEl, les);
  }

  function renderLessonTextTab(el, les) {
    const sentences = les.text || [];
    el.innerHTML = `
      <div class="card">
        <div class="card-title">
          <span>一、課文（共 ${sentences.length} 句）</span>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" class="btn btn-sm btn-accent" id="btn-play-all-text">▶ 全篇連續朗讀</button>
            <button type="button" class="btn btn-sm" id="btn-stop-all-text">⏹ 停止</button>
          </div>
        </div>
        <div>
          ${sentences
            .map(
              (s, idx) => `
            <div class="sentence-card" id="text-sent-${idx}">
              <div class="sentence-num">${esc(s.num || idx + 1)}</div>
              <div class="sentence-body">
                <div class="sentence-yue">
                  ${s.speaker ? `<span class="sentence-speaker">${esc(s.speaker)}</span>` : ""}
                  ${esc(s.yue)}
                </div>
                <div class="sentence-pinyin pinyin-block pinyin-text">${formatPinyin(s.pinyin)}</div>
                ${s.mandarin ? `<div class="sentence-mandarin mandarin-block">普通話：${esc(s.mandarin)}</div>` : ""}
              </div>
              <div class="sentence-actions">
                ${speakBtnHtml(s.yue, "🔊 朗讀")}
                <button type="button" class="speak-btn" data-loop="${esc(s.yue)}" title="單句循環">🔁</button>
              </div>
            </div>
          `
            )
            .join("")}
        </div>
      </div>
    `;

    document.getElementById("btn-play-all-text").addEventListener("click", () => {
      SpeechManager.playSequence(sentences, "text-sent-");
    });
    document.getElementById("btn-stop-all-text").addEventListener("click", () => {
      SpeechManager.stop();
    });
  }

  function renderLessonVocabTab(el, les) {
    const keyVocab = les.keyVocab || [];
    const extraVocab = les.extraVocab || [];
    const combinedDeck = [
      ...keyVocab.map((w) => ({ word: w.word, pinyin: w.pinyin, mandarin: w.mandarin, note: w.note || "重點詞彙" })),
      ...extraVocab.map((w) => ({ word: w.word, pinyin: w.pinyin, mandarin: w.mandarin, note: "補充語彙" })),
    ];

    el.innerHTML = `
      <div class="card">
        <div class="card-title">
          <span>詞彙學習模式（重點 ${keyVocab.length} 詞 · 補充 ${extraVocab.length} 詞）</span>
          <button type="button" class="btn btn-sm ${showLessonFlashcard ? "btn-primary" : ""}" id="btn-toggle-fc">
            ${showLessonFlashcard ? "📋 返回詞彙列表" : "🃏 翻卡練習模式"}
          </button>
        </div>
        <div id="lesson-fc-area" class="${showLessonFlashcard ? "" : "hidden"}"></div>
      </div>

      <div id="lesson-vocab-lists" class="${showLessonFlashcard ? "hidden" : ""}">
        <div class="card">
          <div class="card-title"><span>二、重點詞彙</span></div>
          <div class="vocab-grid">
            ${keyVocab
              .map(
                (w) => `
              <div class="vocab-card">
                <div class="vocab-card-head">
                  <div>
                    <div class="vocab-word">${esc(w.word)}</div>
                    <div class="pinyin-block pinyin-text" style="font-size:14px;">${formatPinyin(w.pinyin)}</div>
                  </div>
                  <div style="display:flex;gap:4px;">
                    ${speakBtnHtml(w.word, "🔊")}
                    ${starBtnHtml(w.word, w.pinyin, w.mandarin, `第${les.id}課 ${les.title}`)}
                  </div>
                </div>
                ${w.mandarin ? `<div class="vocab-mandarin mandarin-block">普通話：${esc(w.mandarin)}</div>` : ""}
                ${w.note ? `<div style="font-size:12.5px;color:var(--text-subtle);">📝 ${esc(w.note)}</div>` : ""}
              </div>
            `
              )
              .join("")}
          </div>
        </div>

        ${
          extraVocab.length
            ? `<div class="card">
                <div class="card-title"><span>三、補充語彙與例句</span></div>
                <div class="vocab-grid">
                  ${extraVocab
                    .map(
                      (w) => `
                    <div class="vocab-card">
                      <div class="vocab-card-head">
                        <div>
                          <div class="vocab-word">${esc(w.word)}</div>
                          <div class="pinyin-block pinyin-text" style="font-size:14px;">${formatPinyin(w.pinyin)}</div>
                        </div>
                        <div style="display:flex;gap:4px;">
                          ${speakBtnHtml(w.word, "🔊")}
                          ${starBtnHtml(w.word, w.pinyin, w.mandarin, `第${les.id}課 ${les.title}（補充）`)}
                        </div>
                      </div>
                      ${w.mandarin ? `<div class="vocab-mandarin mandarin-block">普通話：${esc(w.mandarin)}</div>` : ""}
                      ${
                        w.examples && w.examples.length
                          ? `<div class="vocab-examples">
                              ${w.examples
                                .map(
                                  (ex) => `
                                <div class="example-line">
                                  <div style="display:flex;justify-content:space-between;gap:6px;">
                                    <strong>${esc(ex.yue)}</strong>
                                    ${speakBtnHtml(ex.yue, "🔊")}
                                  </div>
                                  <div class="pinyin-block pinyin-text">${formatPinyin(ex.pinyin)}</div>
                                  ${ex.mandarin ? `<div class="mandarin-block" style="color:var(--text-muted);">${esc(ex.mandarin)}</div>` : ""}
                                </div>
                              `
                                )
                                .join("")}
                            </div>`
                          : ""
                      }
                    </div>
                  `
                    )
                    .join("")}
                </div>
              </div>`
            : ""
        }
      </div>
    `;

    if (showLessonFlashcard) {
      startFlashcardDeck(combinedDeck, `第${les.id}課 ${les.title}`);
      renderFlashcardWidget("lesson-fc-area");
    }

    document.getElementById("btn-toggle-fc").addEventListener("click", () => {
      showLessonFlashcard = !showLessonFlashcard;
      renderLessonVocabTab(el, les);
    });
  }

  function renderExamplesList(examples) {
    if (!examples || !examples.length) return "";
    return examples
      .map(
        (ex) => `
      <div class="example-line">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
          <strong>${esc(ex.yue)}</strong>
          ${speakBtnHtml(ex.yue, "🔊")}
        </div>
        ${ex.pinyin ? `<div class="pinyin-block pinyin-text">${formatPinyin(ex.pinyin)}</div>` : ""}
        ${ex.mandarin ? `<div class="mandarin-block" style="color:var(--text-muted);">普通話：${esc(ex.mandarin)}</div>` : ""}
      </div>
    `
      )
      .join("");
  }

  function renderLessonNotesTab(el, les) {
    const keyPoints = les.keyPoints || [];
    const notes = les.notes || [];
    const funFacts = notes.filter((n) => (n.category || "").includes("趣談"));
    const mainNotes = notes.filter((n) => !(n.category || "").includes("趣談"));
    const functions = les.functions || [];

    el.innerHTML = `
      ${
        keyPoints.length
          ? `<div class="card">
              <div class="card-title"><span>四、重點理解</span></div>
              ${keyPoints
                .map(
                  (kp, i) => `
                <div style="margin-bottom:14px;padding-bottom:12px;border-bottom:1px solid var(--border);">
                  <div style="font-weight:700;font-size:15.5px;margin-bottom:4px;">${i + 1}. ${esc(kp.title)}</div>
                  <div style="white-space:pre-line;color:var(--text-muted);font-size:14px;">${esc(kp.explanation)}</div>
                  ${renderExamplesList(kp.examples)}
                </div>
              `
                )
                .join("")}
            </div>`
          : ""
      }

      ${
        mainNotes.length
          ? `<div class="card">
              <div class="card-title"><span>五、講解（語音／語法／特有詞）</span></div>
              ${mainNotes
                .map(
                  (n) => `
                <div style="margin-bottom:14px;padding-bottom:12px;border-bottom:1px solid var(--border);">
                  <div style="display:flex;align-items:center;gap:8px;margin-bottom:4px;">
                    <span class="badge badge-beginner">${esc(n.category || "講解")}</span>
                    <strong style="font-size:15.5px;">${esc(n.title)}</strong>
                  </div>
                  <div style="white-space:pre-line;color:var(--text-muted);font-size:14px;">${esc(n.content)}</div>
                  ${renderExamplesList(n.examples)}
                </div>
              `
                )
                .join("")}
            </div>`
          : ""
      }

      ${
        funFacts.length
          ? `<div class="card">
              <div class="card-title"><span>💡 粵語趣談</span></div>
              ${funFacts
                .map(
                  (f) => `
                <div class="funfact-box">
                  <div style="font-weight:700;margin-bottom:4px;">${esc(f.title || "粵語趣談")}</div>
                  <div style="white-space:pre-line;font-size:14px;">${esc(f.content)}</div>
                  ${renderExamplesList(f.examples)}
                </div>
              `
                )
                .join("")}
            </div>`
          : ""
      }

      ${
        functions.length
          ? `<div class="card">
              <div class="card-title"><span>六、傳意項目介紹</span></div>
              ${functions
                .map(
                  (fn) => `
                <div style="margin-bottom:16px;">
                  <div style="font-weight:700;color:var(--primary);margin-bottom:8px;">${esc(fn.function)}</div>
                  <table class="data-table">
                    <thead><tr><th>粵語表達</th><th>廣州話拼音</th><th>普通話</th><th style="width:70px;">發音</th></tr></thead>
                    <tbody>
                      ${(fn.items || [])
                        .map(
                          (it) => `
                        <tr>
                          <td><strong>${esc(it.yue)}</strong></td>
                          <td class="pinyin-text">${formatPinyin(it.pinyin)}</td>
                          <td>${esc(it.mandarin)}</td>
                          <td>${speakBtnHtml(it.yue, "🔊")}</td>
                        </tr>
                      `
                        )
                        .join("")}
                    </tbody>
                  </table>
                </div>
              `
                )
                .join("")}
            </div>`
          : ""
      }
    `;
  }

  function renderLessonPracticeTab(el, les) {
    const exercises = les.exercises || [];
    const yueChars = les.yueChars || [];
    const reading = les.reading || { title: "", paragraphs: [] };
    const discussion = les.discussion || [];
    const reflectionVal = state.reflections[les.id] || "";

    el.innerHTML = `
      ${
        exercises.length
          ? `<div class="card">
              <div class="card-title">
                <span>練習與會話聆聽</span>
                <button type="button" class="btn btn-sm ${blindListening ? "btn-primary" : ""}" id="btn-blind-listen">
                  ${blindListening ? "👁 顯示會話原文" : "🎧 盲聽模式（隱藏對白）"}
                </button>
              </div>
              ${exercises
                .map((ex, eIdx) => {
                  const itemsHtml = (ex.items || [])
                    .map(
                      (it, iIdx) => `
                    <div class="exercise-item">
                      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
                        <div>
                          <strong>${iIdx + 1}. ${esc(it.prompt)}</strong>
                          ${it.pinyin ? `<div class="pinyin-block pinyin-text" style="margin-top:2px;">${formatPinyin(it.pinyin)}</div>` : ""}
                        </div>
                        ${speakBtnHtml(it.prompt, "🔊")}
                      </div>
                      <input type="text" class="exercise-input" placeholder="試着輸入答案或筆記...">
                      ${
                        it.answer
                          ? `<div style="margin-top:8px;">
                              <button type="button" class="btn btn-sm" data-toggle-ans="ans-${eIdx}-${iIdx}">顯示參考答案</button>
                              <div id="ans-${eIdx}-${iIdx}" class="answer-reveal hidden">參考答案：${formatPinyin(it.answer)}</div>
                            </div>`
                          : ""
                      }
                    </div>
                  `
                    )
                    .join("");

                  const dlgHtml = (ex.dialogues || [])
                    .map((dlg, dIdx) => {
                      const fullDlgText = (dlg.lines || []).map((l) => l.yue).join("。");
                      return `
                        <div class="exercise-item ${blindListening ? "listening-hidden" : ""}">
                          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
                            <strong>${esc(dlg.title || `會話 ${dIdx + 1}`)}</strong>
                            ${speakBtnHtml(fullDlgText, "🔊 播放整段會話")}
                          </div>
                          <div class="dialogue-transcript">
                            ${(dlg.lines || [])
                              .map(
                                (ln) => `
                              <div style="margin-bottom:6px;">
                                ${ln.speaker ? `<span class="sentence-speaker">${esc(ln.speaker)}</span>` : ""}
                                <span>${esc(ln.yue)}</span>
                                ${speakBtnHtml(ln.yue, "🔊")}
                                ${ln.pinyin ? `<div class="pinyin-block pinyin-text" style="font-size:13px;">${formatPinyin(ln.pinyin)}</div>` : ""}
                                ${ln.mandarin ? `<div class="mandarin-block" style="font-size:12.5px;color:var(--text-muted);">${esc(ln.mandarin)}</div>` : ""}
                              </div>
                            `
                              )
                              .join("")}
                          </div>
                        </div>
                      `;
                    })
                    .join("");

                  return `
                    <div style="margin-bottom:18px;">
                      <h4 style="margin:0 0 4px;">${esc(ex.sectionTitle || "練習")}</h4>
                      ${ex.instruction ? `<p style="margin:0 0 10px;font-size:13.5px;color:var(--text-muted);">${esc(ex.instruction)}</p>` : ""}
                      ${itemsHtml}
                      ${dlgHtml}
                    </div>
                  `;
                })
                .join("")}
            </div>`
          : ""
      }

      ${
        yueChars.length
          ? `<div class="card">
              <div class="card-title"><span>粵字辨認（${yueChars.length} 字）</span></div>
              <div class="vocab-grid">
                ${yueChars
                  .map(
                    (yc) => `
                  <div class="vocab-card">
                    <div class="vocab-card-head">
                      <div>
                        <span style="font-size:28px;font-weight:700;">${esc(yc.char)}</span>
                        <span class="pinyin-text" style="margin-left:8px;">${formatPinyin(yc.pinyin)}</span>
                      </div>
                      ${speakBtnHtml(`${yc.char}，${yc.examples || ""}`, "🔊")}
                    </div>
                    <div style="font-size:13.5px;">釋義：${esc(yc.meaning)}</div>
                    ${yc.examples ? `<div style="font-size:13px;color:var(--text-muted);">例詞：${esc(yc.examples)}</div>` : ""}
                  </div>
                `
                  )
                  .join("")}
              </div>
            </div>`
          : ""
      }

      ${
        reading.paragraphs && reading.paragraphs.length
          ? `<div class="card">
              <div class="card-title">
                <span>短文朗讀${reading.title ? `：${esc(reading.title)}` : ""}</span>
                <div style="display:flex;gap:8px;">
                  <button type="button" class="btn btn-sm btn-accent" id="btn-play-reading">▶ 朗讀全文</button>
                  <button type="button" class="btn btn-sm" id="btn-stop-reading">⏹ 停止</button>
                </div>
              </div>
              ${reading.paragraphs
                .map(
                  (p, idx) => `
                <div class="sentence-card" id="read-para-${idx}">
                  <div class="sentence-num">${idx + 1}</div>
                  <div class="sentence-body">
                    <div class="sentence-yue" style="font-size:17.5px;">${esc(p.yue)}</div>
                    ${p.pinyin ? `<div class="sentence-pinyin pinyin-block pinyin-text">${formatPinyin(p.pinyin)}</div>` : ""}
                    ${p.mandarin ? `<div class="sentence-mandarin mandarin-block">普通話：${esc(p.mandarin)}</div>` : ""}
                  </div>
                  <div class="sentence-actions">${speakBtnHtml(p.yue, "🔊")}</div>
                </div>
              `
                )
                .join("")}
            </div>`
          : ""
      }

      ${
        discussion.length
          ? `<div class="card">
              <div class="card-title"><span>💬 課後討論與練習筆記</span></div>
              <ol style="margin:0 0 12px;padding-left:20px;">
                ${discussion.map((d) => `<li style="margin-bottom:6px;">${esc(d)}</li>`).join("")}
              </ol>
              <textarea id="lesson-reflection" class="exercise-input" rows="4" placeholder="寫下你的粵語回答或學習心得（自動儲存於本機）...">${esc(reflectionVal)}</textarea>
            </div>`
          : ""
      }
    `;

    const blindBtn = document.getElementById("btn-blind-listen");
    if (blindBtn) {
      blindBtn.addEventListener("click", () => {
        blindListening = !blindListening;
        renderLessonPracticeTab(el, les);
      });
    }

    el.querySelectorAll("[data-toggle-ans]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = document.getElementById(btn.getAttribute("data-toggle-ans"));
        if (target) {
          const hidden = target.classList.toggle("hidden");
          btn.textContent = hidden ? "顯示參考答案" : "隱藏參考答案";
        }
      });
    });

    const playRead = document.getElementById("btn-play-reading");
    if (playRead) {
      playRead.addEventListener("click", () => {
        SpeechManager.playSequence(reading.paragraphs || [], "read-para-");
      });
    }
    const stopRead = document.getElementById("btn-stop-reading");
    if (stopRead) {
      stopRead.addEventListener("click", () => SpeechManager.stop());
    }

    const refl = document.getElementById("lesson-reflection");
    if (refl) {
      refl.addEventListener("input", (e) => {
        state.reflections[les.id] = e.target.value;
        saveState();
      });
    }
  }

  function renderLessonPagesTab(el, les) {
    const start = (les.pages && les.pages[0]) || 1;
    const end = (les.pages && les.pages[1]) || start;
    const nums = [];
    for (let p = start; p <= end; p++) nums.push(p);

    el.innerHTML = `
      <div class="card">
        <div class="card-title"><span>📄 原書掃描頁面（第 ${start}–${end} 頁 · 點擊放大瀏覽）</span></div>
        <div class="pages-grid">
          ${nums
            .map((p) => {
              const pad = String(p).padStart(3, "0");
              return `
                <div class="page-thumb" data-open-page="${p}">
                  <img src="pages/p${pad}.webp" loading="lazy" alt="第 ${p} 頁">
                  <div class="page-thumb-label">第 ${p} 頁</div>
                </div>
              `;
            })
            .join("")}
        </div>
      </div>
    `;
  }

  // View: Vocab Book & Global Flashcards
  let vocabSource = "starred";

  function getDeckForSource(src) {
    if (src === "starred") {
      return state.starredWords.map((w) => ({
        word: w.word,
        pinyin: w.pinyin,
        mandarin: w.mandarin,
        note: w.source || "生詞本",
      }));
    }
    if (src === "beginner" || src === "intermediate" || src === "advanced") {
      const list = [];
      (DATA.meta.lessons || [])
        .filter((l) => l.level === src)
        .forEach((l) => {
          const full = DATA.lessons[l.id];
          if (full) {
            (full.keyVocab || []).forEach((w) =>
              list.push({ word: w.word, pinyin: w.pinyin, mandarin: w.mandarin, note: `第${l.id}課 ${l.title}` })
            );
          }
        });
      return list;
    }
    const lid = parseInt(src, 10);
    if (!isNaN(lid) && DATA.lessons[lid]) {
      const full = DATA.lessons[lid];
      return [...(full.keyVocab || []), ...(full.extraVocab || [])].map((w) => ({
        word: w.word,
        pinyin: w.pinyin,
        mandarin: w.mandarin,
        note: `第${lid}課 ${full.title}`,
      }));
    }
    return [];
  }

  function renderVocabBook(main) {
    const lessons = DATA.meta.lessons || [];
    const deck = getDeckForSource(vocabSource);

    main.innerHTML = `
      <div class="card">
        <div class="card-title">
          <span>⭐ 生詞本與全局翻卡練習</span>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <select id="vb-source-select" class="compact-select" style="border:1px solid var(--border-strong);border-radius:8px;padding:6px 10px;max-width:240px;">
              <option value="starred" ${vocabSource === "starred" ? "selected" : ""}>我的生詞本 (${state.starredWords.length})</option>
              <option value="beginner" ${vocabSource === "beginner" ? "selected" : ""}>初級全詞庫 (第1–10課)</option>
              <option value="intermediate" ${vocabSource === "intermediate" ? "selected" : ""}>中級全詞庫 (第11–20課)</option>
              <option value="advanced" ${vocabSource === "advanced" ? "selected" : ""}>高級全詞庫 (第21–30課)</option>
              ${lessons
                .map(
                  (l) =>
                    `<option value="${l.id}" ${String(vocabSource) === String(l.id) ? "selected" : ""}>第${l.id}課 ${esc(l.title)}</option>`
                )
                .join("")}
            </select>
            ${
              state.starredWords.length
                ? `<button type="button" class="btn btn-sm" id="vb-export">⬇ 匯出生詞 JSON</button>
                   <button type="button" class="btn btn-sm" id="vb-clear">🗑 清空生詞本</button>`
                : ""
            }
          </div>
        </div>
        <div id="global-fc-area"></div>
      </div>

      <div class="card">
        <div class="card-title"><span>詞表預覽（共 ${deck.length} 條）</span></div>
        ${
          deck.length
            ? `<div class="vocab-grid">
                ${deck
                  .slice(0, 120)
                  .map(
                    (w) => `
                  <div class="vocab-card">
                    <div class="vocab-card-head">
                      <div>
                        <div class="vocab-word">${esc(w.word)}</div>
                        <div class="pinyin-block pinyin-text">${formatPinyin(w.pinyin)}</div>
                      </div>
                      <div style="display:flex;gap:4px;">
                        ${speakBtnHtml(w.word, "🔊")}
                        ${starBtnHtml(w.word, w.pinyin, w.mandarin, w.note)}
                      </div>
                    </div>
                    ${w.mandarin ? `<div class="vocab-mandarin mandarin-block">普通話：${esc(w.mandarin)}</div>` : ""}
                    <div style="font-size:12px;color:var(--text-subtle);">${esc(w.note)}</div>
                  </div>
                `
                  )
                  .join("")}
              </div>`
            : `<p style="color:var(--text-muted);">生詞本目前為空，可在各課或常用字表點擊「☆ 收藏」，或上方切換選擇課程／級別詞庫進行翻卡練習！</p>`
        }
      </div>
    `;

    startFlashcardDeck(deck, vocabSource === "starred" ? "我的生詞本" : "詞庫練習");
    renderFlashcardWidget("global-fc-area");

    document.getElementById("vb-source-select").addEventListener("change", (e) => {
      vocabSource = e.target.value;
      renderVocabBook(main);
    });

    const expBtn = document.getElementById("vb-export");
    if (expBtn) {
      expBtn.addEventListener("click", () => {
        const blob = new Blob([JSON.stringify(state.starredWords, null, 2)], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "cantonese-vocab-book.json";
        a.click();
        URL.revokeObjectURL(url);
      });
    }

    const clrBtn = document.getElementById("vb-clear");
    if (clrBtn) {
      clrBtn.addEventListener("click", () => {
        state.starredWords = [];
        saveState();
        updateVocabCountBadge();
        renderVocabBook(main);
        showToast("已清空生詞本");
      });
    }
  }

  // View: Global Search
  function renderSearch(main, query) {
    const q = (query || "").trim().toLowerCase();
    const index = DATA.searchIndex || [];
    const hits = !q
      ? []
      : index
          .filter((item) => {
            return (
              (item.title || "").toLowerCase().includes(q) ||
              (item.pinyin || "").toLowerCase().includes(q) ||
              (item.pinyinBare || "").toLowerCase().includes(q) ||
              (item.mandarin || "").toLowerCase().includes(q)
            );
          })
          .slice(0, 80);

    main.innerHTML = `
      <div class="card">
        <div class="card-title">
          <span>🔍 全局搜尋結果：${q ? `「${esc(query)}」（${hits.length} 條）` : "請輸入關鍵字"}</span>
        </div>
        ${
          !q
            ? `<p style="color:var(--text-muted);">支援繁體粵語漢字、廣州話拼音（可帶聲調如 <code>ngo5</code> 或不帶聲調如 <code>ngo</code>）、或普通話釋義。</p>`
            : hits.length
            ? `<div>
                ${hits
                  .map(
                    (h) => `
                  <div class="search-result-item" data-jump-route="#${esc(h.unit)}${h.tab && h.unit.startsWith("lesson") ? "/" + esc(h.tab) : ""}">
                    <div>
                      <div style="font-size:17px;font-weight:700;">${esc(h.title)}</div>
                      <div class="pinyin-text" style="font-size:13.5px;">${formatPinyin(h.pinyin)}</div>
                      <div style="font-size:13px;color:var(--text-muted);">${esc(h.mandarin)}</div>
                    </div>
                    <div style="display:flex;align-items:center;gap:8px;flex-shrink:0;">
                      <span class="badge badge-beginner">${esc(h.context)}</span>
                      ${speakBtnHtml(h.title, "🔊")}
                    </div>
                  </div>
                `
                  )
                  .join("")}
              </div>`
            : `<p style="color:var(--text-muted);">未找到符合「${esc(query)}」的詞條或例句。</p>`
        }
      </div>
    `;

    main.querySelectorAll("[data-jump-route]").forEach((row) => {
      row.addEventListener("click", (e) => {
        if (e.target.closest("[data-speak]")) return;
        navigate(row.getAttribute("data-jump-route"));
      });
    });
  }

  // Router Render
  function renderRoute() {
    const route = parseRoute();
    const main = document.getElementById("app-main");
    const topTitle = document.getElementById("topbar-title");
    if (!main) return;

    renderSidebarLessons(route);

    if (route.view === "dashboard") {
      if (topTitle) topTitle.textContent = "學習總覽";
      renderDashboard(main);
    } else if (route.view === "phonetics") {
      if (topTitle) topTitle.textContent = "粵語語音系統";
      renderPhonetics(main);
    } else if (route.view === "common-words") {
      if (topTitle) topTitle.textContent = "粵語常用字表";
      renderCommonWords(main);
    } else if (route.view === "vocab-book") {
      if (topTitle) topTitle.textContent = "生詞本與翻卡";
      renderVocabBook(main);
    } else if (route.view === "search") {
      if (topTitle) topTitle.textContent = "全局搜尋";
      renderSearch(main, route.query);
    } else if (route.view === "lesson") {
      const les = DATA.lessons[route.lessonId];
      if (topTitle) topTitle.textContent = les ? `第${les.id}課 · ${les.title}` : `第${route.lessonId}課`;
      renderLesson(main, route.lessonId, route.tab);
    }

    // Close mobile sidebar after navigation
    document.getElementById("sidebar").classList.remove("open");
    document.getElementById("mobile-backdrop").classList.remove("open");
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  // Global Event Binding
  function bindGlobalEvents() {
    // Delegated speech, loop, star, open-page, accordion
    document.addEventListener("click", (e) => {
      const speakEl = e.target.closest("[data-speak]");
      if (speakEl) {
        e.stopPropagation();
        SpeechManager.speak(speakEl.getAttribute("data-speak"));
        return;
      }

      const loopEl = e.target.closest("[data-loop]");
      if (loopEl) {
        e.stopPropagation();
        SpeechManager.toggleLoop(loopEl.getAttribute("data-loop"), loopEl);
        return;
      }

      const starEl = e.target.closest("[data-star-word]");
      if (starEl) {
        e.stopPropagation();
        const word = starEl.getAttribute("data-star-word");
        toggleStar({
          word,
          pinyin: starEl.getAttribute("data-star-pinyin"),
          mandarin: starEl.getAttribute("data-star-mandarin"),
          source: starEl.getAttribute("data-star-source"),
        });
        const on = isStarred(word);
        starEl.classList.toggle("starred", on);
        starEl.textContent = on ? "★ 已收藏" : "☆ 收藏";
        return;
      }

      const pageEl = e.target.closest("[data-open-page]");
      if (pageEl) {
        PageModal.open(pageEl.getAttribute("data-open-page"));
        return;
      }

      const lvBtn = e.target.closest("[data-level-toggle]");
      if (lvBtn) {
        const key = lvBtn.getAttribute("data-level-toggle");
        state.collapsedLevels[key] = !state.collapsedLevels[key];
        saveState();
        renderSidebarLessons(parseRoute());
      }
    });

    // Topbar toggles
    document.getElementById("toggle-pinyin").addEventListener("click", () => {
      state.showPinyin = !state.showPinyin;
      saveState();
      applyBodyPrefs();
    });
    document.getElementById("toggle-mandarin").addEventListener("click", () => {
      state.showMandarin = !state.showMandarin;
      saveState();
      applyBodyPrefs();
    });
    document.getElementById("toggle-tone-colors").addEventListener("click", () => {
      state.showToneColors = !state.showToneColors;
      saveState();
      applyBodyPrefs();
    });
    document.getElementById("toggle-theme").addEventListener("click", () => {
      state.theme = state.theme === "dark" ? "light" : "dark";
      saveState();
      applyBodyPrefs();
    });

    document.getElementById("voice-select").addEventListener("change", (e) => {
      state.voiceURI = e.target.value;
      saveState();
    });
    document.getElementById("rate-select").addEventListener("change", (e) => {
      state.rate = Number(e.target.value) || 1;
      saveState();
    });
    document.getElementById("audio-stop").addEventListener("click", () => SpeechManager.stop());

    document.getElementById("voice-notice-close").addEventListener("click", () => {
      state.voiceNoticeDismissed = true;
      saveState();
      SpeechManager.hideVoiceNotice();
    });

    // Search
    const searchInput = document.getElementById("global-search");
    const searchClear = document.getElementById("search-clear");
    let searchTimer = null;
    searchInput.addEventListener("input", (e) => {
      const val = e.target.value;
      searchClear.classList.toggle("hidden", !val);
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => {
        if (val.trim()) {
          navigate(`#search=${encodeURIComponent(val.trim())}`);
        } else if (parseRoute().view === "search") {
          navigate("#dashboard");
        }
      }, 150);
    });
    searchClear.addEventListener("click", () => {
      searchInput.value = "";
      searchClear.classList.add("hidden");
      if (parseRoute().view === "search") navigate("#dashboard");
    });

    // Mobile drawer
    const openSidebar = () => {
      document.getElementById("sidebar").classList.add("open");
      document.getElementById("mobile-backdrop").classList.add("open");
    };
    const closeSidebar = () => {
      document.getElementById("sidebar").classList.remove("open");
      document.getElementById("mobile-backdrop").classList.remove("open");
    };
    document.getElementById("menu-toggle").addEventListener("click", openSidebar);
    document.getElementById("sidebar-close").addEventListener("click", closeSidebar);
    document.getElementById("mobile-backdrop").addEventListener("click", closeSidebar);
    document.getElementById("brand-home").addEventListener("click", () => navigate("#dashboard"));

    // Modal controls
    document.getElementById("modal-close").addEventListener("click", () => PageModal.close());
    document.getElementById("modal-backdrop").addEventListener("click", () => PageModal.close());
    document.getElementById("modal-prev").addEventListener("click", () => PageModal.step(-1));
    document.getElementById("modal-next").addEventListener("click", () => PageModal.step(1));
    document.getElementById("modal-zoom").addEventListener("click", () => PageModal.toggleZoom());

    document.addEventListener("keydown", (e) => {
      const modalOpen = !document.getElementById("page-modal").classList.contains("hidden");
      if (modalOpen) {
        if (e.key === "Escape") PageModal.close();
        else if (e.key === "ArrowLeft") PageModal.step(-1);
        else if (e.key === "ArrowRight") PageModal.step(1);
        return;
      }
      // Flashcard keyboard shortcuts when active
      if (document.getElementById("fc-card-box") && document.activeElement.tagName !== "INPUT" && document.activeElement.tagName !== "TEXTAREA") {
        if (e.code === "Space") {
          e.preventDefault();
          const btn = document.getElementById("fc-flip");
          if (btn) btn.click();
        } else if (e.key === "ArrowLeft") {
          const btn = document.getElementById("fc-prev");
          if (btn) btn.click();
        } else if (e.key === "ArrowRight") {
          const btn = document.getElementById("fc-next");
          if (btn) btn.click();
        }
      }
    });

    window.addEventListener("hashchange", renderRoute);
  }

  function init() {
    applyBodyPrefs();
    updateVocabCountBadge();
    updateProgressUI();
    SpeechManager.init();
    bindGlobalEvents();
    renderRoute();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
