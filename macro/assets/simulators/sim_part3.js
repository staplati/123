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

  // Ch. 9: Okun's Law & Short-Run Output Gap
  window.MACRO_SIMULATORS[9] = {
    title: "奧肯定律 (Okun's Law) 與短期產出缺口換算器",
    subtitle: "體驗產出缺口 \\(\\tilde{Y}_t = (Y_t - \\bar{Y}_t)/\\bar{Y}_t\\) 如何直接連動失業率偏離 \\(u_t - \\bar{u} = -\\frac{1}{2}\\tilde{Y}_t\\)",
    render(el) {
      let yGap = -3.0, uBar = 4.2;
      el.innerHTML = `
        <div class="sim-layout">
          <div>
            <div class="sim-svg-box"><svg id="sim9-svg" viewBox="0 0 560 300"></svg></div>
            <div class="sim-kpis" id="sim9-kpis"></div>
          </div>
          <div class="sim-controls">
            ${sliderHtml("s9-y", "短期產出缺口 \\((\\tilde{Y}_t)\\)", -10.0, 6.0, 0.5, yGap, "%")}
            ${sliderHtml("s9-u", "自然失業率 \\((\\bar{u})\\)", 3.0, 6.5, 0.1, uBar, "%")}
            <div class="sim-insight" id="sim9-ins"></div>
          </div>
        </div>
      `;
      function update() {
        yGap = parseFloat(el.querySelector("#s9-y").value);
        uBar = parseFloat(el.querySelector("#s9-u").value);
        el.querySelector("#s9-y-val").textContent = (yGap >= 0 ? "+" : "") + yGap.toFixed(1) + "%";
        el.querySelector("#s9-u-val").textContent = uBar.toFixed(1) + "%";

        const du = -0.5 * yGap;
        const uAct = Math.max(1.5, uBar + du);

        const W = 560, H = 300, pad = { l: 55, r: 24, t: 26, b: 42 };
        const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
        const sx = (yg) => pad.l + ((yg + 10) / 16) * pw; // -10 to +6
        const sy = (dv) => pad.t + ph - ((dv + 4) / 10) * ph; // -4 to +6

        const x0 = sx(0), y0 = sy(0);
        const cx = sx(yGap), cy = sy(du);

        el.querySelector("#sim9-svg").innerHTML = `
          <line x1="${pad.l}" y1="${y0}" x2="${W - pad.r}" y2="${y0}" stroke="var(--border-strong)" stroke-dasharray="4 3" />
          <line x1="${x0}" y1="${pad.t}" x2="${x0}" y2="${H - pad.b}" stroke="var(--border-strong)" stroke-dasharray="4 3" />
          <line x1="${pad.l}" y1="${H - pad.b}" x2="${W - pad.r}" y2="${H - pad.b}" stroke="var(--ink-subtle)" stroke-width="1.5" />
          <line x1="${pad.l}" y1="${pad.t}" x2="${pad.l}" y2="${H - pad.b}" stroke="var(--ink-subtle)" stroke-width="1.5" />
          <line x1="${sx(-10)}" y1="${sy(5)}" x2="${sx(6)}" y2="${sy(-3)}" stroke="var(--p3)" stroke-width="3" />
          <line x1="${cx}" y1="${cy}" x2="${cx}" y2="${y0}" stroke="var(--ink-subtle)" stroke-dasharray="3 3" />
          <line x1="${x0}" y1="${cy}" x2="${cx}" y2="${cy}" stroke="var(--ink-subtle)" stroke-dasharray="3 3" />
          <circle cx="${cx}" cy="${cy}" r="6.5" fill="${yGap < 0 ? "var(--bad)" : "var(--good)"}" stroke="#fff" stroke-width="2" />
          <text x="${cx + 10}" y="${cy - 8}" font-size="11.5" font-weight="800" fill="var(--ink)">(產出缺口=${yGap.toFixed(1)}%, du=${du >= 0 ? "+" : ""}${du.toFixed(1)}%)</text>
          <text x="${pad.l + pw / 2}" y="${H - 10}" text-anchor="middle" font-size="11" fill="var(--ink-muted)">短期產出缺口 (%)（左側衰退、右側過熱）</text>
          <text x="15" y="${pad.t + ph / 2}" transform="rotate(-90 15 ${pad.t + ph / 2})" text-anchor="middle" font-size="11" fill="var(--ink-muted)">週期性失業率變動 (%)</text>
        `;
        el.querySelector("#sim9-kpis").innerHTML = `
          <div class="kpi-card"><span class="kpi-label">景氣狀態</span><span class="kpi-num">${yGap < -0.5 ? "衰退缺口" : yGap > 0.5 ? "繁榮過熱" : "潛在均衡"}</span></div>
          <div class="kpi-card"><span class="kpi-label">週期性失業 \\(\\Delta u\\)</span><span class="kpi-num">${du >= 0 ? "+" : ""}${du.toFixed(2)}%</span></div>
          <div class="kpi-card"><span class="kpi-label">實際失業率 \\(u_t\\)</span><span class="kpi-num">${uAct.toFixed(2)}%</span></div>
        `;
        el.querySelector("#sim9-ins").innerHTML =
          `<strong>奧肯經驗法則：</strong>經濟每低於潛在產出 1 個百分點，失業率約上升 0.5 個百分點。目前產出缺口為 <strong>${yGap.toFixed(1)}%</strong>，對應實際失業率 <strong>${uAct.toFixed(2)}%</strong>（相較自然失業率 \\(\\bar{u} = ${uBar.toFixed(1)}\\%\\)）。`;
        if (window.renderMacroMath) window.renderMacroMath(el);
      }
      el.querySelectorAll("input").forEach((i) => i.addEventListener("input", update));
      update();
    },
  };

  // Ch. 10: Great Recession vs Covid-19 & Financial Leverage
  window.MACRO_SIMULATORS[10] = {
    title: "2008 金融海嘯 vs. 2020 Covid-19 衝擊對照與銀行槓桿模擬",
    subtitle: "比較兩次近代大衰退的演化軌跡，並測試高槓桿銀行面臨資產縮水時的償付危機",
    render(el) {
      let mode = "gr", shockPct = 5.0, lev = 20;
      const series = {
        gr: {
          title: "2007–2012 大衰退 (Great Recession)",
          labels: ["2007", "2008", "2009", "2010", "2011", "2012"],
          ygap: [0.6, -1.8, -5.8, -4.6, -3.9, -3.1],
          unemp: [4.6, 5.8, 9.3, 9.6, 8.9, 8.1],
          note: "金融海嘯源自房市泡沫與次貸危機，產出缺口恢復極為緩慢，失業率長期居高不下，呈現深沉的「L/U 型復甦」。"
        },
        cv: {
          title: "2019–2023 Covid-19 疫情衝擊與通膨",
          labels: ["2019", "2020Q2", "2020Q4", "2021", "2022", "2023"],
          ygap: [1.0, -9.2, -2.5, 1.2, 1.8, 1.5],
          unemp: [3.7, 13.0, 6.8, 5.4, 3.6, 3.6],
          note: "Covid-19 封鎖導致史上最陡峭的瞬間萎縮（2020Q2 失業率飆至 13%+），但強勁財政紓困與解封後迅速反彈，隨後引發 2021–2022 年高通膨。"
        }
      };

      el.innerHTML = `
        <div class="sim-presets">
          <button class="preset-btn active" id="s10-gr">2007–2009 大衰退軌跡</button>
          <button class="preset-btn" id="s10-cv">2020 Covid-19 疫情軌跡</button>
        </div>
        <div class="sim-layout">
          <div>
            <div class="sim-svg-box"><svg id="sim10-svg" viewBox="0 0 560 285"></svg></div>
            <div class="sim-kpis" id="sim10-kpis"></div>
          </div>
          <div class="sim-controls">
            ${sliderHtml("s10-lev", "金融機構槓桿倍數 (資產/淨值)", 5, 35, 1, lev, "x")}
            ${sliderHtml("s10-shk", "房地產/抵押資產價格下跌幅度", 0, 15, 1, shockPct, "%")}
            <div class="sim-insight" id="sim10-ins"></div>
          </div>
        </div>
      `;

      function update() {
        lev = parseFloat(el.querySelector("#s10-lev").value);
        shockPct = parseFloat(el.querySelector("#s10-shk").value);
        el.querySelector("#s10-lev-val").textContent = lev.toFixed(0) + "x";
        el.querySelector("#s10-shk-val").textContent = "-" + shockPct.toFixed(0) + "%";

        const dat = series[mode];
        const W = 560, H = 285, pad = { l: 48, r: 22, t: 32, b: 38 };
        const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
        const sx = (i) => pad.l + (i / (dat.labels.length - 1)) * pw;
        const sy = (v) => pad.t + ph - ((v + 12) / 28) * ph; // -12 to +16

        const pY = dat.ygap.map((v, i) => `${sx(i)},${sy(v)}`).join(" ");
        const pU = dat.unemp.map((v, i) => `${sx(i)},${sy(v)}`).join(" ");
        const zeroY = sy(0);
        let xLabels = dat.labels.map((lb, i) => `<text x="${sx(i)}" y="${H - 12}" text-anchor="middle" font-size="10.5" fill="var(--ink-muted)">${lb}</text>`).join("");

        el.querySelector("#sim10-svg").innerHTML = `
          <line x1="${pad.l}" y1="${zeroY}" x2="${W - pad.r}" y2="${zeroY}" stroke="var(--border-strong)" stroke-dasharray="4 3" />
          <line x1="${pad.l}" y1="${pad.t}" x2="${pad.l}" y2="${H - pad.b}" stroke="var(--ink-subtle)" stroke-width="1.4" />
          <line x1="${pad.l}" y1="${H - pad.b}" x2="${W - pad.r}" y2="${H - pad.b}" stroke="var(--ink-subtle)" stroke-width="1.4" />
          <polyline fill="none" stroke="var(--p3)" stroke-width="3" points="${pY}" />
          <polyline fill="none" stroke="var(--bad)" stroke-width="2.6" stroke-dasharray="5 3" points="${pU}" />
          ${xLabels}
          <text x="${pad.l + 10}" y="18" font-size="12" font-weight="800" fill="var(--ink)">${dat.title}</text>
          <text x="${W - pad.r}" y="18" text-anchor="end" font-size="11" font-weight="700" fill="var(--p3)">— 產出缺口 %</text>
          <text x="${W - pad.r - 90}" y="18" text-anchor="end" font-size="11" font-weight="700" fill="var(--bad)">--- 失業率 %</text>
        `;

        // Leverage math: Initial equity = 100 / lev; asset loss = shockPct
        const initEq = 100 / lev;
        const remEq = initEq - shockPct;
        const insolvent = remEq <= 0;

        el.querySelector("#sim10-kpis").innerHTML = `
          <div class="kpi-card"><span class="kpi-label">初始自有資本率</span><span class="kpi-num">${initEq.toFixed(1)}%</span></div>
          <div class="kpi-card"><span class="kpi-label">衝擊後剩餘淨值</span><span class="kpi-num" style="color:${insolvent ? "var(--bad)" : "var(--good)"}">${remEq.toFixed(1)}%</span></div>
          <div class="kpi-card"><span class="kpi-label">銀行償付狀態</span><span class="kpi-num" style="color:${insolvent ? "var(--bad)" : "var(--good)"}">${insolvent ? "資不抵債 (破產)" : "尚可承受"}</span></div>
        `;
        el.querySelector("#sim10-ins").innerHTML =
          `<strong>危機歷史與槓桿風險：</strong>${dat.note}<br>右側槓桿計算：在 <strong>${lev}x 槓桿</strong>下，銀行自有資本僅占總資產的 ${initEq.toFixed(1)}%。一旦資產跌價 ${shockPct}%，淨值立刻變成 ${remEq.toFixed(1)}%（${insolvent ? "已完全歸零破產，引發系統性違約！" : "仍為正值"}）。`;
      }

      el.querySelector("#s10-gr").onclick = () => {
        mode = "gr";
        el.querySelector("#s10-gr").classList.add("active");
        el.querySelector("#s10-cv").classList.remove("active");
        update();
      };
      el.querySelector("#s10-cv").onclick = () => {
        mode = "cv";
        el.querySelector("#s10-cv").classList.add("active");
        el.querySelector("#s10-gr").classList.remove("active");
        update();
      };
      el.querySelectorAll("input").forEach((i) => i.addEventListener("input", update));
      update();
    },
  };

  // Ch. 11: The IS Curve
  window.MACRO_SIMULATORS[11] = {
    title: "IS 曲線互動實驗室：\\(\\tilde{Y}_t = \\bar{a} - \\bar{b}(R_t - \\bar{r})\\)",
    subtitle: "區分「實質利率變動（沿曲線移動）」與「總合需求衝擊 \\(\\bar{a}\\)（整條 IS 曲線左右平移）」",
    render(el) {
      let aBar = 0.0, R = 2.0, bBar = 1.5, rBar = 2.0;
      el.innerHTML = `
        <div class="sim-presets">
          <button class="preset-btn active" data-p="base">長期均衡 (\\(R=\\bar{r}, \\bar{a}=0\\))</button>
          <button class="preset-btn" data-p="tight">央行升息 (\\(R=4.5\\%\\))</button>
          <button class="preset-btn" data-p="fiscal">政府擴大支出 (\\(\\bar{a}=+3\\%\\))</button>
          <button class="preset-btn" data-p="bust">房市信心崩跌 (\\(\\bar{a}=-4\\%\\))</button>
        </div>
        <div class="sim-layout">
          <div>
            <div class="sim-svg-box"><svg id="sim11-svg" viewBox="0 0 560 300"></svg></div>
            <div class="sim-kpis" id="sim11-kpis"></div>
          </div>
          <div class="sim-controls">
            ${sliderHtml("s11-R", "實質利率 \\((R_t)\\)", -1.0, 6.0, 0.25, R, "%")}
            ${sliderHtml("s11-a", "總合需求衝擊 \\((\\bar{a} = \\bar{a}_c + \\bar{a}_i + \\bar{a}_g + \\bar{a}_{nx})\\)", -5.0, 5.0, 0.5, aBar, "%")}
            ${sliderHtml("s11-b", "投資對利率敏感度 \\((\\bar{b})\\)", 0.5, 3.0, 0.25, bBar, "")}
            <div class="sim-insight" id="sim11-ins"></div>
          </div>
        </div>
      `;
      function update() {
        R = parseFloat(el.querySelector("#s11-R").value);
        aBar = parseFloat(el.querySelector("#s11-a").value);
        bBar = parseFloat(el.querySelector("#s11-b").value);
        el.querySelector("#s11-R-val").textContent = R.toFixed(2) + "%";
        el.querySelector("#s11-a-val").textContent = (aBar >= 0 ? "+" : "") + aBar.toFixed(1) + "%";
        el.querySelector("#s11-b-val").textContent = bBar.toFixed(2);

        const yGap = aBar - bBar * (R - rBar);
        const W = 560, H = 300, pad = { l: 55, r: 24, t: 24, b: 40 };
        const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
        const sx = (y) => pad.l + ((y + 10) / 20) * pw; // -10 to +10
        const sy = (r) => pad.t + ph - ((r + 2) / 9) * ph; // -2 to +7

        const isPt = (rVal, aVal) => `${sx(aVal - bBar * (rVal - rBar)).toFixed(1)},${sy(rVal).toFixed(1)}`;
        const lineBase = `${isPt(-1.5, 0)} ${isPt(6.5, 0)}`;
        const lineCurr = `${isPt(-1.5, aBar)} ${isPt(6.5, aBar)}`;

        const cx = sx(yGap), cy = sy(R);
        el.querySelector("#sim11-svg").innerHTML = `
          <line x1="${sx(0)}" y1="${pad.t}" x2="${sx(0)}" y2="${H - pad.b}" stroke="var(--border-strong)" stroke-dasharray="4 3" />
          <line x1="${pad.l}" y1="${sy(rBar)}" x2="${W - pad.r}" y2="${sy(rBar)}" stroke="var(--border-strong)" stroke-dasharray="4 3" />
          <line x1="${pad.l}" y1="${H - pad.b}" x2="${W - pad.r}" y2="${H - pad.b}" stroke="var(--ink-subtle)" stroke-width="1.5" />
          <line x1="${pad.l}" y1="${pad.t}" x2="${pad.l}" y2="${H - pad.b}" stroke="var(--ink-subtle)" stroke-width="1.5" />
          <polyline fill="none" stroke="var(--ink-subtle)" stroke-width="1.8" stroke-dasharray="5 4" points="${lineBase}" />
          <polyline fill="none" stroke="var(--p3)" stroke-width="3.2" points="${lineCurr}" />
          <circle cx="${cx}" cy="${cy}" r="6.5" fill="var(--p3)" stroke="#fff" stroke-width="2" />
          <text x="${cx + 9}" y="${cy - 8}" font-size="11.5" font-weight="800" fill="var(--ink)">(缺口=${yGap.toFixed(1)}%, R=${R.toFixed(1)}%)</text>
          <text x="${pad.l + pw / 2}" y="${H - 10}" text-anchor="middle" font-size="11" fill="var(--ink-muted)">短期產出缺口 (%)（潛在均衡在 0%）</text>
          <text x="15" y="${pad.t + ph / 2}" transform="rotate(-90 15 ${pad.t + ph / 2})" text-anchor="middle" font-size="11" fill="var(--ink-muted)">實質利率 R (%)（MPK 基準 r = 2.0%）</text>
        `;
        el.querySelector("#sim11-kpis").innerHTML = `
          <div class="kpi-card"><span class="kpi-label">短期產出缺口 \\(\\tilde{Y}_t\\)</span><span class="kpi-num">${yGap >= 0 ? "+" : ""}${yGap.toFixed(2)}%</span></div>
          <div class="kpi-card"><span class="kpi-label">利率差距 \\((R_t - \\bar{r})\\)</span><span class="kpi-num">${(R - rBar >= 0 ? "+" : "")}${(R - rBar).toFixed(2)}%</span></div>
          <div class="kpi-card"><span class="kpi-label">需求乘數效果</span><span class="kpi-num">\\(\\frac{1}{1 - MPC}\\)</span></div>
        `;
        el.querySelector("#sim11-ins").innerHTML =
          `<strong>IS 曲線邏輯：</strong>目前實質利率 \\(R_t = ${R.toFixed(2)}\\%\\) 相對中性利率 \\(\\bar{r} = 2.0\\%\\) 產生 <strong>${(-bBar * (R - rBar)).toFixed(2)}%</strong> 的利率效果，加上外生需求衝擊 \\(\\bar{a} = ${aBar.toFixed(1)}\\%\\)，總短期產出缺口為 <strong>${yGap.toFixed(2)}%</strong>。`;
        if (window.renderMacroMath) window.renderMacroMath(el);
      }
      el.querySelectorAll(".preset-btn").forEach((b) => {
        b.onclick = () => {
          el.querySelectorAll(".preset-btn").forEach((x) => x.classList.remove("active"));
          b.classList.add("active");
          const p = b.getAttribute("data-p");
          if (p === "base") { R = 2.0; aBar = 0; }
          if (p === "tight") { R = 4.5; aBar = 0; }
          if (p === "fiscal") { R = 2.0; aBar = 3.0; }
          if (p === "bust") { R = 2.0; aBar = -4.0; }
          el.querySelector("#s11-R").value = R;
          el.querySelector("#s11-a").value = aBar;
          update();
        };
      });
      el.querySelectorAll("input").forEach((i) => i.addEventListener("input", update));
      update();
    },
  };

  // Ch. 12: IS-MP-Phillips Curve Integrated Model
  window.MACRO_SIMULATORS[12] = {
    title: "IS–MP 均衡與菲利浦曲線動態模擬器",
    subtitle: "央行的 MP 利率與 IS 需求共同決定產出缺口 \\(\\tilde{Y}_t\\)，再透過菲利浦曲線 \\(\\Delta\\pi_t = \\bar{\\nu}\\tilde{Y}_t + \\bar{o}\\) 驅動通膨變化",
    render(el) {
      let R = 2.0, aBar = 0.0, oBar = 0.0, nu = 0.5, piPrev = 2.0;
      el.innerHTML = `
        <div class="sim-presets">
          <button class="preset-btn active" data-p="eq">穩定均衡</button>
          <button class="preset-btn" data-p="oil">石油供給衝擊 (\\(\\bar{o}=+3\\%\\))</button>
          <button class="preset-btn" data-p="covid">Covid 需求暴跌+供給受阻</button>
          <button class="preset-btn" data-p="volcker">央行強力升息壓抑通膨</button>
        </div>
        <div class="sim-layout">
          <div>
            <div class="sim-svg-box"><svg id="sim12-svg" viewBox="0 0 580 310"></svg></div>
            <div class="sim-kpis" id="sim12-kpis"></div>
          </div>
          <div class="sim-controls">
            ${sliderHtml("s12-R", "央行實質利率 \\((R_t)\\)", -1.0, 6.0, 0.25, R, "%")}
            ${sliderHtml("s12-a", "需求衝擊 \\((\\bar{a})\\)", -5.0, 5.0, 0.5, aBar, "%")}
            ${sliderHtml("s12-o", "價格/供給衝擊 \\((\\bar{o})\\)", -3.0, 5.0, 0.5, oBar, "%")}
            ${sliderHtml("s12-pi", "前期通膨率 \\((\\pi_{t-1})\\)", 0.0, 8.0, 0.5, piPrev, "%")}
            <div class="sim-insight" id="sim12-ins"></div>
          </div>
        </div>
      `;
      function update() {
        R = parseFloat(el.querySelector("#s12-R").value);
        aBar = parseFloat(el.querySelector("#s12-a").value);
        oBar = parseFloat(el.querySelector("#s12-o").value);
        piPrev = parseFloat(el.querySelector("#s12-pi").value);
        el.querySelector("#s12-R-val").textContent = R.toFixed(2) + "%";
        el.querySelector("#s12-a-val").textContent = (aBar >= 0 ? "+" : "") + aBar.toFixed(1) + "%";
        el.querySelector("#s12-o-val").textContent = (oBar >= 0 ? "+" : "") + oBar.toFixed(1) + "%";
        el.querySelector("#s12-pi-val").textContent = piPrev.toFixed(1) + "%";

        const b = 1.5, rBar = 2.0;
        const yGap = aBar - b * (R - rBar);
        const dPi = nu * yGap + oBar;
        const piNow = piPrev + dPi;

        // Dual side-by-side: Left IS-MP (0..275), Right Phillips Curve (310..565)
        const H = 310, tp = 30, bp = 40, ph = H - tp - bp;
        const lsx = (y) => 42 + ((y + 8) / 16) * 230;
        const lsy = (r) => tp + ph - ((r + 2) / 9) * ph;
        const isLine = `${lsx(aBar - b * (-1 - rBar))},${lsy(-1)} ${lsx(aBar - b * (6 - rBar))},${lsy(6)}`;

        const rsx = (y) => 332 + ((y + 8) / 16) * 230;
        const rsy = (dp) => tp + ph - ((dp + 6) / 14) * ph;
        const pcLine = `${rsx(-7)},${rsy(nu * -7 + oBar)} ${rsx(7)},${rsy(nu * 7 + oBar)}`;

        el.querySelector("#sim12-svg").innerHTML = `
          <!-- Left IS-MP -->
          <line x1="${lsx(0)}" y1="${tp}" x2="${lsx(0)}" y2="${H - bp}" stroke="var(--border-strong)" stroke-dasharray="3 3" />
          <line x1="42" y1="${H - bp}" x2="275" y2="${H - bp}" stroke="var(--ink-subtle)" stroke-width="1.4" />
          <line x1="42" y1="${tp}" x2="42" y2="${H - bp}" stroke="var(--ink-subtle)" stroke-width="1.4" />
          <polyline fill="none" stroke="var(--p3)" stroke-width="2.5" points="${isLine}" />
          <line x1="42" y1="${lsy(R)}" x2="275" y2="${lsy(R)}" stroke="var(--p1)" stroke-width="2.5" />
          <circle cx="${lsx(yGap)}" cy="${lsy(R)}" r="5.5" fill="var(--p1)" stroke="#fff" stroke-width="1.5" />
          <text x="158" y="18" text-anchor="middle" font-size="11.5" font-weight="800" fill="var(--ink)">1. IS–MP 決定產出缺口</text>
          <text x="270" y="${lsy(R) - 6}" text-anchor="end" font-size="10.5" font-weight="700" fill="var(--p1)">MP (R=${R.toFixed(1)}%)</text>
          <text x="158" y="${H - 12}" text-anchor="middle" font-size="10.5" fill="var(--ink-muted)">產出缺口 = ${yGap.toFixed(1)}%</text>
          <!-- Right Phillips Curve -->
          <line x1="${rsx(0)}" y1="${tp}" x2="${rsx(0)}" y2="${H - bp}" stroke="var(--border-strong)" stroke-dasharray="3 3" />
          <line x1="332" y1="${rsy(0)}" x2="565" y2="${rsy(0)}" stroke="var(--border-strong)" stroke-dasharray="3 3" />
          <line x1="332" y1="${H - bp}" x2="565" y2="${H - bp}" stroke="var(--ink-subtle)" stroke-width="1.4" />
          <line x1="332" y1="${tp}" x2="332" y2="${H - bp}" stroke="var(--ink-subtle)" stroke-width="1.4" />
          <polyline fill="none" stroke="var(--bad)" stroke-width="2.5" points="${pcLine}" />
          <circle cx="${rsx(yGap)}" cy="${rsy(dPi)}" r="5.5" fill="var(--bad)" stroke="#fff" stroke-width="1.5" />
          <text x="448" y="18" text-anchor="middle" font-size="11.5" font-weight="800" fill="var(--ink)">2. 菲利浦曲線 (Phillips Curve)</text>
          <text x="448" y="${H - 12}" text-anchor="middle" font-size="10.5" fill="var(--ink-muted)">產出缺口 → 通膨變動 = ${dPi >= 0 ? "+" : ""}${dPi.toFixed(2)}%</text>
        `;
        el.querySelector("#sim12-kpis").innerHTML = `
          <div class="kpi-card"><span class="kpi-label">短期產出缺口 \\(\\tilde{Y}_t\\)</span><span class="kpi-num">${yGap.toFixed(2)}%</span></div>
          <div class="kpi-card"><span class="kpi-label">通膨變動 \\(\\Delta\\pi_t\\)</span><span class="kpi-num">${dPi >= 0 ? "+" : ""}${dPi.toFixed(2)}%</span></div>
          <div class="kpi-card"><span class="kpi-label">當期通膨率 \\(\\pi_t\\)</span><span class="kpi-num">${piNow.toFixed(2)}%</span></div>
        `;
        el.querySelector("#sim12-ins").innerHTML =
          `<strong>傳導機制：</strong>IS–MP 決定了 <strong>\\(\\tilde{Y}_t = ${yGap.toFixed(2)}\\%\\)</strong>，接著代入菲利浦曲線得到通膨變動 <strong>${dPi >= 0 ? "+" : ""}${dPi.toFixed(2)}%</strong>，使通膨率從 ${piPrev.toFixed(1)}% 變為 <strong>${piNow.toFixed(2)}%</strong>。這就是央行控制利率為何能左右景氣與物價的原因。`;
        if (window.renderMacroMath) window.renderMacroMath(el);
      }
      el.querySelectorAll(".preset-btn").forEach((b) => {
        b.onclick = () => {
          el.querySelectorAll(".preset-btn").forEach((x) => x.classList.remove("active"));
          b.classList.add("active");
          const p = b.getAttribute("data-p");
          if (p === "eq") { R = 2.0; aBar = 0; oBar = 0; piPrev = 2.0; }
          if (p === "oil") { R = 2.0; aBar = 0; oBar = 3.0; piPrev = 2.0; }
          if (p === "covid") { R = 0.5; aBar = -4.5; oBar = 2.5; piPrev = 2.0; }
          if (p === "volcker") { R = 5.0; aBar = 0; oBar = 0; piPrev = 6.0; }
          el.querySelector("#s12-R").value = R;
          el.querySelector("#s12-a").value = aBar;
          el.querySelector("#s12-o").value = oBar;
          el.querySelector("#s12-pi").value = piPrev;
          update();
        };
      });
      el.querySelectorAll("input").forEach((i) => i.addEventListener("input", update));
      update();
    },
  };

  // Ch. 13: AS/AD Framework & Stabilization Policy
  window.MACRO_SIMULATORS[13] = {
    title: "AS/AD 穩定政策與泰勒法則動態收斂模擬器",
    subtitle: "觀察經濟受衝擊後，央行如何透過貨幣政策規則 \\(R_t - \\bar{r} = \\bar{m}(\\pi_t - \\bar{\\pi})\\) 引導產出與通膨沿著 AD 線逐步回到目標均衡",
    render(el) {
      let aBar = 0.0, oBar = 3.0, mBar = 0.8, piTarget = 2.0;
      el.innerHTML = `
        <div class="sim-presets">
          <button class="preset-btn active" data-p="oil">石油供給衝擊 (停滯性通膨)</button>
          <button class="preset-btn" data-p="demand">正向需求衝擊 (過熱)</button>
          <button class="preset-btn" data-p="badpol">錯誤政策 (違反泰勒原則 \\(\\bar{m}=0\\))</button>
        </div>
        <div class="sim-layout">
          <div>
            <div class="sim-svg-box"><svg id="sim13-svg" viewBox="0 0 560 315"></svg></div>
            <div class="sim-kpis" id="sim13-kpis"></div>
          </div>
          <div class="sim-controls">
            ${sliderHtml("s13-a", "需求衝擊 \\((\\bar{a})\\)", -4.0, 4.0, 0.5, aBar, "%")}
            ${sliderHtml("s13-o", "當期供給/價格衝擊 \\((\\bar{o}_1)\\)", -3.0, 5.0, 0.5, oBar, "%")}
            ${sliderHtml("s13-m", "央行積極度 \\((\\bar{m} > 0)\\)", 0.0, 2.0, 0.1, mBar, "")}
            ${sliderHtml("s13-pi", "通膨目標 \\((\\bar{\\pi})\\)", 1.0, 4.0, 0.5, piTarget, "%")}
            <div class="sim-insight" id="sim13-ins"></div>
          </div>
        </div>
      `;
      function update() {
        aBar = parseFloat(el.querySelector("#s13-a").value);
        oBar = parseFloat(el.querySelector("#s13-o").value);
        mBar = parseFloat(el.querySelector("#s13-m").value);
        piTarget = parseFloat(el.querySelector("#s13-pi").value);
        el.querySelector("#s13-a-val").textContent = (aBar >= 0 ? "+" : "") + aBar.toFixed(1) + "%";
        el.querySelector("#s13-o-val").textContent = (oBar >= 0 ? "+" : "") + oBar.toFixed(1) + "%";
        el.querySelector("#s13-m-val").textContent = mBar.toFixed(1);
        el.querySelector("#s13-pi-val").textContent = piTarget.toFixed(1) + "%";

        const b = 1.5, nu = 0.5;
        // Simulate 6 periods: t=1 gets shock aBar and oBar; t>=2 shocks dissipate (o=0, a stays or dissipates)
        // AD: Y = a - b*m*(pi - piBar); AS: pi_t = pi_{t-1} + nu*Y_t + o_t
        // Solve: Y_t = (a - b*m*(pi_{t-1} + o_t - piBar)) / (1 + b*m*nu)
        const traj = [];
        let piPrev = piTarget;
        for (let t = 1; t <= 6; t++) {
          const ot = t === 1 ? oBar : 0;
          const at = t <= 2 ? aBar : aBar * 0.5;
          const denom = 1 + b * mBar * nu;
          const Yt = (at - b * mBar * (piPrev + ot - piTarget)) / denom;
          const Pit = piPrev + nu * Yt + ot;
          traj.push({ t, Yt, Pit });
          piPrev = Pit;
        }

        const W = 560, H = 315, pad = { l: 55, r: 24, t: 26, b: 40 };
        const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
        const sx = (y) => pad.l + ((y + 8) / 16) * pw;
        const sy = (p) => pad.t + ph - ((p + 1) / 11) * ph; // -1 to 10

        const adSlopePt = (pVal) => `${sx(aBar - b * mBar * (pVal - piTarget))},${sy(pVal)}`;
        const adLine = `${adSlopePt(-0.5)} ${adSlopePt(9.5)}`;
        const asLine1 = `${sx(-7)},${sy(piTarget + nu * -7 + oBar)} ${sx(7)},${sy(piTarget + nu * 7 + oBar)}`;
        const asBase = `${sx(-7)},${sy(piTarget + nu * -7)} ${sx(7)},${sy(piTarget + nu * 7)}`;

        let dots = "";
        let prevLx = null, prevLy = null;
        traj.forEach((pt, idx) => {
          const cx = sx(pt.Yt), cy = sy(pt.Pit);
          dots += `<circle cx="${cx}" cy="${cy}" r="${idx === 0 ? 6 : 4.5}" fill="${idx === 0 ? "var(--p3)" : "var(--p1)"}" stroke="#fff" stroke-width="1.5" />`;
          if (idx < 3) {
            const tooClose = prevLx !== null && Math.hypot(cx - prevLx, cy - prevLy) < 8;
            if (!tooClose) {
              const lbl = mBar <= 0 && idx === 0 ? "t=1..6 (停滯)" : `t=${pt.t}`;
              dots += `<text x="${cx + 7}" y="${cy - 5}" font-size="10.5" font-weight="700" fill="var(--ink)">${lbl}</text>`;
              prevLx = cx;
              prevLy = cy;
            }
          }
        });

        el.querySelector("#sim13-svg").innerHTML = `
          <line x1="${sx(0)}" y1="${pad.t}" x2="${sx(0)}" y2="${H - pad.b}" stroke="var(--border-strong)" stroke-dasharray="4 3" />
          <line x1="${pad.l}" y1="${sy(piTarget)}" x2="${W - pad.r}" y2="${sy(piTarget)}" stroke="var(--border-strong)" stroke-dasharray="4 3" />
          <line x1="${pad.l}" y1="${H - pad.b}" x2="${W - pad.r}" y2="${H - pad.b}" stroke="var(--ink-subtle)" stroke-width="1.5" />
          <line x1="${pad.l}" y1="${pad.t}" x2="${pad.l}" y2="${H - pad.b}" stroke="var(--ink-subtle)" stroke-width="1.5" />
          <polyline fill="none" stroke="var(--ink-subtle)" stroke-width="1.5" stroke-dasharray="4 4" points="${asBase}" />
          <polyline fill="none" stroke="var(--bad)" stroke-width="2.5" points="${asLine1}" />
          <polyline fill="none" stroke="var(--p1)" stroke-width="3" points="${adLine}" />
          ${dots}
          <text x="${W - pad.r - 5}" y="${pad.t + 16}" text-anchor="end" font-size="11" font-weight="700" fill="var(--p1)">AD 曲線 (m=${mBar.toFixed(1)})</text>
          <text x="${W - pad.r - 5}" y="${pad.t + 34}" text-anchor="end" font-size="11" font-weight="700" fill="var(--bad)">AS1 曲線 (含衝擊 o1)</text>
          <text x="${pad.l + pw / 2}" y="${H - 10}" text-anchor="middle" font-size="11" fill="var(--ink-muted)">短期產出缺口 (%)</text>
          <text x="15" y="${pad.t + ph / 2}" transform="rotate(-90 15 ${pad.t + ph / 2})" text-anchor="middle" font-size="11" fill="var(--ink-muted)">通貨膨脹率 (%)</text>
        `;
        const p1 = traj[0], p6 = traj[5];
        el.querySelector("#sim13-kpis").innerHTML = `
          <div class="kpi-card"><span class="kpi-label">第 1 期產出 \\(\\tilde{Y}_1\\)</span><span class="kpi-num">${p1.Yt.toFixed(2)}%</span></div>
          <div class="kpi-card"><span class="kpi-label">第 1 期通膨 \\(\\pi_1\\)</span><span class="kpi-num">${p1.Pit.toFixed(2)}%</span></div>
          <div class="kpi-card"><span class="kpi-label">第 6 期通膨 \\(\\pi_6\\)</span><span class="kpi-num">${p6.Pit.toFixed(2)}%</span></div>
        `;
        el.querySelector("#sim13-ins").innerHTML = mBar <= 0
          ? `<strong style="color:var(--bad)">違反泰勒原則警告！</strong>當 \\(\\bar{m} = 0\\) 時，AD 曲線變成垂直線，央行不針對通膨升息（實質利率不升反降），通膨將永遠停留在高點無法收斂！`
          : `<strong>AS/AD 收斂機制：</strong>第 1 期衝擊後，通膨跳升至 ${p1.Pit.toFixed(2)}%，央行依據規則提高實質利率，刻意製造適度負產出缺口（\\(\\tilde{Y}_1 = ${p1.Yt.toFixed(2)}\\%\\)），使後續各期通膨沿著 AD 線逐步降回目標 ${piTarget.toFixed(1)}%（第 6 期降至 ${p6.Pit.toFixed(2)}%）。`;
        if (window.renderMacroMath) window.renderMacroMath(el);
      }
      el.querySelectorAll(".preset-btn").forEach((b) => {
        b.onclick = () => {
          el.querySelectorAll(".preset-btn").forEach((x) => x.classList.remove("active"));
          b.classList.add("active");
          const p = b.getAttribute("data-p");
          if (p === "oil") { aBar = 0; oBar = 3.0; mBar = 0.8; }
          if (p === "demand") { aBar = 3.0; oBar = 0; mBar = 0.8; }
          if (p === "badpol") { aBar = 0; oBar = 3.0; mBar = 0.0; }
          el.querySelector("#s13-a").value = aBar;
          el.querySelector("#s13-o").value = oBar;
          el.querySelector("#s13-m").value = mBar;
          update();
        };
      });
      el.querySelectorAll("input").forEach((i) => i.addEventListener("input", update));
      update();
    },
  };

  // Ch. 14: Financial Crises, Credit Spread f̄ & Zero Lower Bound (ZLB)
  window.MACRO_SIMULATORS[14] = {
    title: "金融危機、信用利差 \\((\\bar{f})\\) 與零利率下限 (ZLB) 模擬器",
    subtitle: "模擬金融摩擦 \\(\\bar{f}\\) 飆升如何重創 IS 曲線、觸發名目利率零下限陷阱，以及財政擴張與量化寬鬆 (QE) 的救援效果",
    render(el) {
      let fBar = 4.0, zlbOn = true, fiscal = 0.0, qe = 0.0;
      el.innerHTML = `
        <div class="sim-presets">
          <button class="preset-btn active" data-p="crisis">金融危機爆發 (未救市)</button>
          <button class="preset-btn" data-p="rescue">啟動 QE + 財政刺激救市</button>
        </div>
        <div class="sim-layout">
          <div>
            <div class="sim-svg-box"><svg id="sim14-svg" viewBox="0 0 560 295"></svg></div>
            <div class="sim-kpis" id="sim14-kpis"></div>
          </div>
          <div class="sim-controls">
            ${sliderHtml("s14-f", "金融摩擦 / 信用利差衝擊 \\((\\bar{f})\\)", 0.0, 6.0, 0.25, fBar, "%")}
            ${sliderHtml("s14-g", "政府財政刺激 \\((\\Delta\\bar{a}_g)\\)", 0.0, 5.0, 0.5, fiscal, "%")}
            ${sliderHtml("s14-qe", "央行 QE 壓低利差效果 \\((\\Delta\\bar{f})\\)", 0.0, 3.0, 0.25, qe, "%")}
            <label class="toggle-chip"><input type="checkbox" id="s14-zlb" checked> 啟用名目利率零下限 (ZLB: \\(i \\ge 0\\))</label>
            <div class="sim-insight" id="sim14-ins"></div>
          </div>
        </div>
      `;
      function update() {
        fBar = parseFloat(el.querySelector("#s14-f").value);
        fiscal = parseFloat(el.querySelector("#s14-g").value);
        qe = parseFloat(el.querySelector("#s14-qe").value);
        zlbOn = el.querySelector("#s14-zlb").checked;
        el.querySelector("#s14-f-val").textContent = fBar.toFixed(2) + "%";
        el.querySelector("#s14-g-val").textContent = "+" + fiscal.toFixed(1) + "%";
        el.querySelector("#s14-qe-val").textContent = "-" + qe.toFixed(2) + "%";

        const netF = Math.max(0, fBar - qe);
        const rBar = 2.0, b = 1.5, pi = 1.0;
        const desiredNomI = 0.5; // central bank cuts aggressively
        const desiredRealR = desiredNomI - pi; // -0.5%
        // If CB wants R even lower to offset netF: R_ideal = rBar - netF + fiscal/b
        const rIdeal = rBar - netF + fiscal / b;
        const minRealR = zlbOn ? -pi : -6.0;
        const actualR = Math.max(minRealR, Math.min(2.0, rIdeal));
        const yGap = fiscal - b * (actualR + netF - rBar);

        const W = 560, H = 295, pad = { l: 55, r: 24, t: 24, b: 38 };
        const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
        const sx = (y) => pad.l + ((y + 10) / 16) * pw;
        const sy = (r) => pad.t + ph - ((r + 4) / 10) * ph;

        const isBase = `${sx(0 - b * (-2 - rBar))},${sy(-2)} ${sx(0 - b * (5 - rBar))},${sy(5)}`;
        const isShock = `${sx(fiscal - b * (-2 + netF - rBar))},${sy(-2)} ${sx(fiscal - b * (5 + netF - rBar))},${sy(5)}`;

        el.querySelector("#sim14-svg").innerHTML = `
          <line x1="${sx(0)}" y1="${pad.t}" x2="${sx(0)}" y2="${H - pad.b}" stroke="var(--border-strong)" stroke-dasharray="4 3" />
          <line x1="${pad.l}" y1="${sy(minRealR)}" x2="${W - pad.r}" y2="${sy(minRealR)}" stroke="var(--bad)" stroke-width="1.8" stroke-dasharray="5 3" />
          <line x1="${pad.l}" y1="${H - pad.b}" x2="${W - pad.r}" y2="${H - pad.b}" stroke="var(--ink-subtle)" stroke-width="1.5" />
          <line x1="${pad.l}" y1="${pad.t}" x2="${pad.l}" y2="${H - pad.b}" stroke="var(--ink-subtle)" stroke-width="1.5" />
          <polyline fill="none" stroke="var(--ink-subtle)" stroke-width="1.8" stroke-dasharray="4 4" points="${isBase}" />
          <polyline fill="none" stroke="var(--p3)" stroke-width="3" points="${isShock}" />
          <line x1="${pad.l}" y1="${sy(actualR)}" x2="${W - pad.r}" y2="${sy(actualR)}" stroke="var(--p1)" stroke-width="2.4" />
          <circle cx="${sx(yGap)}" cy="${sy(actualR)}" r="6" fill="var(--p1)" stroke="#fff" stroke-width="2" />
          <text x="${W - pad.r - 5}" y="${sy(minRealR) - 6}" text-anchor="end" font-size="10.5" font-weight="700" fill="var(--bad)">${zlbOn ? "ZLB 實質利率下限 (-1%)" : "無 ZLB 限制"}</text>
          <text x="${pad.l + pw / 2}" y="${H - 10}" text-anchor="middle" font-size="11" fill="var(--ink-muted)">短期產出缺口 = ${yGap.toFixed(2)}%</text>
        `;
        const zlbHit = zlbOn && rIdeal < minRealR;
        el.querySelector("#sim14-kpis").innerHTML = `
          <div class="kpi-card"><span class="kpi-label">淨信用利差 \\((\\bar{f}-\\text{QE})\\)</span><span class="kpi-num">${netF.toFixed(2)}%</span></div>
          <div class="kpi-card"><span class="kpi-label">短期產出缺口 \\(\\tilde{Y}_t\\)</span><span class="kpi-num" style="color:${yGap < -2 ? "var(--bad)" : "var(--ink)"}">${yGap.toFixed(2)}%</span></div>
          <div class="kpi-card"><span class="kpi-label">是否觸及 ZLB</span><span class="kpi-num">${zlbHit ? "是 (傳統降息失效)" : "否"}</span></div>
        `;
        el.querySelector("#sim14-ins").innerHTML = zlbHit
          ? `<strong style="color:var(--bad)">陷入 ZLB 流動性陷阱！</strong>因為名目利率不能低於 0%（若通膨 1%，實質利率最低只能降到 -1%），無法完全抵銷 ${netF.toFixed(2)}% 的信用利差，導致產出缺口維持在 <strong>${yGap.toFixed(2)}%</strong>。此時必須靠「財政擴張」或「QE」才能把經濟拉回潛在產出！`
          : `<strong>危機化解：</strong>透過財政擴張與 QE 雙管齊下，產出缺口維持在 <strong>${yGap.toFixed(2)}%</strong>，成功避開了深度通縮螺旋。`;
        if (window.renderMacroMath) window.renderMacroMath(el);
      }
      el.querySelectorAll(".preset-btn").forEach((b) => {
        b.onclick = () => {
          el.querySelectorAll(".preset-btn").forEach((x) => x.classList.remove("active"));
          b.classList.add("active");
          const p = b.getAttribute("data-p");
          if (p === "crisis") { fBar = 4.5; fiscal = 0; qe = 0; }
          if (p === "rescue") { fBar = 4.5; fiscal = 3.0; qe = 2.0; }
          el.querySelector("#s14-f").value = fBar;
          el.querySelector("#s14-g").value = fiscal;
          el.querySelector("#s14-qe").value = qe;
          update();
        };
      });
      el.querySelectorAll("input").forEach((i) => i.addEventListener("input", update));
      update();
    },
  };

  // Ch. 15: DSGE Impulse Response Functions (IRF)
  window.MACRO_SIMULATORS[15] = {
    title: "DSGE 模型脈衝反應函數 (IRF) 比較器",
    subtitle: "切換衝擊類型與價格黏性假設，比較「實質景氣循環 (RBC 彈性價格)」與「新凱因斯 (黏性價格)」的動態差異",
    render(el) {
      let shock = "tfp", sticky = true;
      el.innerHTML = `
        <div class="sim-presets">
          <button class="preset-btn active" data-sh="tfp">正向生產力衝擊 (TFP ↑)</button>
          <button class="preset-btn" data-sh="mon">緊縮性貨幣衝擊 (升息 ↑)</button>
          <button class="preset-btn" data-sh="dem">正向需求衝擊 (消費 ↑)</button>
        </div>
        <div style="margin-bottom:12px">
          <label class="toggle-chip"><input type="checkbox" id="s15-sticky" checked> 啟用新凱因斯「價格黏性」(取消勾選則為 RBC 彈性價格)</label>
        </div>
        <div class="sim-svg-box"><svg id="sim15-svg" viewBox="0 0 580 310"></svg></div>
        <div class="sim-insight" id="sim15-ins"></div>
      `;

      function getIrf() {
        const T = 12;
        const y = [], pi = [], l = [], r = [];
        for (let t = 0; t <= T; t++) {
          const decay = t === 0 ? 0 : Math.pow(0.72, t - 1);
          if (shock === "tfp") {
            if (sticky) {
              y.push(t === 0 ? 0 : 1.6 * decay);
              pi.push(t === 0 ? 0 : -0.6 * decay);
              l.push(t === 0 ? 0 : -0.4 * decay); // sticky demand rises slowly so hours dip briefly
              r.push(t === 0 ? 0 : -0.5 * decay);
            } else {
              y.push(t === 0 ? 0 : 2.2 * decay);
              pi.push(0); // money neutrality
              l.push(t === 0 ? 0 : 0.8 * decay); // intertemporal substitution
              r.push(t === 0 ? 0 : 0.6 * decay);
            }
          } else if (shock === "mon") {
            if (sticky) {
              y.push(t === 0 ? 0 : -1.8 * decay);
              pi.push(t === 0 ? 0 : -0.9 * decay);
              l.push(t === 0 ? 0 : -1.5 * decay);
              r.push(t === 0 ? 0 : 1.2 * decay);
            } else {
              y.push(0); // Classical dichotomy in flexible price RBC
              pi.push(t === 0 ? 0 : -1.5 * decay);
              l.push(0);
              r.push(0);
            }
          } else {
            if (sticky) {
              y.push(t === 0 ? 0 : 1.9 * decay);
              pi.push(t === 0 ? 0 : 0.8 * decay);
              l.push(t === 0 ? 0 : 1.6 * decay);
              r.push(t === 0 ? 0 : 0.7 * decay);
            } else {
              y.push(t === 0 ? 0 : 0.5 * decay);
              pi.push(0);
              l.push(t === 0 ? 0 : 0.4 * decay);
              r.push(t === 0 ? 0 : 1.4 * decay);
            }
          }
        }
        return { y, pi, l, r };
      }

      function miniPlot(arr, title, col, ox, oy, pw, ph) {
        const sx = (i) => ox + (i / 12) * pw;
        const sy = (v) => oy + ph / 2 - (v / 2.5) * (ph / 2);
        const pts = arr.map((v, i) => `${sx(i).toFixed(1)},${sy(v).toFixed(1)}`).join(" ");
        return `
          <rect x="${ox}" y="${oy}" width="${pw}" height="${ph}" rx="6" fill="var(--surface)" stroke="var(--border)" />
          <line x1="${ox}" y1="${oy + ph / 2}" x2="${ox + pw}" y2="${oy + ph / 2}" stroke="var(--border-strong)" stroke-dasharray="3 3" />
          <polyline fill="none" stroke="${col}" stroke-width="2.5" points="${pts}" />
          <text x="${ox + 8}" y="${oy + 16}" font-size="11" font-weight="800" fill="var(--ink)">${title}</text>
        `;
      }

      function update() {
        sticky = el.querySelector("#s15-sticky").checked;
        const { y, pi, l, r } = getIrf();
        el.querySelector("#sim15-svg").innerHTML = `
          ${miniPlot(y, "總產出 Y 偏離 (%)", "var(--p1)", 14, 14, 266, 132)}
          ${miniPlot(pi, "通貨膨脹率偏離 (%)", "var(--bad)", 300, 14, 266, 132)}
          ${miniPlot(l, "勞動工時 L 偏離 (%)", "var(--p2)", 14, 162, 266, 132)}
          ${miniPlot(r, "實質利率 R 偏離 (%)", "var(--p3)", 300, 162, 266, 132)}
        `;
        const msgMap = {
          tfp: sticky
            ? "在<strong>黏性價格 (新凱因斯)</strong>下，技術進步雖然提高產出，但因為廠商未能立即降價以刺激足額需求，短期勞動工時反而可能微幅下降。"
            : "在<strong>彈性價格 (RBC)</strong>下，技術進步提高實質工資與利率，家計透過跨期替代增加工時，產出大幅躍升，貨幣與通膨維持中性。",
          mon: sticky
            ? "在<strong>黏性價格</strong>下，央行升息推高實質利率，壓低消費與投資，導致產出與就業顯著下滑，展現貨幣非中性。"
            : "在<strong>彈性價格 (RBC)</strong>下，貨幣政策具「完全中性」，升息只改變物價與通膨，實質產出、工時與實質利率完全不動（平線）！",
          dem: sticky
            ? "在<strong>黏性價格</strong>下，需求增加拉動廠商增產與增僱勞工，同時推升通膨與利率。"
            : "在<strong>彈性價格</strong>下，市場已處於充分就業，需求增加主要由實質利率大幅上升來擠出其他支出，產出增幅有限。"
        };
        el.querySelector("#sim15-ins").innerHTML = `<strong>DSGE 脈衝反應解析：</strong>${msgMap[shock]}`;
      }

      el.querySelectorAll(".preset-btn").forEach((b) => {
        b.onclick = () => {
          el.querySelectorAll(".preset-btn").forEach((x) => x.classList.remove("active"));
          b.classList.add("active");
          shock = b.getAttribute("data-sh");
          update();
        };
      });
      el.querySelector("#s15-sticky").addEventListener("change", update);
      update();
    },
  };
})();
