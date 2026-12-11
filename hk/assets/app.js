(function () {
  "use strict";

  const STORAGE_KEY = "cantonese_tts_app_v1";
  const DATA = window.CANTONESE_DATA || {
    meta: { lessons: [], levels: {} },
    phonetics: null,
    lessons: {},
    searchIndex: [],
    audioMap: {},
  };

  const DEFAULT_STATE = {
    theme: "light",
    showPinyin: true,
    showMandarin: true,
    showToneColors: true,
    rate: 1,
    lastLessonId: 1,
    collapsedLevels: {},
  };

  const SPEAKER_SVG =
    '<svg class="speaker-ico" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor" fill-opacity="0.14"/>' +
    '<path class="wave-1" d="M15.54 8.46a5 5 0 0 1 0 7.07"/>' +
    '<path class="wave-2" d="M19.07 4.93a10 10 0 0 1 0 14.14"/>' +
    "</svg>";

  const LOOP_SVG =
    '<svg class="speaker-ico" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<polyline points="17 1 21 5 17 9"/>' +
    '<path d="M3 11V9a4 4 0 0 1 4-4h14"/>' +
    '<polyline points="7 23 3 19 7 15"/>' +
    '<path d="M21 13v2a4 4 0 0 1-4 4H3"/>' +
    "</svg>";

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { ...DEFAULT_STATE };
      const parsed = JSON.parse(raw);
      return {
        ...DEFAULT_STATE,
        theme: parsed.theme === "dark" ? "dark" : "light",
        showPinyin: parsed.showPinyin !== undefined ? !!parsed.showPinyin : true,
        showMandarin: parsed.showMandarin !== undefined ? !!parsed.showMandarin : true,
        showToneColors: parsed.showToneColors !== undefined ? !!parsed.showToneColors : true,
        rate: Number(parsed.rate) || 1,
        lastLessonId: Number(parsed.lastLessonId) || 1,
        collapsedLevels:
          parsed.collapsedLevels && typeof parsed.collapsedLevels === "object"
            ? parsed.collapsedLevels
            : {},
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
    return safe.replace(
      /([A-Za-zéêüÉÊÜ]+)([1-6])/g,
      '<span class="syl tone-$2">$1<sup class="tone-num">$2</sup></span>'
    );
  }

  function cleanTtsText(raw) {
    if (raw === null || raw === undefined) return "";
    let s = String(raw).trim();
    if (!s) return "";
    s = s.replace(/（䡝）/g, "van").replace(/䡝/g, "van");
    s = s.replace(/軏\/van\s*仔/g, "van仔");
    s = s.replace(/畀\/俾/g, "畀");
    s = s.replace(/[（(][^）)]*[A-Za-z0-9][^）)]*[）)]/g, "");
    s = s.replace(
      /[（(](?:指|即|參看|見|同|又|或|原|意指|表示|相當|英美制|肉店職員|新婚年輕|在水果攤販)[^）)]*[）)]/g,
      ""
    );
    s = s.replace(/[（(]([^）)]*)[）)]/g, (_m, inner) => {
      if (inner.length >= 5 && !inner.endsWith("，") && !inner.endsWith("。")) {
        return "";
      }
      return inner;
    });
    s = s.replace(/\s*\/\s*/g, "，");
    s = s.replace(/^[（(]?\d+[）).、．]\s*/, "");
    return s.replace(/\s+/g, " ").trim();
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

  function speakBtnHtml(text, label = "") {
    if (!label) {
      return `<button type="button" class="speak-btn speak-btn-icon" data-speak="${esc(
        text
      )}" title="豆包粵語朗讀" aria-label="豆包粵語朗讀">${SPEAKER_SVG}</button>`;
    }
    return `<button type="button" class="speak-btn" data-speak="${esc(
      text
    )}" title="豆包粵語朗讀">${SPEAKER_SVG}<span>${esc(label)}</span></button>`;
  }

  // Local Pre-downloaded Doubao-Seed-TTS-3.0 Audio Engine
  const AudioManager = {
    currentAudio: null,
    activeTrigger: null,
    loopTimer: null,
    loopText: null,
    seqActive: false,
    seqCancel: false,

    resolveSrc(rawText) {
      if (!rawText) return null;
      const map = DATA.audioMap || {};
      const trimmed = String(rawText).trim();
      if (map[trimmed]) return map[trimmed];
      const cleaned = cleanTtsText(trimmed);
      if (cleaned && map[cleaned]) return map[cleaned];
      return null;
    },

    clearActiveVisuals() {
      document.querySelectorAll(".playing, .speaking").forEach((el) => {
        el.classList.remove("playing", "speaking");
      });
      this.activeTrigger = null;
    },

    stopAudioOnly() {
      if (this.currentAudio) {
        this.currentAudio.onended = null;
        this.currentAudio.onerror = null;
        try {
          this.currentAudio.pause();
          this.currentAudio.currentTime = 0;
        } catch (_e) {
          // ignore
        }
        this.currentAudio = null;
      }
    },

    stop() {
      this.seqCancel = true;
      this.seqActive = false;
      this.loopText = null;
      if (this.loopTimer) {
        clearTimeout(this.loopTimer);
        this.loopTimer = null;
      }
      this.stopAudioOnly();
      this.clearActiveVisuals();
      const stopBtn = document.getElementById("audio-stop");
      if (stopBtn) stopBtn.classList.add("hidden");
    },

    speak(text, triggerEl, onEnd) {
      const src = this.resolveSrc(text);
      if (!src) {
        showToast("找不到對應的本地音訊檔案");
        if (onEnd) onEnd();
        return;
      }

      this.stopAudioOnly();
      if (!this.seqActive && !this.loopText) {
        this.clearActiveVisuals();
      }

      const audio = new Audio(src);
      audio.playbackRate = Number(state.rate) || 1;
      if ("preservesPitch" in audio) audio.preservesPitch = true;
      this.currentAudio = audio;

      if (triggerEl && !this.seqActive) {
        this.activeTrigger = triggerEl;
        triggerEl.classList.add("speaking");
      }

      const stopBtn = document.getElementById("audio-stop");
      if (stopBtn) stopBtn.classList.remove("hidden");

      const finish = () => {
        if (this.currentAudio === audio) {
          this.currentAudio = null;
        }
        if (triggerEl && !this.loopText) {
          triggerEl.classList.remove("speaking");
        }
        if (!this.seqActive && !this.loopText && stopBtn) {
          stopBtn.classList.add("hidden");
        }
        if (onEnd) onEnd();
      };

      audio.onended = finish;
      audio.onerror = () => {
        showToast("音訊播放失敗：" + src);
        finish();
      };

      const playPromise = audio.play();
      if (playPromise && typeof playPromise.catch === "function") {
        playPromise.catch(() => {
          finish();
        });
      }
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
        this.speak(text, btn, () => {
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
        this.speak(txt, null, () => {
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
            const isActive = activeRoute.view === "lesson" && activeRoute.lessonId === l.id;
            return `
              <a href="#lesson-${l.id}" class="lesson-nav-item ${isActive ? "active" : ""}">
                <span class="lesson-num">${l.id}</span>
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

    document.querySelectorAll(".sidebar-nav .nav-item").forEach((el) => {
      el.classList.toggle("active", el.getAttribute("data-route") === activeRoute.view);
    });
  }

  // Route Parsing
  function parseRoute() {
    const raw = (window.location.hash || "#dashboard").replace(/^#/, "");
    if (!raw || raw === "dashboard") return { view: "dashboard" };
    if (raw === "phonetics") return { view: "phonetics" };
    if (raw.startsWith("search")) {
      const q = decodeURIComponent(raw.split("=")[1] || "");
      return { view: "search", query: q };
    }
    const lm = raw.match(/^lesson-(\d+)(?:\/([a-z]+))?$/);
    if (lm) {
      const lid = Math.max(1, Math.min(30, parseInt(lm[1], 10)));
      const tab = ["text", "vocab", "notes"].includes(lm[2]) ? lm[2] : "text";
      return { view: "lesson", lessonId: lid, tab };
    }
    return { view: "dashboard" };
  }

  function navigate(hash) {
    window.location.hash = hash;
  }

  // View: Dashboard
  function renderDashboard(main) {
    const lessons = DATA.meta.lessons || [];
    const lastId = state.lastLessonId || 1;
    const lastLesson = lessons.find((l) => l.id === lastId) || lessons[0];

    const sentences = (DATA.searchIndex || []).filter((x) => x.type === "sentence");
    const randSentence = sentences.length
      ? sentences[Math.floor(Math.random() * sentences.length)]
      : null;

    main.innerHTML = `
      <section class="hero-card">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:16px;flex-wrap:wrap;">
          <div>
            <span class="badge badge-advanced">廣州話拼音方案 · 豆包 Seed-TTS 3.0 離線粵語音訊</span>
            <h2 style="margin:10px 0 6px;font-size:26px;">歡迎使用《粵語教程》互動學習平台</h2>
            <p style="margin:0;color:var(--text-muted);max-width:700px;">
              完整收錄粵語語音系統（19 聲母、54 韻母、六調九聲）與初／中／高級共 30 課課文、重點詞彙、補充語彙及語法講解；全部詞句已預先下載真人感粵語 MP3，離線即點即播。
            </p>
          </div>
          ${
            lastLesson
              ? `<a href="#lesson-${lastLesson.id}" class="btn btn-primary">繼續學習：第${lastLesson.id}課 ${esc(
                  lastLesson.title
                )} →</a>`
              : ""
          }
        </div>
      </section>

      <section class="stats-grid">
        <div class="stat-box">
          <div class="stat-label">全書課程</div>
          <div class="stat-val">${lessons.length} 課</div>
          <div class="stat-label">初級 10 · 中級 10 · 高級 10</div>
        </div>
        <div class="stat-box">
          <div class="stat-label">本機粵語音訊</div>
          <div class="stat-val" style="color:var(--accent);">2,604 條</div>
          <div class="stat-label">Doubao-Seed-TTS-3.0 離線播放</div>
        </div>
        <div class="stat-box">
          <div class="stat-label">收錄索引詞條</div>
          <div class="stat-val" style="color:var(--gold);">${(DATA.searchIndex || []).length}</div>
          <div class="stat-label">支援粵字、廣州話拼音及普通話檢索</div>
        </div>
      </section>

      ${
        randSentence
          ? `<section class="card" id="daily-sentence-card">
              <div class="card-title">
                <span>💬 粵語每日一句</span>
                <div style="display:flex;gap:8px;">
                  ${speakBtnHtml(randSentence.title, "聽發音")}
                  <button type="button" class="btn btn-sm" id="refresh-daily">🔄 換一句</button>
                </div>
              </div>
              <div class="sentence-yue">${esc(randSentence.title)}</div>
              <div class="pinyin-block pinyin-text" style="margin-top:4px;font-size:15px;">${formatPinyin(
                randSentence.pinyin
              )}</div>
              <div class="mandarin-block" style="color:var(--text-muted);margin-top:4px;font-size:14px;">普通話：${esc(
                randSentence.mandarin
              )}</div>
              <div style="margin-top:8px;font-size:12.5px;color:var(--text-subtle);">
                出處：<a href="#${esc(randSentence.unit)}/${esc(
              randSentence.tab
            )}" style="color:var(--primary);text-decoration:underline;">${esc(randSentence.context)}</a>
              </div>
            </section>`
          : ""
      }

      <section class="quick-grid">
        <a href="#phonetics" class="quick-card">
          <h3 style="margin:0 0 6px;display:flex;align-items:center;gap:8px;">${SPEAKER_SVG}<span>粵語語音系統（粵拼規則）</span></h3>
          <p style="margin:0;font-size:13.5px;color:var(--text-muted);">19 聲母、54 韻母及五度標記法六調九聲互動圖表與豆包粵語發音。</p>
        </a>
        <a href="#lesson-${lastLesson ? lastLesson.id : 1}" class="quick-card">
          <h3 style="margin:0 0 6px;">📖 ${lastLesson && lastLesson.id > 1 ? `繼續第 ${lastLesson.id} 課` : "從第 1 課開始學習"}</h3>
          <p style="margin:0;font-size:13.5px;color:var(--text-muted);">${
            lastLesson ? `第 ${lastLesson.id} 課 · ${esc(lastLesson.title)}（${esc(lastLesson.pinyin)}）` : "進入課文精讀、詞彙表與語法講解。"
          }</p>
        </a>
      </section>

      <section class="card">
        <div class="card-title"><span>📚 全書 30 課總覽</span></div>
        <div class="vocab-grid">
          ${lessons
            .map((l) => {
              const badgeCls = `badge-${l.level}`;
              const lvLabel = l.level === "beginner" ? "初級" : l.level === "intermediate" ? "中級" : "高級";
              return `
                <a href="#lesson-${l.id}" class="vocab-card" style="transition:border-color .15s;">
                  <div style="display:flex;justify-content:space-between;align-items:center;">
                    <span class="badge ${badgeCls}">${lvLabel} · 第${l.id}課</span>
                    <span style="font-size:12px;color:var(--text-subtle);">${l.textCount} 句 · ${l.vocabCount} 詞</span>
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
    const ph = DATA.phonetics || {};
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
        <path d="M 55 30 L 105 30" stroke="var(--tone-1)" stroke-width="3.5" fill="none" stroke-linecap="round"/>
        <text x="58" y="21" fill="var(--tone-1)" class="tone-lbl">1 陰平 55/53</text>
        <path d="M 110 106 Q 130 85 148 30" stroke="var(--tone-2)" stroke-width="3.5" fill="none" stroke-linecap="round"/>
        <text x="115" y="124" fill="var(--tone-2)" class="tone-lbl">2 陰上 35</text>
        <path d="M 168 106 L 208 106" stroke="var(--tone-3)" stroke-width="3.5" fill="none" stroke-linecap="round"/>
        <text x="164" y="97" fill="var(--tone-3)" class="tone-lbl">3 陰去 33</text>
        <path d="M 218 144 L 254 182" stroke="var(--tone-4)" stroke-width="3.5" fill="none" stroke-linecap="round"/>
        <text x="210" y="198" fill="var(--tone-4)" class="tone-lbl">4 陽平 21</text>
        <path d="M 264 182 Q 282 155 298 106" stroke="var(--tone-5)" stroke-width="3.5" fill="none" stroke-linecap="round"/>
        <text x="256" y="96" fill="var(--tone-5)" class="tone-lbl">5 陽上 13</text>
        <path d="M 306 144 L 342 144" stroke="var(--tone-6)" stroke-width="3.5" fill="none" stroke-linecap="round"/>
        <text x="298" y="135" fill="var(--tone-6)" class="tone-lbl">6 陽去 22</text>
      </svg>
    `;

    main.innerHTML = `
      <div class="card">
        <div class="card-title">
          <span style="display:inline-flex;align-items:center;gap:8px;">${SPEAKER_SVG}<span>粵語語音系統（廣州話拼音方案 · 粵拼規則）</span></span>
        </div>
        ${ph.intro ? `<p style="margin:0;color:var(--text-muted);">${esc(ph.intro)}</p>` : ""}
      </div>

      <div class="card">
        <div class="card-title"><span>（一）聲母表（共 ${initials.length} 個 · 點擊卡片聽例字發音）</span></div>
        <div class="phonetic-grid">
          ${initials
            .map(
              (ini) => `
            <div class="phonetic-cell" data-speak="${esc(ini.examples)}">
              <span class="phonetic-cell-ico">${SPEAKER_SVG}</span>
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
        <div class="card-title"><span>（二）韻母表（54 個 · 點擊各韻母聽例字發音）</span></div>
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
                  <span class="phonetic-cell-ico">${SPEAKER_SVG}</span>
                  <div class="phonetic-symbol">${esc(fn.symbol)}</div>
                  <div class="phonetic-examples">${esc(fn.examples)}</div>
                  ${fn.pinyin ? `<div class="pinyin-text" style="font-size:13px;">${formatPinyin(fn.pinyin)}</div>` : ""}
                  ${fn.note ? `<div class="phonetic-note">${esc(fn.note)}</div>` : ""}
                </div>
              `
                )
                .join("")}
            </div>
          </div>
        `
          )
          .join("")}
        ${
          ph.finalsNote
            ? `<p style="margin:8px 0 0;font-size:13.5px;color:var(--text-muted);white-space:pre-line;">📝 ${esc(
                ph.finalsNote
              )}</p>`
            : ""
        }
      </div>

      <div class="card">
        <div class="card-title"><span>（三）聲調表（六調九聲）</span></div>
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
                      ? `<strong>${esc(ent.name)}</strong> (${esc(ent.value)})<br>${esc(
                          ent.examples
                        )} <span class="pinyin-text">${formatPinyin(ent.pinyin)}</span> ${speakBtnHtml(
                          ent.examples
                        )}`
                      : "—";
                    return `
                      <tr>
                        <td><span class="syl tone-${t.num}" style="font-weight:700;font-size:16px;">${t.num}</span></td>
                        <td><strong>${esc(t.name)}</strong></td>
                        <td>${esc(t.value)}</td>
                        <td>
                          <strong>${esc(t.examples)}</strong>
                          <span class="pinyin-text">${formatPinyin(t.pinyin)}</span>
                          ${speakBtnHtml(t.examples)}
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
            ${
              ph.tonesNote
                ? `<p style="margin:8px 0 0;font-size:12.5px;color:var(--text-muted);">${esc(ph.tonesNote)}</p>`
                : ""
            }
          </div>
        </div>
      </div>
    `;
  }

  // View: Lesson Detail (3 tabs)
  function renderLesson(main, lessonId, activeTab) {
    const les = DATA.lessons[lessonId];
    if (!les) {
      main.innerHTML = `<div class="card"><p>找不到第 ${lessonId} 課的資料。</p></div>`;
      return;
    }

    state.lastLessonId = lessonId;
    saveState();

    const lvLabel = les.level === "beginner" ? "初級" : les.level === "intermediate" ? "中級" : "高級";

    const tabs = [
      { id: "text", label: "一 課文精讀" },
      { id: "vocab", label: "二·三 詞彙表" },
      { id: "notes", label: "四·五·六 重點與講解" },
    ];

    main.innerHTML = `
      <section class="lesson-header">
        <div class="lesson-header-top">
          <div>
            <span class="badge badge-${esc(les.level)}">${lvLabel} · 第 ${les.id} 課</span>
            <h2>${esc(les.title)} <span class="pinyin-inline pinyin-text" style="font-size:18px;font-weight:500;margin-left:8px;">${formatPinyin(
      les.pinyin
    )}</span></h2>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
            ${lessonId > 1 ? `<a href="#lesson-${lessonId - 1}/${activeTab}" class="btn btn-sm">◀ 上一課</a>` : ""}
            ${lessonId < 30 ? `<a href="#lesson-${lessonId + 1}/${activeTab}" class="btn btn-sm">下一課 ▶</a>` : ""}
          </div>
        </div>
      </section>

      <div class="lesson-tabs" role="tablist">
        ${tabs
          .map(
            (tb) =>
              `<a href="#lesson-${lessonId}/${tb.id}" class="tab-btn ${
                activeTab === tb.id ? "active" : ""
              }" role="tab">${tb.label}</a>`
          )
          .join("")}
      </div>

      <div id="lesson-tab-content"></div>
    `;

    const contentEl = document.getElementById("lesson-tab-content");
    if (activeTab === "text") renderLessonTextTab(contentEl, les);
    else if (activeTab === "vocab") renderLessonVocabTab(contentEl, les);
    else if (activeTab === "notes") renderLessonNotesTab(contentEl, les);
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
                ${
                  s.mandarin
                    ? `<div class="sentence-mandarin mandarin-block">普通話：${esc(s.mandarin)}</div>`
                    : ""
                }
              </div>
              <div class="sentence-actions">
                ${speakBtnHtml(s.yue, "朗讀")}
                <button type="button" class="speak-btn speak-btn-icon" data-loop="${esc(
                  s.yue
                )}" title="單句循環" aria-label="單句循環">${LOOP_SVG}</button>
              </div>
            </div>
          `
            )
            .join("")}
        </div>
      </div>
    `;

    document.getElementById("btn-play-all-text").addEventListener("click", () => {
      AudioManager.playSequence(sentences, "text-sent-");
    });
    document.getElementById("btn-stop-all-text").addEventListener("click", () => {
      AudioManager.stop();
    });
  }

  function renderLessonVocabTab(el, les) {
    const keyVocab = les.keyVocab || [];
    const extraVocab = les.extraVocab || [];

    el.innerHTML = `
      <div class="card">
        <div class="card-title"><span>二、重點詞彙（${keyVocab.length} 詞）</span></div>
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
                  ${speakBtnHtml(w.word)}
                </div>
              </div>
              ${
                w.mandarin
                  ? `<div class="vocab-mandarin mandarin-block">普通話：${esc(w.mandarin)}</div>`
                  : ""
              }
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
              <div class="card-title"><span>三、補充語彙與例句（${extraVocab.length} 詞）</span></div>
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
                        ${speakBtnHtml(w.word)}
                      </div>
                    </div>
                    ${
                      w.mandarin
                        ? `<div class="vocab-mandarin mandarin-block">普通話：${esc(w.mandarin)}</div>`
                        : ""
                    }
                    ${
                      w.examples && w.examples.length
                        ? `<div class="vocab-examples">
                            ${w.examples
                              .map(
                                (ex) => `
                              <div class="example-line">
                                <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
                                  <strong>${esc(ex.yue)}</strong>
                                  ${speakBtnHtml(ex.yue)}
                                </div>
                                <div class="pinyin-block pinyin-text">${formatPinyin(ex.pinyin)}</div>
                                ${
                                  ex.mandarin
                                    ? `<div class="mandarin-block" style="color:var(--text-muted);">${esc(
                                        ex.mandarin
                                      )}</div>`
                                    : ""
                                }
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
    `;
  }

  function renderExamplesList(examples) {
    if (!examples || !examples.length) return "";
    return examples
      .map(
        (ex) => `
      <div class="example-line">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
          <strong>${esc(ex.yue)}</strong>
          ${speakBtnHtml(ex.yue)}
        </div>
        ${ex.pinyin ? `<div class="pinyin-block pinyin-text">${formatPinyin(ex.pinyin)}</div>` : ""}
        ${
          ex.mandarin
            ? `<div class="mandarin-block" style="color:var(--text-muted);">普通話：${esc(ex.mandarin)}</div>`
            : ""
        }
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
                  <div style="white-space:pre-line;color:var(--text-muted);font-size:14px;">${esc(
                    kp.explanation
                  )}</div>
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
                          <td>${speakBtnHtml(it.yue)}</td>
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
            ? `<p style="color:var(--text-muted);">支援粵語漢字、廣州話拼音（可帶聲調如 <code>ngo5</code> 或不帶聲調如 <code>ngo</code>）、或普通話釋義。</p>`
            : hits.length
            ? `<div>
                ${hits
                  .map(
                    (h) => `
                  <div class="search-result-item" data-jump-route="#${esc(h.unit)}${
                      h.tab && h.unit.startsWith("lesson") ? "/" + esc(h.tab) : ""
                    }">
                    <div>
                      <div style="font-size:17px;font-weight:700;">${esc(h.title)}</div>
                      <div class="pinyin-text" style="font-size:13.5px;">${formatPinyin(h.pinyin)}</div>
                      <div style="font-size:13px;color:var(--text-muted);">${esc(h.mandarin)}</div>
                    </div>
                    <div style="display:flex;align-items:center;gap:8px;flex-shrink:0;">
                      <span class="badge badge-beginner">${esc(h.context)}</span>
                      ${speakBtnHtml(h.title)}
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
    } else if (route.view === "search") {
      if (topTitle) topTitle.textContent = "全局搜尋";
      renderSearch(main, route.query);
    } else if (route.view === "lesson") {
      const les = DATA.lessons[route.lessonId];
      if (topTitle) topTitle.textContent = les ? `第${les.id}課 · ${les.title}` : `第${route.lessonId}課`;
      renderLesson(main, route.lessonId, route.tab);
    }

    document.getElementById("sidebar").classList.remove("open");
    document.getElementById("mobile-backdrop").classList.remove("open");
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  // Global Event Binding
  function bindGlobalEvents() {
    document.addEventListener("click", (e) => {
      const speakEl = e.target.closest("[data-speak]");
      if (speakEl) {
        e.stopPropagation();
        AudioManager.speak(speakEl.getAttribute("data-speak"), speakEl);
        return;
      }

      const loopEl = e.target.closest("[data-loop]");
      if (loopEl) {
        e.stopPropagation();
        AudioManager.toggleLoop(loopEl.getAttribute("data-loop"), loopEl);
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

    document.getElementById("rate-select").addEventListener("change", (e) => {
      state.rate = Number(e.target.value) || 1;
      saveState();
      if (AudioManager.currentAudio) {
        AudioManager.currentAudio.playbackRate = state.rate;
      }
    });
    document.getElementById("audio-stop").addEventListener("click", () => AudioManager.stop());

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

    window.addEventListener("hashchange", renderRoute);
  }

  function init() {
    applyBodyPrefs();
    bindGlobalEvents();
    renderRoute();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
