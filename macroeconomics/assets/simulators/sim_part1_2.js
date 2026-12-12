(function () {
  "use strict";
  window.MACRO_SIMULATORS = window.MACRO_SIMULATORS || {};

  function sliderHtml(id, label, min, max, step, val, unit) {
    return `
      <div class="control-row">
        <div class="control-label">
          <span>${label}</span>
          <span class="control-val" id="${id}-val">${val}${unit || ""}</span>
        </div>
        <input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${val}">
      </div>
    `;
  }

  function svgGrid(W, H, pad, xTicks, yTicks) {
    let s = "";
    const pw = W - pad.l - pad.r;
    const ph = H - pad.t - pad.b;
    for (let i = 0; i <= yTicks; i++) {
      const y = pad.t + (ph * i) / yTicks;
      s += `<line x1="${pad.l}" y1="${y}" x2="${W - pad.r}" y2="${y}" stroke="var(--border)" stroke-dasharray="3 3" />`;
    }
    for (let i = 0; i <= xTicks; i++) {
      const x = pad.l + (pw * i) / xTicks;
      s += `<line x1="${x}" y1="${pad.t}" x2="${x}" y2="${H - pad.b}" stroke="var(--border)" stroke-dasharray="3 3" />`;
    }
    s += `<line x1="${pad.l}" y1="${H - pad.b}" x2="${W - pad.r}" y2="${H - pad.b}" stroke="var(--ink-subtle)" stroke-width="1.5" />`;
    s += `<line x1="${pad.l}" y1="${pad.t}" x2="${pad.l}" y2="${H - pad.b}" stroke="var(--ink-subtle)" stroke-width="1.5" />`;
    return s;
  }

  // Ch. 1: Long-Run Trend vs. Short-Run Business Cycle
  window.MACRO_SIMULATORS[1] = {
    title: "長期成長趨勢 vs. 短期景氣波動拆解器",
    subtitle: "觀察實際 GDP 如何圍繞潛在產出趨勢波動，體驗「長期供給」與「短期衝擊」的雙重視角",
    render(el) {
      let gTrend = 2.5, amp = 4.0, freq = 1.0;
      el.innerHTML = `
        <div class="sim-layout">
          <div>
            <div class="sim-svg-box"><svg id="sim1-svg" viewBox="0 0 560 310"></svg></div>
            <div class="sim-kpis" id="sim1-kpis"></div>
          </div>
          <div class="sim-controls">
            ${sliderHtml("s1-g", "長期潛在成長率", 0.5, 5.0, 0.5, gTrend, "%")}
            ${sliderHtml("s1-amp", "短期景氣衝擊幅度", 0.5, 8.0, 0.5, amp, "%")}
            ${sliderHtml("s1-freq", "景氣循環頻率", 0.5, 2.0, 0.25, freq, "x")}
            <div class="sim-insight" id="sim1-ins"></div>
          </div>
        </div>
      `;
      function update() {
        gTrend = parseFloat(el.querySelector("#s1-g").value);
        amp = parseFloat(el.querySelector("#s1-amp").value);
        freq = parseFloat(el.querySelector("#s1-freq").value);
        el.querySelector("#s1-g-val").textContent = gTrend.toFixed(1) + "%";
        el.querySelector("#s1-amp-val").textContent = "±" + amp.toFixed(1) + "%";
        el.querySelector("#s1-freq-val").textContent = freq.toFixed(2) + "x";

        const W = 560, H = 310, pad = { l: 48, r: 20, t: 24, b: 38 };
        const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
        const T = 30;
        const ptsTrend = [], ptsActual = [];
        let maxY = 100 * Math.pow(1 + 0.055, T);
        let minY = 88;
        const valsT = [], valsA = [];
        for (let t = 0; t <= T; t++) {
          const pot = 100 * Math.pow(1 + gTrend / 100, t);
          const gap = (amp / 100) * Math.sin(t * 0.42 * freq);
          const act = pot * (1 + gap);
          valsT.push(pot);
          valsA.push(act);
        }
        maxY = Math.max(...valsT, ...valsA) * 1.05;
        minY = Math.min(...valsT, ...valsA) * 0.94;
        const sx = (t) => pad.l + (t / T) * pw;
        const sy = (y) => pad.t + ph - ((y - minY) / (maxY - minY)) * ph;

        for (let t = 0; t <= T; t++) {
          ptsTrend.push(`${sx(t).toFixed(1)},${sy(valsT[t]).toFixed(1)}`);
          ptsActual.push(`${sx(t).toFixed(1)},${sy(valsA[t]).toFixed(1)}`);
        }

        el.querySelector("#sim1-svg").innerHTML = `
          ${svgGrid(W, H, pad, 6, 5)}
          <polyline fill="none" stroke="var(--ink-subtle)" stroke-width="2.5" stroke-dasharray="6 4" points="${ptsTrend.join(" ")}" />
          <polyline fill="none" stroke="var(--p1)" stroke-width="3" points="${ptsActual.join(" ")}" />
          <text x="${W - pad.r - 125}" y="${pad.t + 16}" font-size="11.5" font-weight="700" fill="var(--p1)">— 實際 GDP (Y)</text>
          <text x="${W - pad.r - 125}" y="${pad.t + 34}" font-size="11.5" font-weight="700" fill="var(--ink-subtle)">--- 潛在趨勢 (Potential Y)</text>
          <text x="${pad.l + pw / 2}" y="${H - 8}" text-anchor="middle" font-size="11" fill="var(--ink-muted)">時間 (年：0 → 30)</text>
          <text x="14" y="${pad.t + ph / 2}" transform="rotate(-90 14 ${pad.t + ph / 2})" text-anchor="middle" font-size="11" fill="var(--ink-muted)">實質 GDP 指數</text>
        `;

        const endPot = valsT[T];
        const cumLoss = (amp * 1.5).toFixed(1);
        el.querySelector("#sim1-kpis").innerHTML = `
          <div class="kpi-card"><span class="kpi-label">第 30 年潛在 GDP</span><span class="kpi-num">${endPot.toFixed(1)}</span></div>
          <div class="kpi-card"><span class="kpi-label">產出缺口波幅</span><span class="kpi-num">±${amp.toFixed(1)}%</span></div>
          <div class="kpi-card"><span class="kpi-label">30 年總倍數</span><span class="kpi-num">${(endPot / 100).toFixed(2)}x</span></div>
        `;
        el.querySelector("#sim1-ins").innerHTML =
          `<strong>模型解讀：</strong>在 ${gTrend.toFixed(1)}% 的長期成長下，30 年後潛在產出提升為起點的 <strong>${(endPot / 100).toFixed(2)} 倍</strong>；而短期衝擊使實際產出在趨勢線上下約 ±${amp.toFixed(1)}% 波動（單次衰退估算累積損失約 ${cumLoss}% 年產出）。長期成長決定生活水準的高度，短期政策則致力於平滑這些上下震盪。`;
      }
      el.querySelectorAll("input").forEach((i) => i.addEventListener("input", update));
      update();
    },
  };

  // Ch. 2: GDP Expenditure Components & Real vs Nominal GDP
  window.MACRO_SIMULATORS[2] = {
    title: "GDP 支出結構與名目 / 實質 GDP 拆解器",
    subtitle: "調整消費、投資、政府支出與淨出口，以及物價水準，立即區分「實質產出成長」與「物價膨脹」",
    render(el) {
      let c = 18.0, i = 4.8, g = 4.5, nx = -0.9, pIdx = 120;
      el.innerHTML = `
        <div class="sim-layout">
          <div>
            <div class="sim-svg-box"><svg id="sim2-svg" viewBox="0 0 560 300"></svg></div>
            <div class="sim-kpis" id="sim2-kpis"></div>
          </div>
          <div class="sim-controls">
            ${sliderHtml("s2-c", "民間消費 (C，兆美元)", 10, 24, 0.5, c, "")}
            ${sliderHtml("s2-i", "民間投資 (I，兆美元)", 2, 9, 0.2, i, "")}
            ${sliderHtml("s2-g", "政府購買 (G，兆美元)", 2, 8, 0.2, g, "")}
            ${sliderHtml("s2-nx", "淨出口 (NX，兆美元)", -3, 3, 0.2, nx, "")}
            ${sliderHtml("s2-p", "GDP 平減指數 (基期=100)", 80, 160, 2, pIdx, "")}
            <div class="sim-insight" id="sim2-ins"></div>
          </div>
        </div>
      `;
      function update() {
        c = parseFloat(el.querySelector("#s2-c").value);
        i = parseFloat(el.querySelector("#s2-i").value);
        g = parseFloat(el.querySelector("#s2-g").value);
        nx = parseFloat(el.querySelector("#s2-nx").value);
        pIdx = parseFloat(el.querySelector("#s2-p").value);

        el.querySelector("#s2-c-val").textContent = c.toFixed(1);
        el.querySelector("#s2-i-val").textContent = i.toFixed(1);
        el.querySelector("#s2-g-val").textContent = g.toFixed(1);
        el.querySelector("#s2-nx-val").textContent = (nx >= 0 ? "+" : "") + nx.toFixed(1);
        el.querySelector("#s2-p-val").textContent = pIdx.toFixed(0);

        const realY = c + i + g + nx;
        const nomY = realY * (pIdx / 100);
        const cShare = ((c / realY) * 100).toFixed(1);

        const W = 560, H = 300, pad = { l: 52, r: 24, t: 28, b: 42 };
        const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
        const maxVal = Math.max(45, nomY * 1.12, realY * 1.12);
        const bars = [
          { label: "消費 C", val: c, col: "#4F46E5" },
          { label: "投資 I", val: i, col: "#0D9488" },
          { label: "政府 G", val: g, col: "#D97706" },
          { label: "淨出口 NX", val: nx, col: nx >= 0 ? "#059669" : "#DC2626" },
          { label: "實質 GDP", val: realY, col: "#1D4ED8" },
          { label: "名目 GDP", val: nomY, col: "#9333EA" },
        ];
        const zeroY = pad.t + ph * 0.85;
        const scale = (ph * 0.8) / maxVal;
        const bw = pw / bars.length - 14;

        let rects = `<line x1="${pad.l}" y1="${zeroY}" x2="${W - pad.r}" y2="${zeroY}" stroke="var(--ink-subtle)" stroke-width="1.5" />`;
        bars.forEach((b, idx) => {
          const x = pad.l + idx * (pw / bars.length) + 7;
          const h = Math.abs(b.val) * scale;
          const y = b.val >= 0 ? zeroY - h : zeroY;
          rects += `
            <rect x="${x}" y="${y}" width="${bw}" height="${Math.max(2, h)}" rx="5" fill="${b.col}" fill-opacity="0.88" />
            <text x="${x + bw / 2}" y="${b.val >= 0 ? y - 6 : y + h + 13}" text-anchor="middle" font-size="11" font-weight="700" fill="var(--ink)">${b.val.toFixed(1)}</text>
            <text x="${x + bw / 2}" y="${H - 12}" text-anchor="middle" font-size="11" fill="var(--ink-muted)">${b.label}</text>
          `;
        });
        el.querySelector("#sim2-svg").innerHTML = rects;

        el.querySelector("#sim2-kpis").innerHTML = `
          <div class="kpi-card"><span class="kpi-label">實質 GDP (Y)</span><span class="kpi-num">$${realY.toFixed(1)} 兆</span></div>
          <div class="kpi-card"><span class="kpi-label">名目 GDP (P·Y)</span><span class="kpi-num">$${nomY.toFixed(1)} 兆</span></div>
          <div class="kpi-card"><span class="kpi-label">消費占 GDP 比重</span><span class="kpi-num">${cShare}%</span></div>
        `;
        el.querySelector("#sim2-ins").innerHTML =
          `<strong>衡量洞見：</strong>實質 GDP 為 <strong>$${realY.toFixed(1)} 兆</strong>，民間消費占總產出的 <strong>${cShare}%</strong>。當平減指數為 ${pIdx} 時，名目 GDP（$${nomY.toFixed(1)} 兆）與實質 GDP 之間的落差純粹反映物價變動，而非實體商品與勞務的增減。`;
      }
      el.querySelectorAll("input").forEach((inp) => inp.addEventListener("input", update));
      update();
    },
  };

  // Ch. 3: Compound Growth & Rule of 70
  window.MACRO_SIMULATORS[3] = {
    title: "複利成長與 70 法則跨國分歧模擬器",
    subtitle: "比較兩國些微的年成長率差距如何在百年尺度下造成巨大貧富懸殊，並切換線性 / 對數比例尺度",
    render(el) {
      let gA = 2.0, gB = 4.5, logMode = false;
      el.innerHTML = `
        <div class="sim-presets">
          <button class="preset-btn active" id="s3-lin">線性尺度 (Linear)</button>
          <button class="preset-btn" id="s3-log">比例/對數尺度 (Ratio Scale)</button>
        </div>
        <div class="sim-layout">
          <div>
            <div class="sim-svg-box"><svg id="sim3-svg" viewBox="0 0 560 310"></svg></div>
            <div class="sim-kpis" id="sim3-kpis"></div>
          </div>
          <div class="sim-controls">
            ${sliderHtml("s3-ga", "國家 A 人均 GDP 年成長率", 0.5, 7.0, 0.25, gA, "%")}
            ${sliderHtml("s3-gb", "國家 B 人均 GDP 年成長率", 0.5, 7.0, 0.25, gB, "%")}
            <div class="sim-insight" id="sim3-ins"></div>
          </div>
        </div>
      `;
      function update() {
        gA = parseFloat(el.querySelector("#s3-ga").value);
        gB = parseFloat(el.querySelector("#s3-gb").value);
        el.querySelector("#s3-ga-val").textContent = gA.toFixed(2) + "%";
        el.querySelector("#s3-gb-val").textContent = gB.toFixed(2) + "%";

        const W = 560, H = 310, pad = { l: 58, r: 22, t: 24, b: 38 };
        const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
        const T = 80;
        const aVals = [], bVals = [];
        for (let t = 0; t <= T; t++) {
          aVals.push(1000 * Math.pow(1 + gA / 100, t));
          bVals.push(1000 * Math.pow(1 + gB / 100, t));
        }
        const mapVal = (v) => (logMode ? Math.log(v) : v);
        const maxV = Math.max(mapVal(aVals[T]), mapVal(bVals[T]));
        const minV = mapVal(1000);
        const sx = (t) => pad.l + (t / T) * pw;
        const sy = (v) => pad.t + ph - ((mapVal(v) - minV) / (maxV - minV || 1)) * ph;

        const ptsA = aVals.map((v, t) => `${sx(t).toFixed(1)},${sy(v).toFixed(1)}`).join(" ");
        const ptsB = bVals.map((v, t) => `${sx(t).toFixed(1)},${sy(v).toFixed(1)}`).join(" ");

        el.querySelector("#sim3-svg").innerHTML = `
          ${svgGrid(W, H, pad, 4, 5)}
          <polyline fill="none" stroke="var(--p1)" stroke-width="3" points="${ptsA}" />
          <polyline fill="none" stroke="var(--p2)" stroke-width="3" points="${ptsB}" />
          <text x="${pad.l + 10}" y="${pad.t + 18}" font-size="11.5" font-weight="700" fill="var(--p1)">— 國家 A (${gA.toFixed(2)}%)</text>
          <text x="${pad.l + 10}" y="${pad.t + 36}" font-size="11.5" font-weight="700" fill="var(--p2)">— 國家 B (${gB.toFixed(2)}%)</text>
          <text x="${pad.l + pw / 2}" y="${H - 8}" text-anchor="middle" font-size="11" fill="var(--ink-muted)">經過年數 (0 → 80 年)</text>
          <text x="15" y="${pad.t + ph / 2}" transform="rotate(-90 15 ${pad.t + ph / 2})" text-anchor="middle" font-size="11" fill="var(--ink-muted)">${logMode ? "對數尺度人均所得 (直線斜率=成長率)" : "線性尺度人均所得 (起點=$1,000)"}</text>
        `;
        const dblA = (70 / gA).toFixed(1), dblB = (70 / gB).toFixed(1);
        const ratio = (bVals[T] / aVals[T]).toFixed(1);
        el.querySelector("#sim3-kpis").innerHTML = `
          <div class="kpi-card"><span class="kpi-label">A 國翻倍時間 (70/g)</span><span class="kpi-num">${dblA} 年</span></div>
          <div class="kpi-card"><span class="kpi-label">B 國翻倍時間 (70/g)</span><span class="kpi-num">${dblB} 年</span></div>
          <div class="kpi-card"><span class="kpi-label">80 年後所得差距</span><span class="kpi-num">${ratio}x</span></div>
        `;
        el.querySelector("#sim3-ins").innerHTML =
          `<strong>70 法則洞見：</strong>B 國每隔 <strong>${dblB} 年</strong>人均所得就翻倍一次，而 A 國需 <strong>${dblA} 年</strong>。起點同為 $1,000，80 年後 A 國為 $${Math.round(aVals[T]).toLocaleString()}，B 國達 $${Math.round(bVals[T]).toLocaleString()}。切換「對數尺度」可看見固定成長率在對數座標上呈現直線，斜率即代表成長率！`;
      }
      el.querySelector("#s3-lin").onclick = () => {
        logMode = false;
        el.querySelector("#s3-lin").classList.add("active");
        el.querySelector("#s3-log").classList.remove("active");
        update();
      };
      el.querySelector("#s3-log").onclick = () => {
        logMode = true;
        el.querySelector("#s3-log").classList.add("active");
        el.querySelector("#s3-lin").classList.remove("active");
        update();
      };
      el.querySelectorAll("input").forEach((i) => i.addEventListener("input", update));
      update();
    },
  };

  // Ch. 4: Cobb-Douglas Production Function & TFP
  window.MACRO_SIMULATORS[4] = {
    title: "Cobb-Douglas 生產函數與 TFP 貢獻模擬器",
    subtitle: "體驗 \\(Y = \\bar{A} K^{1/3} L^{2/3}\\) 的邊際報酬遞減特性，以及全要素生產力 (TFP) 對產出的放大效應",
    render(el) {
      let A = 1.5, K = 64, L = 27;
      el.innerHTML = `
        <div class="sim-layout">
          <div>
            <div class="sim-svg-box"><svg id="sim4-svg" viewBox="0 0 560 300"></svg></div>
            <div class="sim-kpis" id="sim4-kpis"></div>
          </div>
          <div class="sim-controls">
            ${sliderHtml("s4-a", "全要素生產力 \\((\\bar{A} / \\text{TFP})\\)", 0.5, 3.0, 0.1, A, "")}
            ${sliderHtml("s4-k", "實體資本存量 \\((K)\\)", 10, 150, 2, K, "")}
            ${sliderHtml("s4-l", "勞動投入量 \\((L)\\)", 10, 100, 1, L, "")}
            <div class="sim-insight" id="sim4-ins"></div>
          </div>
        </div>
      `;
      function update() {
        A = parseFloat(el.querySelector("#s4-a").value);
        K = parseFloat(el.querySelector("#s4-k").value);
        L = parseFloat(el.querySelector("#s4-l").value);
        el.querySelector("#s4-a-val").textContent = A.toFixed(1);
        el.querySelector("#s4-k-val").textContent = K.toFixed(0);
        el.querySelector("#s4-l-val").textContent = L.toFixed(0);

        const fnY = (kVal) => A * Math.pow(kVal, 1 / 3) * Math.pow(L, 2 / 3);
        const Y = fnY(K);
        const yPerWorker = Y / L;
        const mpk = (1 / 3) * (Y / K);

        const W = 560, H = 300, pad = { l: 52, r: 22, t: 24, b: 38 };
        const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
        const maxK = 160;
        const maxY = 3.0 * Math.pow(maxK, 1 / 3) * Math.pow(100, 2 / 3) * 0.65;
        const sx = (kv) => pad.l + (kv / maxK) * pw;
        const sy = (yv) => pad.t + ph - Math.min(1, yv / maxY) * ph;

        const pts = [];
        for (let kv = 0; kv <= maxK; kv += 4) {
          pts.push(`${sx(kv).toFixed(1)},${sy(fnY(kv)).toFixed(1)}`);
        }
        const cx = sx(K), cy = sy(Y);
        el.querySelector("#sim4-svg").innerHTML = `
          ${svgGrid(W, H, pad, 5, 5)}
          <polyline fill="none" stroke="var(--p2)" stroke-width="3" points="${pts.join(" ")}" />
          <line x1="${cx}" y1="${cy}" x2="${cx}" y2="${H - pad.b}" stroke="var(--ink-subtle)" stroke-dasharray="4 3" />
          <line x1="${pad.l}" y1="${cy}" x2="${cx}" y2="${cy}" stroke="var(--ink-subtle)" stroke-dasharray="4 3" />
          <circle cx="${cx}" cy="${cy}" r="6" fill="var(--p2)" stroke="#fff" stroke-width="2" />
          <text x="${cx + 10}" y="${cy - 8}" font-size="11.5" font-weight="700" fill="var(--ink)">Y = ${Y.toFixed(1)}</text>
          <text x="${pad.l + pw / 2}" y="${H - 8}" text-anchor="middle" font-size="11" fill="var(--ink-muted)">資本存量 K（曲線斜率 = MPK，隨 K 增加而趨緩）</text>
          <text x="15" y="${pad.t + ph / 2}" transform="rotate(-90 15 ${pad.t + ph / 2})" text-anchor="middle" font-size="11" fill="var(--ink-muted)">總產出 Y</text>
        `;
        el.querySelector("#sim4-kpis").innerHTML = `
          <div class="kpi-card"><span class="kpi-label">總產出 \\((Y)\\)</span><span class="kpi-num">${Y.toFixed(1)}</span></div>
          <div class="kpi-card"><span class="kpi-label">人均產出 \\((Y/L)\\)</span><span class="kpi-num">${yPerWorker.toFixed(2)}</span></div>
          <div class="kpi-card"><span class="kpi-label">資本邊際產出 \\(MPK\\)</span><span class="kpi-num">${mpk.toFixed(3)}</span></div>
        `;
        el.querySelector("#sim4-ins").innerHTML =
          `<strong>生產函數直覺：</strong>目前資本份額固定占總所得 <strong>\\(1/3\\)</strong>（${(Y / 3).toFixed(1)}），勞動份額占 <strong>\\(2/3\\)</strong>（${((2 * Y) / 3).toFixed(1)}）。注意當您向右增加 \\(K\\) 時，曲線越來越平緩（\\(MPK = ${mpk.toFixed(3)}\\) 遞減）；唯有拉高 <strong>TFP \\((\\bar{A})\\)</strong> 才能讓整條生產曲線向上躍升。`;
        if (window.renderMacroMath) window.renderMacroMath(el);
      }
      el.querySelectorAll("input").forEach((i) => i.addEventListener("input", update));
      update();
    },
  };

  // Ch. 5: Full Solow Growth Model Simulator
  window.MACRO_SIMULATORS[5] = {
    title: "梭羅成長模型與轉換動態實驗室",
    subtitle: "左圖呈現穩態均衡 \\(k^*\\)，右圖呈現 50 年人均產出動態路徑；點擊預設實驗體驗儲蓄率提高與戰後重建",
    render(el) {
      let s = 0.25, d = 0.08, n = 0.01, A = 1.2, k0Factor = 1.0;
      el.innerHTML = `
        <div class="sim-presets">
          <button class="preset-btn active" data-pre="base">基準穩態</button>
          <button class="preset-btn" data-pre="save">實驗：提高儲蓄率 (\\(\\bar{s} \\to 0.38\\))</button>
          <button class="preset-btn" data-pre="war">實驗：戰後重建 (初始資本減半)</button>
          <button class="preset-btn" data-pre="tfp">實驗：技術躍升 (\\(\\bar{A} \\to 1.6\\))</button>
        </div>
        <div class="sim-layout">
          <div>
            <div class="sim-svg-box"><svg id="sim5-svg" viewBox="0 0 580 300"></svg></div>
            <div class="sim-kpis" id="sim5-kpis"></div>
          </div>
          <div class="sim-controls">
            ${sliderHtml("s5-s", "儲蓄 / 投資率 \\((\\bar{s})\\)", 0.10, 0.45, 0.01, s, "")}
            ${sliderHtml("s5-d", "折舊率 \\((\\bar{d})\\)", 0.04, 0.14, 0.01, d, "")}
            ${sliderHtml("s5-n", "人口成長率 \\((\\bar{n})\\)", 0.00, 0.04, 0.005, n, "")}
            ${sliderHtml("s5-a", "生產力水準 \\((\\bar{A})\\)", 0.8, 2.0, 0.1, A, "")}
            <div class="sim-insight" id="sim5-ins"></div>
          </div>
        </div>
      `;
      function update() {
        s = parseFloat(el.querySelector("#s5-s").value);
        d = parseFloat(el.querySelector("#s5-d").value);
        n = parseFloat(el.querySelector("#s5-n").value);
        A = parseFloat(el.querySelector("#s5-a").value);
        el.querySelector("#s5-s-val").textContent = (s * 100).toFixed(0) + "%";
        el.querySelector("#s5-d-val").textContent = (d * 100).toFixed(0) + "%";
        el.querySelector("#s5-n-val").textContent = (n * 100).toFixed(1) + "%";
        el.querySelector("#s5-a-val").textContent = A.toFixed(1);

        // Steady state: s*A*k^(1/3) = (d+n)*k  => k* = (s*A/(d+n))^(3/2)
        const kStar = Math.pow((s * A) / (d + n), 1.5);
        const yStar = A * Math.pow(kStar, 1 / 3);
        const cStar = (1 - s) * yStar;

        // Simulate 50 years from baseline k_init = (0.25*1.2/0.09)^1.5 * k0Factor
        const baseK = Math.pow((0.25 * 1.2) / 0.09, 1.5);
        let kCurr = baseK * k0Factor;
        const pathY = [];
        for (let t = 0; t <= 50; t++) {
          const yCurr = A * Math.pow(Math.max(0.01, kCurr), 1 / 3);
          pathY.push(yCurr);
          kCurr = kCurr + s * yCurr - (d + n) * kCurr;
        }

        // Dual panel SVG: Left (0..275) Solow diagram, Right (315..565) Transition path
        const H = 300, tPad = 26, bPad = 38, ph = H - tPad - bPad;
        const maxKPlot = Math.max(22, kStar * 1.35);
        const maxYPlot = A * Math.pow(maxKPlot, 1 / 3) * 1.15;
        const lx = (kv) => 42 + (kv / maxKPlot) * 230;
        const ly = (yv) => tPad + ph - (yv / maxYPlot) * ph;

        const ptsY = [], ptsInv = [], ptsDep = [];
        for (let kv = 0; kv <= maxKPlot; kv += maxKPlot / 40) {
          const yv = A * Math.pow(kv, 1 / 3);
          ptsY.push(`${lx(kv).toFixed(1)},${ly(yv).toFixed(1)}`);
          ptsInv.push(`${lx(kv).toFixed(1)},${ly(s * yv).toFixed(1)}`);
          ptsDep.push(`${lx(kv).toFixed(1)},${ly((d + n) * kv).toFixed(1)}`);
        }

        const rx = (t) => 332 + (t / 50) * 232;
        const maxPathY = Math.max(4.5, yStar * 1.2, ...pathY) * 1.1;
        const ry = (yv) => tPad + ph - (yv / maxPathY) * ph;
        const ptsPath = pathY.map((yv, t) => `${rx(t).toFixed(1)},${ry(yv).toFixed(1)}`).join(" ");

        el.querySelector("#sim5-svg").innerHTML = `
          <!-- Left Panel -->
          <line x1="42" y1="${H - bPad}" x2="275" y2="${H - bPad}" stroke="var(--ink-subtle)" stroke-width="1.4" />
          <line x1="42" y1="${tPad}" x2="42" y2="${H - bPad}" stroke="var(--ink-subtle)" stroke-width="1.4" />
          <polyline fill="none" stroke="var(--ink-muted)" stroke-width="2" points="${ptsY.join(" ")}" />
          <polyline fill="none" stroke="var(--p2)" stroke-width="2.6" points="${ptsInv.join(" ")}" />
          <polyline fill="none" stroke="var(--bad)" stroke-width="2" stroke-dasharray="5 3" points="${ptsDep.join(" ")}" />
          <circle cx="${lx(kStar)}" cy="${ly(s * yStar)}" r="5" fill="var(--p2)" stroke="#fff" stroke-width="1.5" />
          <line x1="${lx(kStar)}" y1="${ly(yStar)}" x2="${lx(kStar)}" y2="${H - bPad}" stroke="var(--ink-subtle)" stroke-dasharray="3 3" />
          <text x="155" y="16" text-anchor="middle" font-size="11.5" font-weight="800" fill="var(--ink)">穩態圖 (投資 sy vs 折舊 (d+n)k)</text>
          <text x="${lx(kStar)}" y="${H - 22}" text-anchor="middle" font-size="11" font-weight="700" fill="var(--p2)">k*=${kStar.toFixed(1)}</text>
          <text x="270" y="${ly(s * yStar) - 6}" text-anchor="end" font-size="10" fill="var(--p2)">sy</text>
          <text x="270" y="${ly((d + n) * maxKPlot * 0.78)}" text-anchor="end" font-size="10" fill="var(--bad)">(d+n)k</text>
          <!-- Right Panel -->
          <line x1="332" y1="${H - bPad}" x2="565" y2="${H - bPad}" stroke="var(--ink-subtle)" stroke-width="1.4" />
          <line x1="332" y1="${tPad}" x2="332" y2="${H - bPad}" stroke="var(--ink-subtle)" stroke-width="1.4" />
          <line x1="332" y1="${ry(yStar)}" x2="565" y2="${ry(yStar)}" stroke="var(--p2)" stroke-dasharray="4 3" />
          <polyline fill="none" stroke="var(--p1)" stroke-width="2.8" points="${ptsPath}" />
          <text x="448" y="16" text-anchor="middle" font-size="11.5" font-weight="800" fill="var(--ink)">50 年人均產出 y 轉換動態</text>
          <text x="448" y="${H - 10}" text-anchor="middle" font-size="10.5" fill="var(--ink-muted)">年份 t = 0 → 50</text>
        `;

        el.querySelector("#sim5-kpis").innerHTML = `
          <div class="kpi-card"><span class="kpi-label">穩態資本 \\(k^*\\)</span><span class="kpi-num">${kStar.toFixed(2)}</span></div>
          <div class="kpi-card"><span class="kpi-label">穩態產出 \\(y^*\\)</span><span class="kpi-num">${yStar.toFixed(2)}</span></div>
          <div class="kpi-card"><span class="kpi-label">穩態消費 \\(c^*\\)</span><span class="kpi-num">${cStar.toFixed(2)}</span></div>
        `;
        el.querySelector("#sim5-ins").innerHTML =
          `<strong>梭羅洞見：</strong>當投資 \\(\\bar{s}y\\) 剛好等於折舊與人口稀釋 \\((\\bar{d}+\\bar{n})k\\) 時，經濟收斂至穩態 <strong>\\(k^* = ${kStar.toFixed(2)}\\)</strong>、<strong>\\(y^* = ${yStar.toFixed(2)}\\)</strong>。注意距離穩態越遠（例如戰後資本減半），初期成長越快；接近穩態後成長逐漸趨緩並回歸為零。`;
        if (window.renderMacroMath) window.renderMacroMath(el);
      }

      el.querySelectorAll(".preset-btn").forEach((btn) => {
        btn.onclick = () => {
          el.querySelectorAll(".preset-btn").forEach((b) => b.classList.remove("active"));
          btn.classList.add("active");
          const p = btn.getAttribute("data-pre");
          if (p === "base") { s = 0.25; d = 0.08; n = 0.01; A = 1.2; k0Factor = 1.0; }
          if (p === "save") { s = 0.38; d = 0.08; n = 0.01; A = 1.2; k0Factor = 1.0; }
          if (p === "war") { s = 0.25; d = 0.08; n = 0.01; A = 1.2; k0Factor = 0.45; }
          if (p === "tfp") { s = 0.25; d = 0.08; n = 0.01; A = 1.6; k0Factor = 1.0; }
          el.querySelector("#s5-s").value = s;
          el.querySelector("#s5-d").value = d;
          el.querySelector("#s5-n").value = n;
          el.querySelector("#s5-a").value = A;
          update();
        };
      });
      el.querySelectorAll("input").forEach((i) => i.addEventListener("input", () => { k0Factor = 1.0; update(); }));
      update();
    },
  };

  // Ch. 6: Romer Model of Ideas
  window.MACRO_SIMULATORS[6] = {
    title: "羅默模型：創意非敵對性與長期成長率模擬器",
    subtitle: "調整研發人口比例 \\(\\bar{\\ell}\\)、研發效率 \\(\\bar{z}\\) 與總人口 \\(\\bar{L}\\)，觀察知識存量 \\(A_t\\) 如何驅動持續成長與當期消費取捨",
    render(el) {
      let lShare = 0.08, z = 0.35, L = 1.0;
      el.innerHTML = `
        <div class="sim-layout">
          <div>
            <div class="sim-svg-box"><svg id="sim6-svg" viewBox="0 0 560 300"></svg></div>
            <div class="sim-kpis" id="sim6-kpis"></div>
          </div>
          <div class="sim-controls">
            ${sliderHtml("s6-l", "投入研發人口比例 \\((\\bar{\\ell})\\)", 0.01, 0.30, 0.01, lShare, "")}
            ${sliderHtml("s6-z", "研發效率參數 \\((\\bar{z})\\)", 0.10, 0.60, 0.02, z, "")}
            ${sliderHtml("s6-L", "經濟體總規模 / 人口 \\((\\bar{L})\\)", 0.5, 2.5, 0.1, L, "")}
            <div class="sim-insight" id="sim6-ins"></div>
          </div>
        </div>
      `;
      function update() {
        lShare = parseFloat(el.querySelector("#s6-l").value);
        z = parseFloat(el.querySelector("#s6-z").value);
        L = parseFloat(el.querySelector("#s6-L").value);
        el.querySelector("#s6-l-val").textContent = (lShare * 100).toFixed(0) + "%";
        el.querySelector("#s6-z-val").textContent = z.toFixed(2);
        el.querySelector("#s6-L-val").textContent = L.toFixed(1);

        const gA = z * lShare * L; // e.g., 0.35 * 0.08 * 1.0 = 2.8%
        const T = 40;
        const yPath = [], aPath = [];
        for (let t = 0; t <= T; t++) {
          const At = Math.pow(1 + gA, t);
          const yt = At * (1 - lShare);
          aPath.push(At);
          yPath.push(yt);
        }

        const W = 560, H = 300, pad = { l: 50, r: 22, t: 24, b: 38 };
        const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
        const maxV = Math.max(4, aPath[T] * 1.08);
        const sx = (t) => pad.l + (t / T) * pw;
        const sy = (v) => pad.t + ph - (v / maxV) * ph;

        const ptsA = aPath.map((v, t) => `${sx(t).toFixed(1)},${sy(v).toFixed(1)}`).join(" ");
        const ptsY = yPath.map((v, t) => `${sx(t).toFixed(1)},${sy(v).toFixed(1)}`).join(" ");

        el.querySelector("#sim6-svg").innerHTML = `
          ${svgGrid(W, H, pad, 4, 5)}
          <polyline fill="none" stroke="var(--p2)" stroke-width="2.5" stroke-dasharray="5 3" points="${ptsA}" />
          <polyline fill="none" stroke="var(--p1)" stroke-width="3" points="${ptsY}" />
          <text x="${pad.l + 12}" y="${pad.t + 18}" font-size="11.5" font-weight="700" fill="var(--p2)">--- 知識存量 A (g_A=${(gA * 100).toFixed(2)}%)</text>
          <text x="${pad.l + 12}" y="${pad.t + 36}" font-size="11.5" font-weight="700" fill="var(--p1)">— 人均產出 y = A(1-l)</text>
          <text x="${pad.l + pw / 2}" y="${H - 8}" text-anchor="middle" font-size="11" fill="var(--ink-muted)">年份 t (0 → 40 年)</text>
        `;
        el.querySelector("#sim6-kpis").innerHTML = `
          <div class="kpi-card"><span class="kpi-label">長期成長率 \\(g_A\\)</span><span class="kpi-num">${(gA * 100).toFixed(2)}%</span></div>
          <div class="kpi-card"><span class="kpi-label">當期生產人力</span><span class="kpi-num">${((1 - lShare) * 100).toFixed(0)}%</span></div>
          <div class="kpi-card"><span class="kpi-label">40 年後產出倍數</span><span class="kpi-num">${yPath[T].toFixed(2)}x</span></div>
        `;
        el.querySelector("#sim6-ins").innerHTML =
          `<strong>羅默洞見：</strong>創意具有「非敵對性」（全體生產者可同時使用同一份知識），因此形成規模報酬遞增。提高研發人口比例 \\(\\bar{\\ell}\\) 會讓起點產出 \\((1-\\bar{\\ell})\\) 略降，但透過 <strong>\\(g = \\bar{z}\\bar{\\ell}\\bar{L} = ${(gA * 100).toFixed(2)}\\%\\)</strong> 帶動指數級長期繁榮！`;
        if (window.renderMacroMath) window.renderMacroMath(el);
      }
      el.querySelectorAll("input").forEach((i) => i.addEventListener("input", update));
      update();
    },
  };

  // Ch. 7: Labor Market & Bathtub Model of Unemployment
  window.MACRO_SIMULATORS[7] = {
    title: "勞動市場與「浴缸失業模型」模擬器",
    subtitle: "調整離職率 \\((\\bar{s})\\) 與求職成功率 \\((\\bar{f})\\)，觀察自然失業率 \\(u^* = \\frac{\\bar{s}}{\\bar{s}+\\bar{f}}\\) 如何隨進出水流量達到動態平衡",
    render(el) {
      let sRate = 2.0, fRate = 30.0;
      el.innerHTML = `
        <div class="sim-layout">
          <div>
            <div class="sim-svg-box"><svg id="sim7-svg" viewBox="0 0 560 280"></svg></div>
            <div class="sim-kpis" id="sim7-kpis"></div>
          </div>
          <div class="sim-controls">
            ${sliderHtml("s7-s", "每月離職 / 失業流入率 \\((\\bar{s})\\)", 0.5, 6.0, 0.2, sRate, "%")}
            ${sliderHtml("s7-f", "每月尋獲工作率 \\((\\bar{f})\\)", 10.0, 60.0, 1.0, fRate, "%")}
            <div class="sim-insight" id="sim7-ins"></div>
          </div>
        </div>
      `;
      function update() {
        sRate = parseFloat(el.querySelector("#s7-s").value);
        fRate = parseFloat(el.querySelector("#s7-f").value);
        el.querySelector("#s7-s-val").textContent = sRate.toFixed(1) + "%";
        el.querySelector("#s7-f-val").textContent = fRate.toFixed(0) + "%";

        const uStar = (sRate / (sRate + fRate)) * 100;
        const eShare = 100 - uStar;
        const avgDur = 1 / (fRate / 100);
        const waterLevel = Math.min(115, Math.max(12, (uStar / 25) * 115));

        el.querySelector("#sim7-svg").innerHTML = `
          <!-- Employment Tank -->
          <rect x="35" y="75" width="170" height="145" rx="10" fill="var(--surface)" stroke="var(--p2)" stroke-width="2.5" />
          <rect x="38" y="95" width="164" height="122" rx="7" fill="var(--p2)" fill-opacity="0.22" />
          <text x="120" y="150" text-anchor="middle" font-size="14" font-weight="800" fill="var(--p2)">就業人口 (E)</text>
          <text x="120" y="172" text-anchor="middle" font-size="13" font-weight="700" fill="var(--ink)">${eShare.toFixed(1)}%</text>
          <!-- Bathtub (Unemployment) -->
          <rect x="345" y="75" width="180" height="145" rx="10" fill="var(--surface)" stroke="var(--bad)" stroke-width="2.5" />
          <rect x="348" y="${217 - waterLevel}" width="174" height="${waterLevel}" rx="6" fill="var(--bad)" fill-opacity="0.28" />
          <text x="435" y="142" text-anchor="middle" font-size="14" font-weight="800" fill="var(--bad)">失業人口浴缸 (U)</text>
          <text x="435" y="166" text-anchor="middle" font-size="15" font-weight="800" fill="var(--ink)">u* = ${uStar.toFixed(2)}%</text>
          <!-- Top Flow: Job Separation s -->
          <path d="M210,105 L335,105" stroke="var(--bad)" stroke-width="${Math.max(2, sRate * 1.1)}" />
          <polygon points="335,99 345,105 335,111" fill="var(--bad)" />
          <text x="275" y="92" text-anchor="middle" font-size="11.5" font-weight="700" fill="var(--bad)">進水：離職率 s = ${sRate.toFixed(1)}%</text>
          <!-- Bottom Flow: Job Finding -->
          <path d="M340,185 L215,185" stroke="var(--good)" stroke-width="${Math.max(2, fRate / 8)}" />
          <polygon points="215,179 205,185 215,191" fill="var(--good)" />
          <text x="275" y="206" text-anchor="middle" font-size="11.5" font-weight="700" fill="var(--good)">排水：求職率 f = ${fRate.toFixed(0)}%</text>
          <text x="280" y="34" text-anchor="middle" font-size="12.5" font-weight="800" fill="var(--ink)">穩態平衡條件：離職人數 (s·E) = 獲聘人數 (f·U)</text>
        `;
        el.querySelector("#sim7-kpis").innerHTML = `
          <div class="kpi-card"><span class="kpi-label">自然失業率 \\(u^*\\)</span><span class="kpi-num">${uStar.toFixed(2)}%</span></div>
          <div class="kpi-card"><span class="kpi-label">平均失業週期</span><span class="kpi-num">${avgDur.toFixed(1)} 個月</span></div>
          <div class="kpi-card"><span class="kpi-label">穩態就業比例</span><span class="kpi-num">${eShare.toFixed(1)}%</span></div>
        `;
        el.querySelector("#sim7-ins").innerHTML =
          `<strong>浴缸原理：</strong>歐美失業率差異往往不在離職率 \\(\\bar{s}\\)，而在「求職率 \\(\\bar{f}\\)」！若 \\(\\bar{f}\\) 降至 \\(10\\%\\)（如部分歐洲僵化勞動市場），即使 \\(\\bar{s}\\) 不高，平均失業期也會拉長至 10 個月，使浴缸水位 \\(u^*\\) 大幅升高。`;
        if (window.renderMacroMath) window.renderMacroMath(el);
      }
      el.querySelectorAll("input").forEach((i) => i.addEventListener("input", update));
      update();
    },
  };

  // Ch. 8: Quantity Theory of Money & Fisher Equation
  window.MACRO_SIMULATORS[8] = {
    title: "貨幣數量學說與費雪方程式模擬器",
    subtitle: "觀察貨幣供給成長率 \\((g_M)\\) 與實質產出成長率 \\((g_Y)\\) 如何決定長期通膨率與名目利率",
    render(el) {
      let gM = 6.0, gY = 2.5, rReal = 2.0;
      el.innerHTML = `
        <div class="sim-layout">
          <div>
            <div class="sim-svg-box"><svg id="sim8-svg" viewBox="0 0 560 280"></svg></div>
            <div class="sim-kpis" id="sim8-kpis"></div>
          </div>
          <div class="sim-controls">
            ${sliderHtml("s8-gm", "貨幣供給年成長率 \\((g_M)\\)", 0, 25, 0.5, gM, "%")}
            ${sliderHtml("s8-gy", "實質 GDP 年成長率 \\((g_Y)\\)", 0, 7, 0.5, gY, "%")}
            ${sliderHtml("s8-r", "實質利率 \\((r)\\)", 0.5, 5.0, 0.25, rReal, "%")}
            <div class="sim-insight" id="sim8-ins"></div>
          </div>
        </div>
      `;
      function update() {
        gM = parseFloat(el.querySelector("#s8-gm").value);
        gY = parseFloat(el.querySelector("#s8-gy").value);
        rReal = parseFloat(el.querySelector("#s8-r").value);
        el.querySelector("#s8-gm-val").textContent = gM.toFixed(1) + "%";
        el.querySelector("#s8-gy-val").textContent = gY.toFixed(1) + "%";
        el.querySelector("#s8-r-val").textContent = rReal.toFixed(2) + "%";

        const pi = gM - gY;
        const nomI = rReal + pi;
        const W = 560, H = 280, pad = { l: 48, r: 22, t: 28, b: 42 };
        const ph = H - pad.t - pad.b;
        const zeroY = pad.t + ph * 0.82;
        const scale = (ph * 0.72) / 30;
        const items = [
          { label: "貨幣成長 gM", v: gM, col: "#4F46E5" },
          { label: "實質成長 gY", v: gY, col: "#0D9488" },
          { label: "通膨率", v: pi, col: pi > 5 ? "#DC2626" : "#D97706" },
          { label: "實質利率 r", v: rReal, col: "#059669" },
          { label: "名目利率 i", v: nomI, col: "#9333EA" },
        ];
        const bw = (W - pad.l - pad.r) / items.length - 18;
        let svg = `<line x1="${pad.l}" y1="${zeroY}" x2="${W - pad.r}" y2="${zeroY}" stroke="var(--ink-subtle)" stroke-width="1.5" />`;
        items.forEach((it, idx) => {
          const x = pad.l + idx * ((W - pad.l - pad.r) / items.length) + 9;
          const h = Math.abs(it.v) * scale;
          const y = it.v >= 0 ? zeroY - h : zeroY;
          svg += `
            <rect x="${x}" y="${y}" width="${bw}" height="${Math.max(2, h)}" rx="5" fill="${it.col}" fill-opacity="0.88" />
            <text x="${x + bw / 2}" y="${it.v >= 0 ? y - 6 : y + h + 13}" text-anchor="middle" font-size="11.5" font-weight="800" fill="var(--ink)">${it.v.toFixed(1)}%</text>
            <text x="${x + bw / 2}" y="${H - 12}" text-anchor="middle" font-size="11" fill="var(--ink-muted)">${it.label}</text>
          `;
        });
        el.querySelector("#sim8-svg").innerHTML = svg;
        el.querySelector("#sim8-kpis").innerHTML = `
          <div class="kpi-card"><span class="kpi-label">長期通膨率 \\(\\pi\\)</span><span class="kpi-num">${pi.toFixed(1)}%</span></div>
          <div class="kpi-card"><span class="kpi-label">名目利率 \\(i\\)</span><span class="kpi-num">${nomI.toFixed(2)}%</span></div>
          <div class="kpi-card"><span class="kpi-label">古典二分法</span><span class="kpi-num">${pi > 10 ? "高通膨警戒" : "物價溫和"}</span></div>
        `;
        el.querySelector("#sim8-ins").innerHTML =
          `<strong>弗里德曼名言驗證：</strong>「通貨膨脹永遠且處處是一種貨幣現象。」當貨幣成長超過實質產出成長，多餘的貨幣供給全數轉化為物價上漲（\\(\\pi = ${gM.toFixed(1)}\\% - ${gY.toFixed(1)}\\% = ${pi.toFixed(1)}\\%\\)），並透過費雪效應 1 比 1 推升名目利率至 <strong>${nomI.toFixed(2)}%</strong>。`;
        if (window.renderMacroMath) window.renderMacroMath(el);
      }
      el.querySelectorAll("input").forEach((i) => i.addEventListener("input", update));
      update();
    },
  };
})();
