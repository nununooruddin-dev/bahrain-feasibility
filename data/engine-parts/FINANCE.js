/* ================= MODEL DEFAULTS ================= */
/* Construction cost rises with density: low-rise base → tower premium (structure, cores, MEP, parking). */
function farBuild(u, far){
  return Math.round(u.def.build * Math.min(1.8, 1 + 0.11 * Math.max(0, far - 1)) / 5) * 5;
}
function applyDefaults(){
  const a = area(), u = use();
  $("inLand").value = a.land;
  $("inFar").value  = a.far;
  $("inBuild").value = farBuild(u, a.far);
  $("inEff").value = u.def.eff;
  $("inOpex").value = u.def.opex;
  $("inCap").value = u.def.cap;
  $("inOcc").value = u.def.occ;
  $("inRent").value = a.rent[u.id];
  $("fRent").querySelector("label").innerHTML = u.revpar
    ? 'Room revenue <span class="unit">BD / m² leasable / mo at 100% occ</span>'
    : 'Rent <span class="unit">BD / m² / month</span>';
  // End-user sale prices in Bahrain capitalize below investment yields (lifestyle premium):
  // residential sells around a 5.8% implied net yield; other uses near their cap less 100 bps.
  const saleYield = u.id === "residential" ? 0.058 : (u.def.cap - 1) / 100;
  $("inSale").value = Math.round(a.rent[u.id] * 12 / saleYield / 10) * 10;
  // Merchant-build is the norm for residential in Bahrain; income uses default to hold —
  // but never override a strategy the user chose by hand.
  if (!state.stratTouched) $("mStrategy").value = u.id === "residential" ? "sell" : "hold";
}

/* ================= FINANCE ================= */
function readInputs(){
  const n = id => parseFloat($(id).value) || 0;
  return {
    plot:n("inPlot"), far:n("inFar"), eff:n("inEff")/100,
    land:n("inLand"), build:n("inBuild"), soft:n("inSoft")/100, cont:n("inCont")/100,
    ltc:n("inLtc")/100, rate:n("inRate")/100, conMo:n("inConMo"), leaseMo:n("inLeaseMo"),
    rent:n("inRent"), sale:n("inSale"), occ:n("inOcc")/100, opex:n("inOpex")/100,
    grow:n("inGrow")/100, cap:n("inCap")/100,
    strategy:$("mStrategy").value
  };
}

function computeModel(i){
  const gfa = i.plot * i.far;
  const nla = gfa * i.eff;
  const landCost = i.plot * 10.7639 * i.land;
  const hard = gfa * i.build;
  const soft = hard * i.soft;
  const cont = hard * i.cont;
  const baseCost = landCost + hard + soft + cont;
  const debt = baseCost * i.ltc;
  const idc = debt * i.rate * (i.conMo/12) * 0.55;
  const tdc = baseCost + idc;
  const equity = tdc - debt;

  const gpr = nla * i.rent * 12;                    // gross potential rent
  const noiStab = gpr * i.occ * (1 - i.opex);       // stabilized NOI
  const yoc = noiStab / tdc;
  const ds = debt * i.rate;                          // interest-only debt service
  const beOcc = ds / (gpr * (1 - i.opex));
  const dscr = ds > 0 ? noiStab / ds : Infinity;
  const stabValue = i.cap > 0 ? noiStab / i.cap : 0;
  const margin = (stabValue - tdc) / tdc;

  // 10y cash flows (levered equity)
  const conYears = Math.max(1, Math.ceil(i.conMo/12));
  const cf = new Array(11).fill(0);
  const eqPerYear = equity / conYears;
  for (let y = 0; y < conYears; y++) cf[y] -= eqPerYear;

  const leaseYears = Math.ceil(i.leaseMo/12);
  let saleRevenue = 0, devMarginSell = 0, profitSell = 0;
  if (i.strategy === "sell") {
    saleRevenue = nla * i.sale;
    profitSell = saleRevenue * 0.98 - tdc;
    devMarginSell = (saleRevenue - tdc) / tdc;
    const sellYears = Math.max(1, leaseYears + 1);
    for (let y = 0; y < sellYears; y++) {
      const yr = conYears + y;
      if (yr <= 10) cf[yr] += saleRevenue / sellYears * 0.98; // 2% selling cost
    }
    const lastYr = Math.min(10, conYears + sellYears - 1);
    cf[lastYr] -= debt;  // repay construction debt from proceeds
  } else {
    for (let y = conYears; y <= 10; y++) {
      const opYear = y - conYears;
      let occNow = i.occ;
      if (opYear === 0 && i.leaseMo > 0) occNow = i.occ * 0.55;
      else if (opYear === 1 && i.leaseMo > 12) occNow = i.occ * 0.85;
      const noiY = gpr * occNow * (1 - i.opex) * Math.pow(1 + i.grow, Math.max(0, opYear));
      cf[y] += noiY - ds;
    }
    const noiExit = gpr * i.occ * (1 - i.opex) * Math.pow(1 + i.grow, 10 - conYears + 1);
    if (i.cap > 0) cf[10] += noiExit / i.cap * 0.98 - debt;
  }

  const irr = solveIRR(cf);
  const totalIn = cf.reduce((s,v) => s + (v > 0 ? v : 0), 0);
  const totalOut = -cf.reduce((s,v) => s + (v < 0 ? v : 0), 0);
  const em = totalOut > 0 ? totalIn / totalOut : 0;

  return { gfa, nla, landCost, hard, soft, cont, idc, tdc, debt, equity,
           gpr, noiStab, yoc, ds, beOcc, dscr, stabValue, margin, cf, irr, em,
           saleRevenue, devMarginSell, profitSell };
}

function npv(rate, cf){ return cf.reduce((s,v,t) => s + v / Math.pow(1+rate, t), 0); }
function solveIRR(cf){
  const hasNeg = cf.some(v => v < 0), hasPos = cf.some(v => v > 0);
  if (!hasNeg || !hasPos) return null;
  let lo = -0.95, hi = 3.0;
  if (npv(lo, cf) * npv(hi, cf) > 0) return null;
  for (let k = 0; k < 90; k++) {
    const mid = (lo + hi)/2, v = npv(mid, cf);
    if (Math.abs(v) < 1e-7) return mid;
    if (npv(lo, cf) * v < 0) hi = mid; else lo = mid;
  }
  return (lo + hi)/2;
}

/* Residual land value: the BD/ft² at which the project just clears its hurdle. */
function maxLandBid(i){
  const clears = L => {
    const m = computeModel(Object.assign({}, i, {land: L}));
    return i.strategy === "sell" ? m.devMarginSell - 0.18 : m.yoc - i.cap - 0.015;
  };
  if (clears(0) < 0) return 0;          // never pencils, even on free land
  let lo = 0, hi = 400;
  if (clears(hi) > 0) return hi;        // pencils beyond any real asking price
  for (let k = 0; k < 60; k++) {
    const mid = (lo + hi)/2;
    if (clears(mid) > 0) lo = mid; else hi = mid;
  }
  return (lo + hi)/2;
}
