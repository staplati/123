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

  // Ch. 9: Tariff & Quota Welfare Calculator (Small vs Large Country)
  window.INTL_SIMULATORS[9] = {
    title: "關稅與進口配額局部均衡福利拆解器",
    subtitle: "比較「小國」與「大國」課徵從量關稅時的消費者剩餘、生產者剩餘、關稅收入與貿易條件效應",
    render(el) {
      let tariff = 15, passThrough = 1.0, elMode = "tariff";
      el.innerHTML = `
        <div class="sim-presets">
          <button class="preset-btn active" data-m="tariff">進口關稅（政府徵收）</button>
          <button class="preset-btn" data-m="quota">進口配額（配額租歸外國或民間）</button>
        </div>
        <div class="sim-layout">
          <div>
            <div class="sim-svg-box"><svg id="sim9-svg" viewBox="0 0 560 320"></svg></div>
            <div class="sim-kpis" id="sim9-kpis"></div>
          </div>
          <div class="sim-controls">
            ${sliderHtml("s9-t", "從量關稅 t (美元/單位)", 0, 35, 1, tariff, " 美元")}
            ${sliderHtml("s9-pt", "大國轉嫁比例 (1.0=小國完全轉嫁, 0.6=大國壓低外國出口價)", 0.5, 1.0, 0.05, passThrough, "")}
            <div class="sim-insight" id="sim9-ins"></div>
          </div>
        </div>
      `;
      el.querySelectorAll("[data-m]").forEach((b) => {
        b.addEventListener("click", () => {
          elMode = b.getAttribute("data-m");
          el.querySelectorAll("[data-m]").forEach((x) => x.classList.toggle("active", x === b));
          update();
        });
      });

      function update() {
        tariff = parseFloat(el.querySelector("#s9-t").value);
        passThrough = parseFloat(el.querySelector("#s9-pt").value);
        el.querySelector("#s9-t-val").textContent = tariff.toFixed(0) + " 美元";
        el.querySelector("#s9-pt-val").textContent = passThrough.toFixed(2);

        // Linear supply S(P) = P - 10, demand D(P) = 130 - P; PW = 40
        // Autarky P = 70, Q = 60. Free trade: PW=40 -> S=30, D=90, M=60.
        const pw0 = 40;
        const pt = Math.min(68, pw0 + tariff * passThrough);
        const pStar = pt - tariff; // foreign export price
        const s0 = pw0 - 10, d0 = 130 - pw0;
        const st = pt - 10, dt = 130 - pt;
        const m0 = d0 - s0;
        const mt = Math.max(0, dt - st);

        const dCS = -0.5 * (d0 + dt) * (pt - pw0);
        const dPS = 0.5 * (s0 + st) * (pt - pw0);
        const govRev = elMode === "tariff" ? mt * tariff : 0;
        const quotaRent = elMode === "quota" ? mt * tariff : 0;
        const dProd = 0.5 * (st - s0) * (pt - pw0);
        const dCons = 0.5 * (d0 - dt) * (pt - pw0);
        const totGain = elMode === "tariff" ? mt * (pw0 - pStar) : 0;
        const netWelfare = dCS + dPS + govRev;

        const W = 560, H = 320, pad = { l: 48, r: 22, t: 22, b: 38 };
        const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
        const sx = (q) => pad.l + (q / 120) * pw;
        const sy = (p) => pad.t + ph - ((p - 10) / 110) * ph;

        const xS0 = sx(s0), xSt = sx(st), xDt = sx(dt), xD0 = sx(d0);
        const yW0 = sy(pw0), yPt = sy(pt), yPs = sy(pStar);

        el.querySelector("#sim9-svg").innerHTML = `
          ${svgGrid(W, H, pad, 6, 5)}
          <!-- Producer surplus gain (a) -->
          <polygon points="${sx(0)},${yPt} ${xSt},${yPt} ${xS0},${yW0} ${sx(0)},${yW0}" fill="var(--good)" fill-opacity="0.22" />
          <!-- Deadweight loss triangles (b + d) -->
          <polygon points="${xS0},${yW0} ${xSt},${yW0} ${xSt},${yPt}" fill="var(--bad)" fill-opacity="0.32" />
          <polygon points="${xDt},${yPt} ${xDt},${yW0} ${xD0},${yW0}" fill="var(--bad)" fill-opacity="0.32" />
          <!-- Tariff revenue / Quota rent (c + e) -->
          <rect x="${xSt}" y="${yPt}" width="${Math.max(0, xDt - xSt)}" height="${Math.max(0, yPs - yPt)}"
            fill="${elMode === "tariff" ? "var(--p2)" : "var(--warn)"}" fill-opacity="0.26" />
          <!-- Demand & Supply -->
          <line x1="${sx(0)}" y1="${sy(10)}" x2="${sx(110)}" y2="${sy(120)}" stroke="var(--p1)" stroke-width="2.5" />
          <line x1="${sx(10)}" y1="${sy(120)}" x2="${sx(115)}" y2="${sy(15)}" stroke="var(--p3)" stroke-width="2.5" />
          <text x="${sx(106)}" y="${sy(116)}" font-size="11.5" font-weight="700" fill="var(--p1)">S (本國供給)</text>
          <text x="${sx(98)}" y="${sy(36)}" font-size="11.5" font-weight="700" fill="var(--p3)">D (本國需求)</text>
          <!-- Price lines -->
          <line x1="${pad.l}" y1="${yW0}" x2="${W - pad.r}" y2="${yW0}" stroke="var(--ink-subtle)" stroke-width="1.5" stroke-dasharray="5 3" />
          <text x="${pad.l + 4}" y="${yW0 - 4}" font-size="10.5" fill="var(--ink-muted)">PW = ${pw0}</text>
          <line x1="${pad.l}" y1="${yPt}" x2="${W - pad.r}" y2="${yPt}" stroke="var(--bad)" stroke-width="2" />
          <text x="${pad.l + 4}" y="${yPt - 5}" font-size="10.5" font-weight="700" fill="var(--bad)">PT = ${pt.toFixed(1)}</text>
          ${passThrough < 0.99 ? `
            <line x1="${pad.l}" y1="${yPs}" x2="${xDt}" y2="${yPs}" stroke="var(--good)" stroke-width="1.8" stroke-dasharray="4 3" />
            <text x="${pad.l + 4}" y="${yPs + 12}" font-size="10.5" font-weight="700" fill="var(--good)">P* = ${pStar.toFixed(1)}</text>
          ` : ""}
          <text x="${pad.l + pw / 2}" y="${H - 8}" text-anchor="middle" font-size="11" fill="var(--ink-muted)">數量 Q（進口量 M = ${mt.toFixed(0)}）</text>
          <text x="14" y="${pad.t + ph / 2}" transform="rotate(-90 14 ${pad.t + ph / 2})" text-anchor="middle" font-size="11" fill="var(--ink-muted)">價格 P</text>
        `;

        el.querySelector("#sim9-kpis").innerHTML = `
          <div class="kpi-card"><span class="kpi-label">消費者剩餘變動 \\(\\Delta CS\\)</span><span class="kpi-num" style="color:var(--bad)">${dCS.toFixed(0)}</span></div>
          <div class="kpi-card"><span class="kpi-label">生產者剩餘變動 \\(\\Delta PS\\)</span><span class="kpi-num" style="color:var(--good)">+${dPS.toFixed(0)}</span></div>
          <div class="kpi-card"><span class="kpi-label">${elMode === "tariff" ? "政府關稅收入" : "配額租 (外流)"}</span><span class="kpi-num">${(elMode === "tariff" ? govRev : quotaRent).toFixed(0)}</span></div>
          <div class="kpi-card"><span class="kpi-label">本國淨福利變動</span><span class="kpi-num" style="color:${netWelfare >= 0 ? "var(--good)" : "var(--bad)"}">${netWelfare >= 0 ? "+" : ""}${netWelfare.toFixed(0)}</span></div>
        `;
        el.querySelector("#sim9-ins").innerHTML =
          `<strong>模型解讀：</strong>課徵關稅 \\(t = ${tariff}\\) 使國內價格升至 \\(P_T = ${pt.toFixed(1)}\\)，進口量由 ${m0.toFixed(0)} 縮減為 ${mt.toFixed(0)}。` +
          `生產扭曲與消費扭曲死重損失合計 \\(-(b+d) = -${(dProd + dCons).toFixed(0)}\\)；` +
          (elMode === "tariff"
            ? `大國壓低出口國價格帶來貿易條件利得 \\(e = ${totGain.toFixed(0)}\\)，與死重損失相抵後，淨福利變動為 <strong>${netWelfare.toFixed(0)}</strong>。`
            : `在進口配額且許可證歸外國出口商（如 VER）時，政府無關稅收入，面積 \\(c+e = ${quotaRent.toFixed(0)}\\) 變成流向外國的配額租，本國淨福利損失擴大為 <strong>${netWelfare.toFixed(0)}</strong>。`);
        applyMath(el);
      }
      el.querySelectorAll("input").forEach((i) => i.addEventListener("input", update));
      update();
    },
  };

  // Ch. 10: Trade War Prisoners' Dilemma & Optimal Tariff
  window.INTL_SIMULATORS[10] = {
    title: "貿易政策政治經濟學：最適關稅與貿易戰囚徒困境",
    subtitle: "調整大國市場影響力與報復機率，觀察單邊最適關稅何時演變為雙輸的貿易戰",
    render(el) {
      let mktPower = 20, retal = 1;
      el.innerHTML = `
        <div class="sim-layout">
          <div>
            <div class="sim-svg-box"><svg id="sim10-svg" viewBox="0 0 560 300"></svg></div>
            <div class="sim-kpis" id="sim10-kpis"></div>
          </div>
          <div class="sim-controls">
            ${sliderHtml("s10-mp", "大國壓低世界價格能力 (貿易條件係數)", 0, 40, 2, mktPower, "")}
            ${sliderHtml("s10-rt", "外國是否採取關稅報復 (0=不報復, 1=對等報復)", 0, 1, 1, retal, "")}
            <div class="sim-insight" id="sim10-ins"></div>
          </div>
        </div>
      `;
      function update() {
        mktPower = parseFloat(el.querySelector("#s10-mp").value);
        retal = parseInt(el.querySelector("#s10-rt").value, 10);
        el.querySelector("#s10-mp-val").textContent = mktPower.toFixed(0);
        el.querySelector("#s10-rt-val").textContent = retal ? "對等報復 (貿易戰)" : "單邊忍讓";

        // Welfare as function of tariff rate tau in [0..50]%
        // W(tau) = mktPower * tau * 0.6 - 0.025 * tau^2 * 15
        const W = 560, H = 300, pad = { l: 50, r: 22, t: 24, b: 38 };
        const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
        const pts = [];
        let maxW = 10, minW = -25;
        const vals = [];
        const optT = Math.min(50, Math.max(0, (mktPower * 0.6) / 0.75));
        for (let t = 0; t <= 50; t += 2) {
          const w = mktPower * 0.6 * t - 0.375 * t * t - (retal ? 0.45 * mktPower * t * 0.8 + 0.1 * t * t : 0);
          vals.push({ t, w });
          if (w > maxW) maxW = w;
          if (w < minW) minW = w;
        }
        maxW = Math.max(maxW + 10, 40);
        minW = Math.min(minW - 10, -40);
        const sx = (t) => pad.l + (t / 50) * pw;
        const sy = (w) => pad.t + ph - ((w - minW) / (maxW - minW)) * ph;
        vals.forEach((v) => pts.push(`${sx(v.t).toFixed(1)},${sy(v.w).toFixed(1)}`));

        const yZero = sy(0);
        const wAtOpt = mktPower * 0.6 * optT - 0.375 * optT * optT - (retal ? 0.45 * mktPower * optT * 0.8 + 0.1 * optT * optT : 0);

        el.querySelector("#sim10-svg").innerHTML = `
          ${svgGrid(W, H, pad, 5, 4)}
          <line x1="${pad.l}" y1="${yZero}" x2="${W - pad.r}" y2="${yZero}" stroke="var(--ink-subtle)" stroke-width="1.3" stroke-dasharray="4 3" />
          <text x="${pad.l + 6}" y="${yZero - 5}" font-size="10.5" fill="var(--ink-muted)">自由貿易基準線 (0)</text>
          <polyline fill="none" stroke="var(--p2)" stroke-width="3" points="${pts.join(" ")}" />
          <circle cx="${sx(optT)}" cy="${sy(wAtOpt)}" r="6" fill="${wAtOpt >= 0 ? "var(--good)" : "var(--bad)"}" />
          <text x="${sx(optT) + 8}" y="${sy(wAtOpt) - 8}" font-size="11" font-weight="700" fill="var(--ink)">單邊誘因關稅 t* = ${optT.toFixed(1)}%</text>
          <text x="${pad.l + pw / 2}" y="${H - 8}" text-anchor="middle" font-size="11" fill="var(--ink-muted)">關稅稅率 t (%)</text>
          <text x="14" y="${pad.t + ph / 2}" transform="rotate(-90 14 ${pad.t + ph / 2})" text-anchor="middle" font-size="11" fill="var(--ink-muted)">國家福利變動 W</text>
        `;

        el.querySelector("#sim10-kpis").innerHTML = `
          <div class="kpi-card"><span class="kpi-label">單邊最適關稅 \\(t^*\\)</span><span class="kpi-num">${optT.toFixed(1)}%</span></div>
          <div class="kpi-card"><span class="kpi-label">該點淨福利結果</span><span class="kpi-num" style="color:${wAtOpt >= 0 ? "var(--good)" : "var(--bad)"}">${wAtOpt >= 0 ? "+" : ""}${wAtOpt.toFixed(1)}</span></div>
          <div class="kpi-card"><span class="kpi-label">賽局均衡性質</span><span class="kpi-num">${retal ? "囚徒困境雙輸" : mktPower > 0 ? "單邊掠奪" : "自由貿易最優"}</span></div>
        `;
        el.querySelector("#sim10-ins").innerHTML =
          mktPower === 0
            ? `<strong>模型解讀：</strong>當市場影響力為 0（小國假設），任何正關稅 \\(t > 0\\) 都不會改善貿易條件，單邊最適關稅就是 \\(t^* = 0\\%\\)（自由貿易）。`
            : retal === 0
            ? `<strong>模型解讀：</strong>若他國不報復，大國利用貿易條件優勢可設定 \\(t^* = ${optT.toFixed(1)}\\%\\) 獲取正福利 \\(+${wAtOpt.toFixed(1)}\\)，但這是以鄰為壑。`
            : `<strong>模型解讀：</strong>雙方同時追逐單邊最適關稅 \\(t^* = ${optT.toFixed(1)}\\%\\) 並互相報復，貿易條件利得互相抵銷卻雙雙承擔死重損失，福利跌為 <strong>${wAtOpt.toFixed(1)}</strong>，凸顯 WTO 多邊減稅承諾的必要性。`;
        applyMath(el);
      }
      el.querySelectorAll("input").forEach((i) => i.addEventListener("input", update));
      update();
    },
  };

  // Ch. 11: Infant Industry Learning Curve
  window.INTL_SIMULATORS[11] = {
    title: "開發中國家幼稚工業保護與動態學習曲線模擬器",
    subtitle: "檢驗暫時性關稅能否協助新興產業累積經驗並跨過國際競爭門檻（Bastable 檢驗）",
    render(el) {
      let learnRate = 0.08, worldCost = 52, protYears = 8;
      el.innerHTML = `
        <div class="sim-layout">
          <div>
            <div class="sim-svg-box"><svg id="sim11-svg" viewBox="0 0 560 300"></svg></div>
            <div class="sim-kpis" id="sim11-kpis"></div>
          </div>
          <div class="sim-controls">
            ${sliderHtml("s11-lr", "學習曲線降本速率", 0.02, 0.14, 0.01, learnRate, "")}
            ${sliderHtml("s11-wc", "已開發國家單位成本 (世界價格)", 40, 75, 2, worldCost, " 美元")}
            ${sliderHtml("s11-py", "關稅保護年限", 2, 15, 1, protYears, " 年")}
            <div class="sim-insight" id="sim11-ins"></div>
          </div>
        </div>
      `;
      function update() {
        learnRate = parseFloat(el.querySelector("#s11-lr").value);
        worldCost = parseFloat(el.querySelector("#s11-wc").value);
        protYears = parseInt(el.querySelector("#s11-py").value, 10);
        el.querySelector("#s11-lr-val").textContent = (learnRate * 100).toFixed(0) + "%";
        el.querySelector("#s11-wc-val").textContent = worldCost.toFixed(0) + " 美元";
        el.querySelector("#s11-py-val").textContent = protYears + " 年";

        const W = 560, H = 300, pad = { l: 48, r: 22, t: 24, b: 38 };
        const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
        const T = 20;
        const c0 = 95, cFloor = 30;
        const pts = [];
        let crossYear = null;
        let earlyLoss = 0, lateGain = 0;
        for (let t = 0; t <= T; t++) {
          const c = cFloor + (c0 - cFloor) * Math.exp(-learnRate * t);
          if (crossYear === null && c <= worldCost) crossYear = t;
          if (t <= protYears && c > worldCost) earlyLoss += c - worldCost;
          if (t > protYears && c < worldCost) lateGain += worldCost - c;
          pts.push({ t, c });
        }

        const sx = (t) => pad.l + (t / T) * pw;
        const sy = (c) => pad.t + ph - ((c - 20) / 85) * ph;
        const pathPts = pts.map((p) => `${sx(p.t).toFixed(1)},${sy(p.c).toFixed(1)}`).join(" ");
        const bastablePass = crossYear !== null && lateGain > earlyLoss;

        el.querySelector("#sim11-svg").innerHTML = `
          ${svgGrid(W, H, pad, 5, 4)}
          <rect x="${pad.l}" y="${pad.t}" width="${sx(protYears) - pad.l}" height="${ph}" fill="var(--warn)" fill-opacity="0.12" />
          <text x="${pad.l + 6}" y="${pad.t + 16}" font-size="10.5" font-weight="700" fill="var(--warn)">關稅保護期 (0-${protYears}年)</text>
          <line x1="${pad.l}" y1="${sy(worldCost)}" x2="${W - pad.r}" y2="${sy(worldCost)}" stroke="var(--p1)" stroke-width="2.2" stroke-dasharray="6 4" />
          <text x="${W - pad.r - 120}" y="${sy(worldCost) - 6}" font-size="11" font-weight="700" fill="var(--p1)">世界既有成本 = ${worldCost}</text>
          <polyline fill="none" stroke="var(--p2)" stroke-width="3" points="${pathPts}" />
          <text x="${sx(10)}" y="${sy(pts[10].c) - 10}" font-size="11" font-weight="700" fill="var(--p2)">本國學習後成本曲線</text>
          <text x="${pad.l + pw / 2}" y="${H - 8}" text-anchor="middle" font-size="11" fill="var(--ink-muted)">時間 (年)</text>
          <text x="14" y="${pad.t + ph / 2}" transform="rotate(-90 14 ${pad.t + ph / 2})" text-anchor="middle" font-size="11" fill="var(--ink-muted)">單位生產成本 (美元)</text>
        `;

        el.querySelector("#sim11-kpis").innerHTML = `
          <div class="kpi-card"><span class="kpi-label">追平世界成本年數</span><span class="kpi-num">${crossYear !== null ? crossYear + " 年" : "未追平"}</span></div>
          <div class="kpi-card"><span class="kpi-label">前期保護成本累積</span><span class="kpi-num" style="color:var(--bad)">${earlyLoss.toFixed(0)}</span></div>
          <div class="kpi-card"><span class="kpi-label">後期比較利益淨收益</span><span class="kpi-num" style="color:var(--good)">${lateGain.toFixed(0)}</span></div>
          <div class="kpi-card"><span class="kpi-label">Bastable 檢驗</span><span class="kpi-num" style="color:${bastablePass ? "var(--good)" : "var(--bad)"}">${bastablePass ? "通過" : "未通過"}</span></div>
        `;
        el.querySelector("#sim11-ins").innerHTML =
          `<strong>模型解讀：</strong>即使未來成本最終低於外國（Mill 檢驗），幼稚工業保護仍須通過 Bastable 檢驗：後期收益 \\(${lateGain.toFixed(0)}\\) 必須大於前期消費者負擔的保護代價 \\(${earlyLoss.toFixed(0)}\\)。此外，若缺乏資本市場失靈或外溢效應，單純貿易保護往往不如直接補貼研發或生產有效率。`;
        applyMath(el);
      }
      el.querySelectorAll("input").forEach((i) => i.addEventListener("input", update));
      update();
    },
  };

  // Ch. 12: Strategic Trade Policy (Brander-Spencer Duopoly Subsidy Game)
  window.INTL_SIMULATORS[12] = {
    title: "策略性貿易政策：雙寡頭補貼賽局（波音 vs. 空中巴士）",
    subtitle: "調整歐洲政府研發補貼金額，觀察兩大巨頭的納許均衡如何由單一寡頭翻轉",
    render(el) {
      let subsidy = 25;
      el.innerHTML = `
        <div class="sim-layout">
          <div>
            <div class="sim-svg-box"><svg id="sim12-svg" viewBox="0 0 560 290"></svg></div>
            <div class="sim-kpis" id="sim12-kpis"></div>
          </div>
          <div class="sim-controls">
            ${sliderHtml("s12-sub", "歐洲對空中巴士補貼金額 (億美元)", 0, 40, 5, subsidy, " 億美元")}
            <div class="sim-insight" id="sim12-ins"></div>
          </div>
        </div>
      `;
      function update() {
        subsidy = parseFloat(el.querySelector("#s12-sub").value);
        el.querySelector("#s12-sub-val").textContent = subsidy.toFixed(0) + " 億美元";

        // Base payoffs without subsidy (Boeing, Airbus):
        // Both Produce: (-5, -5)
        // Boeing P, Airbus NP: (100, 0)
        // Boeing NP, Airbus P: (0, 100)
        // Neither: (0, 0)
        const bPP = -5, aPP = -5 + subsidy;
        const bPN = 100, aPN = 0;
        const bNP = 0, aNP = 100 + subsidy;
        const bNN = 0, aNN = 0;

        // Find pure strategy Nash equilibria
        const ne = [];
        // (P, P): Boeing >= NP (bPP >= bNP), Airbus >= PN (aPP >= aPN)
        if (bPP >= bNP && aPP >= aPN) ne.push("PP");
        // (P, N): Boeing >= NN (bPN >= bNN), Airbus >= PP (aPN >= aPP)
        if (bPN >= bNN && aPN >= aPP) ne.push("PN");
        // (N, P): Boeing >= PP (bNP >= bPP), Airbus >= NN (aNP >= aNN)
        if (bNP >= bPP && aNP >= aNN) ne.push("NP");

        function cellBox(x, y, w, h, title, bVal, aVal, isNE) {
          return `
            <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10"
              fill="${isNE ? "var(--good-soft)" : "var(--surface)"}"
              stroke="${isNE ? "var(--good)" : "var(--border-strong)"}" stroke-width="${isNE ? 2.5 : 1.3}" />
            <text x="${x + 12}" y="${y + 24}" font-size="11" font-weight="700" fill="var(--ink-muted)">${title} ${isNE ? "[納許均衡]" : ""}</text>
            <text x="${x + 12}" y="${y + 52}" font-size="13.5" font-weight="800" fill="var(--p1)">波音: ${bVal}</text>
            <text x="${x + 12}" y="${y + 74}" font-size="13.5" font-weight="800" fill="var(--p2)">空巴: ${aVal}</text>
          `;
        }

        el.querySelector("#sim12-svg").innerHTML = `
          <text x="340" y="28" text-anchor="middle" font-size="13" font-weight="800" fill="var(--p2)">空中巴士 (Airbus) 決策</text>
          <text x="245" y="54" text-anchor="middle" font-size="12" font-weight="700" fill="var(--ink)">生產 (Produce)</text>
          <text x="435" y="54" text-anchor="middle" font-size="12" font-weight="700" fill="var(--ink)">不生產 (Not)</text>
          <text x="36" y="130" text-anchor="middle" font-size="12.5" font-weight="800" fill="var(--p1)">波音</text>
          <text x="36" y="148" text-anchor="middle" font-size="11.5" font-weight="700" fill="var(--ink)">生產</text>
          <text x="36" y="232" text-anchor="middle" font-size="12.5" font-weight="800" fill="var(--p1)">波音</text>
          <text x="36" y="250" text-anchor="middle" font-size="11.5" font-weight="700" fill="var(--ink)">不生產</text>
          ${cellBox(160, 68, 170, 92, "雙雙進入", bPP, aPP, ne.includes("PP"))}
          ${cellBox(350, 68, 170, 92, "波音獨占", bPN, aPN, ne.includes("PN"))}
          ${cellBox(160, 178, 170, 92, "空巴獨占", bNP, aNP, ne.includes("NP"))}
          ${cellBox(350, 178, 170, 92, "雙雙退出", bNN, aNN, false)}
        `;

        const euNet = ne.includes("NP") && !ne.includes("PN") ? 100 : ne.includes("PN") && !ne.includes("NP") ? 0 : "多重均衡";
        el.querySelector("#sim12-kpis").innerHTML = `
          <div class="kpi-card"><span class="kpi-label">均衡數量與結果</span><span class="kpi-num">${ne.join(" / ")}</span></div>
          <div class="kpi-card"><span class="kpi-label">空巴進入優勢策略</span><span class="kpi-num">${aPP > 0 ? "成立 (必生產)" : "不成立"}</span></div>
          <div class="kpi-card"><span class="kpi-label">歐洲淨福利貢獻</span><span class="kpi-num">${euNet}</span></div>
        `;
        el.querySelector("#sim12-ins").innerHTML =
          subsidy > 5
            ? `<strong>模型解讀：</strong>當歐洲補貼 \\(${subsidy}\\) 億美元（大於 5），空巴即使在波音生產時仍有正利潤 \\(${aPP}\\)，因此「生產」成為空巴的優勢策略。波音預見必虧而退出，均衡唯一鎖定在「空巴獨占」—歐洲成功透過補貼掠奪了 \\(100\\) 億美元的獨占租，扣除補貼轉移後淨賺 \\(100\\) 億美元！`
            : `<strong>模型解讀：</strong>補貼 \\(${subsidy}\\) 不足以彌補雙頭競爭的虧損，若波音先發制人則形成「波音獨占」或存在先動優勢多重均衡。現實中各國相互補貼與資訊不對稱常使策略性貿易政策反而損害福利。`;
        applyMath(el);
      }
      el.querySelectorAll("input").forEach((i) => i.addEventListener("input", update));
      update();
    },
  };
})();
