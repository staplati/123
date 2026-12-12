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

  // Ch. 13: Open-Economy National Income Identity & BOP (CA = Sp + (T-G) - I)
  window.INTL_SIMULATORS[13] = {
    title: "開放經濟國民所得恆等式與「雙赤字」拆解器",
    subtitle: "調整民間儲蓄 Sp、國內投資 I 與政府預算餘額 (T-G)，即時觀察經常帳 CA 與資本／金融帳流向",
    render(el) {
      let sp = 20, inv = 18, govBal = -4;
      el.innerHTML = `
        <div class="sim-layout">
          <div>
            <div class="sim-svg-box"><svg id="sim13-svg" viewBox="0 0 560 300"></svg></div>
            <div class="sim-kpis" id="sim13-kpis"></div>
          </div>
          <div class="sim-controls">
            ${sliderHtml("s13-sp", "民間儲蓄 Sp (% GDP)", 10, 32, 1, sp, "%")}
            ${sliderHtml("s13-inv", "國內投資 I (% GDP)", 10, 30, 1, inv, "%")}
            ${sliderHtml("s13-gb", "政府預算餘額 (T - G, % GDP)", -10, 6, 1, govBal, "%")}
            <div class="sim-insight" id="sim13-ins"></div>
          </div>
        </div>
      `;
      function update() {
        sp = parseFloat(el.querySelector("#s13-sp").value);
        inv = parseFloat(el.querySelector("#s13-inv").value);
        govBal = parseFloat(el.querySelector("#s13-gb").value);
        el.querySelector("#s13-sp-val").textContent = sp.toFixed(0) + "%";
        el.querySelector("#s13-inv-val").textContent = inv.toFixed(0) + "%";
        el.querySelector("#s13-gb-val").textContent = (govBal >= 0 ? "+" : "") + govBal.toFixed(0) + "%";

        const natSav = sp + govBal;
        const ca = natSav - inv; // CA = S - I = Sp + (T - G) - I
        const fa = ca; // FA = Net financial outflows = CA (in textbook BOP convention: CA + KA = FA)

        const W = 560, H = 300, pad = { l: 50, r: 24, t: 24, b: 40 };
        const ph = H - pad.t - pad.b;
        const minV = -15, maxV = 35;
        const sy = (v) => pad.t + ph - ((v - minV) / (maxV - minV)) * ph;
        const y0 = sy(0);

        function bar(x, w, v, col, lbl) {
          const top = v >= 0 ? sy(v) : y0;
          const h = Math.abs(sy(v) - y0);
          return `
            <rect x="${x}" y="${top}" width="${w}" height="${Math.max(2, h)}" fill="${col}" rx="4" />
            <text x="${x + w / 2}" y="${v >= 0 ? top - 6 : top + h + 14}" text-anchor="middle" font-size="11.5" font-weight="800" fill="${col}">${v >= 0 ? "+" : ""}${v.toFixed(0)}%</text>
            <text x="${x + w / 2}" y="${H - 12}" text-anchor="middle" font-size="11" font-weight="700" fill="var(--ink)">${lbl}</text>
          `;
        }

        el.querySelector("#sim13-svg").innerHTML = `
          ${svgGrid(W, H, pad, 4, 5)}
          <line x1="${pad.l}" y1="${y0}" x2="${W - pad.r}" y2="${y0}" stroke="var(--ink)" stroke-width="1.5" />
          ${bar(75, 72, sp, "var(--p1)", "民間儲蓄 Sp")}
          ${bar(175, 72, govBal, govBal >= 0 ? "var(--good)" : "var(--bad)", "政府餘額 T-G")}
          ${bar(275, 72, inv, "var(--warn)", "國內投資 I")}
          ${bar(395, 86, ca, ca >= 0 ? "var(--p2)" : "var(--bad)", "經常帳 CA")}
        `;

        el.querySelector("#sim13-kpis").innerHTML = `
          <div class="kpi-card"><span class="kpi-label">國民總儲蓄 \\(S = S_p + (T-G)\\)</span><span class="kpi-num">${natSav.toFixed(0)}% GDP</span></div>
          <div class="kpi-card"><span class="kpi-label">經常帳餘額 \\(CA = S - I\\)</span><span class="kpi-num" style="color:${ca >= 0 ? "var(--good)" : "var(--bad)"}">${ca >= 0 ? "+" : ""}${ca.toFixed(0)}% GDP</span></div>
          <div class="kpi-card"><span class="kpi-label">淨外國資產變動 (FA)</span><span class="kpi-num">${fa >= 0 ? "淨貸出 +" : "淨借入 "}${fa.toFixed(0)}%</span></div>
        `;
        el.querySelector("#sim13-ins").innerHTML =
          `<strong>模型解讀：</strong>恆等式 \\(CA = S_p + (T - G) - I\\) 揭示了為何一國的貿易逆差往往根源於儲蓄與投資失衡：當政府預算赤字擴大（\\(T - G = ${govBal}\\%\\)）且民間儲蓄不足以支應投資時，經常帳出現 <strong>${ca.toFixed(0)}% GDP</strong>，即形成「雙赤字（Twin Deficits）」，必須透過金融帳向海外淨借入資金。`;
        applyMath(el);
      }
      el.querySelectorAll("input").forEach((i) => i.addEventListener("input", update));
      update();
    },
  };

  // Ch. 14: Uncovered Interest Parity (UIP) & FX Equilibrium
  window.INTL_SIMULATORS[14] = {
    title: "外匯市場均衡：未拋補利率平價（UIP）互動圖解",
    subtitle: "調整本國利率 R、外國利率 R* 與未來預期匯率 Ee，觀察即期匯率 E 如何瞬間跳動使兩幣資產預期報酬相等",
    render(el) {
      let rHome = 4.0, rFor = 3.0, eExp = 1.10;
      el.innerHTML = `
        <div class="sim-layout">
          <div>
            <div class="sim-svg-box"><svg id="sim14-svg" viewBox="0 0 560 300"></svg></div>
            <div class="sim-kpis" id="sim14-kpis"></div>
          </div>
          <div class="sim-controls">
            ${sliderHtml("s14-rh", "本國貨幣存款利率 R (%)", 0.5, 8.0, 0.25, rHome, "%")}
            ${sliderHtml("s14-rf", "外國貨幣存款利率 R* (%)", 0.5, 8.0, 0.25, rFor, "%")}
            ${sliderHtml("s14-ee", "未來預期匯率 Ee (本幣/外幣)", 0.90, 1.30, 0.02, eExp, "")}
            <div class="sim-insight" id="sim14-ins"></div>
          </div>
        </div>
      `;
      function update() {
        rHome = parseFloat(el.querySelector("#s14-rh").value);
        rFor = parseFloat(el.querySelector("#s14-rf").value);
        eExp = parseFloat(el.querySelector("#s14-ee").value);
        el.querySelector("#s14-rh-val").textContent = rHome.toFixed(2) + "%";
        el.querySelector("#s14-rf-val").textContent = rFor.toFixed(2) + "%";
        el.querySelector("#s14-ee-val").textContent = eExp.toFixed(2);

        // UIP approx: R = R* + (Ee - E)/E => E = Ee / (1 + (R - R*)/100)
        const eEq = eExp / (1 + (rHome - rFor) / 100);
        const expDep = ((eExp - eEq) / eEq) * 100;

        const W = 560, H = 300, pad = { l: 50, r: 24, t: 24, b: 38 };
        const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
        const minRet = -12, maxRet = 20;
        const minE = 0.85, maxE = 1.40;
        const sx = (ret) => pad.l + ((ret - minRet) / (maxRet - minRet)) * pw;
        const sy = (e) => pad.t + ph - ((e - minE) / (maxE - minE)) * ph;

        // Curve: retF(E) = R* + 100 * (Ee - E)/E
        const curvePts = [];
        for (let e = 0.88; e <= 1.38; e += 0.02) {
          const ret = rFor + 100 * ((eExp - e) / e);
          if (ret >= minRet && ret <= maxRet) {
            curvePts.push(`${sx(ret).toFixed(1)},${sy(e).toFixed(1)}`);
          }
        }

        el.querySelector("#sim14-svg").innerHTML = `
          ${svgGrid(W, H, pad, 5, 5)}
          <line x1="${sx(rHome)}" y1="${pad.t}" x2="${sx(rHome)}" y2="${H - pad.b}" stroke="var(--p1)" stroke-width="2.8" />
          <text x="${sx(rHome) + 6}" y="${pad.t + 16}" font-size="11.5" font-weight="800" fill="var(--p1)">本幣報酬 R = ${rHome.toFixed(2)}%</text>
          <polyline fill="none" stroke="var(--p3)" stroke-width="2.8" points="${curvePts.join(" ")}" />
          <text x="${sx(rFor + 6)}" y="${sy(eExp * 0.94)}" font-size="11.5" font-weight="800" fill="var(--p3)">外幣預期報酬 R* + (Ee-E)/E</text>
          <line x1="${pad.l}" y1="${sy(eEq)}" x2="${sx(rHome)}" y2="${sy(eEq)}" stroke="var(--ink-subtle)" stroke-dasharray="4 3" />
          <circle cx="${sx(rHome)}" cy="${sy(eEq)}" r="6.5" fill="var(--good)" />
          <text x="${sx(rHome) + 8}" y="${sy(eEq) - 8}" font-size="11.5" font-weight="800" fill="var(--ink)">均衡即期匯率 E = ${eEq.toFixed(3)}</text>
          <text x="${pad.l + pw / 2}" y="${H - 8}" text-anchor="middle" font-size="11" fill="var(--ink-muted)">本幣計價報酬率 (%)</text>
          <text x="14" y="${pad.t + ph / 2}" transform="rotate(-90 14 ${pad.t + ph / 2})" text-anchor="middle" font-size="11" fill="var(--ink-muted)">即期匯率 E (本幣/外幣)</text>
        `;

        el.querySelector("#sim14-kpis").innerHTML = `
          <div class="kpi-card"><span class="kpi-label">均衡即期匯率 \\(E\\)</span><span class="kpi-num">${eEq.toFixed(3)}</span></div>
          <div class="kpi-card"><span class="kpi-label">預期本幣貶值率</span><span class="kpi-num">${expDep >= 0 ? "+" : ""}${expDep.toFixed(2)}%</span></div>
          <div class="kpi-card"><span class="kpi-label">匯率方向解讀</span><span class="kpi-num" style="font-size:0.9rem">${eEq < eExp ? "E 下降 = 本幣升值" : eEq > eExp ? "E 上升 = 本幣貶值" : "無匯差預期"}</span></div>
        `;
        el.querySelector("#sim14-ins").innerHTML =
          `<strong>模型解讀：</strong>注意在 Krugman 定義下，\\(E\\) 為「一單位外幣兌本幣價格」，因此 <strong>\\(E\\) 下降代表本幣升值</strong>！當本國利率 \\(R = ${rHome.toFixed(2)}\\%\\) 高於外國 \\(R^* = ${rFor.toFixed(2)}\\%\\) 時，即期本幣必須升值至 \\(E = ${eEq.toFixed(3)} < E^e\\)，使市場預期未來本幣貶值 \\(${expDep.toFixed(2)}\\%\\) 來剛好抵銷利差、達成外匯市場無套利均衡。`;
        applyMath(el);
      }
      el.querySelectorAll("input").forEach((i) => i.addEventListener("input", update));
      update();
    },
  };

  // Ch. 15: Money Market + FX Overshooting Path
  window.INTL_SIMULATORS[15] = {
    title: "貨幣供給擴張與 Dornbusch 匯率過度反應（Overshooting）",
    subtitle: "模擬永久性增加貨幣供給 M，觀察短期價格黏性如何迫使利率驟降並造成匯率「先超貶、後緩步升回」",
    render(el) {
      let dmPct = 15, sticky = 0.7;
      el.innerHTML = `
        <div class="sim-layout">
          <div>
            <div class="sim-svg-box"><svg id="sim15-svg" viewBox="0 0 560 300"></svg></div>
            <div class="sim-kpis" id="sim15-kpis"></div>
          </div>
          <div class="sim-controls">
            ${sliderHtml("s15-dm", "永久性貨幣供給增幅 dM/M", 0, 30, 2, dmPct, "%")}
            ${sliderHtml("s15-st", "短期物價黏性係數 (0=完全彈性, 1=極度黏性)", 0.1, 1.0, 0.1, sticky, "")}
            <div class="sim-insight" id="sim15-ins"></div>
          </div>
        </div>
      `;
      function update() {
        dmPct = parseFloat(el.querySelector("#s15-dm").value);
        sticky = parseFloat(el.querySelector("#s15-st").value);
        el.querySelector("#s15-dm-val").textContent = "+" + dmPct.toFixed(0) + "%";
        el.querySelector("#s15-st-val").textContent = sticky.toFixed(1);

        const e0 = 100;
        const eLR = 100 + dmPct; // Long-run neutral jump
        const overshoot = dmPct * (1 + 0.65 * sticky);
        const eSR = 100 + overshoot;

        const W = 560, H = 300, pad = { l: 50, r: 24, t: 24, b: 38 };
        const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
        const T = 10;
        const sx = (t) => pad.l + (t / T) * pw;
        const sy = (v) => pad.t + ph - ((v - 95) / 65) * ph;

        const ePts = [`${sx(0).toFixed(1)},${sy(e0).toFixed(1)}`, `${sx(1.5).toFixed(1)},${sy(e0).toFixed(1)}`];
        const pPts = [`${sx(0).toFixed(1)},${sy(100).toFixed(1)}`, `${sx(1.5).toFixed(1)},${sy(100).toFixed(1)}`];
        for (let t = 1.5; t <= T; t += 0.4) {
          const prog = 1 - Math.exp(-0.45 * (t - 1.5));
          const et = eSR - (eSR - eLR) * prog;
          const pt = 100 + dmPct * prog;
          ePts.push(`${sx(t).toFixed(1)},${sy(et).toFixed(1)}`);
          pPts.push(`${sx(t).toFixed(1)},${sy(pt).toFixed(1)}`);
        }

        el.querySelector("#sim15-svg").innerHTML = `
          ${svgGrid(W, H, pad, 5, 5)}
          <line x1="${pad.l}" y1="${sy(eLR)}" x2="${W - pad.r}" y2="${sy(eLR)}" stroke="var(--ink-subtle)" stroke-dasharray="5 3" stroke-width="1.5" />
          <text x="${W - pad.r - 130}" y="${sy(eLR) - 6}" font-size="10.5" fill="var(--ink-muted)">長期新均衡 (${eLR.toFixed(0)})</text>
          <polyline fill="none" stroke="var(--p3)" stroke-width="3" points="${ePts.join(" ")}" />
          <text x="${sx(2.2)}" y="${sy(eSR) - 8}" font-size="11.5" font-weight="800" fill="var(--p3)">匯率 E (短期跳升過度反應至 ${eSR.toFixed(1)})</text>
          <polyline fill="none" stroke="var(--p1)" stroke-width="2.6" stroke-dasharray="6 3" points="${pPts.join(" ")}" />
          <text x="${sx(6.5)}" y="${sy(100 + dmPct * 0.7) + 16}" font-size="11" font-weight="700" fill="var(--p1)">物價水準 P (緩慢調整)</text>
          <text x="${pad.l + pw / 2}" y="${H - 8}" text-anchor="middle" font-size="11" fill="var(--ink-muted)">時間 t (於 t0 宣布永久貨幣擴張)</text>
          <text x="14" y="${pad.t + ph / 2}" transform="rotate(-90 14 ${pad.t + ph / 2})" text-anchor="middle" font-size="11" fill="var(--ink-muted)">指數 (基準 = 100)</text>
        `;

        el.querySelector("#sim15-kpis").innerHTML = `
          <div class="kpi-card"><span class="kpi-label">長期均衡匯率 \\(E_{LR}\\)</span><span class="kpi-num">${eLR.toFixed(1)} (+${dmPct}%)</span></div>
          <div class="kpi-card"><span class="kpi-label">短期瞬間匯率 \\(E_{SR}\\)</span><span class="kpi-num" style="color:var(--bad)">${eSR.toFixed(1)} (+${overshoot.toFixed(1)}%)</span></div>
          <div class="kpi-card"><span class="kpi-label">過度反應幅度</span><span class="kpi-num">${(overshoot - dmPct).toFixed(1)}%</span></div>
        `;
        el.querySelector("#sim15-ins").innerHTML =
          `<strong>模型解讀：</strong>因為短期物價 \\(P\\) 具有黏性無法立即跳升，實質貨幣餘額 \\(M/P\\) 暫時大增壓低本國利率 \\(R\\)。為使高於外國的期待報酬維持 UIP 均衡，即期匯率必須在短期內<strong>過度貶值（Overshoot）</strong>至 \\(${eSR.toFixed(1)}\\)（超過長期均衡 \\(${eLR.toFixed(1)}\\)），市場才能預期本幣未來緩慢升值回來，解釋為何現實中浮動匯率波動遠劇烈於物價！`;
        applyMath(el);
      }
      el.querySelectorAll("input").forEach((i) => i.addEventListener("input", update));
      update();
    },
  };

  // Ch. 16: PPP, Fisher Effect & Real Exchange Rate
  window.INTL_SIMULATORS[16] = {
    title: "長期購買力平價（PPP）、費雪效應與實質匯率模擬器",
    subtitle: "調整本國貨幣成長率與實質匯率衝擊，觀察通膨、名目利率（費雪效應）與長期名目匯率貶值趨勢",
    render(el) {
      let muHome = 6.0, muFor = 2.0, qShock = 1.00;
      el.innerHTML = `
        <div class="sim-layout">
          <div>
            <div class="sim-svg-box"><svg id="sim16-svg" viewBox="0 0 560 300"></svg></div>
            <div class="sim-kpis" id="sim16-kpis"></div>
          </div>
          <div class="sim-controls">
            ${sliderHtml("s16-mh", "本國長期貨幣成長率 (決定本國通膨)", 0, 15, 0.5, muHome, "%")}
            ${sliderHtml("s16-mf", "外國長期貨幣成長率 (決定外國通膨)", 0, 10, 0.5, muFor, "%")}
            ${sliderHtml("s16-q", "長期實質匯率 q = EP*/P (結構性變動)", 0.80, 1.25, 0.05, qShock, "")}
            <div class="sim-insight" id="sim16-ins"></div>
          </div>
        </div>
      `;
      function update() {
        muHome = parseFloat(el.querySelector("#s16-mh").value);
        muFor = parseFloat(el.querySelector("#s16-mf").value);
        qShock = parseFloat(el.querySelector("#s16-q").value);
        el.querySelector("#s16-mh-val").textContent = muHome.toFixed(1) + "%";
        el.querySelector("#s16-mf-val").textContent = muFor.toFixed(1) + "%";
        el.querySelector("#s16-q-val").textContent = qShock.toFixed(2);

        const realR = 2.0;
        const nomRHome = realR + muHome;
        const nomRFor = realR + muFor;
        const depRate = muHome - muFor; // Relative PPP: dE/E = pi - pi*

        const W = 560, H = 300, pad = { l: 50, r: 24, t: 24, b: 38 };
        const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
        const T = 10;
        const sx = (t) => pad.l + (t / T) * pw;
        const sy = (v) => pad.t + ph - ((v - 0.5) / 2.5) * ph;

        const ePPP = [], eGen = [];
        for (let t = 0; t <= T; t += 0.5) {
          const base = Math.pow(1 + depRate / 100, t);
          ePPP.push(`${sx(t).toFixed(1)},${sy(Math.min(3.0, Math.max(0.5, base))).toFixed(1)}`);
          eGen.push(`${sx(t).toFixed(1)},${sy(Math.min(3.0, Math.max(0.5, qShock * base))).toFixed(1)}`);
        }

        el.querySelector("#sim16-svg").innerHTML = `
          ${svgGrid(W, H, pad, 5, 5)}
          <line x1="${pad.l}" y1="${sy(1.0)}" x2="${W - pad.r}" y2="${sy(1.0)}" stroke="var(--ink-subtle)" stroke-dasharray="4 3" />
          <polyline fill="none" stroke="var(--p1)" stroke-width="2.5" stroke-dasharray="5 3" points="${ePPP.join(" ")}" />
          <polyline fill="none" stroke="var(--p3)" stroke-width="3" points="${eGen.join(" ")}" />
          <text x="${sx(6.2)}" y="${sy(Math.min(2.85, Math.pow(1 + depRate / 100, 6.2))) - 10}" font-size="11" font-weight="700" fill="var(--p1)">相對 PPP 匯率軌跡</text>
          <text x="${sx(5.8)}" y="${sy(Math.min(2.85, qShock * Math.pow(1 + depRate / 100, 5.8))) + 16}" font-size="11" font-weight="800" fill="var(--p3)">廣義匯率 E = q (P/P*)</text>
          <text x="${pad.l + pw / 2}" y="${H - 8}" text-anchor="middle" font-size="11" fill="var(--ink-muted)">時間 (年)</text>
          <text x="14" y="${pad.t + ph / 2}" transform="rotate(-90 14 ${pad.t + ph / 2})" text-anchor="middle" font-size="11" fill="var(--ink-muted)">名目匯率水準 E</text>
        `;

        el.querySelector("#sim16-kpis").innerHTML = `
          <div class="kpi-card"><span class="kpi-label">本國名目利率 (費雪效應)</span><span class="kpi-num">${nomRHome.toFixed(1)}%</span></div>
          <div class="kpi-card"><span class="kpi-label">外國名目利率</span><span class="kpi-num">${nomRFor.toFixed(1)}%</span></div>
          <div class="kpi-card"><span class="kpi-label">長期年均匯率貶值率</span><span class="kpi-num">${depRate >= 0 ? "+" : ""}${depRate.toFixed(1)}%/年</span></div>
          <div class="kpi-card"><span class="kpi-label">長期實質匯率 \\(q\\)</span><span class="kpi-num">${qShock.toFixed(2)}</span></div>
        `;
        el.querySelector("#sim16-ins").innerHTML =
          `<strong>模型解讀：</strong>依據貨幣法與費雪效應，長期名目利差 \\(R - R^* = ${(nomRHome - nomRFor).toFixed(1)}\\%\\) 等於預期通膨差 \\(\\pi - \\pi^* = ${depRate.toFixed(1)}\\%\\)，驅動名目匯率每年等比例貶值。若同時發生偏好或生產力變動（巴拉薩－薩繆爾森效應）使實質匯率 \\(q = ${qShock.toFixed(2)}\\)，廣義長期模型 \\(E = q \\cdot (P/P^*)\\) 決定新均衡水準。`;
        applyMath(el);
      }
      el.querySelectorAll("input").forEach((i) => i.addEventListener("input", update));
      update();
    },
  };

  // Ch. 17: Short-Run Output & Exchange Rate (DD-AA Model)
  window.INTL_SIMULATORS[17] = {
    title: "短期開放總體經濟：DD–AA 模型與政策效果模擬器",
    subtitle: "比較「暫時性」與「永久性」貨幣／財政政策如何移動 DD 與 AA 曲線，同時決定產出 Y 與匯率 E",
    render(el) {
      let monExp = 0, fisExp = 0, isPerm = 0;
      el.innerHTML = `
        <div class="sim-presets">
          <button class="preset-btn active" data-perm="0">暫時性政策 (預期長期匯率 Ee 不變)</button>
          <button class="preset-btn" data-perm="1">永久性政策 (同步改寫長期預期 Ee)</button>
        </div>
        <div class="sim-layout">
          <div>
            <div class="sim-svg-box"><svg id="sim17-svg" viewBox="0 0 560 310"></svg></div>
            <div class="sim-kpis" id="sim17-kpis"></div>
          </div>
          <div class="sim-controls">
            ${sliderHtml("s17-m", "貨幣政策擴張幅度 (AA 右移)", -20, 30, 5, monExp, "%")}
            ${sliderHtml("s17-g", "財政政策擴張幅度 (DD 右移)", -20, 30, 5, fisExp, "%")}
            <div class="sim-insight" id="sim17-ins"></div>
          </div>
        </div>
      `;
      el.querySelectorAll("[data-perm]").forEach((b) => {
        b.addEventListener("click", () => {
          isPerm = parseInt(b.getAttribute("data-perm"), 10);
          el.querySelectorAll("[data-perm]").forEach((x) => x.classList.toggle("active", x === b));
          update();
        });
      });

      function update() {
        monExp = parseFloat(el.querySelector("#s17-m").value);
        fisExp = parseFloat(el.querySelector("#s17-g").value);
        el.querySelector("#s17-m-val").textContent = (monExp >= 0 ? "+" : "") + monExp.toFixed(0) + "%";
        el.querySelector("#s17-g-val").textContent = (fisExp >= 0 ? "+" : "") + fisExp.toFixed(0) + "%";

        // DD: E = 40 + 0.6 * Y - 0.8 * fisExp
        // AA: E = 160 - 0.6 * Y + 0.9 * monExp + (isPerm ? (0.45 * monExp - 0.55 * fisExp) : 0)
        const eeShift = isPerm ? 0.45 * monExp - 0.55 * fisExp : 0;
        const aaShift = 0.9 * monExp + eeShift;
        const ddShift = -0.8 * fisExp;

        const y0 = 100, e0 = 100;
        const y1 = (160 + aaShift - (40 + ddShift)) / 1.2;
        const e1 = 40 + 0.6 * y1 + ddShift;
        const fxStatus = e1 > e0 + 0.5 ? "本幣貶值 (E 升)" : e1 < e0 - 0.5 ? "本幣升值 (E 降)" : "匯率不變";

        const W = 560, H = 310, pad = { l: 50, r: 24, t: 24, b: 38 };
        const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
        const sx = (y) => pad.l + ((y - 40) / 120) * pw;
        const sy = (e) => pad.t + ph - ((e - 40) / 120) * ph;

        el.querySelector("#sim17-svg").innerHTML = `
          ${svgGrid(W, H, pad, 5, 5)}
          <!-- Baseline DD0 & AA0 -->
          <line x1="${sx(50)}" y1="${sy(40 + 0.6 * 50)}" x2="${sx(150)}" y2="${sy(40 + 0.6 * 150)}" stroke="var(--ink-subtle)" stroke-dasharray="5 3" stroke-width="1.6" />
          <line x1="${sx(50)}" y1="${sy(160 - 0.6 * 50)}" x2="${sx(150)}" y2="${sy(160 - 0.6 * 150)}" stroke="var(--ink-subtle)" stroke-dasharray="5 3" stroke-width="1.6" />
          <!-- Shifted DD1 & AA1 -->
          <line x1="${sx(50)}" y1="${sy(40 + 0.6 * 50 + ddShift)}" x2="${sx(150)}" y2="${sy(40 + 0.6 * 150 + ddShift)}" stroke="var(--p1)" stroke-width="2.8" />
          <text x="${sx(142)}" y="${sy(40 + 0.6 * 142 + ddShift) - 8}" font-size="11.5" font-weight="800" fill="var(--p1)">DD</text>
          <line x1="${sx(50)}" y1="${sy(160 - 0.6 * 50 + aaShift)}" x2="${sx(150)}" y2="${sy(160 - 0.6 * 150 + aaShift)}" stroke="var(--p3)" stroke-width="2.8" />
          <text x="${sx(142)}" y="${sy(160 - 0.6 * 142 + aaShift) + 14}" font-size="11.5" font-weight="800" fill="var(--p3)">AA</text>
          <circle cx="${sx(y0)}" cy="${sy(e0)}" r="4.5" fill="var(--ink-subtle)" />
          <circle cx="${sx(y1)}" cy="${sy(e1)}" r="6.5" fill="var(--good)" />
          <text x="${sx(y1) + 8}" y="${sy(e1) - 8}" font-size="11" font-weight="800" fill="var(--ink)">Y = ${y1.toFixed(1)}, E = ${e1.toFixed(1)}</text>
          <text x="${pad.l + pw / 2}" y="${H - 8}" text-anchor="middle" font-size="11" fill="var(--ink-muted)">總產出 Y</text>
          <text x="14" y="${pad.t + ph / 2}" transform="rotate(-90 14 ${pad.t + ph / 2})" text-anchor="middle" font-size="11" fill="var(--ink-muted)">名目匯率 E (上升 = 本幣貶值)</text>
        `;

        el.querySelector("#sim17-kpis").innerHTML = `
          <div class="kpi-card"><span class="kpi-label">均衡產出 \\(Y\\)</span><span class="kpi-num">${y1.toFixed(1)} (基準 100)</span></div>
          <div class="kpi-card"><span class="kpi-label">均衡匯率 \\(E\\)</span><span class="kpi-num">${e1.toFixed(1)} (基準 100)</span></div>
          <div class="kpi-card"><span class="kpi-label">匯率變動方向</span><span class="kpi-num" style="font-size:0.9rem">${fxStatus}</span></div>
        `;
        el.querySelector("#sim17-ins").innerHTML =
          `<strong>模型解讀：</strong>在浮動匯率 DD–AA 模型中，<strong>擴張性貨幣政策</strong>使 \\(AA\\) 右移（本幣貶值且刺激淨出口），推動產出升至 \\(Y = ${y1.toFixed(1)}\\)；<strong>擴張性財政政策</strong>使 \\(DD\\) 右移並導致本幣升值（部分排擠淨出口）。若為<strong>永久性</strong>財政擴張，長期預期匯率升值使 \\(AA\\) 左下移，在充分就業下甚至可能出現完全排擠（產出回到 100）！`;
        applyMath(el);
      }
      el.querySelectorAll("input").forEach((i) => i.addEventListener("input", update));
      update();
    },
  };

  // Ch. 18: Fixed Exchange Rates, Foreign Reserves & Speculative Attack
  window.INTL_SIMULATORS[18] = {
    title: "固定匯率與外匯干預：央行資產負債表與資本外逃壓力測試",
    subtitle: "模擬在固定匯率 E0 下擴大國內信貸或遭遇貶值預期，觀察外匯準備如何流失與「沖銷操作」的極限",
    render(el) {
      let domCredit = 100, expDeval = 0, initRes = 80;
      el.innerHTML = `
        <div class="sim-layout">
          <div>
            <div class="sim-svg-box"><svg id="sim18-svg" viewBox="0 0 560 300"></svg></div>
            <div class="sim-kpis" id="sim18-kpis"></div>
          </div>
          <div class="sim-controls">
            ${sliderHtml("s18-dc", "央行國內資產／信貸規模 A (擴大即沖銷寬鬆)", 80, 180, 5, domCredit, "")}
            ${sliderHtml("s18-ed", "市場預期未來貶值率 (資本外逃壓力)", 0, 12, 1, expDeval, "%")}
            ${sliderHtml("s18-r0", "初始外匯準備規模 R*", 40, 120, 5, initRes, "")}
            <div class="sim-insight" id="sim18-ins"></div>
          </div>
        </div>
      `;
      function update() {
        domCredit = parseFloat(el.querySelector("#s18-dc").value);
        expDeval = parseFloat(el.querySelector("#s18-ed").value);
        initRes = parseFloat(el.querySelector("#s18-r0").value);
        el.querySelector("#s18-dc-val").textContent = domCredit.toFixed(0);
        el.querySelector("#s18-ed-val").textContent = expDeval.toFixed(0) + "%";
        el.querySelector("#s18-r0-val").textContent = initRes.toFixed(0);

        // Fixed FX requires Money Supply M = L(R* + expDeval, Y)
        // Base money demand at expDeval=0 is 180 (= domCredit0 + initRes0 = 100 + 80)
        // Higher expDeval raises domestic interest rate R = R* + expDeval -> reduces money demand L by 4 per %
        const reqMoney = Math.max(40, 180 - 5 * expDeval);
        const endRes = Math.max(0, reqMoney - domCredit);
        const collapsed = reqMoney - domCredit <= 0;

        const W = 560, H = 300, pad = { l: 50, r: 24, t: 24, b: 40 };
        const ph = H - pad.t - pad.b;
        const maxM = 240;
        const sy = (v) => pad.t + ph - (Math.min(maxM, v) / maxM) * ph;
        const bh = (v) => (Math.min(maxM, Math.max(0, v)) / maxM) * ph;

        el.querySelector("#sim18-svg").innerHTML = `
          ${svgGrid(W, H, pad, 3, 4)}
          <!-- Required Money Supply -->
          <rect x="95" y="${sy(reqMoney)}" width="95" height="${bh(reqMoney)}" fill="var(--p1)" rx="4" />
          <text x="142" y="${sy(reqMoney) - 8}" text-anchor="middle" font-size="12" font-weight="800" fill="var(--p1)">${reqMoney.toFixed(0)}</text>
          <text x="142" y="${H - 12}" text-anchor="middle" font-size="11" font-weight="700" fill="var(--ink)">釘住匯率所需貨幣量 M</text>

          <!-- Domestic Credit A -->
          <rect x="235" y="${sy(domCredit)}" width="95" height="${bh(domCredit)}" fill="var(--warn)" rx="4" />
          <text x="282" y="${sy(domCredit) - 8}" text-anchor="middle" font-size="12" font-weight="800" fill="var(--warn)">${domCredit.toFixed(0)}</text>
          <text x="282" y="${H - 12}" text-anchor="middle" font-size="11" font-weight="700" fill="var(--ink)">國內資產 A</text>

          <!-- Remaining FX Reserves -->
          <rect x="375" y="${sy(endRes)}" width="95" height="${bh(endRes)}" fill="${collapsed ? "var(--bad)" : "var(--good)"}" rx="4" />
          <text x="422" y="${sy(endRes) - 8}" text-anchor="middle" font-size="12" font-weight="800" fill="${collapsed ? "var(--bad)" : "var(--good)"}">${endRes.toFixed(0)}</text>
          <text x="422" y="${H - 12}" text-anchor="middle" font-size="11" font-weight="700" fill="var(--ink)">剩餘外匯準備 F*</text>
        `;

        el.querySelector("#sim18-kpis").innerHTML = `
          <div class="kpi-card"><span class="kpi-label">維持固定匯率之貨幣量</span><span class="kpi-num">${reqMoney.toFixed(0)}</span></div>
          <div class="kpi-card"><span class="kpi-label">剩餘外匯準備 \\(F^*\\)</span><span class="kpi-num" style="color:${collapsed ? "var(--bad)" : "var(--good)"}">${endRes.toFixed(0)}</span></div>
          <div class="kpi-card"><span class="kpi-label">匯率制度狀態</span><span class="kpi-num" style="color:${collapsed ? "var(--bad)" : "var(--good)"}">${collapsed ? "準備耗盡！棄守貶值" : "成功釘住匯率"}</span></div>
        `;
        el.querySelector("#sim18-ins").innerHTML =
          collapsed
            ? `<strong>模型解讀：</strong>央行過度擴張國內信貸（\\(A = ${domCredit}\\)）或市場貶值預期過強，導致民眾拋售本幣換取外匯，外匯準備在尚未吸收完超額貨幣供給前即已歸零！央行被迫放棄固定匯率、引發貨幣危機。`
            : `<strong>模型解讀：</strong>在固定匯率下，貨幣供給 \\(M^s = F^* + A\\) 內生於貨幣需求。當央行透過購買國內債券增加 \\(A\\)（擴張貨幣），民眾隨即向央行兌換外匯使 \\(F^*\\) 等額下降，貨幣政策完全無效；而高資本流動下的「沖銷干預」更會不斷消耗準備、最終無以為繼。`;
        applyMath(el);
      }
      el.querySelectorAll("input").forEach((i) => i.addEventListener("input", update));
      update();
    },
  };
})();
