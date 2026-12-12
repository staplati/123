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

  // Ch. 1: Openness vs Economy Size
  window.INTL_SIMULATORS[1] = {
    title: "國際經濟雙支柱：貿易開放度與跨國比較儀表板",
    subtitle: "調整一國經濟規模（GDP）與跨境成本，觀察進出口占國民所得比重為何在中小開放經濟體遠高於大型經濟體",
    render(el) {
      let gdpShare = 15, tradeFriction = 20;
      el.innerHTML = `
        <div class="sim-layout">
          <div>
            <div class="sim-svg-box"><svg id="sim1-svg" viewBox="0 0 560 300"></svg></div>
            <div class="sim-kpis" id="sim1-kpis"></div>
          </div>
          <div class="sim-controls">
            ${sliderHtml("s1-gdp", "本國占全球 GDP 比重", 2, 40, 1, gdpShare, "%")}
            ${sliderHtml("s1-fr", "運輸與制度貿易障礙係數", 5, 50, 5, tradeFriction, "%")}
            <div class="sim-insight" id="sim1-ins"></div>
          </div>
        </div>
      `;
      function update() {
        gdpShare = parseFloat(el.querySelector("#s1-gdp").value);
        tradeFriction = parseFloat(el.querySelector("#s1-fr").value);
        el.querySelector("#s1-gdp-val").textContent = gdpShare.toFixed(0) + "%";
        el.querySelector("#s1-fr-val").textContent = tradeFriction.toFixed(0) + "%";

        const openness = (1 - gdpShare / 100) * (1 - tradeFriction / 100) * 85;
        const W = 560, H = 300, pad = { l: 50, r: 22, t: 24, b: 38 };
        const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
        const sx = (g) => pad.l + (g / 45) * pw;
        const sy = (o) => pad.t + ph - (o / 100) * ph;

        const pts = [];
        for (let g = 1; g <= 44; g += 2) {
          const op = (1 - g / 100) * (1 - tradeFriction / 100) * 85;
          pts.push(`${sx(g).toFixed(1)},${sy(op).toFixed(1)}`);
        }

        const refs = [
          { name: "比利時/荷蘭 (小型極開放)", g: 2, op: 82 },
          { name: "南韓/台灣", g: 3.5, op: 64 },
          { name: "德國", g: 6, op: 46 },
          { name: "美國 (大型多元)", g: 24, op: 14 },
        ];
        const refsSvg = refs.map((r) => `
          <circle cx="${sx(r.g)}" cy="${sy(r.op)}" r="4.5" fill="var(--p2)" />
          <text x="${sx(r.g) + 7}" y="${sy(r.op) + 4}" font-size="10" fill="var(--ink-muted)">${r.name}</text>
        `).join("");

        el.querySelector("#sim1-svg").innerHTML = `
          ${svgGrid(W, H, pad, 5, 5)}
          <polyline fill="none" stroke="var(--p1)" stroke-width="3" points="${pts.join(" ")}" />
          ${refsSvg}
          <circle cx="${sx(gdpShare)}" cy="${sy(openness)}" r="6.5" fill="var(--bad)" />
          <text x="${sx(gdpShare) + 8}" y="${sy(openness) - 8}" font-size="11.5" font-weight="800" fill="var(--bad)">模擬經濟體 (${openness.toFixed(1)}%)</text>
          <text x="${pad.l + pw / 2}" y="${H - 8}" text-anchor="middle" font-size="11" fill="var(--ink-muted)">國家規模 (占世界 GDP %)</text>
          <text x="14" y="${pad.t + ph / 2}" transform="rotate(-90 14 ${pad.t + ph / 2})" text-anchor="middle" font-size="11" fill="var(--ink-muted)">貿易開放度 (進出口均值/GDP %)</text>
        `;

        el.querySelector("#sim1-kpis").innerHTML = `
          <div class="kpi-card"><span class="kpi-label">模擬貿易依存度</span><span class="kpi-num">${openness.toFixed(1)}%</span></div>
          <div class="kpi-card"><span class="kpi-label">海外市場比例 \\(1 - s_i\\)</span><span class="kpi-num">${(100 - gdpShare).toFixed(0)}%</span></div>
          <div class="kpi-card"><span class="kpi-label">國際經濟研究兩大支柱</span><span class="kpi-num" style="font-size:0.88rem">實物貿易 + 金融貨幣</span></div>
        `;
        el.querySelector("#sim1-ins").innerHTML =
          `<strong>模型解讀：</strong>美國等大型經濟體內部市場與資源多樣性高，因此進出口占 GDP 比率低於小型經濟體（如比利時或台灣）；當全球運輸與關稅障礙下降（\\(${tradeFriction}\\%\\) 調降）時，各國貿易依存度曲線整體上移。`;
        applyMath(el);
      }
      el.querySelectorAll("input").forEach((i) => i.addEventListener("input", update));
      update();
    },
  };

  // Ch. 2: Gravity Model of World Trade
  window.INTL_SIMULATORS[2] = {
    title: "世界貿易引力模型（Gravity Model）互動模擬器",
    subtitle: "體驗雙邊貿易額如何與兩國 GDP 乘積成正比、與地理距離及國界阻礙成反比",
    render(el) {
      let yA = 20, yB = 4, dist = 3, border = 1;
      el.innerHTML = `
        <div class="sim-layout">
          <div>
            <div class="sim-svg-box"><svg id="sim2-svg" viewBox="0 0 560 300"></svg></div>
            <div class="sim-kpis" id="sim2-kpis"></div>
          </div>
          <div class="sim-controls">
            ${sliderHtml("s2-ya", "A 國經濟規模 YA (兆美元)", 1, 25, 1, yA, " 兆")}
            ${sliderHtml("s2-yb", "夥伴國規模 YB (兆美元)", 0.5, 15, 0.5, yB, " 兆")}
            ${sliderHtml("s2-d", "兩國距離 D (千公里)", 0.5, 12, 0.5, dist, " 千km")}
            ${sliderHtml("s2-bd", "跨越國界障礙係數 (1=無國界, 3=一般國界)", 1, 5, 0.5, border, "x")}
            <div class="sim-insight" id="sim2-ins"></div>
          </div>
        </div>
      `;
      function update() {
        yA = parseFloat(el.querySelector("#s2-ya").value);
        yB = parseFloat(el.querySelector("#s2-yb").value);
        dist = parseFloat(el.querySelector("#s2-d").value);
        border = parseFloat(el.querySelector("#s2-bd").value);
        el.querySelector("#s2-ya-val").textContent = yA.toFixed(0) + " 兆";
        el.querySelector("#s2-yb-val").textContent = yB.toFixed(1) + " 兆";
        el.querySelector("#s2-d-val").textContent = dist.toFixed(1) + " 千km";
        el.querySelector("#s2-bd-val").textContent = border.toFixed(1) + "x";

        const A = 18;
        const tradeAt = (d) => (A * yA * yB) / (Math.pow(d, 1.05) * border);
        const curT = tradeAt(dist);

        const W = 560, H = 300, pad = { l: 52, r: 22, t: 24, b: 38 };
        const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
        const maxT = Math.max(tradeAt(0.8), curT * 1.3, 100);
        const sx = (d) => pad.l + ((d - 0.5) / 11.5) * pw;
        const sy = (t) => pad.t + ph - (Math.min(maxT, t) / maxT) * ph;
        const pts = [];
        for (let d = 0.8; d <= 12; d += 0.4) {
          pts.push(`${sx(d).toFixed(1)},${sy(tradeAt(d)).toFixed(1)}`);
        }

        el.querySelector("#sim2-svg").innerHTML = `
          ${svgGrid(W, H, pad, 5, 5)}
          <polyline fill="none" stroke="var(--p1)" stroke-width="3" points="${pts.join(" ")}" />
          <circle cx="${sx(dist)}" cy="${sy(curT)}" r="6.5" fill="var(--good)" />
          <text x="${Math.min(W - pad.r - 135, sx(dist) + 8)}" y="${Math.max(pad.t + 20, sy(curT) - 8)}" font-size="11.5" font-weight="800" fill="var(--ink)">貿易額 = ${curT.toFixed(1)} 十億</text>
          <text x="${pad.l + pw / 2}" y="${H - 8}" text-anchor="middle" font-size="11" fill="var(--ink-muted)">雙邊距離 D (千公里)</text>
          <text x="14" y="${pad.t + ph / 2}" transform="rotate(-90 14 ${pad.t + ph / 2})" text-anchor="middle" font-size="11" fill="var(--ink-muted)">預測雙邊貿易額 Tij</text>
        `;

        el.querySelector("#sim2-kpis").innerHTML = `
          <div class="kpi-card"><span class="kpi-label">預測雙邊貿易額 \\(T_{ij}\\)</span><span class="kpi-num">${curT.toFixed(1)} 十億美元</span></div>
          <div class="kpi-card"><span class="kpi-label">經濟規模乘積 \\(Y_i Y_j\\)</span><span class="kpi-num">${(yA * yB).toFixed(1)}</span></div>
          <div class="kpi-card"><span class="kpi-label">距離與國界折減</span><span class="kpi-num">${(100 / (Math.pow(dist, 1.05) * border)).toFixed(1)}%</span></div>
        `;
        el.querySelector("#sim2-ins").innerHTML =
          `<strong>模型解讀：</strong>引力模型 \\(T_{ij} = A \\cdot Y_i Y_j / D_{ij}\\) 精準解釋了為何美國與德國、英國貿易龐大，且與近鄰加拿大、墨西哥貿易遠超過理論純經濟規模占比；即使簽訂自貿協定（如 USMCA），國界效應仍使省際貿易顯著高於跨國貿易。`;
        applyMath(el);
      }
      el.querySelectorAll("input").forEach((i) => i.addEventListener("input", update));
      update();
    },
  };

  // Ch. 3: Ricardian Model (RS & RD + Relative Wage)
  window.INTL_SIMULATORS[3] = {
    title: "李嘉圖比較利益模型：世界相對供需 (RS–RD) 與相對工資",
    subtitle: "調整本國與外國的單位勞動投入，觀察絕對利益與比較利益如何決定專業化分工與貿易利得",
    render(el) {
      let aLC = 1, aLW = 2, aLCs = 6, aLWs = 3, rdShift = 1.0;
      el.innerHTML = `
        <div class="sim-layout">
          <div>
            <div class="sim-svg-box"><svg id="sim3-svg" viewBox="0 0 560 310"></svg></div>
            <div class="sim-kpis" id="sim3-kpis"></div>
          </div>
          <div class="sim-controls">
            ${sliderHtml("s3-alc", "本國乳酪單位勞動 aLC (小時/磅)", 0.5, 4, 0.5, aLC, "")}
            ${sliderHtml("s3-alw", "本國葡萄酒單位勞動 aLW (小時/加侖)", 1, 5, 0.5, aLW, "")}
            ${sliderHtml("s3-alcs", "外國乳酪單位勞動 aLC* (小時/磅)", 2, 8, 0.5, aLCs, "")}
            ${sliderHtml("s3-rd", "世界對乳酪相對需求強度", 0.4, 2.2, 0.1, rdShift, "x")}
            <div class="sim-insight" id="sim3-ins"></div>
          </div>
        </div>
      `;
      function update() {
        aLC = parseFloat(el.querySelector("#s3-alc").value);
        aLW = parseFloat(el.querySelector("#s3-alw").value);
        aLCs = parseFloat(el.querySelector("#s3-alcs").value);
        rdShift = parseFloat(el.querySelector("#s3-rd").value);
        el.querySelector("#s3-alc-val").textContent = aLC.toFixed(1);
        el.querySelector("#s3-alw-val").textContent = aLW.toFixed(1);
        el.querySelector("#s3-alcs-val").textContent = aLCs.toFixed(1);
        el.querySelector("#s3-rd-val").textContent = rdShift.toFixed(1) + "x";

        const pHome = aLC / aLW;
        const pFor = aLCs / aLWs;
        const pLow = Math.min(pHome, pFor);
        const pHigh = Math.max(pHome, pFor);
        const qStep = 1.2; // specialization relative output

        // RD: P = rdShift / Q => at Q = qStep, P_eq = rdShift / qStep clamped by steps
        let pEq = rdShift / qStep * 1.1;
        let qEq = qStep;
        if (pEq < pLow) {
          pEq = pLow;
          qEq = Math.min(2.4, (rdShift * 1.1) / Math.max(0.15, pLow));
        } else if (pEq > pHigh) {
          pEq = pHigh;
          qEq = Math.min(2.4, (rdShift * 1.1) / Math.max(0.15, pHigh));
        }

        const relWage = (pEq * aLWs) / aLC; // w/w* when Home specializes in Cheese, Foreign in Wine
        const homeSpec = pHome <= pFor ? "乳酪 (比較利益)" : "葡萄酒 (比較利益)";

        const W = 560, H = 310, pad = { l: 50, r: 24, t: 24, b: 40 };
        const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
        const maxQ = 2.6, maxP = Math.max(3.5, pHigh * 1.35);
        const sx = (q) => pad.l + (q / maxQ) * pw;
        const sy = (p) => pad.t + ph - (Math.min(maxP, p) / maxP) * ph;

        // RS step polyline
        const rsPts = [
          `${sx(0.05).toFixed(1)},${sy(pLow).toFixed(1)}`,
          `${sx(qStep).toFixed(1)},${sy(pLow).toFixed(1)}`,
          `${sx(qStep).toFixed(1)},${sy(pHigh).toFixed(1)}`,
          `${sx(2.45).toFixed(1)},${sy(pHigh).toFixed(1)}`,
        ].join(" ");

        // RD curve
        const rdPts = [];
        for (let q = 0.35; q <= 2.45; q += 0.1) {
          const p = (rdShift * 1.1) / q;
          if (p <= maxP) rdPts.push(`${sx(q).toFixed(1)},${sy(p).toFixed(1)}`);
        }

        el.querySelector("#sim3-svg").innerHTML = `
          ${svgGrid(W, H, pad, 5, 5)}
          <polyline fill="none" stroke="var(--p1)" stroke-width="3" points="${rsPts}" />
          <text x="${sx(2.25)}" y="${sy(pHigh) - 8}" font-size="11.5" font-weight="800" fill="var(--p1)">RS</text>
          <polyline fill="none" stroke="var(--bad)" stroke-width="2.6" points="${rdPts.join(" ")}" />
          <text x="${sx(2.25)}" y="${sy((rdShift * 1.1) / 2.25) - 8}" font-size="11.5" font-weight="800" fill="var(--bad)">RD</text>
          <line x1="${pad.l}" y1="${sy(pLow)}" x2="${sx(qStep)}" y2="${sy(pLow)}" stroke="var(--ink-subtle)" stroke-dasharray="3 3" />
          <text x="${pad.l + 5}" y="${sy(pLow) - 4}" font-size="10" fill="var(--ink-muted)">下界 = ${pLow.toFixed(2)}</text>
          <line x1="${pad.l}" y1="${sy(pHigh)}" x2="${sx(qStep)}" y2="${sy(pHigh)}" stroke="var(--ink-subtle)" stroke-dasharray="3 3" />
          <text x="${pad.l + 5}" y="${sy(pHigh) - 4}" font-size="10" fill="var(--ink-muted)">上界 = ${pHigh.toFixed(2)}</text>
          <circle cx="${sx(qEq)}" cy="${sy(pEq)}" r="6" fill="var(--good)" />
          <text x="${sx(qEq) + 8}" y="${sy(pEq) - 6}" font-size="11" font-weight="800" fill="var(--ink)">均衡 (PC/PW)* = ${pEq.toFixed(2)}</text>
          <text x="${pad.l + pw / 2}" y="${H - 8}" text-anchor="middle" font-size="11" fill="var(--ink-muted)">世界乳酪相對產量 (QC + QC*) / (QW + QW*)</text>
          <text x="14" y="${pad.t + ph / 2}" transform="rotate(-90 14 ${pad.t + ph / 2})" text-anchor="middle" font-size="11" fill="var(--ink-muted)">乳酪相對價格 PC/PW</text>
        `;

        el.querySelector("#sim3-kpis").innerHTML = `
          <div class="kpi-card"><span class="kpi-label">本國機會成本 \\(a_{LC}/a_{LW}\\)</span><span class="kpi-num">${pHome.toFixed(2)}</span></div>
          <div class="kpi-card"><span class="kpi-label">外國機會成本 \\(a_{LC}^*/a_{LW}^*\\)</span><span class="kpi-num">${pFor.toFixed(2)}</span></div>
          <div class="kpi-card"><span class="kpi-label">均衡相對價格 \\((P_C/P_W)^*\\)</span><span class="kpi-num">${pEq.toFixed(2)}</span></div>
          <div class="kpi-card"><span class="kpi-label">本國專業分工方向</span><span class="kpi-num" style="font-size:0.9rem">${homeSpec}</span></div>
        `;
        el.querySelector("#sim3-ins").innerHTML =
          `<strong>模型解讀：</strong>只要兩國機會成本不同（\\(${pHome.toFixed(2)}\\) 與 \\(${pFor.toFixed(2)}\\)），即使本國或外國擁有全面絕對利益，雙方仍能透過專業分工擴張消費可能邊界！均衡相對價格落於兩國自給自足價格之間，此時本國與外國工資比約為 \\(w/w^* \\approx ${relWage.toFixed(2)}\\)，反映相對生產力差異（破除「血汗工資」迷思）。`;
        applyMath(el);
      }
      el.querySelectorAll("input").forEach((i) => i.addEventListener("input", update));
      update();
    },
  };

  // Ch. 4: Specific Factors Model (Labor Allocation & Income Distribution)
  window.INTL_SIMULATORS[4] = {
    title: "特定要素模型：勞動配置與貿易後的所得重分配",
    subtitle: "調高製造品相對價格 PM，觀察勞動如何由農業轉向製造業，以及資本家、地主與勞工誰贏誰輸",
    render(el) {
      let pm = 1.0, pf = 1.0;
      el.innerHTML = `
        <div class="sim-layout">
          <div>
            <div class="sim-svg-box"><svg id="sim4-svg" viewBox="0 0 560 300"></svg></div>
            <div class="sim-kpis" id="sim4-kpis"></div>
          </div>
          <div class="sim-controls">
            ${sliderHtml("s4-pm", "製造業產品價格 PM", 0.7, 1.6, 0.05, pm, "")}
            ${sliderHtml("s4-pf", "糧食價格 PF", 0.7, 1.4, 0.05, pf, "")}
            <div class="sim-insight" id="sim4-ins"></div>
          </div>
        </div>
      `;
      function update() {
        pm = parseFloat(el.querySelector("#s4-pm").value);
        pf = parseFloat(el.querySelector("#s4-pf").value);
        el.querySelector("#s4-pm-val").textContent = pm.toFixed(2);
        el.querySelector("#s4-pf-val").textContent = pf.toFixed(2);

        // L_total = 100. MPL_M(LM) = 120 - 1.1 * LM; MPL_F(LF) = 120 - 1.1 * (100 - LM) = 10 + 1.1 * LM
        // Equilibrium: pm * (120 - 1.1 LM) = pf * (10 + 1.1 LM) => LM = (120 pm - 10 pf) / (1.1 (pm + pf))
        const lm = Math.max(5, Math.min(95, (120 * pm - 10 * pf) / (1.1 * (pm + pf))));
        const wage = pm * (120 - 1.1 * lm);
        const wOverPm = wage / pm;
        const wOverPf = wage / pf;

        const W = 560, H = 300, pad = { l: 48, r: 48, t: 24, b: 38 };
        const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
        const sx = (l) => pad.l + (l / 100) * pw;
        const sy = (v) => pad.t + ph - (Math.min(180, v) / 180) * ph;

        el.querySelector("#sim4-svg").innerHTML = `
          ${svgGrid(W, H, pad, 5, 4)}
          <line x1="${sx(0)}" y1="${sy(pm * 120)}" x2="${sx(100)}" y2="${sy(pm * 10)}" stroke="var(--p1)" stroke-width="2.8" />
          <text x="${sx(10)}" y="${sy(pm * 109) - 10}" font-size="11" font-weight="800" fill="var(--p1)">PM x MPL_M</text>
          <line x1="${sx(0)}" y1="${sy(pf * 10)}" x2="${sx(100)}" y2="${sy(pf * 120)}" stroke="var(--p2)" stroke-width="2.8" />
          <text x="${sx(64)}" y="${sy(pf * 80) - 10}" font-size="11" font-weight="800" fill="var(--p2)">PF x MPL_F</text>
          <line x1="${sx(lm)}" y1="${pad.t + ph}" x2="${sx(lm)}" y2="${sy(wage)}" stroke="var(--ink-subtle)" stroke-dasharray="4 3" />
          <line x1="${pad.l}" y1="${sy(wage)}" x2="${sx(lm)}" y2="${sy(wage)}" stroke="var(--ink-subtle)" stroke-dasharray="4 3" />
          <circle cx="${sx(lm)}" cy="${sy(wage)}" r="6" fill="var(--good)" />
          <text x="${sx(lm) + 8}" y="${sy(wage) - 8}" font-size="11" font-weight="800" fill="var(--ink)">w = ${wage.toFixed(1)}, LM = ${lm.toFixed(1)}</text>
          <text x="${pad.l + pw / 2}" y="${H - 8}" text-anchor="middle" font-size="11" fill="var(--ink-muted)">製造業勞動投入 LM (向右) / 農業 LF = 100 - LM (向左)</text>
          <text x="14" y="${pad.t + ph / 2}" transform="rotate(-90 14 ${pad.t + ph / 2})" text-anchor="middle" font-size="11" fill="var(--ink-muted)">名目工資 w</text>
        `;

        el.querySelector("#sim4-kpis").innerHTML = `
          <div class="kpi-card"><span class="kpi-label">製造業雇用 \\(L_M\\)</span><span class="kpi-num">${lm.toFixed(1)}</span></div>
          <div class="kpi-card"><span class="kpi-label">製造品實質工資 \\(w/P_M\\)</span><span class="kpi-num">${wOverPm.toFixed(1)}</span></div>
          <div class="kpi-card"><span class="kpi-label">糧食實質工資 \\(w/P_F\\)</span><span class="kpi-num">${wOverPf.toFixed(1)}</span></div>
        `;
        el.querySelector("#sim4-ins").innerHTML =
          `<strong>模型解讀：</strong>當出口品 \\(P_M\\) 上升時，名目工資 \\(w\\) 上升但幅度小於 \\(P_M\\)，因此 <strong>資本家（製造業特定要素）實質所得明確大增、地主（進口競爭部門特定要素）實質所得明確下降</strong>，而移動要素「勞工」的福祉變動取決於其消費籃子權重（\\(w/P_M\\) 降、\\(w/P_F\\) 升），解釋了為何貿易保護遊說常由產業特定利益主導！`;
        applyMath(el);
      }
      el.querySelectorAll("input").forEach((i) => i.addEventListener("input", update));
      update();
    },
  };

  // Ch. 5: Heckscher-Ohlin Model (Stolper-Samuelson & Rybczynski)
  window.INTL_SIMULATORS[5] = {
    title: "赫克歇爾－歐林模型：價格、要素報酬與資源擴張雙重效應",
    subtitle: "模擬資本與勞動稟賦變化（羅布欽斯基效應）及商品相對價格變化（史托普－薩繆爾森效應）",
    render(el) {
      let kEndow = 120, pcRel = 1.0;
      el.innerHTML = `
        <div class="sim-layout">
          <div>
            <div class="sim-svg-box"><svg id="sim5-svg" viewBox="0 0 560 300"></svg></div>
            <div class="sim-kpis" id="sim5-kpis"></div>
          </div>
          <div class="sim-controls">
            ${sliderHtml("s5-k", "資本稟賦 K (勞力固定 L=100; 糧食為資本密集)", 80, 180, 5, kEndow, "")}
            ${sliderHtml("s5-p", "布料相對價格 PC/PF (布料為勞動密集)", 0.7, 1.5, 0.05, pcRel, "")}
            <div class="sim-insight" id="sim5-ins"></div>
          </div>
        </div>
      `;
      function update() {
        kEndow = parseFloat(el.querySelector("#s5-k").value);
        pcRel = parseFloat(el.querySelector("#s5-p").value);
        el.querySelector("#s5-k-val").textContent = kEndow.toFixed(0);
        el.querySelector("#s5-p-val").textContent = pcRel.toFixed(2);

        // Cloth (labor-intensive): 2L + 1K = QC; Food (capital-intensive): 1L + 2K = QF
        // Solve 2 QC + QF = 100, QC + 2 QF = K => QC = (200 - K)/3, QF = (2K - 100)/3
        const qc = Math.max(0, (200 - kEndow) / 3);
        const qf = Math.max(0, (2 * kEndow - 100) / 3);

        // Stolper-Samuelson: pc = 2w + r, pf = 1w + 2r (with pf=1): w = (2 pc - 1)/3, r = (2 - pc)/3
        const realW = Math.max(0.05, (2 * pcRel - 1) / 3);
        const realR = Math.max(0.05, (2 - pcRel) / 3);

        const W = 560, H = 300, pad = { l: 48, r: 24, t: 24, b: 40 };
        const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
        const maxBar = 95;
        const sy = (v) => pad.t + ph - (Math.min(maxBar, v) / maxBar) * ph;
        const bh = (v) => (Math.min(maxBar, v) / maxBar) * ph;

        el.querySelector("#sim5-svg").innerHTML = `
          ${svgGrid(W, H, pad, 4, 4)}
          <!-- Left: Rybczynski Outputs -->
          <rect x="85" y="${sy(qc)}" width="62" height="${bh(qc)}" fill="var(--p1)" rx="4" />
          <text x="116" y="${sy(qc) - 7}" text-anchor="middle" font-size="11.5" font-weight="800" fill="var(--p1)">${qc.toFixed(1)}</text>
          <text x="116" y="${H - 14}" text-anchor="middle" font-size="11" font-weight="700" fill="var(--ink)">布料 QC (L密集)</text>

          <rect x="170" y="${sy(qf)}" width="62" height="${bh(qf)}" fill="var(--p2)" rx="4" />
          <text x="201" y="${sy(qf) - 7}" text-anchor="middle" font-size="11.5" font-weight="800" fill="var(--p2)">${qf.toFixed(1)}</text>
          <text x="201" y="${H - 14}" text-anchor="middle" font-size="11" font-weight="700" fill="var(--ink)">糧食 QF (K密集)</text>

          <line x1="280" y1="${pad.t}" x2="280" y2="${H - pad.b}" stroke="var(--border-strong)" stroke-dasharray="4 3" />

          <!-- Right: Stolper-Samuelson Factor Prices (scaled x100) -->
          <rect x="330" y="${sy(realW * 100)}" width="62" height="${bh(realW * 100)}" fill="var(--warn)" rx="4" />
          <text x="361" y="${sy(realW * 100) - 7}" text-anchor="middle" font-size="11.5" font-weight="800" fill="var(--warn)">${realW.toFixed(2)}</text>
          <text x="361" y="${H - 14}" text-anchor="middle" font-size="11" font-weight="700" fill="var(--ink)">工資 w/PF</text>

          <rect x="415" y="${sy(realR * 100)}" width="62" height="${bh(realR * 100)}" fill="var(--p4)" rx="4" />
          <text x="446" y="${sy(realR * 100) - 7}" text-anchor="middle" font-size="11.5" font-weight="800" fill="var(--p4)">${realR.toFixed(2)}</text>
          <text x="446" y="${H - 14}" text-anchor="middle" font-size="11" font-weight="700" fill="var(--ink)">資本報酬 r/PF</text>
        `;

        el.querySelector("#sim5-kpis").innerHTML = `
          <div class="kpi-card"><span class="kpi-label">布料產量 \\(Q_C\\)</span><span class="kpi-num">${qc.toFixed(1)}</span></div>
          <div class="kpi-card"><span class="kpi-label">糧食產量 \\(Q_F\\)</span><span class="kpi-num">${qf.toFixed(1)}</span></div>
          <div class="kpi-card"><span class="kpi-label">要素相對報酬 \\(w/r\\)</span><span class="kpi-num">${(realW / realR).toFixed(2)}</span></div>
        `;
        el.querySelector("#sim5-ins").innerHTML =
          `<strong>模型解讀：</strong>(1) 羅布欽斯基定理：當資本 \\(K\\) 增加至 \\(${kEndow}\\)，資本密集財糧食 \\(Q_F\\) 產量擴張，勞動密集財布料 \\(Q_C\\) 反而萎縮；(2) 史托普－薩繆爾森效應：若布料價格 \\(P_C/P_F\\) 升至 \\(${pcRel.toFixed(2)}\\)，布料密集使用的「勞動」實質報酬 \\(w/P_F\\) 放大上升至 \\(${realW.toFixed(2)}\\)，而資本所有者實質報酬下降至 \\(${realR.toFixed(2)}\\)。`;
        applyMath(el);
      }
      el.querySelectorAll("input").forEach((i) => i.addEventListener("input", update));
      update();
    },
  };

  // Ch. 6: Standard Trade Model (Terms of Trade & Biased Growth)
  window.INTL_SIMULATORS[6] = {
    title: "標準貿易模型：經濟成長偏向與貿易條件（TOT）變動",
    subtitle: "切換出口偏向成長與進口偏向成長，觀察世界相對供給曲線 RS 移動如何改善或惡化本國貿易條件",
    render(el) {
      let growthBias = 20, biasType = "export";
      el.innerHTML = `
        <div class="sim-presets">
          <button class="preset-btn active" data-bt="export">出口偏向成長 (RS 右移，本國 TOT 惡化)</button>
          <button class="preset-btn" data-bt="import">進口偏向成長 (RS 左移，本國 TOT 改善)</button>
        </div>
        <div class="sim-layout">
          <div>
            <div class="sim-svg-box"><svg id="sim6-svg" viewBox="0 0 560 300"></svg></div>
            <div class="sim-kpis" id="sim6-kpis"></div>
          </div>
          <div class="sim-controls">
            ${sliderHtml("s6-gb", "成長衝擊幅度", 0, 40, 2, growthBias, "%")}
            <div class="sim-insight" id="sim6-ins"></div>
          </div>
        </div>
      `;
      el.querySelectorAll("[data-bt]").forEach((b) => {
        b.addEventListener("click", () => {
          biasType = b.getAttribute("data-bt");
          el.querySelectorAll("[data-bt]").forEach((x) => x.classList.toggle("active", x === b));
          update();
        });
      });

      function update() {
        growthBias = parseFloat(el.querySelector("#s6-gb").value);
        el.querySelector("#s6-gb-val").textContent = growthBias.toFixed(0) + "%";

        const shift = biasType === "export" ? growthBias * 0.012 : -growthBias * 0.012;
        // RS0: P = 0.4 + 0.8 * Q; RS1: P = 0.4 + 0.8 * (Q - shift); RD: P = 2.2 - 0.9 * Q
        const q0 = (2.2 - 0.4) / 1.7;
        const p0 = 0.4 + 0.8 * q0;
        const q1 = (2.2 - 0.4 + 0.8 * shift) / 1.7;
        const p1 = 2.2 - 0.9 * q1;
        const totPct = ((p1 - p0) / p0) * 100;

        const W = 560, H = 300, pad = { l: 50, r: 24, t: 24, b: 38 };
        const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
        const sx = (q) => pad.l + (q / 2.2) * pw;
        const sy = (p) => pad.t + ph - (p / 2.4) * ph;

        el.querySelector("#sim6-svg").innerHTML = `
          ${svgGrid(W, H, pad, 5, 5)}
          <line x1="${sx(0.1)}" y1="${sy(0.4 + 0.8 * 0.1)}" x2="${sx(2.0)}" y2="${sy(0.4 + 0.8 * 2.0)}" stroke="var(--ink-subtle)" stroke-width="2" stroke-dasharray="5 3" />
          <text x="${sx(1.9)}" y="${sy(0.4 + 0.8 * 1.9) - 8}" font-size="11" fill="var(--ink-muted)">RS1</text>
          <line x1="${sx(Math.max(0.05, 0.1 + shift))}" y1="${sy(0.4 + 0.8 * 0.1)}" x2="${sx(Math.min(2.15, 2.0 + shift))}" y2="${sy(0.4 + 0.8 * 2.0)}" stroke="var(--p1)" stroke-width="3" />
          <text x="${sx(Math.min(2.05, 1.9 + shift))}" y="${sy(0.4 + 0.8 * 1.9) + 14}" font-size="11.5" font-weight="800" fill="var(--p1)">RS2</text>
          <line x1="${sx(0.2)}" y1="${sy(2.2 - 0.9 * 0.2)}" x2="${sx(2.1)}" y2="${sy(2.2 - 0.9 * 2.1)}" stroke="var(--bad)" stroke-width="2.6" />
          <text x="${sx(1.95)}" y="${sy(2.2 - 0.9 * 1.95) - 8}" font-size="11.5" font-weight="800" fill="var(--bad)">RD</text>
          <circle cx="${sx(q0)}" cy="${sy(p0)}" r="5" fill="var(--ink-subtle)" />
          <circle cx="${sx(q1)}" cy="${sy(p1)}" r="6" fill="var(--good)" />
          <text x="${sx(q1) + 8}" y="${sy(p1) - 8}" font-size="11" font-weight="800" fill="var(--ink)">新 TOT = ${p1.toFixed(2)}</text>
          <text x="${pad.l + pw / 2}" y="${H - 8}" text-anchor="middle" font-size="11" fill="var(--ink-muted)">世界出口財相對數量 (QC+QC*)/(QF+QF*)</text>
          <text x="14" y="${pad.t + ph / 2}" transform="rotate(-90 14 ${pad.t + ph / 2})" text-anchor="middle" font-size="11" fill="var(--ink-muted)">本國貿易條件 PC/PF</text>
        `;

        el.querySelector("#sim6-kpis").innerHTML = `
          <div class="kpi-card"><span class="kpi-label">原貿易條件 \\(P_C/P_F\\)</span><span class="kpi-num">${p0.toFixed(2)}</span></div>
          <div class="kpi-card"><span class="kpi-label">新貿易條件 \\((P_C/P_F)'\\)</span><span class="kpi-num">${p1.toFixed(2)}</span></div>
          <div class="kpi-card"><span class="kpi-label">TOT 變動方向</span><span class="kpi-num" style="color:${totPct >= 0 ? "var(--good)" : "var(--bad)"}">${totPct >= 0 ? "+" : ""}${totPct.toFixed(1)}%</span></div>
        `;
        el.querySelector("#sim6-ins").innerHTML =
          biasType === "export"
            ? `<strong>模型解讀：</strong>本國發生出口偏向成長使世界出口品供給 \\(RS\\) 右移，壓低自身出口相對價格 \\(P_C/P_F\\)（本國貿易條件惡化 <strong>${totPct.toFixed(1)}%</strong>），並將部分成長果實外溢給貿易夥伴；極端情況下若 TOT 惡化過劇，可能出現「悲慘成長（Immiserizing Growth）」。`
            : `<strong>模型解讀：</strong>本國進口偏向成長（或外國出口偏向成長）使 \\(RS\\) 左移，推升本國出口相對價格（TOT 改善 <strong>+${totPct.toFixed(1)}%</strong>），兼享國內產能擴張與貿易條件紅利。`;
        applyMath(el);
      }
      el.querySelectorAll("input").forEach((i) => i.addEventListener("input", update));
      update();
    },
  };

  // Ch. 7: External Economies of Scale & Lock-in
  window.INTL_SIMULATORS[7] = {
    title: "外部規模經濟：產業規模擴大、成本下降與歷史路徑鎖定",
    subtitle: "比較低成本後進國與享有先發規模優勢的既有中心，為何有時會出現「歷史鎖定」或貿易後兩國皆受惠",
    render(el) {
      let worldDemand = 60, lateAdv = 15;
      el.innerHTML = `
        <div class="sim-layout">
          <div>
            <div class="sim-svg-box"><svg id="sim7-svg" viewBox="0 0 560 300"></svg></div>
            <div class="sim-kpis" id="sim7-kpis"></div>
          </div>
          <div class="sim-controls">
            ${sliderHtml("s7-wd", "世界產業需求規模", 30, 95, 5, worldDemand, "")}
            ${sliderHtml("s7-la", "後進國固定要素成本優勢 (%)", 0, 30, 3, lateAdv, "%")}
            <div class="sim-insight" id="sim7-ins"></div>
          </div>
        </div>
      `;
      function update() {
        worldDemand = parseFloat(el.querySelector("#s7-wd").value);
        lateAdv = parseFloat(el.querySelector("#s7-la").value);
        el.querySelector("#s7-wd-val").textContent = worldDemand.toFixed(0);
        el.querySelector("#s7-la-val").textContent = lateAdv.toFixed(0) + "%";

        // AC_incumbent(Q) = 85 - 0.55 Q; AC_late(Q) = (85 - lateAdv) - 0.55 Q
        // Lock-in test: incumbent current price at worldDemand vs latecomer initial unit cost at Q=0 (C0 = 85 - lateAdv)
        const acIncAtQ = Math.max(25, 85 - 0.55 * worldDemand);
        const acLate0 = 85 - lateAdv;
        const acLateAtQ = Math.max(20, acLate0 - 0.55 * worldDemand);
        const lockedIn = acIncAtQ < acLate0;

        const W = 560, H = 300, pad = { l: 50, r: 24, t: 24, b: 38 };
        const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
        const sx = (q) => pad.l + (q / 100) * pw;
        const sy = (c) => pad.t + ph - ((c - 15) / 80) * ph;

        el.querySelector("#sim7-svg").innerHTML = `
          ${svgGrid(W, H, pad, 5, 4)}
          <line x1="${sx(0)}" y1="${sy(85)}" x2="${sx(100)}" y2="${sy(30)}" stroke="var(--p1)" stroke-width="2.6" />
          <text x="${sx(18)}" y="${sy(75) - 10}" font-size="11" font-weight="700" fill="var(--p1)">既有中心 AC1</text>
          <line x1="${sx(0)}" y1="${sy(acLate0)}" x2="${sx(100)}" y2="${sy(Math.max(20, acLate0 - 55))}" stroke="var(--p2)" stroke-width="2.6" />
          <text x="${sx(48)}" y="${sy(Math.max(22, acLate0 - 26)) + 16}" font-size="11" font-weight="700" fill="var(--p2)">後進潛力國 AC2</text>
          <line x1="${pad.l}" y1="${sy(acIncAtQ)}" x2="${sx(worldDemand)}" y2="${sy(acIncAtQ)}" stroke="var(--warn)" stroke-dasharray="4 3" stroke-width="1.8" />
          <circle cx="${sx(worldDemand)}" cy="${sy(acIncAtQ)}" r="6" fill="var(--p1)" />
          <circle cx="${sx(0)}" cy="${sy(acLate0)}" r="5.5" fill="var(--p2)" />
          <text x="${sx(worldDemand) + 6}" y="${sy(acIncAtQ) - 8}" font-size="10.5" font-weight="800" fill="var(--p1)">現價 P1 = ${acIncAtQ.toFixed(1)}</text>
          <text x="${sx(2)}" y="${sy(acLate0) + 14}" font-size="10.5" font-weight="800" fill="var(--p2)">起點 C0 = ${acLate0.toFixed(1)}</text>
          <text x="${pad.l + pw / 2}" y="${H - 8}" text-anchor="middle" font-size="11" fill="var(--ink-muted)">產業總產量 Q (外部規模經濟)</text>
          <text x="14" y="${pad.t + ph / 2}" transform="rotate(-90 14 ${pad.t + ph / 2})" text-anchor="middle" font-size="11" fill="var(--ink-muted)">平均成本 AC / 價格 P</text>
        `;

        el.querySelector("#sim7-kpis").innerHTML = `
          <div class="kpi-card"><span class="kpi-label">既有中心現行成本 \\(P_1\\)</span><span class="kpi-num">${acIncAtQ.toFixed(1)}</span></div>
          <div class="kpi-card"><span class="kpi-label">後進國初始成本 \\(C_0\\)</span><span class="kpi-num">${acLate0.toFixed(1)}</span></div>
          <div class="kpi-card"><span class="kpi-label">後進國滿載潛在成本</span><span class="kpi-num">${acLateAtQ.toFixed(1)}</span></div>
          <div class="kpi-card"><span class="kpi-label">市場競爭結果</span><span class="kpi-num" style="color:${lockedIn ? "var(--warn)" : "var(--good)"}">${lockedIn ? "歷史路徑鎖定" : "後進國成功接棒"}</span></div>
        `;
        el.querySelector("#sim7-ins").innerHTML =
          lockedIn
            ? `<strong>模型解讀：</strong>雖然後進國在相同產量下擁有更低的潛在成本（\\(${acLateAtQ.toFixed(1)} < ${acIncAtQ.toFixed(1)}\\)），但由於既有中心憑藉先發產業聚落優勢已將現價壓低至 \\(${acIncAtQ.toFixed(1)}\\)，低於後進國最初產量為零時的入門成本 \\(${acLate0.toFixed(1)}\\)，導致自由貿易下出現「歷史鎖定」——甚至可能使整體貿易福利低於各自閉關自守的理論特例。`
            : `<strong>模型解讀：</strong>當後進國要素成本優勢夠大（或既有中心市場規模較小）使得入門成本 \\(${acLate0.toFixed(1)} \\le ${acIncAtQ.toFixed(1)}\\)，新聚落就能成功取代舊中心並進一步壓低世界價格！`;
        applyMath(el);
      }
      el.querySelectorAll("input").forEach((i) => i.addEventListener("input", update));
      update();
    },
  };

  // Ch. 8: Monopolistic Competition CC-PP Market Integration
  window.INTL_SIMULATORS[8] = {
    title: "獨占性競爭貿易模型：CC–PP 均衡與市場整合效應",
    subtitle: "擴大整合市場總銷售量 S，觀察產業內廠商數目 n 如何上升、產品價格 P 如何下降，消費者雙重獲利",
    render(el) {
      let S = 900, F = 100;
      el.innerHTML = `
        <div class="sim-layout">
          <div>
            <div class="sim-svg-box"><svg id="sim8-svg" viewBox="0 0 560 300"></svg></div>
            <div class="sim-kpis" id="sim8-kpis"></div>
          </div>
          <div class="sim-controls">
            ${sliderHtml("s8-S", "整合後市場規模 S (貿易開放擴張)", 400, 2400, 100, S, "")}
            ${sliderHtml("s8-F", "單一廠商固定成本 F", 50, 200, 10, F, "")}
            <div class="sim-insight" id="sim8-ins"></div>
          </div>
        </div>
      `;
      function update() {
        S = parseFloat(el.querySelector("#s8-S").value);
        F = parseFloat(el.querySelector("#s8-F").value);
        el.querySelector("#s8-S-val").textContent = S.toFixed(0);
        el.querySelector("#s8-F-val").textContent = F.toFixed(0);

        // Model: CC: AC = c + n * F / S; PP: P = c + 1 / (b * n)
        const c = 20, b = 0.025;
        // Equilibrium: n* F / S = 1 / (b n) => n* = sqrt(S / (b F))
        const nEq = Math.sqrt(S / (b * F));
        const pEq = c + 1 / (b * nEq);

        const W = 560, H = 300, pad = { l: 50, r: 24, t: 24, b: 38 };
        const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
        const maxN = 35, maxP = 45;
        const sx = (n) => pad.l + (n / maxN) * pw;
        const sy = (p) => pad.t + ph - ((p - 15) / (maxP - 15)) * ph;

        const ccPts = [], ppPts = [];
        for (let n = 2; n <= 34; n += 1) {
          const ac = c + (n * F) / S;
          const p = c + 1 / (b * n);
          if (ac <= maxP) ccPts.push(`${sx(n).toFixed(1)},${sy(ac).toFixed(1)}`);
          if (p <= maxP) ppPts.push(`${sx(n).toFixed(1)},${sy(p).toFixed(1)}`);
        }

        el.querySelector("#sim8-svg").innerHTML = `
          ${svgGrid(W, H, pad, 5, 4)}
          <polyline fill="none" stroke="var(--p1)" stroke-width="2.8" points="${ccPts.join(" ")}" />
          <text x="${sx(22)}" y="${sy(Math.min(maxP - 2, c + (22 * F) / S)) - 8}" font-size="11.5" font-weight="800" fill="var(--p1)">CC (AC = c + nF/S)</text>
          <polyline fill="none" stroke="var(--p2)" stroke-width="2.8" points="${ppPts.join(" ")}" />
          <text x="${sx(22)}" y="${sy(c + 1 / (b * 22)) + 15}" font-size="11.5" font-weight="800" fill="var(--p2)">PP (P = c + 1/(bn))</text>
          <circle cx="${sx(nEq)}" cy="${sy(pEq)}" r="6" fill="var(--good)" />
          <text x="${sx(nEq) + 8}" y="${sy(pEq) - 8}" font-size="11" font-weight="800" fill="var(--ink)">n* = ${nEq.toFixed(1)}, P* = ${pEq.toFixed(1)}</text>
          <text x="${pad.l + pw / 2}" y="${H - 8}" text-anchor="middle" font-size="11" fill="var(--ink-muted)">廠商／差異化產品數目 n</text>
          <text x="14" y="${pad.t + ph / 2}" transform="rotate(-90 14 ${pad.t + ph / 2})" text-anchor="middle" font-size="11" fill="var(--ink-muted)">價格 P 與平均成本 AC</text>
        `;

        el.querySelector("#sim8-kpis").innerHTML = `
          <div class="kpi-card"><span class="kpi-label">均衡產品多樣性 \\(n^*\\)</span><span class="kpi-num">${nEq.toFixed(1)} 家</span></div>
          <div class="kpi-card"><span class="kpi-label">均衡產品價格 \\(P^*\\)</span><span class="kpi-num">${pEq.toFixed(2)}</span></div>
          <div class="kpi-card"><span class="kpi-label">價格加成 \\(P^* - c\\)</span><span class="kpi-num">${(pEq - c).toFixed(2)}</span></div>
        `;
        el.querySelector("#sim8-ins").innerHTML =
          `<strong>模型解讀：</strong>當兩國透過貿易整合成規模 \\(S = ${S}\\) 的單一市場，\\(CC\\) 曲線順時針下移，均衡產品種類增至 \\(n^* = ${nEq.toFixed(1)}\\) 種，同時更激烈的競爭壓低加成使價格降至 \\(P^* = ${pEq.toFixed(2)}\\)！此外，在梅里茲異質廠商模型中，貿易更將淘汰低生產力廠商、讓高生產力廠商擴張出口。`;
        applyMath(el);
      }
      el.querySelectorAll("input").forEach((i) => i.addEventListener("input", update));
      update();
    },
  };
})();
