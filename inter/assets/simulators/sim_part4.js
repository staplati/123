(function () {
  "use strict";
  window.INTL_SIMULATORS = window.INTL_SIMULATORS || {};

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

  function applyMath(el) {
    if (typeof window.renderIntlMath === "function") window.renderIntlMath(el);
  }

  // Ch. 19: Macroeconomic Policy Trilemma (Impossible Trinity)
  window.INTL_SIMULATORS[19] = {
    title: "國際貨幣體系「不可能三角」（三元悖論）互動選擇器",
    subtitle: "在「固定匯率穩定」、「自由資本流動」與「貨幣政策自主性」之間切換歷史體制，觀察為何三者不可兼得",
    render(el) {
      let regime = "bretton";
      const regimes = {
        bretton: {
          name: "布雷頓森林體系 (1944-1973)",
          side: "bottom",
          pA: true, // Fixed FX
          pB: false, // Capital mobility
          pC: true, // Monetary autonomy
          fxLabel: "固定匯率 (盯住美元/黃金)",
          capLabel: "資本管制 (限制跨境熱錢)",
          monLabel: "保留貨幣自主性",
          desc: "透過實施「資本管制」，各國得以同時維持「固定匯率」與「獨立貨幣政策」來促進戰後充分就業；但當資本管制出現漏洞時，投機性攻擊最終在 1973 年瓦解該體系。",
        },
        float: {
          name: "現代浮動匯率制 (美/歐/日/英)",
          side: "right",
          pA: false,
          pB: true,
          pC: true,
          fxLabel: "匯率由市場浮動決定",
          capLabel: "資本高度自由流動",
          monLabel: "高度貨幣政策自主性",
          desc: "當代主要經濟體選擇「資本自由流動」與「自主利率調控抗通膨」，代價是放棄匯率目標、承受匯率波動風險。",
        },
        hk: {
          name: "聯繫匯率／歐元區／金本位",
          side: "left",
          pA: true,
          pB: true,
          pC: false,
          fxLabel: "嚴格固定匯率／單一貨幣",
          capLabel: "資本自由流動",
          monLabel: "放棄獨立貨幣政策",
          desc: "古典金本位時期、香港聯繫匯率制或加入歐元區的國家，選擇「固定匯率」與「資本自由流動」，代價是本國利率必須完全跟隨核心國（或金本位規則）而喪失獨立調節景氣的能力。",
        },
      };

      el.innerHTML = `
        <div class="sim-presets">
          <button class="preset-btn active" data-reg="bretton">布雷頓森林 (固定匯率 + 貨幣自主)</button>
          <button class="preset-btn" data-reg="float">現代浮動制 (資本自由 + 貨幣自主)</button>
          <button class="preset-btn" data-reg="hk">金本位／歐元區／香港 (固定匯率 + 資本自由)</button>
        </div>
        <div class="sim-layout">
          <div>
            <div class="sim-svg-box"><svg id="sim19-svg" viewBox="0 0 560 310"></svg></div>
            <div class="sim-kpis" id="sim19-kpis"></div>
          </div>
          <div class="sim-controls">
            <div class="control-row">
              <div class="control-label"><span>歷史案例對照</span><span class="control-val" id="s19-name"></span></div>
              <p style="font-size:0.84rem;margin:6px 0 0;color:var(--ink-muted)">點擊上方體制按鈕，觀察三角頂點與邊線上的政策取捨。</p>
            </div>
            <div class="sim-insight" id="sim19-ins"></div>
          </div>
        </div>
      `;

      el.querySelectorAll("[data-reg]").forEach((b) => {
        b.addEventListener("click", () => {
          regime = b.getAttribute("data-reg");
          el.querySelectorAll("[data-reg]").forEach((x) => x.classList.toggle("active", x === b));
          update();
        });
      });

      function update() {
        const r = regimes[regime];
        el.querySelector("#s19-name").textContent = r.name;

        // Triangle vertices: Top (280, 48): Fixed FX; Bottom-Left (110, 256): Capital Mobility; Bottom-Right (450, 256): Monetary Autonomy
        // Wait: match edges clearly:
        // Vertex 1 (Top): 貨幣政策自主性 (280, 44)
        // Vertex 2 (Bottom-Left): 匯率穩定 (120, 255)
        // Vertex 3 (Bottom-Right): 資本自由流動 (440, 255)
        // Left edge (Top - BL) = 貨幣自主 + 固定匯率 (Bretton Woods)
        // Right edge (Top - BR) = 貨幣自主 + 資本自由 (Floating)
        // Bottom edge (BL - BR) = 固定匯率 + 資本自由 (Gold Standard / Euro / Currency Board)
        const vTop = [280, 52], vBL = [125, 252], vBR = [435, 252];
        const activeEdge =
          regime === "bretton" ? [vTop, vBL, [186, 146], "布雷頓森林體系"] :
          regime === "float" ? [vTop, vBR, [374, 146], "現代浮動匯率制"] :
          [vBL, vBR, [280, 240], "金本位 / 歐元區 / 聯繫匯率"];

        el.querySelector("#sim19-svg").innerHTML = `
          <polygon points="${vTop[0]},${vTop[1]} ${vBL[0]},${vBL[1]} ${vBR[0]},${vBR[1]}"
            fill="var(--p4)" fill-opacity="0.06" stroke="var(--border-strong)" stroke-width="2" />
          <line x1="${activeEdge[0][0]}" y1="${activeEdge[0][1]}" x2="${activeEdge[1][0]}" y2="${activeEdge[1][1]}"
            stroke="var(--p4)" stroke-width="6" stroke-linecap="round" />
          <!-- Nodes -->
          <circle cx="${vTop[0]}" cy="${vTop[1]}" r="10" fill="${r.pC ? "var(--p4)" : "var(--surface)"}" stroke="var(--p4)" stroke-width="2.5" />
          <circle cx="${vBL[0]}" cy="${vBL[1]}" r="10" fill="${r.pA ? "var(--p4)" : "var(--surface)"}" stroke="var(--p4)" stroke-width="2.5" />
          <circle cx="${vBR[0]}" cy="${vBR[1]}" r="10" fill="${r.pB ? "var(--p4)" : "var(--surface)"}" stroke="var(--p4)" stroke-width="2.5" />
          <text x="${vTop[0]}" y="${vTop[1] - 18}" text-anchor="middle" font-size="13" font-weight="800" fill="${r.pC ? "var(--p4)" : "var(--ink-subtle)"}">貨幣政策自主性 ${r.pC ? "(保有)" : "(放棄)"}</text>
          <text x="${vBL[0]}" y="${vBL[1] + 24}" text-anchor="middle" font-size="13" font-weight="800" fill="${r.pA ? "var(--p4)" : "var(--ink-subtle)"}">固定匯率穩定 ${r.pA ? "(保有)" : "(放棄)"}</text>
          <text x="${vBR[0]}" y="${vBR[1] + 24}" text-anchor="middle" font-size="13" font-weight="800" fill="${r.pB ? "var(--p4)" : "var(--ink-subtle)"}">資本自由流動 ${r.pB ? "(保有)" : "(管制)"}</text>
          <rect x="190" y="165" width="180" height="32" rx="16" fill="var(--surface)" stroke="var(--p4)" stroke-width="1.8" />
          <text x="280" y="185" text-anchor="middle" font-size="11.5" font-weight="800" fill="var(--p4)">${activeEdge[3]}</text>
        `;

        el.querySelector("#sim19-kpis").innerHTML = `
          <div class="kpi-card"><span class="kpi-label">匯率制度</span><span class="kpi-num" style="font-size:0.9rem">${r.fxLabel}</span></div>
          <div class="kpi-card"><span class="kpi-label">跨境資本</span><span class="kpi-num" style="font-size:0.9rem">${r.capLabel}</span></div>
          <div class="kpi-card"><span class="kpi-label">央行利率自主</span><span class="kpi-num" style="font-size:0.9rem">${r.monLabel}</span></div>
        `;
        el.querySelector("#sim19-ins").innerHTML = `<strong>模型解讀：</strong>${r.desc}`;
        applyMath(el);
      }
      update();
    },
  };

  // Ch. 20: International Portfolio Diversification
  window.INTL_SIMULATORS[20] = {
    title: "金融全球化：跨國資產組合分散風險模擬器",
    subtitle: "調整海外資產配置比例與兩國報酬率相關係數，觀察投資組合總風險如何下降",
    render(el) {
      let wForeign = 0.4, rho = 0.2;
      el.innerHTML = `
        <div class="sim-layout">
          <div>
            <div class="sim-svg-box"><svg id="sim20-svg" viewBox="0 0 560 300"></svg></div>
            <div class="sim-kpis" id="sim20-kpis"></div>
          </div>
          <div class="sim-controls">
            ${sliderHtml("s20-wf", "海外資產配置比重 w*", 0, 1.0, 0.05, wForeign, "")}
            ${sliderHtml("s20-rho", "國內外股市報酬相關係數 rho", -0.5, 1.0, 0.1, rho, "")}
            <div class="sim-insight" id="sim20-ins"></div>
          </div>
        </div>
      `;
      function update() {
        wForeign = parseFloat(el.querySelector("#s20-wf").value);
        rho = parseFloat(el.querySelector("#s20-rho").value);
        el.querySelector("#s20-wf-val").textContent = (wForeign * 100).toFixed(0) + "%";
        el.querySelector("#s20-rho-val").textContent = rho.toFixed(1);

        const sigH = 18.0, sigF = 18.0;
        function portStd(w) {
          const v = Math.pow(1 - w, 2) * sigH * sigH + Math.pow(w, 2) * sigF * sigF + 2 * (1 - w) * w * rho * sigH * sigF;
          return Math.sqrt(Math.max(0, v));
        }
        const curStd = portStd(wForeign);
        const minStd = portStd(0.5);

        const W = 560, H = 300, pad = { l: 48, r: 22, t: 24, b: 38 };
        const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
        const sx = (w) => pad.l + w * pw;
        const sy = (s) => pad.t + ph - ((s - 6) / 16) * ph;
        const pts = [];
        for (let i = 0; i <= 40; i++) {
          const w = i / 40;
          pts.push(`${sx(w).toFixed(1)},${sy(portStd(w)).toFixed(1)}`);
        }

        el.querySelector("#sim20-svg").innerHTML = `
          ${svgGrid(W, H, pad, 5, 4)}
          <line x1="${pad.l}" y1="${sy(sigH)}" x2="${W - pad.r}" y2="${sy(sigH)}" stroke="var(--ink-subtle)" stroke-width="1.4" stroke-dasharray="5 3" />
          <text x="${pad.l + 6}" y="${sy(sigH) - 5}" font-size="10.5" fill="var(--ink-muted)">純本國資產風險 (18.0%)</text>
          <polyline fill="none" stroke="var(--p4)" stroke-width="3" points="${pts.join(" ")}" />
          <circle cx="${sx(wForeign)}" cy="${sy(curStd)}" r="6" fill="var(--good)" />
          <text x="${sx(wForeign) + 8}" y="${sy(curStd) - 8}" font-size="11.5" font-weight="800" fill="var(--ink)">風險 = ${curStd.toFixed(1)}%</text>
          <text x="${pad.l + pw / 2}" y="${H - 8}" text-anchor="middle" font-size="11" fill="var(--ink-muted)">海外資產比重 w* (0% = 本國偏誤 Home Bias)</text>
          <text x="14" y="${pad.t + ph / 2}" transform="rotate(-90 14 ${pad.t + ph / 2})" text-anchor="middle" font-size="11" fill="var(--ink-muted)">投資組合標準差 (%)</text>
        `;

        const riskDrop = ((sigH - curStd) / sigH) * 100;
        el.querySelector("#sim20-kpis").innerHTML = `
          <div class="kpi-card"><span class="kpi-label">當前組合波動率</span><span class="kpi-num">${curStd.toFixed(2)}%</span></div>
          <div class="kpi-card"><span class="kpi-label">風險降幅 (對比純本國)</span><span class="kpi-num" style="color:var(--good)">-${riskDrop.toFixed(1)}%</span></div>
          <div class="kpi-card"><span class="kpi-label">理論最低波動率 (50/50)</span><span class="kpi-num">${minStd.toFixed(2)}%</span></div>
        `;
        el.querySelector("#sim20-ins").innerHTML =
          `<strong>模型解讀：</strong>只要兩國報酬相關係數 \\(\\rho = ${rho.toFixed(1)} < 1\\)，透過國際金融市場進行資產多角化（\\(w^* = ${(wForeign * 100).toFixed(0)}\\%\\)）即可在不犧牲預期報酬下使組合風險降低 <strong>${riskDrop.toFixed(1)}%</strong>。現實中投資人過度集中於本國資產的現象稱為「本國偏誤（Home Bias）」。`;
        applyMath(el);
      }
      el.querySelectorAll("input").forEach((i) => i.addEventListener("input", update));
      update();
    },
  };

  // Ch. 21: Optimum Currency Area (GG-LL Model)
  window.INTL_SIMULATORS[21] = {
    title: "最適通貨區（OCA）GG–LL 模型模擬器",
    subtitle: "權衡加入單一貨幣區（如歐元區）的「貿易效率利得 (GG)」與「放棄貨幣政策自主性之穩定損失 (LL)」",
    render(el) {
      let shockVar = 40, tradeOpen = 55;
      el.innerHTML = `
        <div class="sim-layout">
          <div>
            <div class="sim-svg-box"><svg id="sim21-svg" viewBox="0 0 560 300"></svg></div>
            <div class="sim-kpis" id="sim21-kpis"></div>
          </div>
          <div class="sim-controls">
            ${sliderHtml("s21-tr", "與歐元區經濟整合／貿易密切度 theta", 10, 95, 5, tradeOpen, "%")}
            ${sliderHtml("s21-sh", "不對稱產出衝擊變異度 (LL 上移幅度)", 15, 75, 5, shockVar, "")}
            <div class="sim-insight" id="sim21-ins"></div>
          </div>
        </div>
      `;
      function update() {
        tradeOpen = parseFloat(el.querySelector("#s21-tr").value);
        shockVar = parseFloat(el.querySelector("#s21-sh").value);
        el.querySelector("#s21-tr-val").textContent = tradeOpen.toFixed(0) + "%";
        el.querySelector("#s21-sh-val").textContent = shockVar.toFixed(0);

        // GG(theta) = 0.8 * theta (increasing)
        // LL(theta) = (35 + shockVar) - 0.65 * theta (decreasing)
        const gg = (th) => 0.8 * th;
        const ll = (th) => 35 + shockVar - 0.65 * th;
        const thStar = (35 + shockVar) / 1.45;
        const gNow = gg(tradeOpen);
        const lNow = ll(tradeOpen);
        const netGain = gNow - lNow;

        const W = 560, H = 300, pad = { l: 48, r: 22, t: 24, b: 38 };
        const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
        const sx = (th) => pad.l + (th / 100) * pw;
        const sy = (v) => pad.t + ph - (v / 100) * ph;

        el.querySelector("#sim21-svg").innerHTML = `
          ${svgGrid(W, H, pad, 5, 5)}
          <line x1="${sx(0)}" y1="${sy(gg(0))}" x2="${sx(100)}" y2="${sy(gg(100))}" stroke="var(--good)" stroke-width="2.8" />
          <text x="${sx(84)}" y="${sy(gg(84)) - 10}" font-size="12" font-weight="800" fill="var(--good)">GG (效率利得)</text>
          <line x1="${sx(0)}" y1="${sy(ll(0))}" x2="${sx(100)}" y2="${sy(ll(100))}" stroke="var(--bad)" stroke-width="2.8" />
          <text x="${sx(10)}" y="${sy(ll(10)) - 10}" font-size="12" font-weight="800" fill="var(--bad)">LL (穩定損失)</text>
          <line x1="${sx(thStar)}" y1="${sy(0)}" x2="${sx(thStar)}" y2="${sy(gg(thStar))}" stroke="var(--ink-subtle)" stroke-dasharray="4 3" stroke-width="1.5" />
          <circle cx="${sx(thStar)}" cy="${sy(gg(thStar))}" r="5" fill="var(--ink)" />
          <text x="${sx(thStar)}" y="${sy(0) - 6}" text-anchor="middle" font-size="10.5" font-weight="700" fill="var(--ink-muted)">臨界整合度 theta* = ${thStar.toFixed(1)}%</text>
          <line x1="${sx(tradeOpen)}" y1="${sy(Math.min(gNow, lNow))}" x2="${sx(tradeOpen)}" y2="${sy(Math.max(gNow, lNow))}" stroke="${netGain >= 0 ? "var(--good)" : "var(--bad)"}" stroke-width="3" />
          <circle cx="${sx(tradeOpen)}" cy="${sy(gNow)}" r="5" fill="var(--good)" />
          <circle cx="${sx(tradeOpen)}" cy="${sy(lNow)}" r="5" fill="var(--bad)" />
          <text x="${pad.l + pw / 2}" y="${H - 8}" text-anchor="middle" font-size="11" fill="var(--ink-muted)">與歐元區經濟整合度 theta (%)</text>
          <text x="14" y="${pad.t + ph / 2}" transform="rotate(-90 14 ${pad.t + ph / 2})" text-anchor="middle" font-size="11" fill="var(--ink-muted)">收益與損失規模</text>
        `;

        el.querySelector("#sim21-kpis").innerHTML = `
          <div class="kpi-card"><span class="kpi-label">臨界整合度 \\(\\theta^*\\)</span><span class="kpi-num">${thStar.toFixed(1)}%</span></div>
          <div class="kpi-card"><span class="kpi-label">貨幣效率利得 GG</span><span class="kpi-num" style="color:var(--good)">${gNow.toFixed(1)}</span></div>
          <div class="kpi-card"><span class="kpi-label">穩定損失 LL</span><span class="kpi-num" style="color:var(--bad)">${lNow.toFixed(1)}</span></div>
          <div class="kpi-card"><span class="kpi-label">加入通貨區決策</span><span class="kpi-num" style="color:${netGain >= 0 ? "var(--good)" : "var(--bad)"}">${netGain >= 0 ? "建議加入" : "不宜加入"}</span></div>
        `;
        el.querySelector("#sim21-ins").innerHTML =
          netGain >= 0
            ? `<strong>模型解讀：</strong>目前整合度 \\(\\theta = ${tradeOpen}\\% > \\theta^* = ${thStar.toFixed(1)}\\%\\)，貿易節省的交易成本與價格透明利得（GG）大於放棄獨立匯率與利率政策的穩定成本（LL），淨效益為 <strong>+${netGain.toFixed(1)}</strong>，符合加入最適通貨區的經濟條件。`
            : `<strong>模型解讀：</strong>目前整合度 \\(\\theta = ${tradeOpen}\\% < \\theta^* = ${thStar.toFixed(1)}\\%\\)，若成員國不對稱衝擊頻繁且勞動力流動／財政移轉不足，加入單一貨幣區將承受 <strong>${netGain.toFixed(1)}</strong> 的淨穩定損失。`;
        applyMath(el);
      }
      el.querySelectorAll("input").forEach((i) => i.addEventListener("input", update));
      update();
    },
  };

  // Ch. 22: Emerging Markets "Original Sin" & Currency Mismatch Crisis
  window.INTL_SIMULATORS[22] = {
    title: "開發中國家「原罪」與外幣債務資產負債表危機模擬器",
    subtitle: "觀察美元外債占比偏高的國家，在遭遇本幣大幅貶值時，實質債務負擔與淨值如何惡化",
    render(el) {
      let fxDebtShare = 70, depPct = 35, initDebtGDP = 50;
      el.innerHTML = `
        <div class="sim-layout">
          <div>
            <div class="sim-svg-box"><svg id="sim22-svg" viewBox="0 0 560 300"></svg></div>
            <div class="sim-kpis" id="sim22-kpis"></div>
          </div>
          <div class="sim-controls">
            ${sliderHtml("s22-fx", "外幣計價債務占比 (原罪程度)", 0, 100, 5, fxDebtShare, "%")}
            ${sliderHtml("s22-dep", "本幣對美元貶值幅度", 0, 80, 5, depPct, "%")}
            ${sliderHtml("s22-d0", "衝擊前總債務 / GDP 比率", 20, 80, 5, initDebtGDP, "%")}
            <div class="sim-insight" id="sim22-ins"></div>
          </div>
        </div>
      `;
      function update() {
        fxDebtShare = parseFloat(el.querySelector("#s22-fx").value);
        depPct = parseFloat(el.querySelector("#s22-dep").value);
        initDebtGDP = parseFloat(el.querySelector("#s22-d0").value);
        el.querySelector("#s22-fx-val").textContent = fxDebtShare.toFixed(0) + "%";
        el.querySelector("#s22-dep-val").textContent = depPct.toFixed(0) + "%";
        el.querySelector("#s22-d0-val").textContent = initDebtGDP.toFixed(0) + "%";

        const domDebt0 = initDebtGDP * (1 - fxDebtShare / 100);
        const fxDebt0 = initDebtGDP * (fxDebtShare / 100);
        const fxDebtAfter = fxDebt0 * (1 + depPct / 100);
        const totalDebtAfter = domDebt0 + fxDebtAfter;
        const crisis = totalDebtAfter >= 75;

        const W = 560, H = 300, pad = { l: 50, r: 24, t: 24, b: 42 };
        const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
        const maxVal = 140;
        const sy = (v) => pad.t + ph - (Math.min(maxVal, v) / maxVal) * ph;
        const hBar = (v) => (Math.min(maxVal, v) / maxVal) * ph;

        el.querySelector("#sim22-svg").innerHTML = `
          ${svgGrid(W, H, pad, 2, 5)}
          <line x1="${pad.l}" y1="${sy(75)}" x2="${W - pad.r}" y2="${sy(75)}" stroke="var(--bad)" stroke-width="1.8" stroke-dasharray="5 3" />
          <text x="${W - pad.r - 135}" y="${sy(75) - 6}" font-size="10.5" font-weight="700" fill="var(--bad)">債務危機警戒線 (75% GDP)</text>
          <!-- Before bar -->
          <rect x="145" y="${sy(domDebt0)}" width="85" height="${hBar(domDebt0)}" fill="var(--p2)" />
          <rect x="145" y="${sy(initDebtGDP)}" width="85" height="${hBar(fxDebt0)}" fill="var(--p4)" />
          <text x="187" y="${sy(initDebtGDP) - 8}" text-anchor="middle" font-size="12" font-weight="800" fill="var(--ink)">${initDebtGDP.toFixed(0)}%</text>
          <text x="187" y="${H - 14}" text-anchor="middle" font-size="12" font-weight="700" fill="var(--ink)">貶值前</text>
          <!-- After bar -->
          <rect x="330" y="${sy(domDebt0)}" width="85" height="${hBar(domDebt0)}" fill="var(--p2)" />
          <rect x="330" y="${sy(totalDebtAfter)}" width="85" height="${hBar(fxDebtAfter)}" fill="${crisis ? "var(--bad)" : "var(--p4)"}" />
          <text x="372" y="${sy(totalDebtAfter) - 8}" text-anchor="middle" font-size="12" font-weight="800" fill="${crisis ? "var(--bad)" : "var(--ink)"}">${totalDebtAfter.toFixed(1)}%</text>
          <text x="372" y="${H - 14}" text-anchor="middle" font-size="12" font-weight="700" fill="var(--ink)">貶值後</text>
          <!-- Legend -->
          <rect x="${pad.l + 10}" y="${pad.t + 8}" width="12" height="12" fill="var(--p2)" />
          <text x="${pad.l + 28}" y="${pad.t + 18}" font-size="11" fill="var(--ink)">本幣債務</text>
          <rect x="${pad.l + 10}" y="${pad.t + 26}" width="12" height="12" fill="var(--p4)" />
          <text x="${pad.l + 28}" y="${pad.t + 36}" font-size="11" fill="var(--ink)">外幣債務 (隨貶值膨脹)</text>
        `;

        el.querySelector("#sim22-kpis").innerHTML = `
          <div class="kpi-card"><span class="kpi-label">貶值後總債務 / GDP</span><span class="kpi-num" style="color:${crisis ? "var(--bad)" : "var(--ink)"}">${totalDebtAfter.toFixed(1)}%</span></div>
          <div class="kpi-card"><span class="kpi-label">外債匯兌膨脹額</span><span class="kpi-num" style="color:var(--bad)">+${(fxDebtAfter - fxDebt0).toFixed(1)}% GDP</span></div>
          <div class="kpi-card"><span class="kpi-label">資產負債表風險</span><span class="kpi-num" style="color:${crisis ? "var(--bad)" : "var(--good)"}">${crisis ? "高風險／收縮危機" : "尚可承受"}</span></div>
        `;
        el.querySelector("#sim22-ins").innerHTML =
          `<strong>模型解讀：</strong>由於無法以本幣在國際市場長期舉債（原罪），一旦發生資本突然逆轉（Sudden Stop）與本幣貶值 \\(${depPct}\\%\\)，外幣債務折合本幣產出暴增 \\(+${(fxDebtAfter - fxDebt0).toFixed(1)}\\%\\) GDP。這解釋了為何開發中國家往往出現「害怕浮動（Fear of Floating）」——貶值不僅沒有刺激出口，反而引爆企業與銀行破產危機。`;
        applyMath(el);
      }
      el.querySelectorAll("input").forEach((i) => i.addEventListener("input", update));
      update();
    },
  };
})();
