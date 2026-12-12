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

  // Ch. 16: Two-Period Consumption & Permanent Income Hypothesis
  window.MACRO_SIMULATORS[16] = {
    title: "跨期消費平滑與恆常所得假說 (PIH) 模擬器",
    subtitle: "比較「暫時性所得變動」與「永久性所得變動」對今日消費的衝擊，並測試「流動性/借貸限制」的影響",
    render(el) {
      let y1 = 60, y2 = 100, R = 0.05, constrained = false;
      el.innerHTML = `
        <div class="sim-presets">
          <button class="preset-btn active" data-p="base">基準年輕期 (未來收入高)</button>
          <button class="preset-btn" data-p="temp">暫時性減稅 (+20 萬只限今年)</button>
          <button class="preset-btn" data-p="perm">永久性加薪 (+20 萬今年與未來)</button>
        </div>
        <div class="sim-layout">
          <div>
            <div class="sim-svg-box"><svg id="sim16-svg" viewBox="0 0 560 300"></svg></div>
            <div class="sim-kpis" id="sim16-kpis"></div>
          </div>
          <div class="sim-controls">
            ${sliderHtml("s16-y1", "今日所得 \\(Y_{\\text{today}}\\) (萬元)", 30, 140, 5, y1, "")}
            ${sliderHtml("s16-y2", "未來所得 \\(Y_{\\text{future}}\\) (萬元)", 30, 160, 5, y2, "")}
            ${sliderHtml("s16-r", "實質利率 \\(R\\)", 0, 15, 1, 5, "%")}
            <label class="toggle-chip"><input type="checkbox" id="s16-con"> 啟用借貸限制 (\\(c_{\\text{today}} \\le Y_{\\text{today}}\\))</label>
            <div class="sim-insight" id="sim16-ins"></div>
          </div>
        </div>
      `;
      function update() {
        y1 = parseFloat(el.querySelector("#s16-y1").value);
        y2 = parseFloat(el.querySelector("#s16-y2").value);
        R = parseFloat(el.querySelector("#s16-r").value) / 100;
        constrained = el.querySelector("#s16-con").checked;
        el.querySelector("#s16-y1-val").textContent = y1 + " 萬";
        el.querySelector("#s16-y2-val").textContent = y2 + " 萬";
        el.querySelector("#s16-r-val").textContent = (R * 100).toFixed(0) + "%";

        const W_pv = y1 + y2 / (1 + R);
        // Log utility with beta = 1/(1+R) => c1* = c2* = W_pv / (1 + 1/(1+R))
        let c1 = W_pv / (1 + 1 / (1 + R));
        let c2 = c1;
        let hitLimit = false;
        if (constrained && c1 > y1) {
          c1 = y1;
          c2 = y2;
          hitLimit = true;
        }
        const saving = y1 - c1;

        const W = 560, H = 300, pad = { l: 55, r: 24, t: 24, b: 40 };
        const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
        const maxAxis = 260;
        const sx = (v) => pad.l + (v / maxAxis) * pw;
        const sy = (v) => pad.t + ph - (v / maxAxis) * ph;

        const xMax = W_pv;
        const yMax = W_pv * (1 + R);

        // Indifference curve through (c1, c2): c1*c2 = U
        const U = c1 * c2;
        const icPts = [];
        for (let x = Math.max(18, c1 * 0.45); x <= Math.min(240, c1 * 2.1); x += 5) {
          const yv = U / x;
          if (yv <= maxAxis) icPts.push(`${sx(x).toFixed(1)},${sy(yv).toFixed(1)}`);
        }

        el.querySelector("#sim16-svg").innerHTML = `
          <line x1="${pad.l}" y1="${H - pad.b}" x2="${W - pad.r}" y2="${H - pad.b}" stroke="var(--ink-subtle)" stroke-width="1.5" />
          <line x1="${pad.l}" y1="${pad.t}" x2="${pad.l}" y2="${H - pad.b}" stroke="var(--ink-subtle)" stroke-width="1.5" />
          <line x1="${sx(0)}" y1="${sy(Math.min(maxAxis, yMax))}" x2="${sx(Math.min(maxAxis, xMax))}" y2="${sy(0)}" stroke="var(--p4)" stroke-width="2.6" />
          ${constrained ? `<line x1="${sx(y1)}" y1="${sy(y2)}" x2="${sx(y1)}" y2="${sy(0)}" stroke="var(--bad)" stroke-width="2.5" stroke-dasharray="4 3" />` : ""}
          <polyline fill="none" stroke="var(--p2)" stroke-width="2.5" points="${icPts.join(" ")}" />
          <circle cx="${sx(y1)}" cy="${sy(y2)}" r="5" fill="var(--ink-subtle)" />
          <text x="${sx(y1) + 8}" y="${sy(y2) - 6}" font-size="10.5" fill="var(--ink-muted)">稟賦 (${y1},${y2})</text>
          <circle cx="${sx(c1)}" cy="${sy(c2)}" r="6.5" fill="var(--p4)" stroke="#fff" stroke-width="2" />
          <text x="${sx(c1) + 8}" y="${sy(c2) + 14}" font-size="11" font-weight="800" fill="var(--p4)">最適消費 (${c1.toFixed(1)}, ${c2.toFixed(1)})</text>
          <text x="${pad.l + pw / 2}" y="${H - 10}" text-anchor="middle" font-size="11" fill="var(--ink-muted)">今日消費 c_today (萬元)</text>
          <text x="15" y="${pad.t + ph / 2}" transform="rotate(-90 15 ${pad.t + ph / 2})" text-anchor="middle" font-size="11" fill="var(--ink-muted)">未來消費 c_future (萬元)</text>
        `;
        el.querySelector("#sim16-kpis").innerHTML = `
          <div class="kpi-card"><span class="kpi-label">終身財富現值 \\(W\\)</span><span class="kpi-num">${W_pv.toFixed(1)} 萬</span></div>
          <div class="kpi-card"><span class="kpi-label">今日最適消費 \\(c_{\\text{today}}\\)</span><span class="kpi-num">${c1.toFixed(1)} 萬</span></div>
          <div class="kpi-card"><span class="kpi-label">今日儲蓄 \\((Y_1 - c_1)\\)</span><span class="kpi-num">${saving >= 0 ? "+" : ""}${saving.toFixed(1)} 萬</span></div>
        `;
        el.querySelector("#sim16-ins").innerHTML = hitLimit
          ? `<strong style="color:var(--bad)">受限於借貸門檻！</strong>消費者原本想借錢來平滑消費（期望 \\(c_{\\text{today}} = ${(W_pv / (1 + 1 / (1 + R))).toFixed(1)}\\) 萬），但無法向未來借款，被迫把今日全部所得花光（\\(MPC = 1\\)），這也解釋了為何「暫時性紓困支票」在現實中對弱勢家計刺激效果遠高於純理論預測。`
          : `<strong>消費平滑原則：</strong>理性家計根據終身財富現值 ${W_pv.toFixed(1)} 萬來規劃消費，使兩期消費平滑維持在 <strong>${c1.toFixed(1)} 萬</strong>。若為「暫時性加薪」，只有約一半會用於今日消費；若是「永久性加薪」，今日消費則幾乎等幅上升！`;
        if (window.renderMacroMath) window.renderMacroMath(el);
      }
      el.querySelectorAll(".preset-btn").forEach((b) => {
        b.onclick = () => {
          el.querySelectorAll(".preset-btn").forEach((x) => x.classList.remove("active"));
          b.classList.add("active");
          const p = b.getAttribute("data-p");
          if (p === "base") { y1 = 60; y2 = 100; }
          if (p === "temp") { y1 = 80; y2 = 100; }
          if (p === "perm") { y1 = 80; y2 = 120; }
          el.querySelector("#s16-y1").value = y1;
          el.querySelector("#s16-y2").value = y2;
          update();
        };
      });
      el.querySelectorAll("input").forEach((i) => i.addEventListener("input", update));
      update();
    },
  };

  // Ch. 17: User Cost of Capital & Stock Valuation
  window.MACRO_SIMULATORS[17] = {
    title: "投資決策 (MPK vs. 資本使用成本) 與股價估值實驗室",
    subtitle: "觀察實質利率 \\(R\\) 與折舊率 \\(d\\) 如何決定企業最適資本存量 \\(K^*\\)，並透過高登成長模型 \\(P = D/(R-g)\\) 估算資產價值",
    render(el) {
      let R = 4.0, d = 8.0, A = 2.4, gDiv = 2.0;
      el.innerHTML = `
        <div class="sim-layout">
          <div>
            <div class="sim-svg-box"><svg id="sim17-svg" viewBox="0 0 560 295"></svg></div>
            <div class="sim-kpis" id="sim17-kpis"></div>
          </div>
          <div class="sim-controls">
            ${sliderHtml("s17-r", "實質利率 \\((R)\\)", 1.0, 10.0, 0.5, R, "%")}
            ${sliderHtml("s17-d", "資本折舊率 \\((d)\\)", 4.0, 14.0, 0.5, d, "%")}
            ${sliderHtml("s17-a", "企業生產力 \\((A)\\)", 1.5, 3.5, 0.1, A, "")}
            ${sliderHtml("s17-g", "股利永續成長率 \\((g)\\)", 0.0, 4.5, 0.25, gDiv, "%")}
            <div class="sim-insight" id="sim17-ins"></div>
          </div>
        </div>
      `;
      function update() {
        R = parseFloat(el.querySelector("#s17-r").value);
        d = parseFloat(el.querySelector("#s17-d").value);
        A = parseFloat(el.querySelector("#s17-a").value);
        gDiv = parseFloat(el.querySelector("#s17-g").value);
        el.querySelector("#s17-r-val").textContent = R.toFixed(1) + "%";
        el.querySelector("#s17-d-val").textContent = d.toFixed(1) + "%";
        el.querySelector("#s17-a-val").textContent = A.toFixed(1);
        el.querySelector("#s17-g-val").textContent = gDiv.toFixed(2) + "%";

        const userCost = (R + d) / 100; // assuming P_K = 1
        // MPK = (1/3)*A*K^(-2/3) * 1 (normalized L=1) => K* = ((A/3)/userCost)^(3/2)
        const kStar = Math.pow((A / 3) / userCost, 1.5);
        // Stock price P = D / (R_eq - g), assume equity risk premium 3%, D = $4
        const rEq = R / 100 + 0.03;
        const gDec = Math.min(rEq - 0.005, gDiv / 100);
        const stockP = 4.0 / (rEq - gDec);

        const W = 560, H = 295, pad = { l: 55, r: 24, t: 24, b: 38 };
        const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
        const maxK = 35, maxUC = 0.26;
        const sx = (k) => pad.l + (k / maxK) * pw;
        const sy = (u) => pad.t + ph - Math.min(1, u / maxUC) * ph;

        const mpkPts = [];
        for (let k = 1.5; k <= maxK; k += 0.8) {
          const mpk = (A / 3) * Math.pow(k, -2 / 3);
          mpkPts.push(`${sx(k).toFixed(1)},${sy(mpk).toFixed(1)}`);
        }
        const kPlot = Math.min(maxK, kStar);

        el.querySelector("#sim17-svg").innerHTML = `
          <line x1="${pad.l}" y1="${H - pad.b}" x2="${W - pad.r}" y2="${H - pad.b}" stroke="var(--ink-subtle)" stroke-width="1.5" />
          <line x1="${pad.l}" y1="${pad.t}" x2="${pad.l}" y2="${H - pad.b}" stroke="var(--ink-subtle)" stroke-width="1.5" />
          <polyline fill="none" stroke="var(--p4)" stroke-width="3" points="${mpkPts.join(" ")}" />
          <line x1="${pad.l}" y1="${sy(userCost)}" x2="${W - pad.r}" y2="${sy(userCost)}" stroke="var(--bad)" stroke-width="2.4" stroke-dasharray="6 3" />
          <circle cx="${sx(kPlot)}" cy="${sy(userCost)}" r="6" fill="var(--p4)" stroke="#fff" stroke-width="2" />
          <text x="${W - pad.r - 6}" y="${sy(userCost) - 7}" text-anchor="end" font-size="11" font-weight="700" fill="var(--bad)">資本使用成本 (R+d) = ${(userCost * 100).toFixed(1)}%</text>
          <text x="${sx(kPlot) + 8}" y="${sy(userCost) + 16}" font-size="11" font-weight="800" fill="var(--p4)">K* = ${kStar.toFixed(1)}</text>
          <text x="${pad.l + pw / 2}" y="${H - 10}" text-anchor="middle" font-size="11" fill="var(--ink-muted)">企業資本存量 K（右側代表擴大投資）</text>
          <text x="15" y="${pad.t + ph / 2}" transform="rotate(-90 15 ${pad.t + ph / 2})" text-anchor="middle" font-size="11" fill="var(--ink-muted)">資本邊際報酬 MPK vs. 使用成本</text>
        `;
        el.querySelector("#sim17-kpis").innerHTML = `
          <div class="kpi-card"><span class="kpi-label">資本使用成本 \\(R+d\\)</span><span class="kpi-num">${(userCost * 100).toFixed(1)}%</span></div>
          <div class="kpi-card"><span class="kpi-label">最適資本存量 \\(K^*\\)</span><span class="kpi-num">${kStar.toFixed(2)}</span></div>
          <div class="kpi-card"><span class="kpi-label">理論合理股價 \\(P\\)</span><span class="kpi-num">$${stockP.toFixed(1)}</span></div>
        `;
        el.querySelector("#sim17-ins").innerHTML =
          `<strong>投資與估值雙核心：</strong>降息（\\(R\\) 下降）一方面壓低企業資本使用成本 \\((R+d)\\)，使最適資本存量擴大至 <strong>\\(K^* = ${kStar.toFixed(2)}\\)</strong>（刺激實體投資 \\(I\\)）；另一方面透過折現分母縮小，推升股價至 <strong>$${stockP.toFixed(1)}</strong>，並提高 Tobin's \\(q\\)。`;
        if (window.renderMacroMath) window.renderMacroMath(el);
      }
      el.querySelectorAll("input").forEach((i) => i.addEventListener("input", update));
      update();
    },
  };

  // Ch. 18: Government Debt-to-GDP 30-Year Dynamics
  window.MACRO_SIMULATORS[18] = {
    title: "政府債務佔 GDP 比率 30 年動態模擬器",
    subtitle: "檢驗基本赤字率 \\((G-T)/Y\\)、實質利率 \\((r)\\) 與經濟成長率 \\((g)\\) 的賽跑：為何 \\(r > g\\) 是財政永續性的關鍵警戒線？",
    render(el) {
      let b0 = 100, defPct = 2.0, r = 3.0, g = 2.0;
      el.innerHTML = `
        <div class="sim-presets">
          <button class="preset-btn active" data-p="warn">\\(r > g\\) 且維持基本赤字 (債務發散)</button>
          <button class="preset-btn" data-p="grow">高速成長 \\(r < g\\) (稀釋債務)</button>
          <button class="preset-btn" data-p="bal">平衡基本預算 \\((G=T)\\) 且 \\(r=g\\)</button>
        </div>
        <div class="sim-layout">
          <div>
            <div class="sim-svg-box"><svg id="sim18-svg" viewBox="0 0 560 295"></svg></div>
            <div class="sim-kpis" id="sim18-kpis"></div>
          </div>
          <div class="sim-controls">
            ${sliderHtml("s18-b0", "期初債務佔 GDP 比率 \\((B_0/Y_0)\\)", 40, 150, 5, b0, "%")}
            ${sliderHtml("s18-def", "基本赤字率 \\((G-T)/Y\\)", -3.0, 6.0, 0.5, defPct, "%")}
            ${sliderHtml("s18-r", "政府實質舉債利率 \\((r)\\)", 0.5, 6.0, 0.25, r, "%")}
            ${sliderHtml("s18-g", "實質 GDP 成長率 \\((g)\\)", 0.5, 5.5, 0.25, g, "%")}
            <div class="sim-insight" id="sim18-ins"></div>
          </div>
        </div>
      `;
      function update() {
        b0 = parseFloat(el.querySelector("#s18-b0").value);
        defPct = parseFloat(el.querySelector("#s18-def").value);
        r = parseFloat(el.querySelector("#s18-r").value);
        g = parseFloat(el.querySelector("#s18-g").value);
        el.querySelector("#s18-b0-val").textContent = b0.toFixed(0) + "%";
        el.querySelector("#s18-def-val").textContent = (defPct >= 0 ? "+" : "") + defPct.toFixed(1) + "%";
        el.querySelector("#s18-r-val").textContent = r.toFixed(2) + "%";
        el.querySelector("#s18-g-val").textContent = g.toFixed(2) + "%";

        const path = [b0];
        let b = b0;
        const rg = (r - g) / 100;
        for (let t = 1; t <= 30; t++) {
          b = Math.max(0, b * (1 + rg) + defPct);
          path.push(b);
        }

        const W = 560, H = 295, pad = { l: 55, r: 22, t: 26, b: 38 };
        const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
        const maxB = Math.max(220, Math.max(...path) * 1.08);
        const sx = (t) => pad.l + (t / 30) * pw;
        const sy = (v) => pad.t + ph - (v / maxB) * ph;
        const pts = path.map((v, t) => `${sx(t).toFixed(1)},${sy(v).toFixed(1)}`).join(" ");
        const explosive = path[30] > path[0] + 15;

        el.querySelector("#sim18-svg").innerHTML = `
          <line x1="${pad.l}" y1="${sy(100)}" x2="${W - pad.r}" y2="${sy(100)}" stroke="var(--border-strong)" stroke-dasharray="4 3" />
          <line x1="${pad.l}" y1="${H - pad.b}" x2="${W - pad.r}" y2="${H - pad.b}" stroke="var(--ink-subtle)" stroke-width="1.5" />
          <line x1="${pad.l}" y1="${pad.t}" x2="${pad.l}" y2="${H - pad.b}" stroke="var(--ink-subtle)" stroke-width="1.5" />
          <polyline fill="none" stroke="${explosive ? "var(--bad)" : "var(--p2)"}" stroke-width="3.2" points="${pts}" />
          <text x="${pad.l + 8}" y="${sy(100) - 6}" font-size="10.5" fill="var(--ink-muted)">100% GDP 參考線</text>
          <text x="${pad.l + pw / 2}" y="${H - 10}" text-anchor="middle" font-size="11" fill="var(--ink-muted)">未來年數 (0 → 30 年)</text>
          <text x="15" y="${pad.t + ph / 2}" transform="rotate(-90 15 ${pad.t + ph / 2})" text-anchor="middle" font-size="11" fill="var(--ink-muted)">政府債務佔 GDP 比率 (%)</text>
        `;
        el.querySelector("#sim18-kpis").innerHTML = `
          <div class="kpi-card"><span class="kpi-label">利率成長差 \\((r-g)\\)</span><span class="kpi-num">${(r - g >= 0 ? "+" : "")}${(r - g).toFixed(2)}%</span></div>
          <div class="kpi-card"><span class="kpi-label">30 年後負債比</span><span class="kpi-num" style="color:${explosive ? "var(--bad)" : "var(--good)"}">${path[30].toFixed(1)}%</span></div>
          <div class="kpi-card"><span class="kpi-label">利息支出負擔</span><span class="kpi-num">${((r / 100) * path[30]).toFixed(1)}% GDP</span></div>
        `;
        el.querySelector("#sim18-ins").innerHTML =
          `<strong>債務動態方程式 \\(\\Delta b \\approx (r-g)b + \\text{基本赤字}\\)：</strong>目前 \\(r-g = ${(r - g).toFixed(2)}\\%\\)，加上每年 ${defPct.toFixed(1)}% 的基本赤字，30 年後債務佔 GDP 將來到 <strong>${path[30].toFixed(1)}%</strong>。這正是 21 世紀高齡化社會面臨醫療與退休金支出的嚴峻財政挑戰。`;
        if (window.renderMacroMath) window.renderMacroMath(el);
      }
      el.querySelectorAll(".preset-btn").forEach((b) => {
        b.onclick = () => {
          el.querySelectorAll(".preset-btn").forEach((x) => x.classList.remove("active"));
          b.classList.add("active");
          const p = b.getAttribute("data-p");
          if (p === "warn") { b0 = 100; defPct = 2.5; r = 3.5; g = 2.0; }
          if (p === "grow") { b0 = 100; defPct = 1.0; r = 1.5; g = 3.5; }
          if (p === "bal") { b0 = 100; defPct = 0.0; r = 2.5; g = 2.5; }
          el.querySelector("#s18-b0").value = b0;
          el.querySelector("#s18-def").value = defPct;
          el.querySelector("#s18-r").value = r;
          el.querySelector("#s18-g").value = g;
          update();
        };
      });
      el.querySelectorAll("input").forEach((i) => i.addEventListener("input", update));
      update();
    },
  };

  // Ch. 19: Comparative Advantage PPF & Twin Deficits (NX = S - I)
  window.MACRO_SIMULATORS[19] = {
    title: "比較利益 PPF 與雙赤字恆等式 \\((NX = S - I)\\) 模擬器",
    subtitle: "觀察專業化分工如何讓消費點突破自身 PPF 邊界，並透過國民儲蓄 \\((S)\\) 與投資 \\((I)\\) 理解貿易逆差的本質",
    render(el) {
      let sPriv = 18.0, iDom = 20.0, govBal = -3.0;
      el.innerHTML = `
        <div class="sim-layout">
          <div>
            <div class="sim-svg-box"><svg id="sim19-svg" viewBox="0 0 580 290"></svg></div>
            <div class="sim-kpis" id="sim19-kpis"></div>
          </div>
          <div class="sim-controls">
            ${sliderHtml("s19-s", "民間儲蓄 \\(S_{\\text{priv}}\\) (% GDP)", 10, 28, 0.5, sPriv, "%")}
            ${sliderHtml("s19-g", "政府預算盈餘 \\(T-G\\) (% GDP)", -8, 4, 0.5, govBal, "%")}
            ${sliderHtml("s19-i", "國內總投資 \\(I\\) (% GDP)", 12, 28, 0.5, iDom, "%")}
            <div class="sim-insight" id="sim19-ins"></div>
          </div>
        </div>
      `;
      function update() {
        sPriv = parseFloat(el.querySelector("#s19-s").value);
        govBal = parseFloat(el.querySelector("#s19-g").value);
        iDom = parseFloat(el.querySelector("#s19-i").value);
        el.querySelector("#s19-s-val").textContent = sPriv.toFixed(1) + "%";
        el.querySelector("#s19-g-val").textContent = (govBal >= 0 ? "+" : "") + govBal.toFixed(1) + "%";
        el.querySelector("#s19-i-val").textContent = iDom.toFixed(1) + "%";

        const sNat = sPriv + govBal;
        const nx = sNat - iDom;

        // Left: Fixed crisp PPF + Trade Line illustration; Right: S vs I bar chart
        const H = 290;
        const barBaseY = 230, scale = 5.5;
        const bars = [
          { label: "國民儲蓄 S", val: sNat, x: 345, col: "#0D9488" },
          { label: "國內投資 I", val: iDom, x: 420, col: "#4F46E5" },
          { label: "淨出口 NX", val: nx, x: 495, col: nx >= 0 ? "#059669" : "#DC2626" },
        ];
        let barsSvg = `<line x1="325" y1="${barBaseY}" x2="560" y2="${barBaseY}" stroke="var(--ink-subtle)" stroke-width="1.5" />`;
        bars.forEach((b) => {
          const h = Math.abs(b.val) * scale;
          const y = b.val >= 0 ? barBaseY - h : barBaseY;
          barsSvg += `
            <rect x="${b.x}" y="${y}" width="46" height="${Math.max(2, h)}" rx="5" fill="${b.col}" fill-opacity="0.88" />
            <text x="${b.x + 23}" y="${b.val >= 0 ? y - 6 : y + h + 13}" text-anchor="middle" font-size="11" font-weight="800" fill="var(--ink)">${b.val.toFixed(1)}%</text>
            <text x="${b.x + 23}" y="${H - 16}" text-anchor="middle" font-size="10.5" fill="var(--ink-muted)">${b.label}</text>
          `;
        });

        el.querySelector("#sim19-svg").innerHTML = `
          <!-- Left: PPF Gains from Trade -->
          <line x1="40" y1="240" x2="275" y2="240" stroke="var(--ink-subtle)" stroke-width="1.5" />
          <line x1="40" y1="35" x2="40" y2="240" stroke="var(--ink-subtle)" stroke-width="1.5" />
          <line x1="40" y1="90" x2="220" y2="240" stroke="var(--p4)" stroke-width="2.5" />
          <line x1="40" y1="60" x2="265" y2="240" stroke="var(--good)" stroke-width="2.2" stroke-dasharray="5 3" />
          <circle cx="130" cy="165" r="5" fill="var(--ink-subtle)" />
          <circle cx="155" cy="152" r="5.5" fill="var(--good)" />
          <text x="155" y="18" text-anchor="middle" font-size="11.5" font-weight="800" fill="var(--ink)">1. 比較利益突破 PPF 限制</text>
          <text x="135" y="178" font-size="10" fill="var(--ink-muted)">自給自足</text>
          <text x="163" y="148" font-size="10.5" font-weight="700" fill="var(--good)">貿易後消費 (雙贏)</text>
          <text x="155" y="264" text-anchor="middle" font-size="10.5" fill="var(--ink-muted)">電腦產量 (本國具比較利益)</text>
          <!-- Right: Twin Deficits -->
          <text x="445" y="18" text-anchor="middle" font-size="11.5" font-weight="800" fill="var(--ink)">2. 儲蓄與投資決定貿易差額 (NX = S - I)</text>
          ${barsSvg}
        `;
        el.querySelector("#sim19-kpis").innerHTML = `
          <div class="kpi-card"><span class="kpi-label">國民儲蓄 \\(S\\)</span><span class="kpi-num">${sNat.toFixed(1)}%</span></div>
          <div class="kpi-card"><span class="kpi-label">淨出口 \\(NX = S-I\\)</span><span class="kpi-num" style="color:${nx < 0 ? "var(--bad)" : "var(--good)"}">${nx >= 0 ? "+" : ""}${nx.toFixed(1)}%</span></div>
          <div class="kpi-card"><span class="kpi-label">資本淨流出</span><span class="kpi-num">${nx >= 0 ? "淨借出給外國" : "淨向外國借款"}</span></div>
        `;
        el.querySelector("#sim19-ins").innerHTML =
          `<strong>貿易赤字真相：</strong>根據國民所得會計恆等式，\\(NX = S - I = (S_{\\text{priv}} + (T-G)) - I = ${nx.toFixed(1)}\\%\\) GDP。當政府赤字擴大（\\(T-G\\) 為負）而國內投資不減時，國民儲蓄不足以支應投資，就必須向國外借錢，呈現貿易逆差（「雙赤字」現象）。`;
        if (window.renderMacroMath) window.renderMacroMath(el);
      }
      el.querySelectorAll("input").forEach((i) => i.addEventListener("input", update));
      update();
    },
  };

  // Ch. 20: Policy Trilemma Triangle & Interest Parity
  window.MACRO_SIMULATORS[20] = {
    title: "國際金融「不可能的三位一體 (Policy Trilemma)」互動三角",
    subtitle: "點擊任意兩項政策目標，系統將高亮顯示必須放棄的第三項目標與現實代表經濟體，並計算利率平價對匯率的衝擊",
    render(el) {
      let choice = "us", rDom = 4.5, rFor = 2.5, eExp = 32.0;
      const regimes = {
        us: {
          title: "選項 A：獨立貨幣政策 + 資本自由流動（放棄固定匯率）",
          examples: "🇺🇸 美國、🇪🇺 歐元區、🇯🇵 日本、🇹🇼 台灣（浮動 / 管理浮動匯率）",
          keep: [0, 1],
          drop: 2,
          desc: "央行能專注國內通膨與就業自由升降息，同時資金自由進出國際市場；代價是匯率必須隨市場供需自由浮動。"
        },
        hk: {
          title: "選項 B：固定匯率 + 資本自由流動（放棄獨立貨幣政策）",
          examples: "🇭🇰 香港聯繫匯率制、歷史上的金本位、🇪🇺 歐元區單一貨幣成員國",
          keep: [1, 2],
          drop: 0,
          desc: "匯率緊盯美元且資金自由流通，一旦聯準會升息，香港必須同步升息以維持匯率平價，失去獨立調節國內景氣的能力。"
        },
        cn: {
          title: "選項 C：固定/穩定匯率 + 獨立貨幣政策（放棄資本自由流動）",
          examples: "🇨🇳 中國（資本帳管制時期）、布列敦森林體系 (1944–1971)",
          keep: [0, 2],
          drop: 1,
          desc: "為了同時穩住匯率並保留國內利率自主權，政府必須實施嚴格的外匯管制，限制民間與機構跨境資本自由移動。"
        }
      };

      el.innerHTML = `
        <div class="sim-presets">
          <button class="preset-btn active" data-r="us">浮動匯率 (美/歐/日/台)</button>
          <button class="preset-btn" data-r="hk">聯繫/歐元制 (放棄獨立利率)</button>
          <button class="preset-btn" data-r="cn">資本管制 (中國/布列敦體系)</button>
        </div>
        <div class="sim-layout">
          <div>
            <div class="sim-svg-box"><svg id="sim20-svg" viewBox="0 0 560 290"></svg></div>
            <div class="sim-kpis" id="sim20-kpis"></div>
          </div>
          <div class="sim-controls">
            ${sliderHtml("s20-rd", "本國名目利率 \\((i_{\\text{dom}})\\)", 0.0, 8.0, 0.25, rDom, "%")}
            ${sliderHtml("s20-rf", "外國名目利率 \\((i_{\\text{for}})\\)", 0.0, 8.0, 0.25, rFor, "%")}
            ${sliderHtml("s20-ee", "預期長期匯率 \\((E^e)\\)，本幣/外幣", 28.0, 36.0, 0.5, eExp, "")}
            <div class="sim-insight" id="sim20-ins"></div>
          </div>
        </div>
      `;
      function update() {
        rDom = parseFloat(el.querySelector("#s20-rd").value);
        rFor = parseFloat(el.querySelector("#s20-rf").value);
        eExp = parseFloat(el.querySelector("#s20-ee").value);
        el.querySelector("#s20-rd-val").textContent = rDom.toFixed(2) + "%";
        el.querySelector("#s20-rf-val").textContent = rFor.toFixed(2) + "%";
        el.querySelector("#s20-ee-val").textContent = eExp.toFixed(1);

        // UIP: E_today ≈ E_exp / (1 + i_dom - i_for) when E is domestic per 1 foreign (lower E = domestic appreciates)
        const eSpot = eExp / (1 + (rDom - rFor) / 100);
        const reg = regimes[choice];

        const nodes = [
          { x: 280, y: 52, label: "獨立貨幣政策" },
          { x: 115, y: 238, label: "資本自由流動" },
          { x: 445, y: 238, label: "固定匯率制度" },
        ];
        // Active edge connects the two kept nodes
        const [k1, k2] = reg.keep;
        const p1 = nodes[k1], p2 = nodes[k2];

        let nodesSvg = "";
        nodes.forEach((n, idx) => {
          const isDrop = idx === reg.drop;
          nodesSvg += `
            <rect x="${n.x - 78}" y="${n.y - 22}" width="156" height="44" rx="10"
              fill="${isDrop ? "var(--bad-soft)" : "var(--p4-soft)"}"
              stroke="${isDrop ? "var(--bad)" : "var(--p4)"}" stroke-width="2.2" />
            <text x="${n.x}" y="${n.y + 5}" text-anchor="middle" font-size="13" font-weight="800"
              fill="${isDrop ? "var(--bad)" : "var(--ink)"}">${isDrop ? "✕ 放棄：" : "✓ 保留："}${n.label}</text>
          `;
        });

        el.querySelector("#sim20-svg").innerHTML = `
          <polygon points="280,52 115,238 445,238" fill="none" stroke="var(--border-strong)" stroke-width="2" stroke-dasharray="5 4" />
          <line x1="${p1.x}" y1="${p1.y}" x2="${p2.x}" y2="${p2.y}" stroke="var(--p4)" stroke-width="5" />
          ${nodesSvg}
          <text x="280" y="168" text-anchor="middle" font-size="12" font-weight="700" fill="var(--ink-muted)">三者最多只能同時實現兩項</text>
        `;
        el.querySelector("#sim20-kpis").innerHTML = `
          <div class="kpi-card"><span class="kpi-label">利差 \\((i_{\\text{dom}} - i_{\\text{for}})\\)</span><span class="kpi-num">${(rDom - rFor >= 0 ? "+" : "")}${(rDom - rFor).toFixed(2)}%</span></div>
          <div class="kpi-card"><span class="kpi-label">即時匯率 \\(E_{\\text{today}}\\)</span><span class="kpi-num">${eSpot.toFixed(2)}</span></div>
          <div class="kpi-card"><span class="kpi-label">本幣短期走勢</span><span class="kpi-num">${rDom > rFor ? "相對升值 (數字變小)" : rDom < rFor ? "相對貶值" : "平價均衡"}</span></div>
        `;
        el.querySelector("#sim20-ins").innerHTML =
          `<strong>${reg.title}</strong><br>代表案例：${reg.examples}<br>${reg.desc}（無拋補利率平價：當本國升息高於外國時，熱錢流入使本幣即期升值至 ${eSpot.toFixed(2)}）。`;
        if (window.renderMacroMath) window.renderMacroMath(el);
      }
      el.querySelectorAll(".preset-btn").forEach((b) => {
        b.onclick = () => {
          el.querySelectorAll(".preset-btn").forEach((x) => x.classList.remove("active"));
          b.classList.add("active");
          choice = b.getAttribute("data-r");
          update();
        };
      });
      el.querySelectorAll("input").forEach((i) => i.addEventListener("input", update));
      update();
    },
  };

  // Ch. 21: Grand Synthesis & 5 Remaining Questions Explorer
  window.MACRO_SIMULATORS[21] = {
    title: "總體經濟學全景整合圖與五大未解之謎探索器",
    subtitle: "點擊下方兩大理論支柱與五大前沿問題，統整全書 21 章的知識架構",
    render(el) {
      let tab = "long";
      const tabs = {
        long: {
          title: "支柱一：長期成長模型 (Ch. 3–8)",
          items: [
            "生活水準取決於生產力 \\(Y/L = \\bar{A} (K/Y)^{1/2}\\)",
            "資本累積（梭羅模型）決定所得水準與轉換動態",
            "創意與研發（羅默模型）才是永續成長的引擎",
            "勞動市場浴缸模型決定自然失業率 \\(u^* = \\bar{s}/(\\bar{s}+\\bar{f})\\)",
            "長期貨幣成長決定通貨膨脹 \\(\\pi = g_M - g_Y\\)"
          ]
        },
        short: {
          title: "支柱二：短期波動與政策 (Ch. 9–15)",
          items: [
            "價格與通膨具黏性，總合需求衝擊會造成產出缺口 \\(\\tilde{Y}_t\\)",
            "IS 曲線連結實質利率與總合需求：\\(\\tilde{Y}_t = \\bar{a} - \\bar{b}(R_t + \\bar{f} - \\bar{r})\\)",
            "菲利浦曲線連結產出缺口與通膨變化：\\(\\Delta\\pi_t = \\bar{\\nu}\\tilde{Y}_t + \\bar{o}\\)",
            "央行須遵守泰勒原則 \\((\\bar{m} > 0)\\) 才能錨定長期通膨",
            "觸及零利率下限 (ZLB) 時需依賴財政政策與 QE"
          ]
        },
        openq: {
          title: "五大前沿未解之謎 (Remaining Questions)",
          items: [
            "1. 生產力減速與 AI 革命是否能重現 1990 年代或引發新成長？",
            "2. 長期低實質利率 \\((r^*)\\) 的成因與極限在哪裡？",
            "3. 貧富差距擴大與教育報酬上升如何影響總體穩定？",
            "4. 高債務與高齡化社會下，21 世紀財政赤字該如何收斂？",
            "5. 貨幣政策與金融穩定（防範資產泡沫）應如何協調？"
          ]
        }
      };

      el.innerHTML = `
        <div class="sim-presets">
          <button class="preset-btn active" data-t="long">長期供給與成長 (Ch.3–8)</button>
          <button class="preset-btn" data-t="short">短期景氣與政策 (Ch.9–15)</button>
          <button class="preset-btn" data-t="openq">五大前沿未解問題 (Ch.21)</button>
        </div>
        <div id="sim21-board" style="background:var(--surface-alt);border:1px solid var(--border);border-radius:12px;padding:16px 18px"></div>
        <div class="sim-insight" id="sim21-ins" style="margin-top:12px"></div>
      `;
      function update() {
        const cur = tabs[tab];
        const col = tab === "long" ? "var(--p2)" : tab === "short" ? "var(--p3)" : "var(--p4)";
        const rows = cur.items
          .map((txt) => `<li style="margin-bottom:8px;font-weight:600;color:var(--ink)">${txt}</li>`)
          .join("");
        el.querySelector("#sim21-board").innerHTML = `
          <div style="border-left:4px solid ${col};padding-left:12px;margin-bottom:10px;font-size:1.02rem;font-weight:800;color:${col}">${cur.title}</div>
          <ul style="margin:0;padding-left:20px">${rows}</ul>
        `;
        el.querySelector("#sim21-ins").innerHTML =
          `<strong>學習結語：</strong>掌握《總體經濟學》的終極心法在於分清「時間尺度」——用長期模型思考生產力、制度與人口；用短期模型分析利率、衝擊與政策穩定；並以第 16–20 章的個體基礎與國際視角貫通全局！`;
        if (window.renderMacroMath) window.renderMacroMath(el);
      }
      el.querySelectorAll(".preset-btn").forEach((b) => {
        b.onclick = () => {
          el.querySelectorAll(".preset-btn").forEach((x) => x.classList.remove("active"));
          b.classList.add("active");
          tab = b.getAttribute("data-t");
          update();
        };
      });
      update();
    },
  };
})();
