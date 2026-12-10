// Almaty Guide — вся логика сайта (Vanilla JS)
(() => {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const store = {
    get(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* хранилище недоступно */ } }
  };
  const fmt = n => Math.round(n).toLocaleString("ru-RU") + " ₸";
  const byId = id => PLACES.find(p => p.id === id);
  const priceLabel = p => (p.price === 0 ? "Бесплатно" : "≈ " + fmt(p.price));

  const state = {
    aud: store.get("ag_aud", "turist"),
    cmp: [],
    route: store.get("ag_route", []).filter(byId)
  };

  // ---------- Уведомления ----------
  let toastTimer;
  function toast(msg) {
    const t = $("#toast");
    t.textContent = msg; t.classList.add("show");
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove("show"), 2600);
  }

  // ---------- Появление при скролле ----------
  const io = "IntersectionObserver" in window
    ? new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { threshold: 0.1 })
    : null;
  const observe = () => $$(".reveal:not(.in)").forEach(el => (io ? io.observe(el) : el.classList.add("in")));

  // ---------- Каталог ----------
  function filtered() {
    const q = $("#q").value.trim().toLowerCase();
    const cat = $("#fCat").value, aud = $("#fAud").value, price = $("#fPrice").value, dur = $("#fDur").value;
    return PLACES.filter(p =>
      (!q || p.name.toLowerCase().includes(q) || p.tags.join(" ").toLowerCase().includes(q)) &&
      (!cat || p.cat === cat) && (!aud || p.aud.includes(aud)) &&
      (price === "" || p.price <= Number(price)) &&
      (!dur || (dur === "99" ? p.dur > 2 : p.dur <= Number(dur)))
    ).sort((a, b) => {
      // Для выбранной аудитории — сначала подходящие, а для первокурсника ещё и дешёвые
      const sa = a.aud.includes(state.aud) ? 0 : 1, sb = b.aud.includes(state.aud) ? 0 : 1;
      if (sa !== sb) return sa - sb;
      return state.aud === "student" ? a.price - b.price : 0;
    });
  }

  function cardHtml(p) {
    const inCmp = state.cmp.includes(p.id), inRoute = state.route.includes(p.id);
    const badges = [...p.aud.map(a => "Для " + (a === "turist" ? "туриста" : "первокурсника")),
      ...(p.price === 0 ? ["Бесплатно"] : p.price <= 1500 ? ["Бюджетно"] : [])];
    return `<article class="card reveal" data-id="${p.id}">
      <img src="images/${p.img}.jpg" onerror="this.onerror=null;this.src='images/${p.img}.svg'" alt="Фото: ${p.name}" loading="lazy" width="600" height="400">
      <div class="card-b"><span class="chip">${CATS[p.cat]}</span><h3>${p.name}</h3>
      <p class="muted">${p.district}</p><p>${p.short}</p>
      <ul class="facts"><li>💰 ${priceLabel(p)}</li><li>⏱ ${p.dur} ч · 🕘 ${p.hours}</li><li>🚌 ${p.transport}</li></ul>
      <div class="tags">${badges.map(b => `<span class="tag">${b}</span>`).join("")}</div>
      <div class="btns">
        <button class="btn sm" data-act="more">Подробнее</button>
        <button class="btn sm ghost" data-act="cmp" aria-pressed="${inCmp}">${inCmp ? "Убрать из сравнения" : "Добавить к сравнению"}</button>
        <button class="btn sm ghost" data-act="route" aria-pressed="${inRoute}">${inRoute ? "В маршруте ✓" : "В мой маршрут"}</button>
      </div></div></article>`;
  }

  function renderCatalog() {
    const list = filtered();
    $("#found").textContent = `Найдено мест: ${list.length}`;
    $("#grid").innerHTML = list.length ? list.map(cardHtml).join("") : `<p class="empty">Ничего не найдено. Сбросьте фильтры или измените запрос.</p>`;
    observe(); refreshExtras();
  }

  // ---------- Ссылка «Как проехать» (поиск в 2ГИС) ----------
  // Для длинных названий задаём короткий запрос, чтобы 2ГИС находил место
  const MAP_QUERY = { medeu: "Медеу", panfilov: "Парк 28 гвардейцев-панфиловцев", zhibek: "Улица Жибек Жолы",
    park: "Центральный парк культуры и отдыха", cowork: "коворкинг", museum: "Центральный государственный музей",
    republic: "Площадь Республики", president: "Парк Первого Президента", botanic: "Главный ботанический сад",
    opera: "Театр оперы и балета имени Абая", instruments: "Музей народных музыкальных инструментов",
    station: "Вокзал Алматы-2", dostykplaza: "Dostyk Plaza", palace: "Дворец Республики" };
  const mapUrl = p => "https://2gis.kz/almaty/search/" + encodeURIComponent(MAP_QUERY[p.id] || p.name);

  // ---------- Модальное окно ----------
  let lastFocus = null;
  function openModal(id) {
    const p = byId(id); if (!p) return;
    lastFocus = document.activeElement;
    $("#mBody").innerHTML = `<img src="images/${p.img}.jpg" onerror="this.onerror=null;this.src='images/${p.img}.svg'" alt="Фото: ${p.name}" style="border-radius:12px;margin-bottom:16px">
      <h2 id="mTitle">${p.name}</h2><p class="muted">${CATS[p.cat]} · ${p.district}</p><p>${p.long}</p>
      <p><b>Цена:</b> ${priceLabel(p)}<br><b>Часы:</b> ${p.hours}<br><b>Сезон:</b> ${p.season}<br><b>Как добраться:</b> ${p.transport}</p>
      <h3>Советы</h3><ul>${p.tips.map(t => `<li>${t}</li>`).join("")}</ul>
      <p class="note muted">Цены и часы ориентировочные, уточняйте на официальных сайтах.</p>
      <div class="btns"><a class="btn sm ghost" href="${mapUrl(p)}" target="_blank" rel="noopener">Как проехать (2ГИС)</a><button class="btn sm" data-modal="cmp" data-id="${p.id}">Добавить к сравнению</button>
      <button class="btn sm accent" data-modal="route" data-id="${p.id}">В мой маршрут</button></div>`;
    $("#modal").hidden = false; $(".dlg").focus();
  }
  function closeModal() { $("#modal").hidden = true; if (lastFocus) lastFocus.focus(); }

  // ---------- Сравнение ----------
  function toggleCompare(id) {
    if (state.cmp.includes(id)) state.cmp = state.cmp.filter(x => x !== id);
    else if (state.cmp.length >= 3) { toast("Можно сравнить не более 3 мест. Уберите одно из выбранных."); return; }
    else state.cmp.push(id);
    renderCompare(); renderCatalog();
  }
  function renderCompare() {
    $("#cmpCount").textContent = state.cmp.length;
    const box = $("#cmpBox");
    if (state.cmp.length < 2) {
      box.innerHTML = `<p class="empty">Выберите 2–3 места кнопкой «Добавить к сравнению» (сейчас выбрано: ${state.cmp.length}).</p>`; return;
    }
    const ps = state.cmp.map(byId);
    const minP = Math.min(...ps.map(p => p.price)), minD = Math.min(...ps.map(p => p.dur));
    const differs = f => new Set(ps.map(f)).size > 1;
    const rows = [
      ["Стоимость", priceLabel, p => differs(x => x.price) && p.price === minP],
      ["Время работы", p => p.hours],
      ["Длительность визита", p => p.dur + " ч", p => differs(x => x.dur) && p.dur === minD],
      ["Транспорт", p => p.transport],
      ["Для кого", p => p.aud.map(a => AUD[a]).join(", ")],
      ["Сезонность", p => p.season],
      ["Что рядом / активности", p => p.tags.join(", ")]
    ];
    box.innerHTML = `<table><caption class="muted" style="text-align:left;padding:8px 12px">Зелёным выделены лучшие значения (дешевле, короче)</caption>
      <thead><tr><th scope="col">Параметр</th>${ps.map(p => `<th scope="col">${p.name}</th>`).join("")}</tr></thead><tbody>
      ${rows.map(([n, f, best]) => `<tr><th scope="row" style="background:#EAF2F6;color:var(--blue)">${n}</th>${ps.map(p => `<td class="${best && best(p) ? "best" : ""}">${f(p)}</td>`).join("")}</tr>`).join("")}
      </tbody></table>`;
  }

  // ---------- Маршрут и калькулятор ----------
  function saveRoute() { store.set("ag_route", state.route); }
  function toggleRoute(id) {
    state.route = state.route.includes(id) ? state.route.filter(x => x !== id) : [...state.route, id];
    saveRoute(); renderCatalog(); renderCalcPlaces(); calc();
  }
  function renderCalcPlaces() {
    $("#calcPlaces").innerHTML = PLACES.map(p => `<label><input type="checkbox" data-place="${p.id}" ${state.route.includes(p.id) ? "checked" : ""}> ${p.name} (${priceLabel(p)})</label>`).join("");
  }
  function calc() {
    const out = $("#calcOut"), err = $("#peopleErr");
    const n = Number($("#people").value);
    if ($("#people").value === "" || !Number.isInteger(n) || n < 1 || n > 50) {
      err.textContent = "Введите количество человек: целое число от 1 до 50.";
      out.innerHTML = `<p class="muted">Исправьте количество человек, чтобы увидеть расчёт.</p>`; return null;
    }
    err.textContent = "";
    const ps = state.route.map(byId);
    if (!ps.length) { out.innerHTML = `<p class="muted">Выберите места или готовый маршрут, чтобы увидеть бюджет.</p>`; return null; }
    const k = $("#disc").checked ? 1 - COSTS.studentDiscount : 1, tr = $("#trans").value, trips = ps.length + 1;
    const entry = ps.reduce((s, p) => s + p.price, 0) * n * k;
    const transport = tr === "taxi" ? trips * COSTS.taxiPerTrip : trips * COSTS[tr] * n; // такси — на группу, автобус/метро — на человека
    const food = ((($("#lunch").checked ? COSTS.lunch : 0) + ($("#coffee").checked ? COSTS.coffee : 0)) * n);
    const total = entry + transport + food;
    out.innerHTML = `<div class="sum"><span>Входные билеты</span><b>${fmt(entry)}</b></div>
      <div class="sum"><span>Транспорт (${trips} поездки)</span><b>${fmt(transport)}</b></div>
      <div class="sum"><span>Еда и кофе</span><b>${fmt(food)}</b></div>
      <div class="sum"><span>Итого за день</span><span class="total">${fmt(total)}</span></div>
      <div class="sum"><span>На одного человека</span><b>${fmt(total / n)}</b></div>`;
    return { ps, n, total };
  }
  function routeText() {
    const r = calc(); if (!r) return "";
    return `Мой маршрут по Алматы (${r.n} чел.):\n` + r.ps.map((p, i) => `${i + 1}. ${p.name}`).join("\n") + `\nОриентировочный бюджет: ${fmt(r.total)} (${fmt(r.total / r.n)} на человека)`;
  }
  async function copyRoute() {
    const text = routeText(); if (!text) { toast("Сначала выберите места и введите количество человек."); return; }
    try { await navigator.clipboard.writeText(text); toast("Маршрут скопирован"); }
    catch (e) {
      const ta = document.createElement("textarea"); ta.value = text; document.body.appendChild(ta); ta.select();
      try { document.execCommand("copy"); toast("Маршрут скопирован"); } catch (e2) { toast("Не удалось скопировать. Выделите текст вручную."); }
      ta.remove();
    }
  }

  // ---------- Готовые маршруты ----------
  function renderRoutes() {
    $("#routeGrid").innerHTML = ROUTES.map(r => `<article class="panel reveal"><h3>${r.name}</h3><p>${r.desc}</p>
      <ol>${r.ids.map(id => `<li>${byId(id).name}</li>`).join("")}</ol>
      <button class="btn sm accent" data-route="${r.id}">Добавить в калькулятор</button></article>`).join("");
  }

  // ---------- Для первокурсника ----------
  function renderStudent() {
    const done = store.get("ag_check", []);
    $("#checks").innerHTML = CHECKLIST.map((t, i) => `<li><label><input type="checkbox" data-check="${i}" ${done.includes(i) ? "checked" : ""}> ${t}</label></li>`).join("");
    const pct = Math.round(done.length / CHECKLIST.length * 100);
    $("#progFill").style.width = pct + "%"; $("#prog").setAttribute("aria-valuenow", pct);
    $("#progText").textContent = `Выполнено: ${done.length} из ${CHECKLIST.length}`;
    $("#freeList").innerHTML = PLACES.filter(p => p.price === 0).map(p => `<li>${p.name}</li>`).join("");
    $("#studyList").innerHTML = PLACES.filter(p => p.cat === "modern").map(p => `<li>${p.name}</li>`).join("");
  }

  // ---------- Аудитория ----------
  function setAudience(a) {
    state.aud = a; store.set("ag_aud", a);
    $$("[data-aud]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.aud === a)));
    $("#hint").textContent = HINTS[a]; renderCatalog();
  }

  // ---------- Подбор маршрута (мини-алгоритм) ----------
  // Пользователь отвечает на 3 вопроса, сайт собирает маршрут под время и бюджет
  const clock = h => { const m = Math.round(h * 60); return String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0"); };

  // Порядок кандидатов: выбранная категория первой, бесплатное и короткое — выше
  function orderPool(pool, interest) {
    const base = p => (p.price === 0 ? 2 : 0) - p.dur * 0.1;
    if (interest !== "mix") return [...pool].sort((a, b) => ((b.cat === interest ? 10 : 0) + base(b)) - ((a.cat === interest ? 10 : 0) + base(a)));
    const groups = {};
    pool.forEach(p => (groups[p.cat] = groups[p.cat] || []).push(p));
    Object.values(groups).forEach(g => g.sort((a, b) => base(b) - base(a)));
    const out = []; let more = true;
    while (more) { more = false; Object.values(groups).forEach(g => { if (g.length) { out.push(g.shift()); more = true; } }); }
    return out;
  }

  function buildPlan() {
    const time = Number($("#plTime").value), budget = Number($("#plBudget").value), interest = $("#plInt").value;
    const pool = orderPool(PLACES.filter(p => p.aud.includes(state.aud) && p.dur <= time && p.price <= budget), interest);
    const plan = []; let used = 0, cost = 0;
    for (const p of pool) {
      const need = p.dur + (plan.length ? 0.5 : 0); // 0,5 ч на дорогу между местами
      if (plan.length < 5 && used + need <= time && cost + p.price <= budget) { plan.push(p); used += need; cost += p.price; }
    }
    return { plan, used, cost };
  }

  function showPlan() {
    const out = $("#plOut"), { plan, used, cost } = buildPlan();
    out.hidden = false;
    if (!plan.length) { out.innerHTML = `<p class="empty">Под такие условия мест не нашлось. Увеличьте время или бюджет.</p>`; return; }
    let t = 10; // день начинается в 10:00
    const items = plan.map(p => { const start = t; t += p.dur + 0.5;
      return `<li><b>${clock(start)}</b> — ${p.name} (${p.dur} ч, ${priceLabel(p)}). <span class="muted">${p.transport}</span></li>`; }).join("");
    out.innerHTML = `<h3>Ваш маршрут: ${plan.length} ${plan.length === 1 ? "место" : "места"}, около ${used} ч</h3>
      <p class="muted">Режим: ${AUD[state.aud]} (переключается вверху страницы)</p><ol>${items}</ol>
      <p><b>Входные билеты на человека:</b> ${cost === 0 ? "бесплатно" : "≈ " + fmt(cost)}</p>
      <button class="btn accent" id="plTake">Взять в калькулятор</button>
      <p class="note muted">Цены ориентировочные, уточняйте на официальных сайтах.</p>`;
    $("#plTake").addEventListener("click", () => {
      state.route = plan.map(p => p.id); saveRoute(); renderCalcPlaces(); renderCatalog(); calc();
      toast("Маршрут добавлен в калькулятор"); $("#calc").scrollIntoView({ behavior: "smooth" });
    });
  }

  // Блок создаётся скриптом и вставляется перед каталогом
  function mountPlanner() {
    const sec = document.createElement("section");
    sec.id = "planner"; sec.className = "sec alt";
    sec.innerHTML = `<div class="wrap"><h2>Подбор маршрута</h2>
      <p class="muted">Ответьте на три вопроса, и сайт соберёт маршрут под ваше время и бюджет.</p>
      <form class="filters" onsubmit="return false" aria-label="Подбор маршрута">
        <label>Что интересно<select id="plInt"><option value="mix">Всего понемногу</option>
          <option value="nature">Природа и горы</option><option value="history">История и культура</option>
          <option value="city">Город и еда</option><option value="modern">Учёба и кофейни</option></select></label>
        <label>Сколько времени<select id="plTime"><option value="3">Около 3 часов</option>
          <option value="5">Около 5 часов</option><option value="8" selected>Весь день (8 часов)</option></select></label>
        <label>Бюджет на входные билеты<select id="plBudget"><option value="0">Только бесплатно</option>
          <option value="3000">До 3000 ₸</option><option value="10000">До 10 000 ₸</option>
          <option value="100000" selected>Без ограничений</option></select></label>
      </form>
      <div class="cta"><button class="btn accent" id="plGo">Подобрать маршрут</button></div>
      <div id="plOut" class="panel" aria-live="polite" hidden></div></div>`;
    $("#catalog").before(sec);
    $("#plGo").addEventListener("click", showPlan);
    const cta = $(".hero .cta a.ghost"); if (cta) cta.setAttribute("href", "#planner");
  }

  // ---------- Дополнительные блоки: схема, «Что взять», викторина, тёмная тема ----------
  // Стили этих блоков добавляются скриптом, поэтому достаточно заменить один файл app.js
  const EXTRA_CSS = `
.mapbox{background:#fff;border-radius:16px;box-shadow:0 6px 20px rgba(11,60,93,.1);overflow:hidden}
.mapbox{overflow-x:auto}
.mapbox svg{display:block;width:100%;min-width:760px;height:auto}
.m-bg{fill:#EAF2F6}.m-mt{fill:#9DB7C5}.m-mt2{fill:#C9DAE4}.m-road{stroke:#C4D2DB;stroke-width:6;fill:none;stroke-linecap:round}
.m-txt{fill:#16222B;font:600 13px sans-serif}
.pt{cursor:pointer}.pt:focus{outline:none}.pt text{fill:#fff;font:700 18px sans-serif;pointer-events:none}
.pt circle{stroke:#fff;stroke-width:3}.pt:hover circle,.pt:focus-visible circle{stroke:#16222B}.pt.inroute circle{stroke:#FFD400;stroke-width:6}
.legend{display:flex;flex-wrap:wrap;gap:12px;list-style:none;padding:0;margin:12px 0}
.legend i{display:inline-block;width:14px;height:14px;border-radius:50%;margin-right:6px;vertical-align:-2px}
.maplist{columns:2 240px;padding-left:24px}.maplist button{background:none;border:0;color:var(--blue);font:inherit;text-decoration:underline;cursor:pointer;padding:2px 0;text-align:left}
.qopts{display:grid;gap:8px;margin:12px 0}.qopt{text-align:left;border-radius:12px}
.qopt.ok{background:#E2F6E9;border-color:#2E8B57;color:#0D3B22}.qopt.bad{background:#FDE7E7;border-color:#C0392B;color:#5C1410}
:root[data-theme=dark]{color-scheme:dark}
[data-theme=dark] body{background:#0F1B24;color:#E8F0F5}
[data-theme=dark] h1,[data-theme=dark] h2,[data-theme=dark] h3,[data-theme=dark] .logo,[data-theme=dark] .total{color:#CFE8F3}
[data-theme=dark] .foot h3{color:#fff}
[data-theme=dark] .top{background:rgba(15,27,36,.96);border-color:#27414F}
[data-theme=dark] nav a{color:#E8F0F5}
[data-theme=dark] .alt{background:#13232E}
[data-theme=dark] .card,[data-theme=dark] .panel,[data-theme=dark] .dlg,[data-theme=dark] .tablebox,[data-theme=dark] .mapbox,[data-theme=dark] input,[data-theme=dark] select{background:#172833;color:#E8F0F5;border-color:#27414F}
[data-theme=dark] .btn.ghost{color:#CFE8F3;border-color:#5C8AA1}
[data-theme=dark] .hero .btn.ghost{color:#fff;border-color:#fff}
[data-theme=dark] .chip{background:#16414A;color:#BDEFF3}[data-theme=dark] .tag{background:#4A3410;color:#FFD9A8}
[data-theme=dark] td.best{background:#15432B;color:#E8F0F5}
[data-theme=dark] th[scope=row]{background:#1E3341!important;color:#CFE8F3!important}
[data-theme=dark] .x{background:#27414F;color:#fff}
[data-theme=dark] .bar-p{background:#27414F}
[data-theme=dark] .err{color:#FF8A80}
[data-theme=dark] .burger{color:#E8F0F5;border-color:#27414F}
[data-theme=dark] .m-bg{fill:#172833}[data-theme=dark] .m-mt{fill:#2C4656}[data-theme=dark] .m-mt2{fill:#3A5A6C}
[data-theme=dark] .m-road{stroke:#27414F}[data-theme=dark] .m-txt{fill:#E8F0F5}
[data-theme=dark] .maplist button{color:#9FD6EA}
[data-theme=dark] .art{filter:brightness(.75)}
[data-theme=dark] .qopt.ok{background:#15432B;color:#D9F5E3}[data-theme=dark] .qopt.bad{background:#4A1D1D;color:#FFD6D6}
`;
  function injectCss() { const st = document.createElement("style"); st.textContent = EXTRA_CSS; document.head.appendChild(st); }

  // ----- Тёмная тема -----
  function mountTheme() {
    const btn = document.createElement("button");
    btn.className = "btn sm ghost"; btn.id = "themeBtn"; btn.type = "button";
    const apply = t => {
      document.documentElement.dataset.theme = t;
      btn.textContent = t === "dark" ? "☀️" : "🌙";
      btn.setAttribute("aria-label", t === "dark" ? "Включить светлую тему" : "Включить тёмную тему");
      store.set("ag_theme", t);
    };
    btn.addEventListener("click", () => apply(document.documentElement.dataset.theme === "dark" ? "light" : "dark"));
    $("#cmpBtn").before(btn);
    apply(store.get("ag_theme", "light") === "dark" ? "dark" : "light");
  }

  // ----- Схема города -----
  // Координаты точек условные (схема не в масштабе); id совпадают с data.js
  const MAP_POINTS = { medeu: [610, 472], shymbulak: [705, 545], bao: [380, 560], koktobe: [350, 392], panfilov: [330, 205], museum: [535, 305], kasteev: [250, 200], bazaar: [520, 150], zhibek: [395, 150], park: [385, 315], library: [255, 265], cowork: [490, 205], republic: [345, 255], president: [590, 345], botanic: [150, 330], opera: [415, 210], instruments: [335, 150], station: [250, 60], dostykplaza: [505, 372], palace: [440, 268] };
  const CAT_COLOR = { nature: "#1F9EAA", history: "#0B3C5D", city: "#F28C28", modern: "#7A4FD6" };

  // Рисунок карты (улицы, реки, горы) лежит прямо в коде, поэтому отдельный файл картинки не нужен
  const MAP_ART = `<rect width="800" height="620" fill="#E4EBE6"/>
<rect x="24" y="36" width="752" height="374" rx="18" fill="#ECEAE0"/>
<rect x="290" y="170" width="80" height="70" rx="8" fill="#CDE4C4" stroke="#B5D3AB" stroke-width="1.5"/>
<rect x="345" y="288" width="80" height="55" rx="8" fill="#CDE4C4" stroke="#B5D3AB" stroke-width="1.5"/>
<rect x="118" y="305" width="72" height="56" rx="8" fill="#CDE4C4" stroke="#B5D3AB" stroke-width="1.5"/>
<rect x="555" y="320" width="72" height="50" rx="8" fill="#CDE4C4" stroke="#B5D3AB" stroke-width="1.5"/>
<polygon points="0,620 0,440 25,440 85,410 145,425 215,385 285,415 355,380 425,410 495,370 565,400 635,355 715,390 825,350 800,620" fill="#D9E5EA"/>
<polygon points="0,470 60,440 120,455 190,415 260,445 330,410 400,440 470,400 540,430 610,385 690,420 800,380 800,620 0,620" fill="#C5D6DC"/>
<polygon points="47,455.0 60,440.0 73,455.0" fill="#FFFFFF"/>
<polygon points="177,430.0 190,415.0 203,430.0" fill="#FFFFFF"/>
<polygon points="317,425.0 330,410.0 343,425.0" fill="#FFFFFF"/>
<polygon points="457,415.0 470,400.0 483,415.0" fill="#FFFFFF"/>
<polygon points="597,400.0 610,385.0 623,400.0" fill="#FFFFFF"/>
<polygon points="351,475 345,488 357,488" fill="#86AD93"/>
<polygon points="424,456 418,469 430,469" fill="#86AD93"/>
<polygon points="94,571 88,584 100,584" fill="#86AD93"/>
<polygon points="568,454 562,467 574,467" fill="#86AD93"/>
<polygon points="394,469 388,482 400,482" fill="#86AD93"/>
<polygon points="539,501 533,514 545,514" fill="#86AD93"/>
<polygon points="58,481 52,494 64,494" fill="#86AD93"/>
<polygon points="464,528 458,541 470,541" fill="#86AD93"/>
<polygon points="91,495 85,508 97,508" fill="#86AD93"/>
<polygon points="112,541 106,554 118,554" fill="#86AD93"/>
<polygon points="454,442 448,455 460,455" fill="#86AD93"/>
<polygon points="599,441 593,454 605,454" fill="#86AD93"/>
<polygon points="248,472 242,485 254,485" fill="#86AD93"/>
<polygon points="610,552 604,565 616,565" fill="#86AD93"/>
<polygon points="426,455 420,468 432,468" fill="#86AD93"/>
<polygon points="246,468 240,481 252,481" fill="#86AD93"/>
<polygon points="590,449 584,462 596,462" fill="#86AD93"/>
<polygon points="316,542 310,555 322,555" fill="#86AD93"/>
<polygon points="167,584 161,597 173,597" fill="#86AD93"/>
<polygon points="140,539 134,552 146,552" fill="#86AD93"/>
<polygon points="593,587 587,600 599,600" fill="#86AD93"/>
<polygon points="205,465 199,478 211,478" fill="#86AD93"/>
<polygon points="615,551 609,564 621,564" fill="#86AD93"/>
<polygon points="674,479 668,492 680,492" fill="#86AD93"/>
<polygon points="401,481 395,494 407,494" fill="#86AD93"/>
<polygon points="580,438 574,451 586,451" fill="#86AD93"/>
<polygon points="597,426 591,439 603,439" fill="#86AD93"/>
<polygon points="653,473 647,486 659,486" fill="#86AD93"/>
<polygon points="528,578 522,591 534,591" fill="#86AD93"/>
<polygon points="457,505 451,518 463,518" fill="#86AD93"/>
<polygon points="496,578 490,591 502,591" fill="#86AD93"/>
<polygon points="484,516 478,529 490,529" fill="#86AD93"/>
<polygon points="326,493 320,506 332,506" fill="#86AD93"/>
<polygon points="204,501 198,514 210,514" fill="#86AD93"/>
<polygon points="103,541 97,554 109,554" fill="#86AD93"/>
<polygon points="327,563 321,576 333,576" fill="#86AD93"/>
<polygon points="526,529 520,542 532,542" fill="#86AD93"/>
<polygon points="766,524 760,537 772,537" fill="#86AD93"/>
<polygon points="314,454 308,467 320,467" fill="#86AD93"/>
<polygon points="140,568 134,581 146,581" fill="#86AD93"/>
<polygon points="188,521 182,534 194,534" fill="#86AD93"/>
<polygon points="175,566 169,579 181,579" fill="#86AD93"/>
<polygon points="451,438 445,451 457,451" fill="#86AD93"/>
<polygon points="704,451 698,464 710,464" fill="#86AD93"/>
<polygon points="591,561 585,574 597,574" fill="#86AD93"/>
<polygon points="341,519 335,532 347,532" fill="#86AD93"/>
<polygon points="731,512 725,525 737,525" fill="#86AD93"/>
<polygon points="628,537 622,550 634,550" fill="#86AD93"/>
<polygon points="613,520 607,533 619,533" fill="#86AD93"/>
<polygon points="90,572 84,585 96,585" fill="#86AD93"/>
<polygon points="115,505 109,518 121,518" fill="#86AD93"/>
<polygon points="505,449 499,462 511,462" fill="#86AD93"/>
<polygon points="82,556 76,569 88,569" fill="#86AD93"/>
<polygon points="738,499 732,512 744,512" fill="#86AD93"/>
<polygon points="682,581 676,594 688,594" fill="#86AD93"/>
<polygon points="717,542 711,555 723,555" fill="#86AD93"/>
<polygon points="311,535 305,548 317,548" fill="#86AD93"/>
<polygon points="704,520 698,533 710,533" fill="#86AD93"/>
<polygon points="43,586 37,599 49,599" fill="#86AD93"/>
<polygon points="492,517 486,530 498,530" fill="#86AD93"/>
<polygon points="192,462 186,475 198,475" fill="#86AD93"/>
<polygon points="525,456 519,469 531,469" fill="#86AD93"/>
<polygon points="243,528 237,541 249,541" fill="#86AD93"/>
<polygon points="152,517 146,530 158,530" fill="#86AD93"/>
<polygon points="427,542 421,555 433,555" fill="#86AD93"/>
<polygon points="528,462 522,475 534,475" fill="#86AD93"/>
<polygon points="190,547 184,560 196,560" fill="#86AD93"/>
<polygon points="304,476 298,489 310,489" fill="#86AD93"/>
<polygon points="460,563 454,576 466,576" fill="#86AD93"/>
<polygon points="305,546 299,559 311,559" fill="#86AD93"/>
<polygon points="387,549 381,562 393,562" fill="#86AD93"/>
<polygon points="256,499 250,512 262,512" fill="#86AD93"/>
<polygon points="104,491 98,504 110,504" fill="#86AD93"/>
<polygon points="174,501 168,514 180,514" fill="#86AD93"/>
<polygon points="694,495 688,508 700,508" fill="#86AD93"/>
<polygon points="32,534 26,547 38,547" fill="#86AD93"/>
<polygon points="623,454 617,467 629,467" fill="#86AD93"/>
<polygon points="289,520 283,533 295,533" fill="#86AD93"/>
<polygon points="24,494 18,507 30,507" fill="#86AD93"/>
<polygon points="449,566 443,579 455,579" fill="#86AD93"/>
<polygon points="398,538 392,551 404,551" fill="#86AD93"/>
<polygon points="148,588 142,601 154,601" fill="#86AD93"/>
<polygon points="652,588 646,601 658,601" fill="#86AD93"/>
<polygon points="712,443 706,456 718,456" fill="#86AD93"/>
<polygon points="487,568 481,581 493,581" fill="#86AD93"/>
<polygon points="421,547 415,560 427,560" fill="#86AD93"/>
<polygon points="428,542 422,555 434,555" fill="#86AD93"/>
<polygon points="126,530 120,543 132,543" fill="#86AD93"/>
<polygon points="669,530 663,543 675,543" fill="#86AD93"/>
<ellipse cx="385" cy="594" rx="40" ry="12" fill="#7FB8DC"/>
<path d="M380 560C375 500 312 425 256 362C212 312 188 188 200 50" fill="none" stroke="#9CCBE6" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" />
<path d="M610 472C640 410 650 370 640 325C634 275 636 150 650 50" fill="none" stroke="#9CCBE6" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" />
<path d="M40 48H760" fill="none" stroke="#FFFFFF" stroke-width="8" stroke-linecap="round" stroke-linejoin="round" />
<path d="M40 95H760" fill="none" stroke="#FFFFFF" stroke-width="10" stroke-linecap="round" stroke-linejoin="round" />
<path d="M40 150H760" fill="none" stroke="#FFFFFF" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" />
<path d="M40 205H760" fill="none" stroke="#FFFFFF" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" />
<path d="M40 255H760" fill="none" stroke="#FFFFFF" stroke-width="11" stroke-linecap="round" stroke-linejoin="round" />
<path d="M40 300H760" fill="none" stroke="#FFFFFF" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" />
<path d="M40 345H760" fill="none" stroke="#FFFFFF" stroke-width="11" stroke-linecap="round" stroke-linejoin="round" />
<path d="M40 392H330" fill="none" stroke="#FFFFFF" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" />
<path d="M40 125H760" fill="none" stroke="#F8F7F1" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" />
<path d="M40 180H760" fill="none" stroke="#F8F7F1" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" />
<path d="M40 230H760" fill="none" stroke="#F8F7F1" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" />
<path d="M40 325H760" fill="none" stroke="#F8F7F1" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" />
<path d="M285 48V395" fill="none" stroke="#F8F7F1" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" />
<path d="M520 48V395" fill="none" stroke="#F8F7F1" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" />
<path d="M570 48V395" fill="none" stroke="#F8F7F1" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" />
<path d="M680 48V395" fill="none" stroke="#F8F7F1" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" />
<path d="M120 48V395" fill="none" stroke="#F8F7F1" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" />
<path d="M210 48V395" fill="none" stroke="#F8F7F1" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" />
<path d="M95 48V396" fill="none" stroke="#FFFFFF" stroke-width="8" stroke-linecap="round" stroke-linejoin="round" />
<path d="M160 48V396" fill="none" stroke="#FFFFFF" stroke-width="9" stroke-linecap="round" stroke-linejoin="round" />
<path d="M240 48V396" fill="none" stroke="#FFFFFF" stroke-width="9" stroke-linecap="round" stroke-linejoin="round" />
<path d="M330 48V396" fill="none" stroke="#FFFFFF" stroke-width="9" stroke-linecap="round" stroke-linejoin="round" />
<path d="M390 48V396" fill="none" stroke="#FFFFFF" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" />
<path d="M450 48V345" fill="none" stroke="#FFFFFF" stroke-width="11" stroke-linecap="round" stroke-linejoin="round" />
<path d="M450 345C500 412 550 440 610 472" fill="none" stroke="#FFFFFF" stroke-width="10" stroke-linecap="round" stroke-linejoin="round" />
<path d="M335 150H500" fill="none" stroke="#F28C28" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="7 5"/>
<path d="M610 472L705 545" fill="none" stroke="#6B7780" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="3 6"/>
<text x="34" y="44" font-size="12" font-weight="600" fill="#6B7780" text-anchor="start" opacity="1" letter-spacing="0" paint-order="stroke" stroke="#ECEAE0" stroke-width="3" stroke-linejoin="round">Северное кольцо</text>
<text x="34" y="90" font-size="12" font-weight="600" fill="#6B7780" text-anchor="start" opacity="1" letter-spacing="0" paint-order="stroke" stroke="#ECEAE0" stroke-width="3" stroke-linejoin="round">пр. Райымбека</text>
<text x="34" y="145" font-size="12" font-weight="600" fill="#6B7780" text-anchor="start" opacity="1" letter-spacing="0" paint-order="stroke" stroke="#ECEAE0" stroke-width="3" stroke-linejoin="round">ул. Жибек Жолы</text>
<text x="34" y="200" font-size="12" font-weight="600" fill="#6B7780" text-anchor="start" opacity="1" letter-spacing="0" paint-order="stroke" stroke="#ECEAE0" stroke-width="3" stroke-linejoin="round">ул. Толе би</text>
<text x="34" y="250" font-size="12" font-weight="600" fill="#6B7780" text-anchor="start" opacity="1" letter-spacing="0" paint-order="stroke" stroke="#ECEAE0" stroke-width="3" stroke-linejoin="round">пр. Абая</text>
<text x="34" y="295" font-size="12" font-weight="600" fill="#6B7780" text-anchor="start" opacity="1" letter-spacing="0" paint-order="stroke" stroke="#ECEAE0" stroke-width="3" stroke-linejoin="round">ул. Сатпаева</text>
<text x="34" y="340" font-size="12" font-weight="600" fill="#6B7780" text-anchor="start" opacity="1" letter-spacing="0" paint-order="stroke" stroke="#ECEAE0" stroke-width="3" stroke-linejoin="round">пр. аль-Фараби</text>
<text x="34" y="387" font-size="12" font-weight="600" fill="#6B7780" text-anchor="start" opacity="1" letter-spacing="0" paint-order="stroke" stroke="#ECEAE0" stroke-width="3" stroke-linejoin="round">ул. Жандосова</text>
<text x="95" y="28" font-size="11" font-weight="600" fill="#6B7780" text-anchor="middle" opacity="1" letter-spacing="0" paint-order="stroke" stroke="#ECEAE0" stroke-width="3" stroke-linejoin="round">Розыбакиева</text>
<text x="160" y="28" font-size="11" font-weight="600" fill="#6B7780" text-anchor="middle" opacity="1" letter-spacing="0" paint-order="stroke" stroke="#ECEAE0" stroke-width="3" stroke-linejoin="round">Гагарина</text>
<text x="240" y="28" font-size="11" font-weight="600" fill="#6B7780" text-anchor="middle" opacity="1" letter-spacing="0" paint-order="stroke" stroke="#ECEAE0" stroke-width="3" stroke-linejoin="round">Сейфуллина</text>
<text x="330" y="28" font-size="11" font-weight="600" fill="#6B7780" text-anchor="middle" opacity="1" letter-spacing="0" paint-order="stroke" stroke="#ECEAE0" stroke-width="3" stroke-linejoin="round">Назарбаева</text>
<text x="395" y="28" font-size="11" font-weight="600" fill="#6B7780" text-anchor="middle" opacity="1" letter-spacing="0" paint-order="stroke" stroke="#ECEAE0" stroke-width="3" stroke-linejoin="round">Кабанбай</text>
<text x="450" y="28" font-size="11" font-weight="600" fill="#6B7780" text-anchor="middle" opacity="1" letter-spacing="0" paint-order="stroke" stroke="#ECEAE0" stroke-width="3" stroke-linejoin="round">Достык</text>
<text x="478" y="432" font-size="12" font-weight="600" fill="#6B7780" text-anchor="start" opacity="1" letter-spacing="0" paint-order="stroke" stroke="#ECEAE0" stroke-width="3" stroke-linejoin="round">к Медеу</text>
<text x="650" y="90" font-size="12" font-weight="600" fill="#6B7780" text-anchor="start" opacity="1" letter-spacing="0" paint-order="stroke" stroke="#ECEAE0" stroke-width="3" stroke-linejoin="round">к аэропорту →</text>
<text x="560" y="62" font-size="12" font-weight="600" fill="#6B7780" text-anchor="start" opacity="1" letter-spacing="0" paint-order="stroke" stroke="#ECEAE0" stroke-width="3" stroke-linejoin="round">↑ вокзал Алматы-1</text>
<text x="770" y="26" font-size="14" font-weight="700" fill="#6B7780" text-anchor="end" opacity="1" letter-spacing="0" paint-order="stroke" stroke="#ECEAE0" stroke-width="3" stroke-linejoin="round">С ▲</text>
<text x="14" y="612" font-size="11" font-weight="500" fill="#6B7780" text-anchor="start" opacity="1" letter-spacing="0" paint-order="stroke" stroke="#ECEAE0" stroke-width="3" stroke-linejoin="round">Схема условная, не в масштабе</text>
<text x="560" y="606" font-size="15" font-weight="700" fill="#5B7380" text-anchor="middle" opacity="1" letter-spacing="1" paint-order="stroke" stroke="#ECEAE0" stroke-width="3" stroke-linejoin="round">ГОРЫ ЗАИЛИЙСКОГО АЛАТАУ</text>
<text x="110" y="232" font-size="13" font-weight="600" fill="#8E9A8E" text-anchor="start" opacity="0.8" letter-spacing="1" paint-order="stroke" stroke="#ECEAE0" stroke-width="3" stroke-linejoin="round">Ауэзовский район</text>
<text x="120" y="118" font-size="13" font-weight="600" fill="#8E9A8E" text-anchor="start" opacity="0.8" letter-spacing="1" paint-order="stroke" stroke="#ECEAE0" stroke-width="3" stroke-linejoin="round">Алмалинский район</text>
<text x="40" y="406" font-size="13" font-weight="600" fill="#8E9A8E" text-anchor="start" opacity="0.8" letter-spacing="1" paint-order="stroke" stroke="#ECEAE0" stroke-width="3" stroke-linejoin="round">Бостандыкский район</text>
<text x="640" y="240" font-size="13" font-weight="600" fill="#8E9A8E" text-anchor="start" opacity="0.8" letter-spacing="1" paint-order="stroke" stroke="#ECEAE0" stroke-width="3" stroke-linejoin="round">Медеуский район</text>
<rect x="90" y="357" width="10" height="10" rx="2" fill="#4A5A66" stroke="#FFFFFF" stroke-width="2"/>
<text x="106" y="366" font-size="11" font-weight="600" fill="#3B4A55" text-anchor="start" opacity="1" letter-spacing="0" paint-order="stroke" stroke="#ECEAE0" stroke-width="3" stroke-linejoin="round">КазНУ</text>
<rect x="195" y="393" width="10" height="10" rx="2" fill="#4A5A66" stroke="#FFFFFF" stroke-width="2"/>
<text x="211" y="402" font-size="11" font-weight="600" fill="#3B4A55" text-anchor="start" opacity="1" letter-spacing="0" paint-order="stroke" stroke="#ECEAE0" stroke-width="3" stroke-linejoin="round">Нархоз</text>
<rect x="305" y="317" width="10" height="10" rx="2" fill="#4A5A66" stroke="#FFFFFF" stroke-width="2"/>
<text x="299" y="326" font-size="11" font-weight="600" fill="#3B4A55" text-anchor="end" opacity="1" letter-spacing="0" paint-order="stroke" stroke="#ECEAE0" stroke-width="3" stroke-linejoin="round">КазНТУ</text>
<rect x="470" y="240" width="10" height="10" rx="2" fill="#4A5A66" stroke="#FFFFFF" stroke-width="2"/>
<text x="486" y="249" font-size="11" font-weight="600" fill="#3B4A55" text-anchor="start" opacity="1" letter-spacing="0" paint-order="stroke" stroke="#ECEAE0" stroke-width="3" stroke-linejoin="round">КазНПУ</text>
<rect x="465" y="340" width="10" height="10" rx="2" fill="#4A5A66" stroke="#FFFFFF" stroke-width="2"/>
<text x="459" y="359" font-size="11" font-weight="600" fill="#3B4A55" text-anchor="end" opacity="1" letter-spacing="0" paint-order="stroke" stroke="#ECEAE0" stroke-width="3" stroke-linejoin="round">Esentai Tower</text>
<rect x="315" y="367" width="10" height="10" rx="2" fill="#4A5A66" stroke="#FFFFFF" stroke-width="2"/>
<text x="309" y="376" font-size="11" font-weight="600" fill="#3B4A55" text-anchor="end" opacity="1" letter-spacing="0" paint-order="stroke" stroke="#ECEAE0" stroke-width="3" stroke-linejoin="round">Телебашня</text>`;

  function mountMap() {
    const sec = document.createElement("section");
    sec.id = "map"; sec.className = "sec";
    const pts = PLACES.map((p, i) => {
      const [x, y] = MAP_POINTS[p.id] || [400, 300];
      return `<g class="pt" data-id="${p.id}" tabindex="0" role="button" aria-label="${p.name}: открыть описание" transform="translate(${x} ${y})"><circle r="22" fill="${CAT_COLOR[p.cat]}"/><text y="6" text-anchor="middle">${i + 1}</text><title>${p.name}</title></g>`;
    }).join("");
    const legend = Object.entries(CATS).map(([k, v]) => `<li><i style="background:${CAT_COLOR[k]}"></i>${v}</li>`).join("");
    const list = PLACES.map(p => `<li><button type="button" data-id="${p.id}">${p.name}</button></li>`).join("");
    sec.innerHTML = `<div class="wrap"><h2>Схема города</h2>
      <p class="muted">Нажмите на точку, чтобы открыть описание места. Жёлтая обводка — место из вашего маршрута. Схема условная, расположение приблизительное. На телефоне карту можно прокручивать вправо.</p>
      <div class="mapbox" id="mapBox"><svg id="mapSvg" viewBox="0 0 800 620" role="group" aria-label="Схема Алматы с местами"><g class="art">${MAP_ART}</g>${pts}</svg></div>
      <ul class="legend">${legend}</ul><ol class="maplist">${list}</ol></div>`;
    $("#routes").before(sec);
    sec.addEventListener("click", e => { const t = e.target.closest("[data-id]"); if (t) openModal(t.dataset.id); });
    sec.addEventListener("keydown", e => {
      const t = e.target.closest(".pt");
      if (t && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); openModal(t.dataset.id); }
    });
  }
  function updateMap() { $$("#mapSvg .pt").forEach(g => g.classList.toggle("inroute", state.route.includes(g.dataset.id))); }

  // ----- «Что взять с собой» -----
  const PACK_BASE = ["Телефон и пауэрбанк", "Карта ONAY! или Kaspi для проезда", "Удостоверение личности"];
  const PACK_RULES = [
    { test: p => p.cat === "nature", items: ["Тёплая куртка", "Удобная обувь для прогулок", "Бутылка воды", "Солнцезащитные очки и крем"] },
    { test: p => p.id === "shymbulak" || p.id === "koktobe", items: ["Деньги или карта для канатной дороги"] },
    { test: p => p.id === "bao", items: ["Перекус на весь день", "Треккинговая обувь", "Дождевик"] },
    { test: p => p.cat === "history", items: ["Студенческий билет для скидки", "Небольшая сумка"] },
    { test: p => p.cat === "city", items: ["Наличные и небольшая сумка", "Влажные салфетки"] },
    { test: p => p.cat === "modern", items: ["Ноутбук и зарядка", "Наушники", "Студенческий билет"] }
  ];
  function mountPack() {
    const sec = document.createElement("section");
    sec.id = "pack"; sec.className = "sec alt";
    sec.innerHTML = `<div class="wrap"><h2>Что взять с собой</h2>
      <p class="muted">Список собирается по местам из вашего маршрута. Отмечайте, что уже положили в сумку.</p>
      <div class="panel"><p id="packText" class="muted" aria-live="polite"></p><ul class="checks" id="packBox"></ul></div></div>`;
    $("#calc").after(sec);
    $("#packBox").addEventListener("change", e => {
      const k = e.target.dataset.item; if (k === undefined) return;
      let done = store.get("ag_pack", []);
      done = e.target.checked ? [...new Set([...done, k])] : done.filter(x => x !== k);
      store.set("ag_pack", done); updatePack();
    });
  }
  function updatePack() {
    const box = $("#packBox"), txt = $("#packText");
    const ps = state.route.map(byId);
    if (!ps.length) { box.innerHTML = ""; txt.textContent = "Выберите места или готовый маршрут, чтобы увидеть список вещей."; return; }
    const items = new Set(PACK_BASE);
    PACK_RULES.forEach(r => { if (ps.some(r.test)) r.items.forEach(i => items.add(i)); });
    const done = store.get("ag_pack", []), list = [...items];
    box.innerHTML = list.map(i => `<li><label><input type="checkbox" data-item="${i}" ${done.includes(i) ? "checked" : ""}> ${i}</label></li>`).join("");
    txt.textContent = `Собрано: ${list.filter(i => done.includes(i)).length} из ${list.length}`;
  }
  function refreshExtras() { if ($("#mapSvg")) updateMap(); if ($("#packBox")) updatePack(); }

  // ----- Викторина -----
  const QUIZ = [
    { q: "На какой высоте находится высокогорный каток Медеу?", opts: ["Около 500 м", "Около 1700 м", "Около 3000 м"], a: 1, why: "Каток находится на высоте около 1700 м над уровнем моря." },
    { q: "Почему в Большом Алматинском озере нельзя плавать?", opts: ["Вода слишком холодная", "Озеро снабжает город питьевой водой", "Там водятся опасные животные"], a: 1, why: "Озеро — источник питьевой воды для города, поэтому купание запрещено." },
    { q: "Как удобнее всего платить за проезд в автобусе в Алматы?", opts: ["Наличными водителю", "Картой ONAY! или через приложение и QR-код", "Только жетонами"], a: 1, why: "Наличными в автобусе платить уже нельзя: нужна карта ONAY! или оплата через приложение." },
    { q: "На какой горе над городом стоит телебашня и есть канатная дорога?", opts: ["Кок-Тобе", "Шымбулак", "Медеу"], a: 0, why: "Телебашня, парк и канатная дорога находятся на горе Кок-Тобе." },
    { q: "Какой музей Алматы относят к крупнейшим в Центральной Азии?", opts: ["Музей народных музыкальных инструментов", "Центральный государственный музей РК", "Мемориальный музей Кунаева"], a: 1, why: "Центральный государственный музей РК считается одним из самых крупных и старейших в регионе." }
  ];
  function mountQuiz() {
    const sec = document.createElement("section");
    sec.id = "quiz"; sec.className = "sec";
    sec.innerHTML = `<div class="wrap"><h2>Викторина: знаешь ли ты Алматы?</h2><div class="panel" id="quizBox"></div></div>`;
    $("#student").after(sec);
    let i = 0, score = 0, locked = false;
    const box = $("#quizBox");
    function show() {
      if (i >= QUIZ.length) {
        const msg = score >= 4 ? "Отлично, вы хорошо знаете Алматы!" : score >= 2 ? "Неплохо, остальное узнаете из каталога." : "Начните с каталога достопримечательностей.";
        box.innerHTML = `<h3>Результат: ${score} из ${QUIZ.length}</h3><p>${msg}</p><button class="btn accent" id="qAgain" type="button">Пройти ещё раз</button>`;
        return;
      }
      const q = QUIZ[i]; locked = false;
      box.innerHTML = `<p class="muted">Вопрос ${i + 1} из ${QUIZ.length}</p><h3>${q.q}</h3>
        <div class="qopts">${q.opts.map((o, k) => `<button class="btn ghost qopt" type="button" data-k="${k}">${o}</button>`).join("")}</div>
        <div id="qFb" aria-live="polite"></div>`;
    }
    box.addEventListener("click", e => {
      if (e.target.id === "qAgain") { i = 0; score = 0; show(); return; }
      if (e.target.id === "qNext") { i++; show(); return; }
      const b = e.target.closest(".qopt"); if (!b || locked) return;
      locked = true;
      const q = QUIZ[i], k = Number(b.dataset.k), ok = k === q.a;
      if (ok) score++;
      $$(".qopt", box).forEach((x, n) => { if (n === q.a) x.classList.add("ok"); else if (n === k) x.classList.add("bad"); });
      $("#qFb").innerHTML = `<p><b>${ok ? "Верно!" : "Не совсем."}</b> ${q.why}</p><button class="btn accent" id="qNext" type="button">${i + 1 < QUIZ.length ? "Дальше" : "Показать результат"}</button>`;
    });
    show();
  }

  // ---------- События ----------
  function bind() {
    $("#fCat").innerHTML += Object.entries(CATS).map(([k, v]) => `<option value="${k}">${v}</option>`).join("");
    $$(".filters input,.filters select").forEach(el => el.addEventListener("input", renderCatalog));
    $$("[data-aud]").forEach(b => b.addEventListener("click", () => setAudience(b.dataset.aud)));
    $("#grid").addEventListener("click", e => {
      const b = e.target.closest("[data-act]"); if (!b) return;
      const id = b.closest(".card").dataset.id;
      if (b.dataset.act === "more") openModal(id);
      else if (b.dataset.act === "cmp") toggleCompare(id);
      else toggleRoute(id);
    });
    $("#mBody").addEventListener("click", e => {
      const b = e.target.closest("[data-modal]"); if (!b) return;
      b.dataset.modal === "cmp" ? toggleCompare(b.dataset.id) : toggleRoute(b.dataset.id);
    });
    $("#mClose").addEventListener("click", closeModal);
    $("#modal").addEventListener("click", e => { if (e.target.id === "modal") closeModal(); });
    document.addEventListener("keydown", e => { if (e.key === "Escape" && !$("#modal").hidden) closeModal(); });
    $("#cmpClear").addEventListener("click", () => { state.cmp = []; renderCompare(); renderCatalog(); });
    $("#routeGrid").addEventListener("click", e => {
      const b = e.target.closest("[data-route]"); if (!b) return;
      state.route = ROUTES.find(r => r.id === b.dataset.route).ids.slice(); saveRoute();
      renderCalcPlaces(); renderCatalog(); calc(); toast("Маршрут добавлен в калькулятор");
      $("#calc").scrollIntoView({ behavior: "smooth" });
    });
    $("#calcPlaces").addEventListener("change", e => {
      const id = e.target.dataset.place; if (!id) return;
      state.route = e.target.checked ? [...state.route, id] : state.route.filter(x => x !== id);
      saveRoute(); renderCatalog(); calc();
    });
    $("#calcForm").addEventListener("input", calc);
    $("#saveRoute").addEventListener("click", () => { saveRoute(); toast("Маршрут сохранён на этом устройстве"); });
    $("#copyRoute").addEventListener("click", copyRoute);
    $("#checks").addEventListener("change", e => {
      const i = Number(e.target.dataset.check); let done = store.get("ag_check", []);
      done = e.target.checked ? [...new Set([...done, i])] : done.filter(x => x !== i);
      store.set("ag_check", done); renderStudent();
    });
    const nav = $("#nav"), burger = $("#burger");
    burger.addEventListener("click", () => { const o = nav.classList.toggle("open"); burger.setAttribute("aria-expanded", String(o)); });
    nav.addEventListener("click", e => { if (e.target.tagName === "A") { nav.classList.remove("open"); burger.setAttribute("aria-expanded", "false"); } });
    const up = $("#up");
    window.addEventListener("scroll", () => { up.hidden = window.scrollY < 600; }, { passive: true });
    up.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));
  }

  injectCss(); mountTheme(); mountPlanner(); mountMap(); mountPack(); mountQuiz(); bind(); setAudience(state.aud); renderRoutes(); renderStudent(); renderCompare(); renderCalcPlaces(); calc(); observe();
})();
