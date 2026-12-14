(function () {
  const C = window.DNFConfig;
  const D = window.DNFData;
  const E = window.DNFEngine;
  const STORAGE_KEY = "dnf-zengfu-sim-v2";

  const state = {
    bag: [],
    selectedId: null,
    bagFilter: "all",
    selectedSlot: "weapon",
    gear: Object.fromEntries(D.SLOTS.map((s) => [s.id, 0])),
    auto: false,
    fusing: false,
    useCharm: false,
    mcCharm: false,
    spent: { crystal: 0, charm: 0 },
    market: null,
    wallet: { coupon: 0, synth: 0, tera: 0, crystal: 0, charm: 0, rmb: 0 },
    infinite: false,
    hud: { open: false },
  };

  const autoFields = ["autoTarget", "autoDelay", "autoCharmFrom", "autoLimit", "autoDestroy"];
  let autoRun = null;

  function uid() {
    return "e" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  }

  function makeEmbryo(weapon, level) {
    const lv = Number(level);
    return {
      id: uid(),
      weapon: !!weapon,
      level: Number.isNaN(lv) ? 0 : lv,
      crystal: 0,
      charm: 0,
      broken: false,
    };
  }

  function isLive(e) {
    return e && !e.broken;
  }

  function selected() {
    const cur = state.bag.find((e) => e.id === state.selectedId) || null;
    return isLive(cur) ? cur : null;
  }

  function $(sel, root = document) {
    return root.querySelector(sel);
  }
  function $$(sel, root = document) {
    return [...root.querySelectorAll(sel)];
  }
  function byId(id) {
    return document.getElementById(id);
  }

  function sfx(name, a, b) {
    const api = window.Sfx;
    if (api && typeof api[name] === "function") api[name](a, b);
  }

  function toast(msg, kind) {
    const el = byId("toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.classList.remove("show"), 2200);
    if (kind === "deny") sfx("deny");
  }

  function fmt(n) {
    return Math.round(n).toLocaleString("zh-CN");
  }

  function iconSvg(weapon, empty) {
    if (empty) {
      return '<defs><radialGradient id="eg" cx="50%" cy="45%" r="55%"><stop offset="0" stop-color="#3a3224"/><stop offset="1" stop-color="#141018"/></radialGradient></defs>' +
        '<circle cx="48" cy="48" r="30" fill="url(#eg)" stroke="#8a6a2a" stroke-width="1.4" opacity="0.7"/>' +
        '<path d="M48 22v12M48 62v12M22 48h12M62 48h12" stroke="#d6b15a" stroke-width="1.6" opacity="0.55"/>' +
        '<path d="M33 33l8 8M55 55l8 8M33 63l8-8M55 41l8-8" stroke="#9a8d74" stroke-width="1.2" opacity="0.45"/>' +
        '<circle cx="48" cy="48" r="8" fill="none" stroke="#d6b15a" stroke-width="1.4" opacity="0.5"/>';
    }
    if (weapon) {
      return '<defs>' +
        '<linearGradient id="blade" x1="48" y1="6" x2="48" y2="54"><stop offset="0" stop-color="#f7eed4"/><stop offset=".45" stop-color="#e8d08a"/><stop offset="1" stop-color="#8a6a2a"/></linearGradient>' +
        '<linearGradient id="grip" x1="40" y1="56" x2="56" y2="80"><stop offset="0" stop-color="#4a2e18"/><stop offset="1" stop-color="#1c120c"/></linearGradient>' +
        '<radialGradient id="gem" cx="50%" cy="40%" r="60%"><stop offset="0" stop-color="#ff9a6a"/><stop offset="1" stop-color="#c43a1a"/></radialGradient>' +
        '</defs>' +
        '<ellipse cx="48" cy="52" rx="16" ry="26" fill="#d6b15a" opacity="0.08"/>' +
        '<path d="M48 8c3 8 7 22 8.6 36.5L48 52l-8.6-7.5C41 30 45 16 48 8z" fill="url(#blade)" stroke="#f3d98a" stroke-width="1.2"/>' +
        '<path d="M48 14v34" stroke="#8a6a2a" stroke-width="1.15" opacity="0.7"/>' +
        '<path d="M27 51.5c14-6 28-6 42 0l-3.2 5.2c-12-4.2-23.6-4.2-35.6 0z" fill="#2a1c0c" stroke="#d6b15a" stroke-width="1.4"/>' +
        '<path d="M31 53.2h34" stroke="#f3d98a" stroke-width="0.8" opacity="0.55"/>' +
        '<rect x="43.5" y="56" width="9" height="17" rx="1.4" fill="url(#grip)" stroke="#d6b15a" stroke-width="1.1"/>' +
        '<path d="M45 59.5h6M45 63.5h6M45 67.5h6" stroke="#8a6a2a" stroke-width="1"/>' +
        '<circle cx="48" cy="78.5" r="6.2" fill="#2a1c0c" stroke="#d6b15a" stroke-width="1.3"/>' +
        '<circle cx="48" cy="78.5" r="2.8" fill="url(#gem)"/>';
    }
    return '<defs>' +
      '<linearGradient id="plate" x1="48" y1="10" x2="48" y2="86"><stop offset="0" stop-color="#3a3348"/><stop offset=".5" stop-color="#1a1624"/><stop offset="1" stop-color="#0e0c14"/></linearGradient>' +
      '<linearGradient id="rim" x1="20" y1="12" x2="76" y2="84"><stop offset="0" stop-color="#f3d98a"/><stop offset="1" stop-color="#8a6a2a"/></linearGradient>' +
      '</defs>' +
      '<path d="M48 12l30 10.5v24c0 20-13.5 34.5-30 41.5C31.5 81 18 66.5 18 46.5v-24z" fill="url(#plate)" stroke="url(#rim)" stroke-width="2"/>' +
      '<path d="M48 20l21 7.2v19.2c0 14.5-9.6 25-21 30.2-11.4-5.2-21-15.7-21-30.2V27.2z" fill="none" stroke="#d6b15a" stroke-width="1.1" opacity="0.45"/>' +
      '<path d="M48 30l7 7-7 16-7-16z" fill="#2a1c0c" stroke="#d6b15a" stroke-width="1.3"/>' +
      '<circle cx="48" cy="36" r="2.1" fill="#f3d98a"/>' +
      '<path d="M30 40h8M58 40h8M33 54h6M57 54h6" stroke="#9a8d74" stroke-width="1.2" opacity="0.55"/>';
  }

  function vfxClass(level) {
    let cls = "";
    C.altarGlow.forEach((g) => {
      if (level >= g.min) cls = g.cls;
    });
    return cls;
  }

  function attrText(level, isWeapon) {
    const skill = D.skillAtk(level);
    if (isWeapon) {
      return "物攻/魔攻 +" + D.weaponDualAtk(level) + (skill ? " · 技攻 +" + skill + "%" : "");
    }
    return "力量/智力 +" + D.gearStrInt(level) + " · 抗魔 +" + D.gearMagicResist(level) +
      (skill ? " · 技攻 +" + skill + "%" : "");
  }

  function log(html) {
    const box = byId("log");
    const line = document.createElement("div");
    line.innerHTML = html;
    box.prepend(line);
    while (box.childNodes.length > 80) box.removeChild(box.lastChild);
  }

  function defaultMarket() {
    const t = C.tera || {};
    return {
      crystal: Number(t.crystal) || 0,
      charm: Number(t.charm) || 0,
      synth: Number(t.synth) || 0,
    };
  }

  function sanitizeMarket(raw) {
    const fallback = defaultMarket();
    const src = raw && typeof raw === "object" ? raw : {};
    const num = (v, fb) => {
      const n = Number(v);
      return Number.isFinite(n) && n >= 0 ? n : fb;
    };
    return {
      crystal: num(src.crystal, fallback.crystal),
      charm: num(src.charm, fallback.charm),
      synth: num(src.synth, fallback.synth),
    };
  }

  function getMarket() {
    return sanitizeMarket(state.market);
  }

  function teraOf(crystal, charm, market) {
    const m = market || getMarket();
    return (Number(crystal) || 0) * m.crystal + (Number(charm) || 0) * m.charm;
  }

  function synthIncome(market) {
    const m = market || getMarket();
    const rate = Number(C.tera && C.tera.synthIncomeRate);
    const take = Number.isFinite(rate) && rate > 0 ? rate : 0.9;
    return m.synth > 0 ? m.synth * take : 0;
  }

  function synthOf(tera, market) {
    const income = synthIncome(market);
    if (!(income > 0)) return null;
    return Math.round((Number(tera) || 0) / income);
  }

  function synthCouponPrice() {
    const g = findGoods("synth");
    const n = g && Number(g.price);
    return Number.isFinite(n) && n > 0 ? n : 50;
  }

  function bestRechargePack() {
    const packs = (shopCfg().recharge || []).filter((p) => {
      const coupon = Number(p.coupon);
      const rmb = Number(p.rmb);
      return Number.isFinite(coupon) && coupon > 0 && Number.isFinite(rmb) && rmb > 0;
    });
    if (!packs.length) return null;
    return packs.reduce((best, p) => {
      const rate = p.coupon / p.rmb;
      const bestRate = best.coupon / best.rmb;
      if (rate > bestRate + 1e-12) return p;
      if (Math.abs(rate - bestRate) <= 1e-12 && p.coupon > best.coupon) return p;
      return best;
    });
  }

  function rmbPerSynthUnit() {
    const pack = bestRechargePack();
    const coupon = synthCouponPrice();
    if (!pack || !(coupon > 0)) return null;
    return coupon * (pack.rmb / pack.coupon);
  }

  function rmbOfSynth(synthCount) {
    if (synthCount == null || !Number.isFinite(synthCount)) return null;
    const unit = rmbPerSynthUnit();
    if (unit == null) return null;
    return synthCount * unit;
  }

  function syncMarketInputs() {
    const m = getMarket();
    const set = (id, v) => {
      const el = byId(id);
      if (el) el.value = v;
    };
    set("mktCrystal", m.crystal);
    set("mktCharm", m.charm);
    set("mktSynth", m.synth);
  }

  function readMarketFromUI() {
    const read = (id) => {
      const el = byId(id);
      if (!el || el.value === "" || el.value === "-") return 0;
      const n = Number(el.value);
      return Number.isFinite(n) && n >= 0 ? n : 0;
    };
    state.market = {
      crystal: read("mktCrystal"),
      charm: read("mktCharm"),
      synth: read("mktSynth"),
    };
  }

  function renderMarketSummary() {
    const el = byId("marketSummary");
    if (!el) return;
    const m = getMarket();
    const unit = rmbPerSynthUnit();
    const pack = bestRechargePack();
    const rmbTxt = unit == null || !pack
      ? "合成器人民币未折算"
      : ("合成器约 " + fmtHold(unit) + " 元（50 点券 · " + pack.rmb + " 元档）");
    el.textContent = "矛盾 " + fmt(m.crystal) + " · 幸运符 " + fmt(m.charm) + " · 合成器 " + fmt(m.synth) + " · " + rmbTxt;
  }

  function defaultHud() {
    return { open: false };
  }

  function sanitizeHud(raw) {
    const src = raw && typeof raw === "object" ? raw : {};
    return { open: src.open === true };
  }

  function applyHud() {
    state.hud = sanitizeHud(state.hud);
    const bar = byId("hudSidebar");
    const rail = byId("btnHudRail");
    const bg = byId("hudBackdrop");
    if (bar) bar.classList.toggle("is-min", !state.hud.open);
    if (bg) bg.hidden = !state.hud.open;
    if (rail) {
      rail.setAttribute("aria-expanded", state.hud.open ? "true" : "false");
      rail.title = state.hud.open ? "收起数据信息" : "展开数据信息";
    }
  }

  function toggleHud() {
    state.hud = sanitizeHud(state.hud);
    state.hud.open = !state.hud.open;
    applyHud();
    save();
    sfx("tab");
  }

  function applyMarket() {
    ["mktCrystal", "mktCharm", "mktSynth"].forEach((id) => {
      const el = byId(id);
      if (!el) return;
      if (el.value === "" || el.value === "-") el.value = 0;
      const n = Number(el.value);
      if (!Number.isFinite(n) || n < 0) el.value = 0;
    });
    readMarketFromUI();
    save();
    refreshCostViews();
    renderShopCatalog();
    renderWallet();
    renderStage();
    toast("行情已更新");
  }

  function defaultWallet() {
    return { coupon: 0, synth: 0, tera: 0, crystal: 0, charm: 0, rmb: 0 };
  }

  function isInfinite() {
    return !!state.infinite;
  }

  function toggleInfinite() {
    state.infinite = !state.infinite;
    save();
    renderWallet();
    renderStage();
    clampAllBuyQty();
    clampExQty();
    renderExchangePreview();
    sfx("tab");
    toast(state.infinite ? "资产已设为无限" : "已关闭无限资产");
  }

  function clearWallet() {
    if (!confirm("清空点券、装扮合成器、持有泰拉、矛盾、幸运符和已充值？无限资产也会关掉。消耗统计不动。")) return;
    state.infinite = false;
    state.wallet = defaultWallet();
    save();
    renderWallet();
    renderStage();
    clampAllBuyQty();
    clampExQty();
    toast("资产已清空");
  }

  function clearSpent() {
    if (!confirm("清空已消耗矛盾、幸运符和预估？资产不动。")) return;
    state.spent = { crystal: 0, charm: 0 };
    save();
    renderSpent();
    toast("消耗统计已清空");
  }

  function sanitizeWallet(raw) {
    const src = raw && typeof raw === "object" ? raw : {};
    const num = (v) => {
      const n = Number(v);
      return Number.isFinite(n) && n >= 0 ? n : 0;
    };
    return {
      coupon: Math.floor(num(src.coupon)),
      synth: Math.floor(num(src.synth)),
      tera: num(src.tera),
      crystal: Math.floor(num(src.crystal)),
      charm: Math.floor(num(src.charm)),
      rmb: num(src.rmb),
    };
  }

  function getWallet() {
    state.wallet = sanitizeWallet(state.wallet);
    return state.wallet;
  }

  function shopCfg() {
    return C.shop || { recharge: [], goods: [], maxBuy: 99, maxExchange: 999 };
  }

  function shopGoods() {
    return (shopCfg().goods || []).filter((g) => g && g.id);
  }

  function findGoods(id) {
    return shopGoods().find((g) => g.id === id) || null;
  }

  function currencyName(key) {
    if (key === "coupon") return "点券";
    if (key === "synth") return "装扮合成器";
    if (key === "tera") return "泰拉";
    if (key === "crystal") return "矛盾";
    if (key === "charm") return "幸运符";
    return key;
  }

  function goodsPrice(item) {
    if (!item) return 0;
    if (item.priceFrom) {
      const m = getMarket();
      return Number(m[item.priceFrom]) || 0;
    }
    return Number(item.price) || 0;
  }

  function ampBlockReason(cost) {
    if (isInfinite()) return null;
    const w = getWallet();
    if (w.crystal < cost.crystal) return "矛盾不足，先去商城用泰拉买";
    if ((cost.charm || 0) > 0 && w.charm < cost.charm) return "幸运符不足，先去商城用泰拉买";
    return null;
  }

  function fmtHold(n) {
    if (!Number.isFinite(n)) return "0";
    if (Math.abs(n - Math.round(n)) < 1e-6) return fmt(n);
    return n.toLocaleString("zh-CN", { maximumFractionDigits: 1 });
  }

  function renderWallet() {
    const w = getWallet();
    const set = (id, v) => {
      const el = byId(id);
      if (el) el.textContent = v;
    };
    const hold = (n, pretty) => isInfinite() ? "无限" : (pretty ? fmtHold(n) : fmt(n));
    set("walCoupon", hold(w.coupon));
    set("walSynth", hold(w.synth));
    set("walTera", hold(w.tera, true));
    set("walCrystal", hold(w.crystal));
    set("walCharm", hold(w.charm));
    set("walRmb", fmt(w.rmb));
    const infBtn = byId("btnInfiniteWallet");
    if (infBtn) {
      infBtn.textContent = isInfinite() ? "无限资产 · 开" : "无限资产 · 关";
      infBtn.classList.toggle("active", isInfinite());
    }
    set("summaryCrystal", hold(w.crystal));
    set("summaryCharm", hold(w.charm));
    set("summaryTera", hold(w.tera, true));
    const mode = byId("modeSwitch");
    mode.setAttribute("aria-pressed", String(isInfinite()));
    mode.textContent = isInfinite() ? "无限资产 · 开" : "无限资产 · 关";
    renderExchangePreview();
  }

  function renderShopCatalog() {
    const box = byId("rechargeBox");
    if (box) {
      box.innerHTML = (shopCfg().recharge || []).map((t, i) =>
        '<button type="button" class="recharge-card' + (t.hot ? " hot" : "") + '" data-recharge="' + i + '">' +
        (t.hot ? '<span class="hot-tag">推荐</span>' : "") +
        '<span class="rmb">' + t.rmb + " 元</span>" +
        '<span class="coupon">' + fmt(t.coupon) + " 点券</span>" +
        "</button>"
      ).join("");
    }
    const maxBuy = shopCfg().maxBuy || 9999;
    const cardHtml = (g) => {
      const unit = goodsPrice(g);
      const pay = currencyName(g.currency || "coupon");
      const priceTxt = unit > 0 ? fmtHold(unit) + " " + pay + " / 个" : "先在行情里填单价";
      return '<article class="goods-card" data-goods="' + g.id + '">' +
        "<h3>" + g.name + "</h3>" +
        (g.desc ? '<p class="goods-desc">' + g.desc + "</p>" : "") +
        '<div class="goods-price">' + priceTxt + "</div>" +
        '<div class="goods-buy">' +
        '<input type="number" min="1" max="' + maxBuy + '" value="1" data-buy-qty="' + g.id + '" inputmode="numeric" aria-label="购买数量" />' +
        '<button type="button" class="btn gold" data-buy="' + g.id + '">购买</button>' +
        "</div></article>";
    };
    const fill = (id, list, empty) => {
      const box = byId(id);
      if (!box) return;
      box.innerHTML = list.length ? list.map(cardHtml).join("") : '<p class="hint">' + empty + "</p>";
    };
    const all = shopGoods();
    fill("shopGoodsCoupon", all.filter((g) => (g.currency || "coupon") === "coupon"), "点券商城暂无商品。");
    fill("shopGoodsTera", all.filter((g) => g.currency === "tera"), "泰拉商城暂无商品。");
  }

  function maxExQty() {
    const cap = shopCfg().maxExchange || 999;
    if (isInfinite()) return cap;
    return Math.max(0, Math.min(cap, getWallet().synth || 0));
  }

  function clampExQty() {
    const el = byId("exQty");
    if (!el || el.value === "" || el.value === "-") return;
    const n = Number(el.value);
    if (!Number.isFinite(n)) return;
    const cap = maxExQty();
    if (n > cap) el.value = cap;
    else if (n < 0) el.value = 0;
  }

  function renderExchangePreview() {
    const el = byId("exPreview");
    if (!el) return;
    const w = getWallet();
    const income = synthIncome();
    const qtyEl = byId("exQty");
    const cap = Math.max(1, maxExQty());
    const qty = qtyEl ? clampNum(qtyEl.value, 1, cap) : 1;
    if (!(income > 0)) {
      el.textContent = "还没填装扮合成器价值泰拉。到商城上方保存行情后才能兑换。当前持有合成器 " +
        (isInfinite() ? "无限" : fmt(w.synth)) + " 个。";
      return;
    }
    el.textContent = "持有合成器 " + (isInfinite() ? "无限" : fmt(w.synth)) + " 个。标价 " + fmt(getMarket().synth) +
      " 泰拉，到手 " + fmtHold(income) + " 泰拉 / 个。兑 " + qty + " 个可得 " +
      fmtHold(income * qty) + " 泰拉。";
  }

  function doRecharge(index) {
    const tier = (shopCfg().recharge || [])[index];
    if (!tier) return;
    const w = getWallet();
    w.coupon += Math.max(0, Number(tier.coupon) || 0);
    w.rmb += Math.max(0, Number(tier.rmb) || 0);
    state.wallet = sanitizeWallet(w);
    save();
    renderWallet();
    sfx("tab");
    toast("充值 " + tier.rmb + " 元，到账 " + fmt(tier.coupon) + " 点券");
  }

  function maxBuyQty(item) {
    const cap = shopCfg().maxBuy || 9999;
    const unit = goodsPrice(item);
    if (!(unit > 0)) return 0;
    if (isInfinite()) return cap;
    const have = Number(getWallet()[item.currency || "coupon"]) || 0;
    return Math.max(0, Math.min(cap, Math.floor(have / unit)));
  }

  function clampBuyQty(el) {
    if (!el || el.value === "" || el.value === "-") return;
    const item = findGoods(el.dataset.buyQty);
    if (!item) return;
    const n = Number(el.value);
    if (!Number.isFinite(n)) return;
    const cap = maxBuyQty(item);
    if (n > cap) el.value = cap;
    else if (n < 0) el.value = 0;
  }

  function clampAllBuyQty() {
    $$("[data-buy-qty]").forEach(clampBuyQty);
  }

  function doBuy(id) {
    const item = findGoods(id);
    if (!item) return;
    const qtyEl = document.querySelector('[data-buy-qty="' + id + '"]');
    const unit = goodsPrice(item);
    if (!(unit > 0)) {
      toast("先在行情里填" + item.name + "单价", "deny");
      return;
    }
    const cap = maxBuyQty(item);
    if (cap < 1) {
      toast(currencyName(item.currency || "coupon") + "不足", "deny");
      if (qtyEl) qtyEl.value = 0;
      return;
    }
    clampBuyQty(qtyEl);
    const qty = clampNum(qtyEl && qtyEl.value, 1, cap);
    if (qtyEl) qtyEl.value = qty;
    const curKey = item.currency || "coupon";
    const w = getWallet();
    const cost = unit * qty;
    if (!isInfinite()) w[curKey] = (w[curKey] || 0) - cost;
    const give = item.give || {};
    Object.keys(give).forEach((k) => {
      w[k] = (w[k] || 0) + (Number(give[k]) || 0) * qty;
    });
    state.wallet = sanitizeWallet(w);
    save();
    renderWallet();
    renderStage();
    clampAllBuyQty();
    sfx("tab");
    toast("购入 " + item.name + " ×" + qty);
  }

  function doExchange() {
    const w = getWallet();
    const income = synthIncome();
    if (!(income > 0)) {
      toast("先在行情里填合成器价值泰拉", "deny");
      return;
    }
    clampExQty();
    const maxEx = maxExQty();
    if (maxEx < 1) {
      toast("没有可兑换的装扮合成器", "deny");
      const empty = byId("exQty");
      if (empty) empty.value = 0;
      return;
    }
    const qtyEl = byId("exQty");
    const qty = clampNum(qtyEl && qtyEl.value, 1, maxEx);
    if (qtyEl) qtyEl.value = qty;
    if (!isInfinite()) w.synth -= qty;
    w.tera += income * qty;
    state.wallet = sanitizeWallet(w);
    save();
    renderWallet();
    renderStage();
    clampExQty();
    sfx("tab");
    toast("兑得 " + fmtHold(income * qty) + " 泰拉");
  }

  function save() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      bag: state.bag,
      selectedId: state.selectedId,
      bagFilter: state.bagFilter,
      gear: state.gear,
      useCharm: state.useCharm,
      mcCharm: state.mcCharm,
      spent: state.spent,
      market: getMarket(),
      wallet: getWallet(),
      infinite: isInfinite(),
      hud: sanitizeHud(state.hud),
      quickAmp: byId("quickAmp").checked,
      autoSettings: Object.fromEntries(autoFields.map((id) => [id, byId(id).value])),
    }));
  }

  let saveTimer = 0;
  function scheduleSave() {
    if (saveTimer) return;
    saveTimer = setTimeout(() => {
      saveTimer = 0;
      save();
    }, 400);
  }

  function flushSave() {
    clearTimeout(saveTimer);
    saveTimer = 0;
    save();
  }

  function load() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if (!raw || !Array.isArray(raw.bag)) return false;
      state.bag = raw.bag.map((e) => ({
        id: e.id || uid(),
        weapon: !!e.weapon,
        level: Math.max(0, Math.min(D.MAX_LEVEL, Number(e.level) || 0)),
        crystal: Math.max(0, Number(e.crystal) || 0),
        charm: Math.max(0, Number(e.charm) || 0),
        broken: !!e.broken,
      }));
      state.selectedId = raw.selectedId === null ? null :
        state.bag.find((e) => e.id === raw.selectedId && isLive(e))?.id || state.bag.find(isLive)?.id || null;
      state.bagFilter = raw.bagFilter || "all";
      state.gear = { ...state.gear, ...(raw.gear || {}) };
      state.useCharm = !!raw.useCharm;
      state.mcCharm = !!raw.mcCharm;
      if (raw.spent) {
        state.spent = {
          crystal: Math.max(0, Number(raw.spent.crystal) || 0),
          charm: Math.max(0, Number(raw.spent.charm) || 0),
        };
      } else {
        state.spent = {
          crystal: state.bag.reduce((n, e) => n + (e.crystal || 0), 0),
          charm: state.bag.reduce((n, e) => n + (e.charm || 0), 0),
        };
      }
      state.market = sanitizeMarket(raw.market);
      state.wallet = sanitizeWallet(raw.wallet);
      state.infinite = !!raw.infinite;
      state.hud = sanitizeHud(raw.hud);
      byId("quickAmp").checked = !!raw.quickAmp;
      for (const id of autoFields) {
        const val = raw.autoSettings?.[id];
        if (val == null || val === "") continue;
        const field = byId(id);
        if (id === "autoDestroy") field.value = val === "stop" ? "stop" : "replace";
        else field.value = clampNum(val, Number(field.min), Number(field.max));
      }
      return true;
    } catch {
      return false;
    }
  }

  function visibleBag() {
    return state.bag.filter((e) => {
      if (state.bagFilter === "weapon") return e.weapon;
      if (state.bagFilter === "gear") return !e.weapon;
      return true;
    }).sort((a, b) => Number(!!a.broken) - Number(!!b.broken) || b.level - a.level || Number(b.weapon) - Number(a.weapon));
  }

  const narrowScreen = matchMedia("(max-width: 1020px)");

  function expandBag(expand) {
    const isOpen = expand || !narrowScreen.matches || !selected();
    byId("bagControls").hidden = !isOpen;
    const toggle = byId("bagToggle");
    toggle.hidden = !selected();
    toggle.setAttribute("aria-expanded", String(isOpen));
    toggle.textContent = isOpen ? "收起" : "换件 / 生成";
    if (isOpen && narrowScreen.matches) {
      const active = $("#inventory .selected");
      if (active) byId("inventory").scrollLeft = active.offsetLeft - byId("inventory").offsetLeft;
    }
  }

  function renderBag() {
    expandBag(!byId("bagControls").hidden);
    const list = visibleBag();
    const w = state.bag.filter((e) => e.weapon).length;
    const g = state.bag.length - w;
    const broken = state.bag.filter((e) => e.broken).length;
    byId("bagSummary").textContent = state.bag.length + " 件 · 武 " + w + " · 防 " + g + (broken ? " · 损 " + broken : "");
    const dropBrokenBtn = byId("btnDropBroken");
    if (dropBrokenBtn) {
      dropBrokenBtn.disabled = !broken;
      dropBrokenBtn.textContent = broken ? "分解损坏（" + broken + "）" : "分解损坏";
    }
    $$("[data-bag-filter]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.bagFilter === state.bagFilter);
    });
    if (!list.length) {
      byId("inventory").innerHTML = state.bag.length
        ? '<p class="hint">没有这一类胚子，切换「全部」查看背包。</p>'
        : '<p class="hint">选等级和数量，生成的第一件会自动上台。</p>';
      return;
    }
    byId("inventory").innerHTML = list.map((e) => {
      const dead = !!e.broken;
      const on = !dead && e.id === state.selectedId;
      const vfx = D.vfxStage(e.level);
      const pickBtn = dead
        ? ""
        : `<button type="button" class="btn ${on ? "gold" : ""}" data-act="pick" data-id="${e.id}">${on ? "已上增幅机" : "放进增幅机"}</button>`;
      return `<article class="embryo ${e.weapon ? "weapon" : ""} ${on ? "selected" : ""} ${dead ? "broken" : ""}" data-id="${e.id}">
        ${dead ? '<div class="embryo-ribbon dead">已破坏</div>' : on ? '<div class="embryo-ribbon">已选中</div>' : ""}
        <div class="embryo-name">${e.weapon ? "次元灵驿 · 武器" : "次元灵驿 · 非武器"}</div>
        <div class="embryo-lv-row">
          <div class="embryo-lv num">+${e.level}</div>
          <div class="embryo-cost">
            <span>已耗矛盾 <b class="num">${fmt(e.crystal || 0)}</b></span>
            <span>已耗幸运符 <b class="num">${fmt(e.charm || 0)}</b></span>
          </div>
        </div>
        <div class="embryo-meta">${dead ? "已破坏" : attrText(e.level, e.weapon)}${!dead && vfx ? " · " + vfx.name : ""}</div>
        <div class="embryo-actions">
          ${pickBtn}
          <button type="button" class="btn danger" data-act="drop" data-id="${e.id}">分解</button>
        </div>
      </article>`;
    }).join("");
  }

  function renderSlots() {
    byId("slotGrid").innerHTML = D.SLOTS.map((s) => {
      const on = state.selectedSlot === s.id ? " active" : "";
      const lv = state.gear[s.id] || 0;
      return `<article class="slot${on}" data-slot="${s.id}">
        <div class="n">${s.name}</div>
        <label class="slot-lv">
          <span>+</span>
          <input type="number" min="0" max="${D.MAX_LEVEL}" value="${lv}" data-gear-lv="${s.id}" />
        </label>
        <button type="button" class="btn gold" data-slot-pick="${s.id}">置换</button>
      </article>`;
    }).join("");
    const hint = byId("swapPickHint");
    if (hint) hint.textContent = "点每个部位上的「置换」从背包选胚子。等级可直接改。";
  }

  function renderCharmButtons(usable) {
    const altar = byId("btnCharm");
    const calc = byId("btnMcCharm");
    const item = selected();
    altar.disabled = !item || item.level >= D.MAX_LEVEL || state.auto;
    altar.setAttribute("aria-pressed", String(state.useCharm));
    altar.className = "btn" + (state.useCharm ? " gold" : "");
    const threshold = state.auto ? Math.max(C.charm.minLevel, autoRun.charmFrom) : C.charm.minLevel;
    const effect = usable && item?.level >= threshold ? "额外 +" + D.charmBonus(item.level) + "%" : "+" + threshold + " 起生效";
    altar.textContent = "幸运符 · " + (state.useCharm ? "开" : "关") + "（" + effect + "）";
    calc.className = "btn" + (state.mcCharm ? " gold" : "");
    calc.textContent = state.mcCharm ? "演算用幸运符 · 开" : "演算用幸运符 · 关";
    const mcWrap = byId("mcCharmFromWrap");
    if (mcWrap) mcWrap.hidden = !state.mcCharm;
    const autoWrap = byId("autoCharmFromWrap");
    if (autoWrap) autoWrap.hidden = !state.useCharm;
  }

  function supplyPlan(cost) {
    const w = getWallet();
    const missing = [];
    let total = 0;
    let available = true;
    for (const key of ["crystal", "charm"]) {
      const qty = Math.max(0, cost[key] - w[key]);
      if (!qty) continue;
      const item = findGoods(key);
      const price = goodsPrice(item);
      available &&= price > 0 && item.currency === "tera" && item.give[key] === 1 && qty <= shopCfg().maxBuy;
      missing.push(currencyName(key) + " × " + fmt(qty));
      total += price * qty;
    }
    return {
      items: missing.join("、"),
      canBuy: available && total > 0 && total <= w.tera,
      total,
    };
  }

  function supplyOnce() {
    const cur = selected();
    if (!cur || state.auto || state.fusing || cur.level >= D.MAX_LEVEL || isInfinite()) return;
    const cost = E.attemptCost(cur.level, cur.weapon, state.useCharm);
    if (!ampBlockReason(cost)) return;
    const plan = supplyPlan(cost);
    if (!plan.canBuy) return goTab("shop");
    const wallet = getWallet();
    state.wallet = sanitizeWallet({
      ...wallet,
      tera: wallet.tera - plan.total,
      crystal: Math.max(wallet.crystal, cost.crystal),
      charm: Math.max(wallet.charm, cost.charm),
    });
    render();
    clampAllBuyQty();
    log("补给 · " + plan.items + " · 泰拉 −" + fmtHold(plan.total));
    toast("已补齐本次增幅材料");
  }

  function renderStage() {
    const cur = selected();
    const charmOn = state.useCharm && (!state.auto || cur?.level >= autoRun.charmFrom);
    byId("failTxt").dataset.risk = "";
    byId("supply").hidden = true;
    byId("shopNeed").textContent = "模拟商城 · 使用模拟资产";
    updateAutoControls();
    if (!cur) {
      byId("eqSvg").innerHTML = iconSvg(true, true);
      byId("eqIcon").className = "altar empty";
      byId("ampLv").textContent = "未选择";
      byId("ampSub").textContent = state.bag.some(isLive) ? "从背包选择一件胚子" : "先在背包生成胚子";
      byId("btnAmp").textContent = "等待放入胚子";
      renderStage._id = null;
      byId("rateNow").textContent = "—";
      byId("rateBase").textContent = "—";
      byId("failTxt").textContent = "—";
      byId("failHint").textContent = "先选胚子";
      byId("costRow").innerHTML = '<div class="cost">增幅机是空的</div>';
      byId("btnAmp").disabled = true;
      renderCharmButtons(false);
      return;
    }

    const from = cur.level;
    const usable = D.canUseCharm(from);
    const rate = E.successRate(from, charmOn);
    const base = D.BASE_SUCCESS[from] || 0;
    const vfx = D.vfxStage(from);

    if (!state.auto || renderStage._id !== cur.id) {
      byId("eqSvg").innerHTML = iconSvg(cur.weapon, false);
      renderStage._id = cur.id;
    }
    byId("ampSub").innerHTML =
      "次元灵驿（" + (cur.weapon ? "武器" : "非武器") + "）" +
      (vfx ? " · <em>" + vfx.name + "</em>" : "") +
      "<br>" + attrText(from, cur.weapon);
    byId("eqIcon").className = "altar " + (cur.weapon ? "weapon " : "gear ") + vfxClass(from) + " " + successGlowClass(from);
    byId("ampLv").textContent = "+" + from;

    byId("rateNow").textContent = from >= D.MAX_LEVEL ? "—" : rate + "%";
    byId("rateBase").textContent = from >= D.MAX_LEVEL ? "—" : base + "%";

    if (from >= D.MAX_LEVEL) {
      byId("failTxt").textContent = "满级";
      byId("failHint").textContent = "无法再增幅";
    } else {
      const rule = D.failRule(from);
      byId("failTxt").textContent = D.failLabel(from);
      byId("failTxt").dataset.risk = rule.type;
      byId("failHint").textContent =
        rule.type === "destroy" ? "失败后不可用" :
        rule.type === "downgrade" ? "失败则掉级" : "本档必成";
    }

    renderCharmButtons(usable);

    const cost = E.attemptCost(from, cur.weapon, charmOn && usable);
    const lack = from >= D.MAX_LEVEL ? null : ampBlockReason(cost);
    const maxed = from >= D.MAX_LEVEL;
    byId("costRow").innerHTML = maxed
      ? '<div class="cost">已达增幅上限 +' + D.MAX_LEVEL + "</div>"
      : `<div class="cost">矛盾 <strong>${fmt(cost.crystal)}</strong></div>
         <div class="cost">金币 <strong>${fmt(cost.gold)}</strong></div>
         <div class="cost">幸运符 <strong>${cost.charm}</strong></div>`;
    if (lack && !state.auto) {
      const plan = supplyPlan(cost);
      byId("supply").hidden = false;
      const hint = "还差 " + plan.items;
      byId("supplyHint").textContent = hint;
      byId("shopNeed").textContent = hint;
      byId("btnSupply").textContent = plan.canBuy ? "补齐 · " + fmtHold(plan.total) + " 泰拉" : "去商城补给";
    } else if (cur && !maxed) {
      byId("shopNeed").textContent = "已备齐下一次增幅的材料";
    }
    const action = byId("btnAmp");
    action.textContent = maxed ? "已达满级" : state.auto ? "自动增幅中" : "增幅  +" + from + " → +" + (from + 1);
    action.disabled = maxed || state.fusing || state.auto || !!lack;
  }

  function renderTable() {
    const rows = ["<thead><tr><th>等级</th><th>基础</th><th>幸运符</th><th>符耗</th><th>带符</th><th>失败结果</th><th>武器矛盾</th><th>非武器矛盾</th><th>武器金币</th><th>技攻</th></tr></thead><tbody>"];
    for (let i = 0; i < D.MAX_LEVEL; i++) {
      const charm = D.charmBonus(i);
      const src = D.CRYSTAL_SOURCE[i] === "scaled" ? " scaled" : "";
      rows.push(`<tr>
        <td>+${i} → +${i + 1}</td>
        <td class="num">${D.BASE_SUCCESS[i]}%</td>
        <td>${charm ? "+" + charm + "%" : "不可用"}</td>
        <td class="num">${D.charmCost(i) || "—"}</td>
        <td class="num">${E.successRate(i, true)}%</td>
        <td>${D.failDetail(i)}</td>
        <td class="num${src}">${D.CRYSTAL_WEAPON[i]}</td>
        <td class="num${src}">${D.CRYSTAL_GEAR[i]}</td>
        <td class="num${src}">${fmt(D.goldCost(i, true))}</td>
        <td class="num">${D.skillAtk(i + 1) ? D.skillAtk(i + 1) + "%" : "—"}</td>
      </tr>`);
    }
    rows.push("</tbody>");
    byId("offTable").innerHTML = rows.join("");
  }

  function fmtSynth(n) {
    if (n == null || !Number.isFinite(n)) return "—";
    return fmt(n);
  }

  function fmtRmb(n) {
    if (n == null || !Number.isFinite(n)) return "—";
    return fmtHold(n);
  }

  function renderSpent() {
    const crystal = byId("spentCrystal");
    const charm = byId("spentCharm");
    const teraEl = byId("spentTera");
    const synthEl = byId("spentSynth");
    const rmbEl = byId("spentRmb");
    const cry = state.spent.crystal || 0;
    const ch = state.spent.charm || 0;
    const tera = teraOf(cry, ch);
    const synth = synthOf(tera);
    const rmb = rmbOfSynth(synth);
    if (crystal) crystal.textContent = fmt(cry);
    if (charm) charm.textContent = fmt(ch);
    if (teraEl) teraEl.textContent = fmt(tera);
    if (synthEl) synthEl.textContent = fmtSynth(synth);
    if (rmbEl) rmbEl.textContent = fmtRmb(rmb);
    renderMarketSummary();
  }

  function patchSelectedBagCard() {
    const cur = selected();
    if (!cur) return;
    const card = document.querySelector('#inventory .embryo[data-id="' + cur.id + '"]');
    if (!card) return;
    const lv = card.querySelector(".embryo-lv");
    if (lv) lv.textContent = "+" + cur.level;
    const costs = card.querySelectorAll(".embryo-cost b");
    if (costs[0]) costs[0].textContent = fmt(cur.crystal || 0);
    if (costs[1]) costs[1].textContent = fmt(cur.charm || 0);
    const meta = card.querySelector(".embryo-meta");
    if (meta && !cur.broken) {
      const vfx = D.vfxStage(cur.level);
      meta.textContent = attrText(cur.level, cur.weapon) + (vfx ? " · " + vfx.name : "");
    }
  }

  function render(opts) {
    const light = opts && opts.light;
    if (light) {
      renderStage();
      renderSpent();
      renderWallet();
      patchSelectedBagCard();
      scheduleSave();
      return;
    }
    renderBag();
    renderSlots();
    renderStage();
    renderSpent();
    renderWallet();
    if (opts && opts.deferSave) scheduleSave();
    else save();
  }

  function closeAmpOverlay() {
    const overlay = byId("ampOverlay");
    overlay.hidden = true;
    overlay.className = "amp-overlay";
    overlay._payload = null;
    $(".app").inert = false;
    hideMax20Flash();
    sfx("stopCharge");
    byId("ampAnim").hidden = false;
    byId("ampResult").hidden = true;
    state.fusing = false;
    clearTimeout(closeAmpOverlay._t);
    render();
    byId("btnAmp").focus({ preventScroll: true });
  }

  function successGlowClass(from) {
    return D.pickByFrom(C.resultGlow, from).cls;
  }

  function resultSeal(kind) {
    if (kind === "success") {
      return '<svg viewBox="0 0 46 46" fill="none"><circle cx="23" cy="23" r="20" stroke="currentColor" stroke-width="1.6"/><path d="M13 24l7 7 14-16" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    }
    if (kind === "destroy") {
      return '<svg viewBox="0 0 46 46" fill="none"><path d="M23 6l16 9v16l-16 9-16-9V15z" stroke="currentColor" stroke-width="1.6"/><path d="M16 16l14 14M30 16L16 30" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><path d="M23 8l3 10-8 4 12 3-6 9" stroke="currentColor" stroke-width="1.1" opacity="0.7"/></svg>';
    }
    return '<svg viewBox="0 0 46 46" fill="none"><circle cx="23" cy="23" r="20" stroke="currentColor" stroke-width="1.6"/><path d="M23 12v14" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/><path d="M16 24l7 9 7-9" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  }

  function fillBurstLayer(el, count, shardRatio) {
    if (!el) return;
    const bits = [];
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + Math.random() * 0.55;
      const dist = 26 + Math.random() * 68;
      const tx = (Math.cos(ang) * dist).toFixed(1);
      const ty = (Math.sin(ang) * dist).toFixed(1);
      const delay = (Math.random() * 0.28).toFixed(2);
      const dur = (0.55 + Math.random() * 0.95).toFixed(2);
      const shard = Math.random() < (shardRatio || 0.22);
      const w = shard ? (2 + Math.random() * 3).toFixed(1) : (3 + Math.random() * 9).toFixed(1);
      const h = shard ? (16 + Math.random() * 34).toFixed(1) : w;
      bits.push(
        '<i class="fx-spark' + (shard ? " shard" : "") +
        '" style="--tx:' + tx + "vmin;--ty:" + ty + "vmin;--rot:" +
        ((ang * 180) / Math.PI).toFixed(1) + "deg;width:" + w + "px;height:" + h +
        "px;animation-delay:" + delay + "s;animation-duration:" + dur + 's"></i>'
      );
    }
    el.innerHTML = bits.join("");
  }

  function hideMax20Flash() {
    const el = byId("max20Flash");
    if (!el) return;
    el.classList.remove("show");
    el.hidden = true;
    const sparks = byId("max20Sparks");
    if (sparks) sparks.innerHTML = "";
    clearTimeout(hideMax20Flash._t);
  }

  function flashMax20() {
    const el = byId("max20Flash");
    if (!el) return;
    fillBurstLayer(byId("max20Sparks"), 56, 0.22);
    el.hidden = false;
    el.classList.remove("show");
    void el.offsetWidth;
    el.classList.add("show");
    sfx("stamp");
    clearTimeout(hideMax20Flash._t);
    hideMax20Flash._t = setTimeout(hideMax20Flash, 2200);
  }

  function showAmpResult(payload) {
    const overlay = byId("ampOverlay");
    const kind = payload.result;
    const glow = kind === "success" ? successGlowClass(payload.to) : C.failGlow;
    overlay.className = "amp-overlay show " + glow + (kind === "destroy" ? " dead" : "");
    byId("ampAnim").hidden = true;
    byId("ampResult").hidden = false;
    const card = byId("ampResultCard");
    card.className = "amp-result-card " + glow + (kind === "destroy" ? " dead" : "");
    byId("ampResultSeal").innerHTML = resultSeal(kind);
    byId("ampResultEyebrow").textContent = payload.tag || "增幅结果";
    byId("ampResultTitle").textContent = payload.title;
    byId("ampResultFrom").textContent = payload.fromText;
    byId("ampResultArrow").textContent = payload.arrow || "→";
    byId("ampResultTo").textContent = payload.toText;
    byId("ampResultMeta").innerHTML = payload.meta;
    sfx("stopCharge");
    byId("btnCloseResult").focus({ preventScroll: true });
    if (kind === "success" && payload.to >= D.MAX_LEVEL) flashMax20();
    render();
  }

  function playAmpSequence(payload) {
    const overlay = byId("ampOverlay");
    overlay.hidden = false;
    overlay.className = "amp-overlay show";
    byId("ampAnim").hidden = false;
    byId("ampResult").hidden = true;
    byId("ampAnimMeta").textContent = payload.animMeta;
    sfx("unlock");
    sfx("charge", C.anim.chargeMs);
    sfx("armResult", payload.result, C.anim.chargeMs);
    clearTimeout(closeAmpOverlay._t);
    closeAmpOverlay._t = setTimeout(() => showAmpResult(payload), C.anim.chargeMs);
    overlay._payload = payload;
    $(".app").inert = true;
    byId("btnSkipAnim").focus({ preventScroll: true });
  }

  function skipAmpAnim() {
    if (byId("ampResult").hidden === false) return;
    clearTimeout(closeAmpOverlay._t);
    sfx("stopCharge");
    const payload = byId("ampOverlay")._payload;
    if (payload) {
      sfx("playResult", payload.result);
      showAmpResult(payload);
    }
  }

  function pickEmbryo(id) {
    const item = state.bag.find((e) => e.id === id);
    if (!item) return;
    if (item.broken) {
      toast("这件已破坏，不能放进增幅机", "deny");
      return;
    }
    state.selectedId = id;
    expandBag(false);
    sfx("tab");
    render();
  }

  function dropEmbryo(id) {
    const item = state.bag.find((e) => e.id === id);
    if (!item || state.auto) return;
    if (!item.broken && !confirm("分解 +" + item.level + (item.weapon ? " 武器" : " 非武器") + "胚子？分解后无法恢复。")) return;
    state.bag = state.bag.filter((e) => e.id !== id);
    if (state.selectedId === id) state.selectedId = state.bag.find(isLive)?.id || null;
    log("分解了一件 " + (item.weapon ? "武器" : "非武器") + " +" + item.level + "（几乎不返还）");
    toast("已分解 +" + item.level);
    sfx("downgrade");
    render();
  }

  function dropBroken() {
    const n = state.bag.filter((e) => e.broken).length;
    if (!n) {
      toast("没有已破坏的胚子", "deny");
      return;
    }
    state.bag = state.bag.filter((e) => !e.broken);
    if (state.selectedId && !state.bag.some((e) => e.id === state.selectedId)) {
      const live = state.bag.find((e) => !e.broken) || state.bag[0];
      state.selectedId = live ? live.id : null;
    }
    log("分解了 " + n + " 件已破坏胚子");
    toast("已分解损坏 " + n + " 件");
    sfx("downgrade");
    render();
  }

  function selectNext(weapon) {
    const same = state.bag.filter((e) => isLive(e) && e.weapon === weapon);
    const next = same.sort((a, b) => a.level - b.level)[0];
    state.selectedId = next?.id || null;
    return !!next;
  }

  function amplifyOnce(opts) {
    const silent = opts && opts.silent;
    if (!silent && (state.auto || !byId("ampOverlay").hidden)) return { result: "busy" };
    if (!silent) sfx("unlock");
    const cur = selected();
    if (!cur) {
      toast("先在背包里选一件放进增幅机", "deny");
      return { result: "dead" };
    }
    if (cur.level >= D.MAX_LEVEL) {
      toast("已经满级", "deny");
      return { result: "full" };
    }
    const from = cur.level;
    const kindName = cur.weapon ? "武器" : "非武器";
    const wantCharm = opts && Object.prototype.hasOwnProperty.call(opts, "useCharm")
      ? !!opts.useCharm
      : state.useCharm;
    const charm = wantCharm && D.canUseCharm(from);
    const cost = E.attemptCost(from, cur.weapon, charm);
    const lack = ampBlockReason(cost);
    if (lack) {
      toast(lack, "deny");
      return { result: "poor" };
    }
    if (!isInfinite()) {
      const wal = getWallet();
      wal.crystal -= cost.crystal;
      wal.charm -= cost.charm || 0;
      state.wallet = sanitizeWallet(wal);
    }
    cur.crystal = (cur.crystal || 0) + cost.crystal;
    cur.charm = (cur.charm || 0) + (cost.charm || 0);
    state.spent.crystal = (state.spent.crystal || 0) + cost.crystal;
    state.spent.charm = (state.spent.charm || 0) + (cost.charm || 0);

    const out = E.roll(from, charm);
    let payload = null;
    if (out.result === "success") {
      cur.level = out.to;
      if (!silent) {
        log(`<span class="ok">成功</span> ${kindName} +${from} → +${out.to}　矛盾 -${fmt(cost.crystal)}　${charm ? "幸运符 -" + cost.charm + "　" : ""}成功率 ${out.rate}%`);
      }
      payload = {
        result: "success",
        title: "成功",
        tag: "增幅成功",
        from: from,
        to: out.to,
        fromText: "+" + from,
        toText: "+" + out.to,
        arrow: "→",
        meta: kindName + "次元灵驿　成功率 " + out.rate + "%<br>矛盾 -" + fmt(cost.crystal) + (charm ? "　幸运符 -" + cost.charm : ""),
        animMeta: kindName + " +" + from + " → +" + (from + 1),
      };
    } else if (out.result === "downgrade") {
      cur.level = out.to;
      if (!silent) {
        log(`<span class="down">降级</span> ${kindName} +${from} → +${out.to}（-${out.drop}）　成功率 ${out.rate}%`);
      }
      payload = {
        result: "downgrade",
        title: "失败",
        tag: "增幅失败 · 降级",
        from: from,
        fromText: "+" + from,
        toText: "+" + out.to,
        arrow: "↘",
        meta: "降 " + out.drop + " 级　成功率 " + out.rate + "%<br>矛盾已消耗，不返还",
        animMeta: kindName + " +" + from + " → +" + (from + 1),
      };
    } else if (out.result === "destroy") {
      log(`<span class="dead">破坏</span> ${kindName} +${from} 留下，不能再放入增幅器　成功率 ${out.rate}%`);
      payload = {
        result: "destroy",
        title: "破坏",
        tag: "增幅失败 · 胚子破坏",
        from: from,
        fromText: "+" + from,
        toText: "破碎",
        arrow: "×",
        meta: kindName + "次元灵驿留下，不能再放入增幅器　成功率 " + out.rate + "%<br>材料不返还",
        animMeta: kindName + " +" + from + " → +" + (from + 1),
      };
      cur.broken = true;
      state.selectedId = null;
      if (!silent) selectNext(cur.weapon);
    }
    if (silent) return out;
    const quick = byId("quickAmp").checked;
    state.fusing = !quick && !!payload;
    const note = byId("lastAttempt");
    note.hidden = false;
    note.dataset.result = out.result;
    note.textContent = kindName + " +" + from + " → " + (out.result === "destroy" ? "已破坏" : "+" + out.to) +
      " · 矛盾 −" + fmt(cost.crystal) + (cost.charm ? " · 幸运符 −" + cost.charm : "");
    render();
    if (state.fusing) playAmpSequence(payload);
    else sfx("playResult", out.result);
    return out;
  }

  function closeSwapPick() {
    const overlay = byId("swapOverlay");
    if (!overlay) return;
    overlay.hidden = true;
    overlay.classList.remove("show");
    $(".app").inert = false;
    $(`[data-slot-pick="${state.selectedSlot}"]`)?.focus({ preventScroll: true });
  }

  function openSwapPick(slotId) {
    const slot = D.SLOTS.find((s) => s.id === slotId);
    if (!slot) return;
    state.selectedSlot = slotId;
    const gearLv = state.gear[slot.id] || 0;
    const kind = slot.weapon ? "武器" : "非武器";
    byId("swapPickTitle").textContent = "置换" + slot.name;
    byId("swapPickSub").textContent = "身上 +" + gearLv + " · 选一件更高的" + kind + "胚子";
    const list = state.bag
      .filter((e) => isLive(e) && e.weapon === slot.weapon && e.level > gearLv)
      .sort((a, b) => b.level - a.level || (b.crystal || 0) - (a.crystal || 0));
    const box = byId("swapPickList");
    if (!list.length) {
      box.innerHTML = '<p class="hint">没有高于 +' + gearLv + " 的" + kind + "胚子。损坏件和等级不够的都不会出现。</p>";
    } else {
      box.innerHTML = list.map((e) => {
        return `<article class="embryo ${e.weapon ? "weapon" : ""}" data-swap-id="${e.id}">
          <div class="embryo-name">${e.weapon ? "次元灵驿 · 武器" : "次元灵驿 · 非武器"}</div>
          <div class="embryo-lv-row">
            <div class="embryo-lv num">+${e.level}</div>
            <div class="embryo-cost">换上后胚子变 +${gearLv}</div>
          </div>
          <div class="embryo-actions">
            <button type="button" class="btn gold" data-swap-do="${e.id}">置换</button>
          </div>
        </article>`;
      }).join("");
    }
    const overlay = byId("swapOverlay");
    overlay.hidden = false;
    overlay.classList.add("show");
    $(".app").inert = true;
    byId("btnCloseSwapPick").focus({ preventScroll: true });
    sfx("tab");
    renderSlots();
  }

  function swapWith(embryoId) {
    const cur = state.bag.find((e) => e.id === embryoId);
    const slot = D.SLOTS.find((s) => s.id === state.selectedSlot);
    if (!cur || cur.broken) {
      toast("这件不能置换", "deny");
      return;
    }
    if (!slot) return;
    if (slot.weapon !== cur.weapon) {
      toast("部位不对：武器胚子只能换武器", "deny");
      return;
    }
    if (cur.level <= state.gear[slot.id]) {
      toast("胚子必须高于 " + slot.name + " +" + state.gear[slot.id], "deny");
      return;
    }
    const old = cur.level;
    const target = state.gear[slot.id];
    state.gear[slot.id] = old;
    cur.level = target;
    cur.crystal = 0;
    cur.charm = 0;
    state.selectedId = cur.id;
    sfx("success");
    log(`<span class="swap">置换</span> ${slot.name} 变为 +${old}，背包胚子变为 +${target}`);
    toast(slot.name + " +" + old);
    closeSwapPick();
    render();
  }

  function craftEmbryo(weapon) {
    const level = clampNum(byId("genLevel").value, 0, D.MAX_LEVEL);
    byId("genLevel").value = level;
    const count = Number(byId("genCount").value);
    const items = Array.from({ length: count }, () => makeEmbryo(weapon, level));
    state.bag.unshift(...items);
    if (!selected()) {
      state.selectedId = items[0].id;
      expandBag(false);
    }
    if (state.bagFilter !== (weapon ? "weapon" : "gear")) state.bagFilter = "all";
    toast("已生成 " + count + " 件 +" + level + (weapon ? " 武器" : " 非武器") + "胚子");
    sfx("tab");
    render();
  }

  function clampNum(v, a, b) {
    const n = Math.trunc(Number(v));
    if (!Number.isFinite(n)) return a;
    return Math.max(a, Math.min(b, n));
  }

  let autoTimer = 0;

  function updateAutoControls() {
    const cur = selected();
    const target = clampNum(byId("autoTarget").value, 1, D.MAX_LEVEL);
    const from = Number(byId("autoCharmFrom").value);
    const useCharm = state.useCharm && cur?.level >= from;
    const missing = cur && cur.level < target && ampBlockReason(E.attemptCost(cur.level, cur.weapon, useCharm));
    const start = byId("btnAuto");
    start.hidden = state.auto;
    byId("btnStop").hidden = !state.auto;
    start.disabled = !cur || cur.level >= target || !!missing || state.fusing;
    start.textContent = "自动增幅至 +" + target;
    let hint = "次数上限为 0 时不限次。切换页面会停止。";
    if (!cur) hint = "请先放入一件胚子。";
    else if (cur.level >= D.MAX_LEVEL) hint = "已满级，请更换胚子。";
    else if (cur.level >= target) hint = "当前 +" + cur.level + "，目标需高于当前等级。";
    else if (missing) hint = "自动增幅材料不足，请补给或开启无限资产。";
    byId("autoHint").textContent = hint;
  }

  function lockAutoControls(locked) {
    $(".bag-col").inert = locked;
    $(".auto-grid").inert = locked;
    for (const id of ["modeSwitch", "btnInfiniteWallet", "btnClearSpent", "btnClearWallet", "quickAmp"]) {
      byId(id).disabled = locked;
    }
  }

  function reportAuto(reason) {
    const run = autoRun;
    const level = selected()?.level ?? 0;
    const label = (run.weapon ? "武器" : "非武器") + " · 起始 +" + run.start + " · 目标 +" + run.target;
    const counts = `${run.count} 次 · 成功 ${run.success} · 降级 ${run.downgrade} · 破坏 ${run.destroy}`;
    const spent = "矛盾 " + fmt(state.spent.crystal - run.initial.crystal) +
      " · 幸运符 " + fmt(state.spent.charm - run.initial.charm);
    byId("autoStatus").hidden = false;
    const progress = selected() ? " · 当前 +" + level + " / +" + run.target : "";
    byId("autoReason").textContent = (reason || "自动增幅中") + progress;
    byId("autoStats").textContent = counts + "\n" + spent;
    byId("autoProgress").max = run.target;
    byId("autoProgress").value = Math.min(level, run.target);
    if (reason) log(`<strong>${label} · ${reason}</strong><br>${counts}<br>${spent}`);
  }

  function stopAuto(reason) {
    if (!state.auto) return;
    clearTimeout(autoTimer);
    state.auto = false;
    lockAutoControls(false);
    reportAuto(reason);
    autoRun = null;
    clearTimeout(saveTimer);
    saveTimer = 0;
    render();
  }

  function autoTick() {
    if (!state.auto) return;
    const run = autoRun;
    const cur = selected();
    if (!cur || cur.weapon !== run.weapon) return stopAuto("没有同类型备用胚子");
    if (cur.level >= run.target) return stopAuto("已达到 +" + run.target);
    const out = amplifyOnce({
      silent: true,
      useCharm: state.useCharm && cur.level >= run.charmFrom,
    });
    if (out.result === "poor") return stopAuto("材料不足");
    if (out.result === "full" || out.result === "dead") return stopAuto("当前胚子无法继续");
    run.count++;
    run[out.result]++;
    if (out.result === "destroy") {
      if (!run.replace) return stopAuto("胚子已破坏");
      if (!selectNext(run.weapon)) return stopAuto("没有同类型备用胚子");
    }
    if (selected().level >= run.target) return stopAuto("已达到 +" + run.target);
    if (run.limit && run.count >= run.limit) return stopAuto("达到次数上限");
    reportAuto();
    render({ light: out.result !== "destroy" });
    autoTimer = setTimeout(autoTick, run.delay);
  }

  function startAuto() {
    const cur = selected();
    if (state.auto || state.fusing || !cur || !byId("ampOverlay").hidden) return;
    autoRun = {
      start: cur.level, weapon: cur.weapon, initial: { ...state.spent },
      count: 0, success: 0, downgrade: 0, destroy: 0,
      target: clampNum(byId("autoTarget").value, 1, D.MAX_LEVEL),
      delay: clampNum(byId("autoDelay").value, 0, C.auto.maxDelay),
      limit: clampNum(byId("autoLimit").value, 0, 100000),
      charmFrom: clampNum(byId("autoCharmFrom").value, 0, D.MAX_LEVEL),
      replace: byId("autoDestroy").value === "replace",
    };
    state.auto = true;
    byId("lastAttempt").hidden = true;
    lockAutoControls(true);
    autoTick();
  }

  let mcBusy = false;

  function setMcBusy(on) {
    mcBusy = on;
    const btn = byId("btnMc");
    if (btn) {
      btn.disabled = on;
      btn.textContent = on ? "计算中…" : "计算期望";
    }
  }

  function mcSlots() {
    return D.SLOTS.map((s) => ({
      id: s.id,
      name: s.name,
      weapon: !!s.weapon,
      gear: state.gear[s.id] || 0,
    }));
  }

  function mcNeedList(target) {
    return mcSlots().filter((s) => s.gear < target);
  }

  function updateMcNeed() {
    const el = byId("mcNeed");
    if (!el) return;
    const embryo = clampNum(byId("mcEmbryo") && byId("mcEmbryo").value, 0, D.MAX_LEVEL);
    const target = clampNum(byId("mcTarget") && byId("mcTarget").value, 1, D.MAX_LEVEL);
    const need = mcNeedList(target);
    if (!need.length) {
      el.textContent = "身上都已达到 +" + target + "，没有要演算的部位。";
      return;
    }
    const w = need.filter((s) => s.weapon).length;
    const g = need.length - w;
    const kind = (w ? w + " 武器" : "") + (w && g ? " / " : "") + (g ? g + " 非武器" : "");
    el.textContent = "要打 " + need.length + " 个部位（" + kind + "）。手头胚子 +" + embryo +
      " → +" + target + "，置换后用卸下的等级接着打。";
  }

  function setAllGear(lv) {
    const n = clampNum(lv, 0, D.MAX_LEVEL);
    D.SLOTS.forEach((s) => { state.gear[s.id] = n; });
    save();
    renderSlots();
    renderMcGear();
  }

  function renderMcGear() {
    const box = byId("mcGearGrid");
    if (!box) return;
    box.innerHTML = D.SLOTS.map((s) => {
      const lv = state.gear[s.id] || 0;
      return '<label class="mc-slot"><span>' + s.name + "</span>" +
        '<span class="num">+<input type="number" min="0" max="' + D.MAX_LEVEL +
        '" value="' + lv + '" data-gear-lv="' + s.id + '" inputmode="numeric" /></span></label>';
    }).join("");
    updateMcNeed();
  }

  function applyGearLv(id, raw) {
    const lv = clampNum(raw, 0, D.MAX_LEVEL);
    state.gear[id] = lv;
    $$('[data-gear-lv="' + id + '"]').forEach((el) => { el.value = lv; });
    save();
    updateMcNeed();
  }

  function runMonteCarlo() {
    if (mcBusy) return;
    const embryoStart = clampNum(byId("mcEmbryo").value, 0, D.MAX_LEVEL);
    const target = clampNum(byId("mcTarget").value, 1, D.MAX_LEVEL);
    const runs = clampNum(byId("mcRuns").value, C.monteCarlo.minRuns, C.monteCarlo.maxRuns);
    const charmFrom = state.mcCharm ? clampNum(byId("mcCharmFrom").value, 0, D.MAX_LEVEL) : 0;
    const slots = mcSlots();
    const need = slots.filter((s) => s.gear < target);
    byId("mcEmbryo").value = embryoStart;
    byId("mcTarget").value = target;
    if (!need.length) {
      toast("身上都已达到目标，没有要演算的部位", "deny");
      return;
    }
    updateMcNeed();
    byId("mcOut").innerHTML = "<p class='hint'>计算中… 0%</p>";
    const adviceBox = byId("mcAdvice");
    adviceBox.hidden = true;
    adviceBox.innerHTML = "";
    sfx("calc");
    setMcBusy(true);

    const paint = (r) => {
      lastMcPaint = { r, embryoStart, target, slots, count: need.length };
      paintMcOut();
      renderMcAdvice(embryoStart, target, slots, need.length);
    };

    const work = E.monteCarloAsync
      ? E.monteCarloAsync({
        embryoStart, target, slots, useCharm: state.mcCharm, charmFrom, runs,
      }, (p) => {
        byId("mcOut").innerHTML = "<p class='hint'>计算中… " + Math.round(p * 100) + "%</p>";
      })
      : Promise.resolve(E.monteCarlo({
        embryoStart, target, slots, useCharm: state.mcCharm, charmFrom, runs,
      }));

    Promise.resolve(work).then(paint).catch((err) => {
      console.error(err);
      byId("mcOut").innerHTML = "<p class='hint'>计算失败，请再试一次。</p>";
    }).then(() => setMcBusy(false));
  }

  function fmtTera(n) {
    if (!Number.isFinite(n)) return "—";
    if (n >= 10000) return (n / 10000).toFixed(1) + " 万泰拉";
    return fmt(n) + " 泰拉";
  }

  function savePct(a, b) {
    if (!b || !Number.isFinite(a) || !Number.isFinite(b)) return null;
    return ((b - a) / b) * 100;
  }

  let lastMcPaint = null;

  function paintMcOut() {
    if (!lastMcPaint) return;
    const { r, count } = lastMcPaint;
    const n = count;
    const piece = n > 1 ? n + "部位" : "";
    const many = n > 1 ? "按身上 " + n + " 个低于目标的部位合计，置换后接着打。" : "";
    const teraMean = teraOf(r.crystal.mean, r.charm.mean);
    const teraP50 = teraOf(r.crystal.p50, r.charm.p50);
    const synthMean = synthOf(teraMean);
    const rmbMean = rmbOfSynth(synthMean);
    const rows = [
      ["达成率", (r.reachRate * 100).toFixed(1) + "%", "这么多次独立模拟里，最终打到目标等级的比例。会一直打到目标，所以一般是 100%。"],
      [piece + "矛盾中位数", fmt(r.crystal.p50), "一半的模拟消耗的矛盾不超过这个数，比平均数更接近普通人的花费。" + many],
      [piece + "矛盾期望", fmt(r.crystal.mean), "所有模拟消耗矛盾的平均值。极欧或极非会把这个数拉高或拉低。" + many],
      [piece + "矛盾 P90", fmt(r.crystal.p90), "90% 的模拟消耗不超过这个数。剩下 10% 更倒霉，用来看最坏情况要准备多少。" + many],
      [piece + "幸运符中位数", fmt(r.charm.p50), "一半的模拟用掉的幸运符不超过这个数。没开符或该档不用符时是 0。" + many],
      [piece + "幸运符期望", fmt(r.charm.mean), "所有模拟消耗幸运符的平均值。" + many],
      [piece + "期望泰拉", fmtTera(teraMean), "按你填的矛盾、幸运符单价，把期望消耗折成泰拉。" + many],
      [piece + "中位数泰拉", fmtTera(teraP50), "按中位数矛盾和幸运符折成泰拉，更接近普通人的花费。" + many],
      [piece + "约等于装扮合成器", fmtSynth(synthMean), "期望泰拉 ÷ 到手泰拉（标价打 9 折），四舍五入取整。单价填 0 时不折算。" + many],
      [piece + "期望 RMB", fmtRmb(rmbMean), "合成器个数 ×（50 点券按充值档折成的人民币）。合成器泰拉填 0 时不折算。" + many],
      [piece + "最少矛盾", fmt(r.crystal.min), "这些次模拟里，消耗矛盾最少的那一次。" + many],
      [piece + "最多矛盾", fmt(r.crystal.max), "这些次模拟里，消耗矛盾最多的那一次。" + many],
      [piece + "最少幸运符", fmt(r.charm.min), "这些次模拟里，消耗幸运符最少的那一次。" + many],
      [piece + "最多幸运符", fmt(r.charm.max), "这些次模拟里，消耗幸运符最多的那一次。" + many],
      [piece + "胚子中位数", r.embryo.p50.toFixed(1), "一半的模拟用掉的胚子数（含手头那件；破坏后换新也算）。置换下来继续打的不另计一件。" + many],
      [piece + "胚子期望", r.embryo.mean.toFixed(2), "平均要用掉几件胚子。破坏越多，这个数越大。" + many],
      [piece + "尝试中位数", fmt(r.attempt.p50), "一半的模拟里，点「增幅」的次数不超过这个数。" + many],
      [piece + "破坏中位数", r.destroy.p50.toFixed(1), "一半的模拟里，胚子被破坏的次数不超过这个数。" + many],
    ];
    byId("mcOut").innerHTML = rows.map(([k, v, tip]) =>
      `<div class="cell"><span>${k}</span><b class="num">${v}</b><small>${tip}</small></div>`
    ).join("");
  }

  function refreshCostViews() {
    renderSpent();
    renderMarketSummary();
    if (lastMcPaint) {
      paintMcOut();
      renderMcAdvice(lastMcPaint.embryoStart, lastMcPaint.target, lastMcPaint.slots, lastMcPaint.count);
    }
  }

  function renderMcAdvice(embryoStart, target, slots, count) {
    const box = byId("mcAdvice");
    const prices = getMarket();
    const advice = E.adviseSet({
      embryoStart,
      target,
      slots,
      crystalTera: prices.crystal,
      charmTera: prices.charm,
    });
    const best = advice.best;
    const need = advice.needed || [];
    const w = need.filter((s) => s.weapon).length;
    const g = need.length - w;
    const kindName = (w ? w + " 武器" : "") + (w && g ? "、" : "") + (g ? g + " 非武器" : "部位");
    const gate = best.charmFrom;
    let headline;
    let how;
    if (target <= advice.charmMin) {
      headline = "还在必成附近，幸运符基本用不上。";
      how = "手头胚子 +" + embryoStart + " 打到 +" + target + " 不必带符。破坏后从 0 重来也一样。";
    } else if (best.kind === "none") {
      headline = "全程不使用幸运符最合适。";
      how = "手头胚子 +" + embryoStart + " 打到 +" + target + " 都不用符。破坏后新胚子从 0 重来，也全程不带符。";
    } else if (advice.mustCharm) {
      headline = "手头胚子已经到 +" + embryoStart + "，一开始就要带符；破坏后从 0 重来，增幅到 " + gate + " 级后再用符。";
      how = "当前这件一上来就带符。胚子破坏后新胚子从 0 打起，增幅到 +" + gate + " 才开始用幸运符。";
    } else {
      headline = "增幅到 " + gate + " 级后才使用幸运符最合适。";
      how = "手头胚子 +" + embryoStart + " 打到 +" + target + "，+" + gate + " 级前不用符。破坏后新胚子从 0 重来，同样是增幅到 +" + gate + " 后再用符。";
    }

    const vsAll = advice.allCharm ? savePct(best.tera, advice.allCharm.tera) : null;
    const vsNone = savePct(best.tera, advice.noCharm.tera);
    const cmp = [];
    if (advice.allCharm && best !== advice.allCharm && vsAll != null && vsAll > 0.3) {
      cmp.push("比从 +" + advice.charmMin + " 起全程带符大约省 " + vsAll.toFixed(1) + "%");
    }
    if (best !== advice.noCharm && vsNone != null && vsNone > 0.3) {
      cmp.push("比全程不用符大约省 " + vsNone.toFixed(1) + "%");
    }

    box.hidden = false;
    box.innerHTML =
      '<div class="mc-advice-kicker">AI 评测</div>' +
      '<div class="mc-advice-title">' + headline + "</div>" +
      "<p>身上 <b>" + count + " 个部位</b>（" + kindName + "）低于 +" + target +
      "。手头胚子 +" + embryoStart + "。" + how +
      "置换后胚子变成该部位原来的等级，下一件从那个等级接着打。" +
      "矛盾 <b>" + fmt(prices.crystal) + "</b> 泰拉一个、幸运符 <b>" + fmt(prices.charm) +
      "</b> 泰拉一个折算。合计期望约 <b class=\"num\">" + fmtTera(best.tera) + "</b>" +
      (function () {
        const syn = synthOf(best.tera, prices);
        if (syn == null) return "";
        return "，约等于 <b class=\"num\">" + fmtSynth(syn) + "</b> 个装扮合成器，约 <b class=\"num\">" +
          fmtRmb(rmbOfSynth(syn)) + "</b> 元";
      }()) +
      "。</p>" +
      (cmp.length ? "<p>" + cmp.join("；") + "。</p>" : "") +
      '<p class="hint">按期望值扫开符档，和上面抽样表不是同一套数字。行情按商城里保存的单价折算。</p>';
  }

  function goTab(name) {
    if (state.auto && name !== "amp") stopAuto("切换页面，已停止");
    $$(".tabs button").forEach((t) => {
      t.classList.toggle("active", t.dataset.tab === name);
      if (t.dataset.tab === name) t.setAttribute("aria-current", "page");
      else t.removeAttribute("aria-current");
    });
    if (window.scrollY > $(".tabs").offsetTop) $(".tabs").scrollIntoView({ block: "start" });
    $$(".panel").forEach((p) => p.classList.toggle("active", p.id === "panel-" + name));
    if (name === "shop") {
      syncMarketInputs();
      renderExchangePreview();
    }
    if (name === "calc") {
      renderMcGear();
    }
    sfx("tab");
  }

  function applyConfigUI() {
    const mc = C.monteCarlo;
    const max = D.MAX_LEVEL;
    const embryo = byId("mcEmbryo");
    embryo.min = 0;
    embryo.max = max;
    embryo.value = mc.defaultStart || 0;
    const target = byId("mcTarget");
    target.min = 1;
    target.max = max;
    target.value = mc.defaultTarget;
    const mcf = byId("mcCharmFrom");
    mcf.min = 0;
    mcf.max = max;
    mcf.value = mc.defaultCharmFrom;
    const fill = byId("mcFillLv");
    if (fill) {
      fill.min = 0;
      fill.max = max;
    }
    byId("mcRuns").innerHTML = mc.runOptions.map((n) =>
      "<option" + (n === mc.defaultRuns ? " selected" : "") + ">" + n + "</option>"
    ).join("");
    byId("mcPresets").innerHTML = mc.presets.map((p) =>
      '<button type="button" class="btn preset' + (p.gold ? " gold" : "") +
      '" data-mc="' + (p.embryo != null ? p.embryo : p.start) + "," +
      (p.gear != null ? p.gear : "") + "," + p.target + '">' + p.label + "</button>"
    ).join("");
    const at = byId("autoTarget");
    at.min = 1;
    at.max = max;
    at.value = C.auto.defaultTarget;
    const ad = byId("autoDelay");
    ad.min = 0;
    ad.max = C.auto.maxDelay;
    ad.value = C.auto.defaultDelay;
    const ac = byId("autoCharmFrom");
    ac.min = 0;
    ac.max = max;
    ac.value = C.auto.defaultCharmFrom;
    const gl = byId("genLevel");
    gl.min = 0;
    gl.max = max;
  }

  function bindClamp(id, min, max) {
    const el = byId(id);
    if (!el) return;
    const apply = () => { el.value = clampNum(el.value, min, max); };
    el.addEventListener("change", apply);
    el.addEventListener("blur", apply);
    el.addEventListener("input", () => {
      if (el.value === "" || el.value === "-") return;
      const n = Number(el.value);
      if (!Number.isNaN(n) && n > max) el.value = max;
    });
  }

  function bind() {
    applyConfigUI();
    bindClamp("mcTarget", 1, D.MAX_LEVEL);
    bindClamp("mcEmbryo", 0, D.MAX_LEVEL);
    bindClamp("mcCharmFrom", 0, D.MAX_LEVEL);
    bindClamp("mcFillLv", 0, D.MAX_LEVEL);
    bindClamp("autoTarget", 1, D.MAX_LEVEL);
    bindClamp("genLevel", 0, D.MAX_LEVEL);
    bindClamp("autoLimit", 0, 100000);
    bindClamp("autoDelay", 0, C.auto.maxDelay);
    for (const id of autoFields) {
      byId(id).addEventListener("input", updateAutoControls);
      byId(id).addEventListener("change", () => { updateAutoControls(); save(); });
    }
    byId("quickAmp").addEventListener("change", save);
    byId("modeSwitch").onclick = toggleInfinite;
    byId("btnSupply").onclick = supplyOnce;
    document.addEventListener("visibilitychange", () => {
      if (document.hidden && state.auto) stopAuto("页面转入后台，已停止");
    });
    window.addEventListener("pagehide", () => {
      if (state.auto) stopAuto("离开页面，已停止");
      else if (saveTimer) flushSave();
    });
    bindClamp("autoCharmFrom", 0, D.MAX_LEVEL);
    byId("btnHudRail").onclick = toggleHud;
    byId("btnHudFold").onclick = toggleHud;
    const hudBg = byId("hudBackdrop");
    if (hudBg) hudBg.onclick = () => {
      state.hud = { open: false };
      applyHud();
      save();
    };
    renderShopCatalog();
    byId("rechargeBox").addEventListener("click", (ev) => {
      const btn = ev.target.closest("[data-recharge]");
      if (!btn) return;
      doRecharge(Number(btn.dataset.recharge));
    });
    const shopBuy = byId("shopBuyArea");
    shopBuy.addEventListener("click", (ev) => {
      const btn = ev.target.closest("[data-buy]");
      if (!btn) return;
      doBuy(btn.dataset.buy);
    });
    shopBuy.addEventListener("input", (ev) => {
      const el = ev.target.closest("[data-buy-qty]");
      if (el) clampBuyQty(el);
    });
    shopBuy.addEventListener("change", (ev) => {
      const el = ev.target.closest("[data-buy-qty]");
      if (el) clampBuyQty(el);
    });
    byId("btnExchange").onclick = doExchange;
    const exQty = byId("exQty");
    if (exQty) {
      const onExQty = () => {
        clampExQty();
        renderExchangePreview();
      };
      exQty.addEventListener("input", onExQty);
      exQty.addEventListener("change", onExQty);
    }
    byId("btnMarketOk").onclick = applyMarket;
    ["mktCrystal", "mktCharm", "mktSynth"].forEach((id) => {
      const el = byId(id);
      if (!el) return;
      el.addEventListener("keydown", (ev) => {
        if (ev.key === "Enter") {
          ev.preventDefault();
          applyMarket();
        }
      });
    });
    byId("btnAmp").onclick = () => amplifyOnce();
    byId("btnSkipAnim").onclick = skipAmpAnim;
    byId("btnCloseResult").onclick = closeAmpOverlay;
    byId("btnCloseResult").addEventListener("touchend", (ev) => {
      ev.preventDefault();
      closeAmpOverlay();
    }, { passive: false });
    byId("ampOverlayBg").onclick = () => {
      if (byId("ampResult").hidden) skipAmpAnim();
      else closeAmpOverlay();
    };
    byId("btnCloseSwapPick").onclick = closeSwapPick;
    byId("swapOverlayBg").onclick = closeSwapPick;
    byId("swapPickList").addEventListener("click", (ev) => {
      const btn = ev.target.closest("[data-swap-do]");
      const card = ev.target.closest("[data-swap-id]");
      const id = (btn && btn.dataset.swapDo) || (card && card.dataset.swapId);
      if (!id || (btn && btn.disabled)) return;
      const item = state.bag.find((e) => e.id === id);
      const slot = D.SLOTS.find((s) => s.id === state.selectedSlot);
      if (!item || !slot || item.level <= (state.gear[slot.id] || 0)) {
        toast("这件等级不够", "deny");
        return;
      }
      swapWith(id);
    });
    document.addEventListener("keydown", (ev) => {
      if (ev.key !== "Escape") return;
      if (!byId("swapOverlay").hidden) closeSwapPick();
      else if (!byId("ampOverlay").hidden) {
        if (byId("ampResult").hidden) skipAmpAnim();
        else closeAmpOverlay();
      } else if (state.hud.open) toggleHud();
      else if (state.auto) stopAuto("手动停止");
    });
    byId("btnCharm").onclick = () => {
      if (!selected() || state.auto || state.fusing) return;
      state.useCharm = !state.useCharm;
      sfx("tab");
      render();
    };
    byId("btnMcCharm").onclick = () => {
      state.mcCharm = !state.mcCharm;
      sfx("tab");
      renderCharmButtons(selected() && D.canUseCharm(selected().level));
    };
    byId("bagToggle").onclick = () => expandBag(byId("bagControls").hidden);
    narrowScreen.addEventListener("change", () => expandBag(false));
    byId("btnGenW").onclick = () => craftEmbryo(true);
    byId("btnGenG").onclick = () => craftEmbryo(false);
    byId("btnMc").onclick = runMonteCarlo;
    byId("btnStop").onclick = () => stopAuto("手动停止");
    byId("btnAuto").onclick = startAuto;
    byId("btnDropBroken").onclick = dropBroken;
    byId("btnInfiniteWallet").onclick = toggleInfinite;
    byId("btnClearWallet").onclick = clearWallet;
    byId("btnClearSpent").onclick = clearSpent;

    byId("inventory").addEventListener("click", (ev) => {
      const act = ev.target.closest("[data-act]");
      const card = ev.target.closest(".embryo");
      if (act && act.dataset.act === "drop") {
        ev.stopPropagation();
        dropEmbryo(act.dataset.id);
        return;
      }
      const id = (act && act.dataset.id) || (card && card.dataset.id);
      const item = id && state.bag.find((e) => e.id === id);
      if (item && item.broken) return;
      if (id) pickEmbryo(id);
    });

    byId("slotGrid").addEventListener("click", (ev) => {
      const btn = ev.target.closest("[data-slot-pick]");
      if (!btn) return;
      openSwapPick(btn.dataset.slotPick);
    });
    byId("slotGrid").addEventListener("change", (ev) => {
      const input = ev.target.closest("[data-gear-lv]");
      if (!input) return;
      applyGearLv(input.dataset.gearLv, input.value);
    });
    byId("mcGearGrid").addEventListener("change", (ev) => {
      const input = ev.target.closest("[data-gear-lv]");
      if (!input) return;
      applyGearLv(input.dataset.gearLv, input.value);
    });
    byId("btnMcFill").onclick = () => {
      setAllGear(byId("mcFillLv").value);
      sfx("tab");
      toast("身上已全部设为 +" + clampNum(byId("mcFillLv").value, 0, D.MAX_LEVEL));
    };
    ["mcEmbryo", "mcTarget"].forEach((id) => {
      const el = byId(id);
      if (!el) return;
      el.addEventListener("input", updateMcNeed);
      el.addEventListener("change", updateMcNeed);
    });

    $$("[data-bag-filter]").forEach((btn) => {
      btn.onclick = () => {
        state.bagFilter = btn.dataset.bagFilter;
        sfx("tab");
        render();
      };
    });

    $$(".tabs button").forEach((tab) => {
      tab.onclick = () => goTab(tab.dataset.tab);
    });
    $$("[data-go-tab]").forEach((btn) => {
      btn.onclick = () => goTab(btn.dataset.goTab);
    });
    $$("[data-mc]").forEach((btn) => {
      btn.onclick = () => {
        const parts = btn.dataset.mc.split(",");
        byId("mcEmbryo").value = clampNum(parts[0], 0, D.MAX_LEVEL);
        if (parts[1] !== "") setAllGear(parts[1]);
        byId("mcTarget").value = clampNum(parts[2] != null ? parts[2] : parts[1], 1, D.MAX_LEVEL);
        updateMcNeed();
        sfx("tab");
        runMonteCarlo();
      };
    });

    const sfxBtn = byId("btn-sfx");
    sfxBtn.textContent = window.Sfx ? window.Sfx.label() : "音效 开";
    sfxBtn.classList.toggle("is-off", window.Sfx && window.Sfx.isOff());
    sfxBtn.onclick = () => {
      if (!window.Sfx) return;
      sfxBtn.textContent = window.Sfx.cycle();
      sfxBtn.classList.toggle("is-off", window.Sfx.isOff());
    };
    document.addEventListener("pointerdown", () => {
      if (!window.Sfx) return;
      window.Sfx.unlock();
      window.Sfx.tab();
    }, { once: true });
  }

  bind();
  if (!load()) {
    state.market = defaultMarket();
    state.wallet = defaultWallet();
    state.hud = defaultHud();
  }
  applyHud();
  syncMarketInputs();
  renderShopCatalog();
  renderMcGear();
  renderTable();
  render();
  expandBag(false);
  if (!state.bag.length) log("生成胚子后，可打开无限资产试打，或去商城购买材料。");
})();
