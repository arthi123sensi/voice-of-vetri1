/* Viralimalai portal – v14 upgrade
   Adds: compact navigation with TVK logo slot + mobile menu, Back control, chatbot clarification,
   typing suggestions, Viralimalai location suggestions, consent before saving personal details,
   server-backed complaints / status / call-backs, voice consent, secure staff sign-in, and admin
   tabs for content deletion (soft delete + audit), review queue, call-backs and audit log.
   Works with the Node server (server/). Opened as a plain file it keeps the offline demo behaviour. */
(function () {
  "use strict";
  const AS = "viralimalai-portal-assets/";
  const U = { server: false, cfg: {}, user: null, csrf: null, staticContent: null };
  const isTa = () => typeof lang !== "undefined" && lang === "ta";
  const tx = (en, ta) => (isTa() ? ta : en);
  const q = s => document.querySelector(s);
  const h = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // ---------------------------------------------------------------- API helper
  async function api(method, url, body) {
    const headers = { Accept: "application/json" };
    if (body !== undefined) headers["Content-Type"] = "application/json";
    if (U.csrf && method !== "GET") headers["X-CSRF-Token"] = U.csrf;
    let r;
    try { r = await fetch(url, { method, headers, credentials: "same-origin", body: body !== undefined ? JSON.stringify(body) : undefined }); }
    catch (e) { const err = new Error(tx("Could not reach the server. Please check your internet connection and try again.", "சர்வரை அணுக முடியவில்லை. இணைய இணைப்பைச் சரிபார்த்து மீண்டும் முயலுங்கள்.")); err.network = true; throw err; }
    let j = null; try { j = await r.json(); } catch (e) { /* not JSON */ }
    if (!r.ok) { const err = new Error((j && j.message) || "HTTP " + r.status); err.status = r.status; err.fields = j && j.fields; throw err; }
    return j;
  }
  const fieldText = e => (e && e.fields ? " (" + Object.values(e.fields).join(" ") + ")" : "");

  // ---------------------------------------------------------------- 1. Navigation + logo
  function setupNav() {
    const brand = q("#goHome");
    if (brand && !q("#tvkLogo")) {
      const img = document.createElement("img");
      img.id = "tvkLogo"; img.className = "tvk-logo"; img.width = 34; img.height = 34;
      // Placeholder until an official, permitted logo file is saved as brand/tvk-logo.png.
      img.src = AS + "brand/tvk-logo-placeholder.svg"; img.alt = "TVK logo placeholder – official logo not added yet"; img.title = img.alt;
      brand.insertBefore(img, brand.firstChild); brand.classList.add("has-logo");
      brand.setAttribute("aria-label", tx("Home", "முகப்பு"));
    }
    const tools = q("header .tools"), nav = q(".mainnav");
    // Single-row bar (reference design): brand | links | actions
    const row = q("header .hrow");
    if (row && nav && tools && nav.parentNode !== row) { row.insertBefore(nav, tools); document.body.classList.add("bar-v2"); }
    if (brand && !q("#brandText")) {
      const t = document.createElement("span"); t.id = "brandText"; t.className = "brand-text";
      t.innerHTML = `<b class="brand-name"></b><small class="brand-sub"></small>`; brand.appendChild(t);
    }
    if (tools && !q("#newGrv")) {
      const a = document.createElement("a"); a.id = "newGrv"; a.className = "new-grv"; a.href = "#voice"; a.dataset.go = "voice"; a.dataset.open = "1";
      a.innerHTML = `<span aria-hidden="true">＋</span> <span class="lbl"></span>`; tools.insertBefore(a, tools.firstChild);
    }
    if (tools && nav && !q("#navToggle")) {
      nav.id = nav.id || "mainNav";
      const btn = document.createElement("button");
      btn.id = "navToggle"; btn.type = "button"; btn.textContent = "☰";
      btn.setAttribute("aria-controls", nav.id); btn.setAttribute("aria-expanded", "false"); btn.setAttribute("aria-label", "Menu");
      tools.appendChild(btn);
      const shade = document.createElement("div"); shade.id = "navShade"; shade.setAttribute("aria-hidden", "true"); document.body.appendChild(shade);
      const set = open => {
        document.body.classList.toggle("nav-open", open); btn.setAttribute("aria-expanded", open ? "true" : "false");
        btn.textContent = open ? "✕" : "☰"; btn.setAttribute("aria-label", open ? tx("Close menu", "மெனுவை மூடு") : tx("Menu", "மெனு"));
        if (open) { const a = nav.querySelector("a.active") || nav.querySelector("a"); a && a.focus(); }
      };
      btn.addEventListener("click", () => set(!document.body.classList.contains("nav-open")));
      nav.addEventListener("click", e => { if (e.target.closest("a")) set(false); });
      shade.addEventListener("click", () => set(false));
      document.addEventListener("keydown", e => { if (e.key === "Escape" && document.body.classList.contains("nav-open")) { set(false); btn.focus(); } });
      window.addEventListener("resize", () => { fitBar(); if (!document.body.classList.contains("bar-compact")) set(false); });
      // Arrow keys move between menu links.
      nav.addEventListener("keydown", e => {
        if (!["ArrowDown", "ArrowUp", "ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return;
        const links = [...nav.querySelectorAll("a")], i = links.indexOf(document.activeElement); if (i < 0) return;
        e.preventDefault();
        const n = e.key === "Home" ? 0 : e.key === "End" ? links.length - 1 : (i + (["ArrowDown", "ArrowRight"].includes(e.key) ? 1 : -1) + links.length) % links.length;
        links[n].focus();
      });
    }
  }

  // Switch to the ☰ menu whenever the one-row bar does not fit (phones, narrow windows, longer Tamil labels).
  function fitBar() {
    const row = q("header .hrow"); if (!row) return;
    const body = document.body;
    body.classList.remove("bar-compact", "bar-tworow");
    if (window.innerWidth <= 900) { body.classList.add("bar-compact"); return; }   // phones: ☰ menu
    const over = () => row.scrollWidth > row.clientWidth + 2 || (q(".mainnav") && q(".mainnav").scrollWidth > q(".mainnav").clientWidth + 2);
    if (over()) body.classList.add("bar-tworow");          // e.g. Tamil labels: links get their own row, still visible
    if (over()) { body.classList.remove("bar-tworow"); body.classList.add("bar-compact"); }
  }
  window.CVB_fitBar = fitBar;

  // Keep six main links in the bar; the rest go under "More" (all links show in the phone menu).
  const PRIMARY = ["home", "about", "voice", "helpdesk", "alerts", "news"];
  function arrangeNav() {
    const nav = q(".mainnav"); if (!nav || q("#navMore")) return;
    const links = [...nav.querySelectorAll(":scope > a[data-go]")];
    PRIMARY.forEach(k => { const a = links.find(x => x.dataset.go === k); if (a) nav.appendChild(a); });
    const rest = links.filter(a => !PRIMARY.includes(a.dataset.go));
    if (!rest.length) return;
    const wrap = document.createElement("div"); wrap.id = "navMore"; wrap.className = "nav-more";
    wrap.innerHTML = `<button type="button" class="more-btn" aria-expanded="false" aria-haspopup="true" aria-controls="navMoreMenu"></button><div class="more-menu" id="navMoreMenu"></div>`;
    nav.appendChild(wrap);
    const menu = wrap.querySelector(".more-menu"), btn = wrap.querySelector(".more-btn");
    rest.forEach(a => menu.appendChild(a));
    const set = open => { wrap.classList.toggle("open", open); btn.setAttribute("aria-expanded", open ? "true" : "false"); };
    btn.onclick = e => { e.stopPropagation(); set(!wrap.classList.contains("open")); if (wrap.classList.contains("open")) menu.querySelector("a").focus(); };
    menu.addEventListener("click", () => set(false));
    document.addEventListener("click", e => { if (!wrap.contains(e.target)) set(false); });
    wrap.addEventListener("keydown", e => { if (e.key === "Escape") { set(false); btn.focus(); } });
    const mark = () => btn.classList.toggle("active", Boolean(menu.querySelector("a.active")));
    new MutationObserver(mark).observe(menu, { subtree: true, attributes: true, attributeFilter: ["class"] }); mark();
  }

  // ---------------------------------------------------------------- 5. Back navigation
  const STACK = "cvb_nav_stack";
  const getStack = () => { try { return JSON.parse(sessionStorage.getItem(STACK)) || []; } catch (e) { return []; } };
  const setStack = s => { try { sessionStorage.setItem(STACK, JSON.stringify(s.slice(-30))); } catch (e) { /* private mode */ } };
  let goingBack = false;
  function setupBack() {
    const _go = go;
    go = function (p) {
      const prev = typeof page !== "undefined" ? page : null;
      _go(p);
      if (!goingBack && prev && prev !== page) { const s = getStack(); if (s[s.length - 1] !== prev) s.push(prev); setStack(s); }
      goingBack = false;
    };
    document.querySelectorAll("section.page[data-page]").forEach(sec => {
      if (sec.dataset.page === "home" || sec.querySelector(".backrow")) return;
      const row = document.createElement("div"); row.className = "backrow wrap";
      row.innerHTML = `<button type="button" class="backbtn" data-back="1"></button>`;
      sec.insertBefore(row, sec.firstChild);
    });
    const login = q("#adminLogin");
    if (login && !q("#loginBack")) {
      const b = document.createElement("button"); b.type = "button"; b.id = "loginBack"; b.className = "backbtn";
      b.onclick = () => go("home"); login.insertBefore(b, login.firstChild);
    }
    const app = q("#adminApp");
    if (app && !q("#appBack")) {
      const b = document.createElement("button"); b.type = "button"; b.id = "appBack"; b.className = "backbtn";
      b.onclick = () => go(typeof page !== "undefined" && page ? page : "home"); app.insertBefore(b, app.firstChild);
    }
    document.addEventListener("click", e => { if (e.target.closest("[data-back]")) { e.preventDefault(); goBack(); } });
  }
  function goBack() {
    const s = getStack(); let prev = null;
    while (s.length) { const x = s.pop(); if (x !== page) { prev = x; break; } }
    setStack(s); goingBack = true; go(prev || "home");
  }

  // ---------------------------------------------------------------- 2/3/4. Chatbot upgrades
  const PHRASES = {
    en: ["Street light not working near ", "Drinking water has not come for 3 days in ", "Water pipe leaking near ", "Big pothole on the road near ",
      "Garbage not collected for a week in ", "Drainage overflowing near ", "Electric wire hanging low near ", "Electric pole damaged near ",
      "Need help with house patta name transfer", "New ration card not received", "Name to be added in ration card", "Old-age pension stopped",
      "Need community certificate", "Need income certificate", "House electricity connection pending", "Property tax correction needed",
      "CM health insurance card not issued", "Help to apply for a government scheme", "Bus stop has no shelter in ", "Stray dogs problem in "],
    ta: ["தெருவிளக்கு எரியவில்லை ", "3 நாட்களாக குடிநீர் வரவில்லை ", "குடிநீர் குழாய் உடைந்து கசிகிறது ", "சாலையில் பெரிய பள்ளம் ",
      "ஒரு வாரமாக குப்பை அள்ளப்படவில்லை ", "கழிவுநீர் வடிகால் நிரம்பி வழிகிறது ", "மின்கம்பி தாழ்வாக தொங்குகிறது ", "மின்கம்பம் சேதமடைந்துள்ளது ",
      "பட்டா பெயர் மாற்றம் செய்ய உதவி வேண்டும்", "புதிய குடும்ப அட்டை வரவில்லை", "குடும்ப அட்டையில் பெயர் சேர்க்க வேண்டும்", "முதியோர் ஓய்வூதியம் நின்றுவிட்டது",
      "சாதிச் சான்றிதழ் வேண்டும்", "வருமானச் சான்றிதழ் வேண்டும்", "வீட்டு மின் இணைப்பு நிலுவையில் உள்ளது", "வீட்டு வரி திருத்தம் வேண்டும்",
      "முதல்வர் மருத்துவக் காப்பீட்டு அட்டை வழங்கப்படவில்லை", "அரசுத் திட்டத்துக்கு விண்ணப்பிக்க உதவி வேண்டும்", "பேருந்து நிறுத்தத்தில் நிழற்குடை இல்லை ", "தெரு நாய்கள் தொல்லை "],
  };
  // Same sample list as the server; replace with the official local-body list.
  const LOCAL_PLACES = [
    ["Viralimalai Bus Stand", "விராலிமலை பேருந்து நிலையம்", "Viralimalai"], ["Viralimalai Murugan Temple", "விராலிமலை முருகன் கோவில்", "Viralimalai"],
    ["Viralimalai Market", "விராலிமலை சந்தை", "Viralimalai"], ["Viralimalai Government Hospital", "விராலிமலை அரசு மருத்துவமனை", "Viralimalai"],
    ["Viralimalai Taluk Office", "விராலிமலை வட்டாட்சியர் அலுவலகம்", "Viralimalai"], ["Viralimalai Police Station", "விராலிமலை காவல் நிலையம்", "Viralimalai"],
    ["Viralimalai Panchayat Union Office", "விராலிமலை ஊராட்சி ஒன்றிய அலுவலகம்", "Viralimalai"], ["Iluppur", "இலுப்பூர்", "Iluppur"],
    ["Iluppur Bus Stand", "இலுப்பூர் பேருந்து நிலையம்", "Iluppur"], ["Iluppur Government Hospital", "இலுப்பூர் அரசு மருத்துவமனை", "Iluppur"],
    ["Annavasal", "அன்னவாசல்", "Annavasal"], ["Kodumbalur", "கொடும்பாளூர்", "Viralimalai block"], ["Kodumbalur Moovar Koil", "கொடும்பாளூர் மூவர் கோவில்", "Viralimalai block"],
    ["Mathur", "மாத்தூர்", "Viralimalai block"], ["Kalamavur", "களமாவூர்", "Viralimalai block"], ["Thennalur", "தென்னலூர்", "Iluppur area"],
    ["Kudumiyanmalai", "குடுமியான்மலை", "Annavasal block"], ["Rajagiri", "ராஜகிரி", "Viralimalai block"], ["Viralur", "விராலூர்", "Viralimalai block"],
    ["Pudukkottai", "புதுக்கோட்டை", "District headquarters"],
  ];

  function setupChatStrings() {
    if (typeof CB === "undefined") return;
    CB.en.cat_unsure = "I couldn't tell which problem this is. Please pick one below, or say it like: “Street light not working near Iluppur bus stand for 3 days”.";
    CB.ta.cat_unsure = "இது எந்தப் பிரச்சினை என்று புரியவில்லை. கீழே ஒன்றைத் தேர்ந்தெடுங்கள், அல்லது இப்படிச் சொல்லுங்கள்: “இலுப்பூர் பேருந்து நிலையம் அருகே 3 நாட்களாக தெருவிளக்கு எரியவில்லை”.";
  }
  const kindHint = () => tx("I didn't quite understand. Tell me in your own words, for example: “Drinking water has not come to our street in Iluppur for 3 days” — or choose an option below.",
    "எனக்குச் சரியாகப் புரியவில்லை. உங்கள் சொந்த வார்த்தைகளில் சொல்லுங்கள், உதாரணமாக: “இலுப்பூரில் எங்கள் தெருவுக்கு 3 நாட்களாக குடிநீர் வரவில்லை” — அல்லது கீழே ஒன்றைத் தேர்ந்தெடுங்கள்.");

  function setupChatFlow() {
    if (typeof handleText !== "function") return;
    const _handleText = handleText;
    handleText = function (text) {
      const low = String(text || "").trim().toLowerCase();
      if (awaiting === "consent") {
        clearChips(); bubble("u", h(text));
        if (isYes(low)) return consentYes();
        if (isSkip(low) || /^(no|don'?t|do not)\b|வேண்டாம்|இல்லை/.test(low)) return consentNo();
        return askConsent();
      }
      const snap = () => JSON.stringify([S.kind, S.cat, S.desc, S.place, S.name, S.phone]);
      const before = snap(), aw = awaiting;
      _handleText(text);
      if (aw === "kind" && !S.kind && !S.desc && snap() === before && low) bot(kindHint(), { say: false });
    };

    const _chip = chip;
    chip = function (c) {
      const v = c && c.v;
      if (v === "act:consent_yes" || v === "act:consent_no") { clearChips(); bubble("u", h(c.l)); return v === "act:consent_yes" ? consentYes() : consentNo(); }
      if (v === "act:voice_yes") { clearChips(); bubble("u", h(c.l)); try { sessionStorage.setItem("cvb_voice_ok", "1"); } catch (e) {} setVoice(true); return startMic(); }
      if (v === "act:voice_no") { clearChips(); bubble("u", h(c.l)); bot(tx("Okay. Type your message below.", "சரி. கீழே உங்கள் செய்தியை எழுதுங்கள்."), { say: false }); return setTimeout(() => cbIn.focus(), 300); }
      if (v === "act:callback") { clearChips(); return callbackCard(false); }
      return _chip(c);
    };

    const _submitChat = submitChat;
    submitChat = function () {
      if (!U.server) return _submitChat();
      if (S.phone && !S._consent && !S._noPhone) return askConsent();
      return serverSubmitChat();
    };

    const _showTrack = showTrack;
    showTrack = function (id) {
      const found = DB.find(x => x.id === String(id).toUpperCase());
      if (U.server && !found) {
        awaiting = null;
        return bot(tx("To check this request, open the status page and enter the request number with your mobile number.", "இந்தக் கோரிக்கையின் நிலையை அறிய, நிலை பக்கத்தில் கோரிக்கை எண்ணையும் கைபேசி எண்ணையும் உள்ளிடுங்கள்."),
          { html: `<p style="margin:8px 0 0"><a class="btn sm fill" href="#voice" data-grv="track">${h(tx("Open status page", "நிலை பக்கம்"))}</a></p>`, chips: [{ l: ct("c_new"), v: "act:new" }], say: false });
      }
      return _showTrack(id);
    };
  }

  function askConsent() {
    awaiting = "consent";
    bot(tx("Before I send this: your name and mobile number will be stored by the office only to handle this request, seen only by authorised staff, and removed after the retention period. Do you agree?",
      "அனுப்பும் முன்: உங்கள் பெயரும் கைபேசி எண்ணும் இந்தக் கோரிக்கையைக் கையாள மட்டுமே அலுவலகத்தால் சேமிக்கப்படும்; அங்கீகரிக்கப்பட்ட பணியாளர்கள் மட்டுமே பார்ப்பார்கள்; குறிப்பிட்ட காலத்துக்குப் பின் நீக்கப்படும். ஒப்புக்கொள்கிறீர்களா?"),
      { chips: [{ l: tx("✅ I agree", "✅ ஒப்புக்கொள்கிறேன்"), v: "act:consent_yes" }, { l: tx("✖ Don't store my number", "✖ என் எண்ணைச் சேமிக்க வேண்டாம்"), v: "act:consent_no" }], listen: true });
  }
  function consentYes() { S._consent = true; return serverSubmitChat(); }
  function consentNo() {
    if (S.kind === "self") {
      awaiting = null;
      return bot(tx("For a personal request the office needs your mobile number to contact you, so I can't send it without consent. You can request a call back or start again.",
        "தனிப்பட்ட கோரிக்கைக்கு உங்களைத் தொடர்புகொள்ள கைபேசி எண் தேவை; ஒப்புதல் இல்லாமல் அனுப்ப இயலாது. திரும்ப அழைக்கக் கோரலாம் அல்லது மீண்டும் தொடங்கலாம்."),
        { chips: [{ l: tx("📞 Request a call back", "📞 திரும்ப அழைக்கக் கோரு"), v: "act:callback" }, { l: ct("c_new"), v: "act:new" }], say: false });
    }
    S._noPhone = true; S.phone = ""; S._consent = false;
    bot(tx("Okay, I'll send it without your number. You won't get SMS updates, but you'll still get a request number.", "சரி, உங்கள் எண் இல்லாமல் அனுப்புகிறேன். SMS தகவல் வராது; ஆனால் கோரிக்கை எண் கிடைக்கும்."), { say: false });
    return serverSubmitChat();
  }

  function payloadFrom(f, via) {
    const pub = f.kind === "local", p = PLACES.find(x => x.en === f.place);
    const desc = (f.title ? f.title + " · " : "") + (f.desc || "") + (f.landmark ? ` · ${t("f_landmark")}: ${f.landmark}` : "");
    return {
      kind: pub ? "local" : "self", cat: f.cat, desc, name: f.name || "", phone: f.phone || "", consent: Boolean(f.phone) && f._consent === true,
      addr: f.addr || (p ? p.en + ", Viralimalai" : ""), area: pub ? (f.place || "Viralimalai") : undefined, sub: pub ? ((p && p.sub) || "town") : undefined,
      lat: pub ? f.lat : null, lng: pub ? f.lng : null, photo: f.photo || null, lang: isTa() ? "ta" : "en", via, wa: f.wa !== false,
    };
  }
  function adoptRecord(rec) {
    rec._server = true;
    DB.unshift(rec);
    try { addMsg(rec, "registered"); } catch (e) {}
    lastFiled = rec; save();
    try { renderImpact(); } catch (e) {}
    return rec;
  }
  async function serverSubmitChat() {
    awaiting = null; clearChips();
    bot(tx("Sending your request…", "உங்கள் கோரிக்கையை அனுப்புகிறேன்…"), { say: false });
    const f = Object.assign({ title: "" }, S);
    try {
      const res = await api("POST", "/api/complaints", payloadFrom(f, "chat"));
      const c = adoptRecord(res.record);
      S = fresh();
      bot(ct("done").replace("{id}", c.id).replace("{dept}", L(DEPT[c.dept])) + " " + tx("Status: New.", "நிலை: புதியது."),
        { chips: [{ l: ct("c_track_this"), v: "track:" + c.id }, { l: ct("c_new"), v: "act:new" }], say: false });
      setTimeout(() => showHope(c), 900);
    } catch (e) {
      awaiting = "confirm";
      bot(tx("Sorry, your request was not submitted: ", "மன்னிக்கவும், உங்கள் கோரிக்கை சமர்ப்பிக்கப்படவில்லை: ") + e.message + fieldText(e) + " " +
        tx("Nothing was saved. You can try again.", "எதுவும் சேமிக்கப்படவில்லை. மீண்டும் முயலலாம்."),
        { chips: [{ l: tx("🔁 Try again", "🔁 மீண்டும் முயல்"), v: "act:submit" }, { l: ct("c_edit"), v: "act:editform" }], say: false });
    }
  }

  // Typing suggestions + location suggestions (accessible combobox on the chat input)
  function setupSuggest() {
    const inp = q("#cbIn"), form = q("#cbForm");
    if (!inp || !form || q("#cbSuggest")) return;
    const box = document.createElement("ul"); box.id = "cbSuggest"; box.className = "cb-suggest"; box.setAttribute("role", "listbox"); box.hidden = true;
    const live = document.createElement("div"); live.className = "sr-only"; live.setAttribute("aria-live", "polite");
    form.parentNode.insertBefore(box, form); form.parentNode.insertBefore(live, form);
    inp.setAttribute("role", "combobox"); inp.setAttribute("aria-autocomplete", "list"); inp.setAttribute("aria-controls", "cbSuggest"); inp.setAttribute("aria-expanded", "false");
    let items = [], active = -1, seq = 0, timer = null;
    const hide = () => { box.hidden = true; items = []; active = -1; inp.setAttribute("aria-expanded", "false"); inp.removeAttribute("aria-activedescendant"); };
    const show = (list, mode) => {
      items = list; active = -1;
      if (!list.length) return hide();
      box.setAttribute("aria-label", mode === "place" ? tx("Place suggestions", "இட பரிந்துரைகள்") : tx("Suggestions", "பரிந்துரைகள்"));
      box.innerHTML = list.map((it, i) => `<li role="option" id="cbs${i}" aria-selected="false" data-i="${i}">${it.icon || ""}${h(it.label)}${it.sub ? ` <small>${h(it.sub)}</small>` : ""}</li>`).join("");
      box.hidden = false; inp.setAttribute("aria-expanded", "true");
      live.textContent = tx(`${list.length} suggestions. Use arrow keys to choose.`, `${list.length} பரிந்துரைகள். அம்புக்குறி விசைகளால் தேர்ந்தெடுக்கவும்.`);
    };
    const mark = () => box.querySelectorAll("li").forEach((li, i) => { li.setAttribute("aria-selected", i === active ? "true" : "false"); if (i === active) { inp.setAttribute("aria-activedescendant", li.id); li.scrollIntoView({ block: "nearest" }); } });
    const accept = i => {
      const it = items[i]; if (!it) return;
      hide();
      if (it.kind === "place") { inp.value = it.label; form.requestSubmit(); }
      else { inp.value = it.label; inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
    };
    const phrases = v => {
      const low = v.toLowerCase().trim(), last = low.split(/\s+/).pop();
      const pool = (isTa() ? PHRASES.ta.concat(PHRASES.en) : PHRASES.en.concat(PHRASES.ta));
      return pool.map(p => { const pl = p.toLowerCase(); const s = pl.startsWith(low) ? 0 : pl.split(/\s+/).some(w => w.startsWith(last)) && last.length >= 2 ? 1 : pl.includes(low) ? 2 : 9; return { p, s }; })
        .filter(x => x.s < 9 && x.p.trim().toLowerCase() !== low).sort((a, b) => a.s - b.s).slice(0, 5)
        .map(x => ({ label: x.p, kind: "phrase", icon: "💬 " }));
    };
    const localPlaces = v => {
      const low = v.toLowerCase().trim();
      return LOCAL_PLACES.filter(([en, ta]) => en.toLowerCase().includes(low) || ta.includes(v.trim())).slice(0, 6)
        .map(([en, ta, area]) => ({ label: isTa() ? ta : en, sub: area, kind: "place", icon: "📍 " }));
    };
    inp.addEventListener("input", () => {
      const v = inp.value;
      if (!v.trim() || ["otp", "phone", "name", "consent", "track"].includes(awaiting)) return hide();
      if (awaiting === "loc") {
        const loc = localPlaces(v); show(loc, "place");
        if (U.server && v.trim().length >= 2) {
          clearTimeout(timer); const my = ++seq;
          timer = setTimeout(async () => {
            try {
              const r = await api("GET", `/api/places?q=${encodeURIComponent(v.trim())}&lang=${isTa() ? "ta" : "en"}`);
              if (my !== seq || inp.value !== v) return;
              const seen = new Set(loc.map(x => x.label.toLowerCase()));
              const extra = r.items.filter(x => !seen.has(x.label.toLowerCase()) && !seen.has((x.labelTa || "").toLowerCase()))
                .map(x => ({ label: isTa() && x.labelTa ? x.labelTa : x.label, sub: x.secondary, kind: "place", icon: "📍 " }));
              show(loc.concat(extra).slice(0, 8), "place");
            } catch (e) { /* keep local suggestions; manual entry still works */ }
          }, 250);
        }
        return;
      }
      show(phrases(v), "phrase");
    });
    inp.addEventListener("keydown", e => {
      if (box.hidden) return;
      if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); active = (active + (e.key === "ArrowDown" ? 1 : -1) + items.length + 1) % (items.length + 1); if (active === items.length) active = -1; mark(); }
      else if (e.key === "Enter" && active >= 0) { e.preventDefault(); accept(active); }
      else if (e.key === "Tab" && items.length && !e.shiftKey) { e.preventDefault(); accept(active >= 0 ? active : 0); }
      else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); hide(); }
    });
    box.addEventListener("mousedown", e => { const li = e.target.closest("li[data-i]"); if (li) { e.preventDefault(); accept(+li.dataset.i); } });
    inp.addEventListener("blur", () => setTimeout(hide, 150));
    form.addEventListener("submit", hide);
  }

  // Voice: consent + automated-assistant notice before the microphone starts
  function setupVoiceConsent() {
    document.addEventListener("click", e => {
      const el = e.target.closest("#cbMic,[data-chat='voice']"); if (!el) return;
      let ok = false; try { ok = sessionStorage.getItem("cvb_voice_ok") === "1"; } catch (x) {}
      if (ok || (el.id === "cbMic" && typeof recOn !== "undefined" && recOn)) return;
      e.preventDefault(); e.stopImmediatePropagation();
      if (chatEl.hidden) openChat("text");
      bot(tx("Vetri Kural is an automated assistant, not a person. When you speak, your browser turns your voice into text (Chrome uses Google's speech service). The office does not record your voice; only the text you confirm is saved with your request. Continue with voice?",
        "வெற்றி குரல் ஒரு தானியங்கி உதவியாளர், நபர் அல்ல. நீங்கள் பேசும்போது உங்கள் உலாவி குரலை எழுத்தாக மாற்றுகிறது (Chrome கூகுளின் பேச்சுச் சேவையைப் பயன்படுத்துகிறது). அலுவலகம் உங்கள் குரலைப் பதிவு செய்வதில்லை; நீங்கள் உறுதிசெய்யும் எழுத்து மட்டுமே சேமிக்கப்படும். குரல் மூலம் தொடரலாமா?"),
        { chips: [{ l: tx("🎤 Agree and start", "🎤 ஒப்புக்கொண்டு தொடங்கு"), v: "act:voice_yes" }, { l: tx("⌨️ Type instead", "⌨️ எழுதுகிறேன்"), v: "act:voice_no" }], say: false });
    }, true);
  }

  // Call-back request + "talk to a person" (zero-cost phone path: staff call back from the office phone)
  function setupHelpRow() {
    const chips = q("#cbChips"); if (!chips || q("#cbHelp")) return;
    const row = document.createElement("div"); row.id = "cbHelp"; row.className = "cb-help";
    row.innerHTML = `<button type="button" data-cbhelp="callback"></button><button type="button" data-cbhelp="human"></button><a id="cbCallOffice" hidden></a>`;
    chips.parentNode.insertBefore(row, chips.nextSibling);
    row.addEventListener("click", e => { const b = e.target.closest("[data-cbhelp]"); if (b) callbackCard(b.dataset.cbhelp === "human"); });
    q("#cbBody").addEventListener("submit", async e => {
      const f = e.target.closest("form.cb-form"); if (!f) return;
      e.preventDefault();
      const msg = f.querySelector(".cb-msg"), btn = f.querySelector("button[type=submit]");
      if (!U.server) { msg.textContent = tx("Call-back requests need the online server. Please use the chat to file your request.", "திரும்ப அழைக்கும் கோரிக்கைக்கு ஆன்லைன் சர்வர் தேவை. அரட்டை மூலம் கோரிக்கையைப் பதிவு செய்யுங்கள்."); return; }
      const d = Object.fromEntries(new FormData(f).entries());
      if (!f.querySelector("[name=consent]").checked) { msg.textContent = tx("Please tick the consent box so the office may call you.", "அலுவலகம் உங்களை அழைக்க ஒப்புதல் பெட்டியைத் தேர்ந்தெடுங்கள்."); return; }
      btn.disabled = true; msg.textContent = tx("Sending…", "அனுப்புகிறது…");
      try {
        const r = await api("POST", "/api/callbacks", { name: d.name, phone: d.phone, preferred: d.preferred, topic: (f.dataset.human ? "Talk to a person: " : "") + (d.topic || ""), consent: true, lang: isTa() ? "ta" : "en" });
        f.innerHTML = `<p class="good">${h(tx(`Request ${r.id} received. A staff member will call you back from the office phone.`, `கோரிக்கை ${r.id} பெறப்பட்டது. அலுவலக எண்ணிலிருந்து பணியாளர் உங்களைத் திரும்ப அழைப்பார்.`))}</p>`;
      } catch (err) { btn.disabled = false; msg.textContent = err.message + fieldText(err); }
    });
    renderHelpRow();
  }
  function renderHelpRow() {
    const row = q("#cbHelp"); if (!row) return;
    row.querySelector("[data-cbhelp=callback]").textContent = tx("📞 Request a call back", "📞 திரும்ப அழைக்கக் கோரு");
    row.querySelector("[data-cbhelp=human]").textContent = tx("👤 Talk to a person", "👤 நபரிடம் பேச");
    const a = q("#cbCallOffice");
    if (U.cfg.officePhone) { a.hidden = false; a.href = "tel:" + U.cfg.officePhone; a.textContent = tx("☎ Call the office: ", "☎ அலுவலகம்: ") + U.cfg.officePhone; }
  }
  function callbackCard(human) {
    if (chatEl.hidden) openChat("text");
    const topic = S && S.desc ? S.desc : "";
    bot(human ? tx("I'll pass this to the office team. Leave your details and a staff member will call you back.", "இதை அலுவலகக் குழுவுக்கு அனுப்புகிறேன். உங்கள் விவரங்களைத் தாருங்கள்; பணியாளர் திரும்ப அழைப்பார்.")
      : tx("Leave your details and the office will call you back.", "உங்கள் விவரங்களைத் தாருங்கள்; அலுவலகம் திரும்ப அழைக்கும்."),
      { html: `<form class="cb-form" ${human ? 'data-human="1"' : ""} novalidate>
        <label>${h(tx("Name", "பெயர்"))}<input name="name" autocomplete="name" required maxlength="60"></label>
        <label>${h(tx("Mobile number", "கைபேசி எண்"))}<input name="phone" inputmode="numeric" maxlength="10" required></label>
        <label>${h(tx("Best time", "வசதியான நேரம்"))}<select name="preferred"><option value="any">${h(tx("Any time", "எப்போதும்"))}</option><option value="morning">${h(tx("Morning", "காலை"))}</option><option value="afternoon">${h(tx("Afternoon", "மதியம்"))}</option><option value="evening">${h(tx("Evening", "மாலை"))}</option></select></label>
        <label>${h(tx("What is it about?", "எதைப் பற்றி?"))}<textarea name="topic" rows="2" maxlength="300">${h(topic)}</textarea></label>
        <label class="ck"><input type="checkbox" name="consent"> ${h(tx("I agree that the office may store my name and number and call me about this.", "என் பெயரையும் எண்ணையும் சேமித்து இது பற்றி அழைக்க அலுவலகத்துக்கு ஒப்புதல் அளிக்கிறேன்."))}</label>
        <button class="btn sm fill" type="submit">${h(tx("Request call back", "அழைப்பைக் கோரு"))}</button><p class="cb-msg" role="status"></p></form>`, say: false });
  }

  // ---------------------------------------------------------------- Online form + status page
  function setupFormAndStatus() {
    document.addEventListener("click", async e => {
      const b = e.target.closest("#pSubmit"); if (!b || !U.server) return;
      e.preventDefault(); e.stopImmediatePropagation();
      const wrap = b.parentNode;
      let ck = q("#cvbConsentForm"), msg = q("#cvbFormMsg");
      if (!ck) {
        const l = document.createElement("label"); l.className = "ck consent-row";
        l.innerHTML = `<input type="checkbox" id="cvbConsentForm"> <span>${h(tx("I agree that the office may store my name and mobile number to handle this request. Only authorised staff can see them.", "இந்தக் கோரிக்கையைக் கையாள என் பெயரையும் கைபேசி எண்ணையும் அலுவலகம் சேமிக்க ஒப்புதல் அளிக்கிறேன். அங்கீகரிக்கப்பட்ட பணியாளர்கள் மட்டுமே பார்ப்பார்கள்."))}</span>`;
        wrap.parentNode.insertBefore(l, wrap); ck = l.querySelector("input");
        msg = document.createElement("p"); msg.id = "cvbFormMsg"; msg.className = "msg bad"; msg.setAttribute("role", "status"); wrap.parentNode.insertBefore(msg, wrap.nextSibling);
      }
      if (F6 && F6.phone && !ck.checked) { msg.textContent = tx("Please tick the consent box to send your request.", "கோரிக்கையை அனுப்ப ஒப்புதல் பெட்டியைத் தேர்ந்தெடுங்கள்."); ck.focus(); return; }
      b.disabled = true; msg.textContent = tx("Sending…", "அனுப்புகிறது…");
      try {
        const res = await api("POST", "/api/complaints", payloadFrom(Object.assign({}, F6, { _consent: ck.checked }), "form"));
        const c = adoptRecord(res.record); F6 = null; showDone(c);
      } catch (err) { b.disabled = false; msg.textContent = tx("Not submitted: ", "சமர்ப்பிக்கப்படவில்லை: ") + err.message + fieldText(err) + " " + tx("Please try again.", "மீண்டும் முயலுங்கள்."); }
    }, true);

    // Location suggestions for the form's place box: add server results to its datalist.
    let timer = null;
    document.addEventListener("input", e => {
      const inp = e.target; if (!U.server || inp.name !== "place" || !inp.getAttribute("list")) return;
      const dl = document.getElementById(inp.getAttribute("list")); const v = inp.value.trim(); if (!dl || v.length < 2) return;
      clearTimeout(timer);
      timer = setTimeout(async () => {
        try {
          const r = await api("GET", `/api/places?q=${encodeURIComponent(v)}&lang=${isTa() ? "ta" : "en"}`);
          dl.querySelectorAll("option[data-remote]").forEach(o => o.remove());
          const have = new Set([...dl.options].map(o => o.value.toLowerCase()));
          r.items.forEach(x => { if (have.has(x.label.toLowerCase())) return; const o = document.createElement("option"); o.value = x.label; o.label = x.secondary || ""; o.dataset.remote = "1"; dl.appendChild(o); });
        } catch (err) { /* manual entry still works */ }
      }, 250);
    });

    const _renderStatus = renderStatus;
    renderStatus = async function () {
      if (!U.server) return _renderStatus();
      const out = q("#statusOut"); if (!trackedId) { out.innerHTML = ""; return; }
      out.innerHTML = `<p class="note">${h(tx("Checking…", "சரிபார்க்கிறது…"))}</p>`;
      const ph = (q("#statusPhone").value || "").trim();
      try {
        const s = await api("GET", `/api/complaints/${encodeURIComponent(trackedId)}/status?phone=${encodeURIComponent(ph)}`);
        const hist = s.history.map(x => `<li>${fmt(x.at)} · ${h(t("s_" + x.s))}</li>`).join("");
        out.innerHTML = `<div class="card item"><div class="ph">${CAT[s.cat] ? CAT[s.cat].ic : "📄"}</div><div>
          <div class="tb"><b>${h(s.id)} · ${h(CAT[s.cat] ? L(CAT[s.cat]) : s.cat)}</b>${pill(s.status)}</div>
          <div class="note">${h(t("th_dept"))}: ${h(DEPT[s.dept] ? L(DEPT[s.dept]) : s.dept)} · ${h(s.technicianAssigned ? tx("Field staff assigned", "களப் பணியாளர் ஒதுக்கப்பட்டார்") : t("unassigned"))}</div>
          <ul class="hist">${hist}</ul></div></div>`;
      } catch (err) { out.innerHTML = `<p class="bad">${h(err.status === 404 ? tx("No request found with this number and mobile.", "இந்த எண் மற்றும் கைபேசியுடன் கோரிக்கை இல்லை.") : err.message)}</p>`; }
    };
  }

  // ---------------------------------------------------------------- Staff sign-in + admin tabs
  const snapOf = c => JSON.stringify({ status: c.status, techId: c.techId, history: c.history, msgs: c.msgs, tmsgs: c.tmsgs, resNote: c.resNote, resolvedAt: c.resolvedAt, rating: c.rating });
  let syncTimer = null;
  function setupSaveSync() {
    const _save = save;
    save = function () {
      if (U.server && U.user) {          // staff: never keep server copies of requests in this browser
        const all = DB; DB = DB.filter(c => !c._server);
        try { _save(); } finally { DB = all; }
        if (U.user.role === "admin") { clearTimeout(syncTimer); syncTimer = setTimeout(syncDirty, 300); }
      } else _save();
    };
  }
  async function syncDirty() {
    for (const c of DB) {
      if (!c._server) continue;
      const s = snapOf(c); if (s === c._snap) continue;
      try { await api("PATCH", "/api/staff/complaints/" + encodeURIComponent(c.id), JSON.parse(s)); c._snap = s; }
      catch (e) { toast(tx("Could not save the change for ", "மாற்றத்தைச் சேமிக்க முடியவில்லை: ") + c.id + " – " + e.message); }
    }
  }
  function toast(text) {
    let el = q("#cvbToast"); if (!el) { el = document.createElement("div"); el.id = "cvbToast"; el.setAttribute("role", "status"); document.body.appendChild(el); }
    el.textContent = text; el.hidden = false; clearTimeout(el._t); el._t = setTimeout(() => { el.hidden = true; }, 5000);
  }

  async function loadServerComplaints() {
    const r = await api("GET", "/api/staff/complaints");
    const items = r.items.map(c => { c._server = true; c._snap = snapOf(c); return c; });
    DB = items.concat(U.cfg.demoSamples ? DB.filter(c => c.sample && !c._server) : []);
  }

  function setupLogin() {
    const form = q("#adminForm"); if (!form) return;
    form.addEventListener("submit", async e => {
      if (!U.server) return;                       // offline demo keeps the original behaviour
      e.preventDefault(); e.stopImmediatePropagation();
      const msg = q("#aMsg"); msg.textContent = tx("Signing in…", "உள்நுழைகிறது…");
      try {
        const r = await api("POST", "/api/auth/login", { username: q("#aUser").value.trim(), password: q("#aPass").value });
        q("#aPass").value = ""; msg.textContent = "";
        U.user = r.user; U.csrf = r.csrf;
        await afterLogin();
      } catch (err) { msg.textContent = err.status === 401 ? t("a_bad") : err.message; }
    }, true);
    const prevOut = q("#adminOut").onclick;
    q("#adminOut").onclick = async () => {
      if (U.server && U.user) { try { await api("POST", "/api/auth/logout"); } catch (e) {} U.user = null; U.csrf = null; DB = DB.filter(c => !c._server); q("#adminApp").classList.remove("editor-mode"); if (window.CVB_HD) window.CVB_HD.onSignedOut(); }
      if (prevOut) prevOut();
    };
  }
  async function afterLogin() {
    const role = U.user.role;
    if (role === "volunteer") { volLogin({ id: "U-" + U.user.username, name: U.user.name, area: U.user.area || "", user: U.user.username }); return; }
    if (role === "agent") { if (window.CVB_HD) window.CVB_HD.onSignedIn(); return; }
    q("#adminLogin").hidden = true; q("#adminApp").hidden = false; q("#adminOut").hidden = false;
    ensureAdminTabs();
    if (role === "admin") {
      admin = true; q("#adminApp").classList.remove("editor-mode");
      try { await loadServerComplaints(); } catch (e) { toast(e.message); }
      renderAdmin();
    } else {                                        // editor: content and review only, no complaint data
      admin = false; q("#adminApp").classList.add("editor-mode");
      openExtraTab("review");
    }
  }
  function serverLoginLook() {
    const demo = q("#adminForm .note"), roles = q("#adminForm .roles");
    if (U.server) {
      if (roles) roles.hidden = true;
      if (demo) demo.textContent = tx("Sign in with the staff account created by your administrator. Your role (admin, editor or volunteer) comes from your account.", "நிர்வாகி உருவாக்கிய பணியாளர் கணக்கில் உள்நுழையுங்கள். உங்கள் பங்கு (நிர்வாகி, ஆசிரியர், தன்னார்வலர்) உங்கள் கணக்கிலிருந்து வரும்.");
    } else if (demo && !q("#offlineFlag")) {
      const p = document.createElement("p"); p.id = "offlineFlag"; p.className = "msg bad";
      p.textContent = tx("Offline demo mode: this sign-in is not secure. Run the portal server for real staff accounts.", "ஆஃப்லைன் டெமோ: இந்த உள்நுழைவு பாதுகாப்பானது அல்ல. உண்மையான கணக்குகளுக்கு சர்வரை இயக்கவும்.");
      demo.after(p);
    }
  }

  const EXTRA = [
    { k: "content", roles: ["admin", "editor"], en: "Content", ta: "உள்ளடக்கம்" },
    { k: "review", roles: ["admin", "editor"], en: "Review queue", ta: "மதிப்பாய்வு" },
    { k: "callbacks", roles: ["admin"], en: "Call-backs", ta: "திரும்ப அழைப்பு" },
    { k: "audit", roles: ["admin"], en: "Audit log", ta: "தணிக்கைப் பதிவு" },
    { k: "alerts", roles: ["admin"], en: "Alerts & announcements", ta: "எச்சரிக்கை & அறிவிப்பு" },
    { k: "helpdesk", roles: ["admin"], en: "Helpdesk", ta: "உதவி மையம்" },
  ];
  const STD = [["aTabList", "pList"], ["aTabMap", "pMap"], ["aTabTech", "pTech"], ["aTabAppt", "pAppt"], ["aTabConnect", "pConnect"]];
  function ensureAdminTabs() {
    const bar = q("#adminApp .tabs"); if (!bar) return;
    EXTRA.forEach(x => {
      let b = q("#aTabX_" + x.k);
      if (!b) {
        b = document.createElement("button"); b.id = "aTabX_" + x.k; b.setAttribute("role", "tab"); b.setAttribute("aria-selected", "false"); b.className = "xtab";
        b.onclick = () => openExtraTab(x.k); bar.appendChild(b);
        const p = document.createElement("div"); p.id = "pX_" + x.k; p.className = "xpanel"; p.hidden = true; q("#pAppt").after(p);
      }
      b.textContent = tx(x.en, x.ta);
      b.hidden = !(U.user && x.roles.includes(U.user.role));
    });
    STD.forEach(([b]) => { const el = q("#" + b); if (el && !el._x) { el._x = 1; el.addEventListener("click", () => EXTRA.forEach(x => { q("#pX_" + x.k).hidden = true; q("#aTabX_" + x.k).setAttribute("aria-selected", "false"); })); } });
  }
  function openExtraTab(k) {
    STD.forEach(([b, p]) => { const bb = q("#" + b), pp = q("#" + p); if (bb) bb.setAttribute("aria-selected", "false"); if (pp) pp.hidden = true; });
    EXTRA.forEach(x => { q("#pX_" + x.k).hidden = x.k !== k; q("#aTabX_" + x.k).setAttribute("aria-selected", x.k === k ? "true" : "false"); });
    const fn = ({ content: renderContentPanel, review: renderReviewPanel, callbacks: renderCallbacksPanel, audit: renderAuditPanel })[k] || (window.CVB_HD && window.CVB_HD.panels[k]);
    if (fn) fn(q("#pX_" + k));
  }

  const titleOf = it => { const d = it.data || {}; return it.type === "video" ? d.title : it.type === "event" ? (d.en && d.en.t) : (typeof d.en === "string" ? d.en : "") || d.id || "—"; };
  // news items use "src" for the publisher name, so only photos take their picture from "src"
  const thumbOf = it => { const d = it.data || {}; return it.type === "video" ? AS + "yt/" + d.id + ".jpg" : it.type === "photo" ? d.src || "" : d.img || ""; };
  const TYPE_LABEL = { video: ["YouTube videos", "யூடியூப் வீடியோக்கள்"], news: ["News", "செய்திகள்"], photo: ["Gallery", "கேலரி"], event: ["Events", "நிகழ்வுகள்"] };

  async function renderContentPanel() {
    const p = q("#pX_content"); p.innerHTML = `<p class="note">${h(tx("Loading…", "ஏற்றுகிறது…"))}</p>`;
    let r; try { r = await api("GET", "/api/admin/content"); } catch (e) { p.innerHTML = `<p class="bad">${h(e.message)}</p>`; return; }
    const isAdmin = U.user && U.user.role === "admin";
    if (!r.items.length) {
      p.innerHTML = `<div class="card"><p>${h(tx("The site's videos, news, gallery and events are not managed yet. Import them once to be able to delete or restore items.", "தளத்தின் வீடியோ, செய்தி, கேலரி, நிகழ்வுகள் இன்னும் நிர்வகிக்கப்படவில்லை. நீக்க/மீட்க ஒருமுறை இறக்குமதி செய்யுங்கள்."))}</p>
        ${isAdmin ? `<button class="btn fill" type="button" id="cvbImport">${h(tx("Import current site content", "தற்போதைய உள்ளடக்கத்தை இறக்குமதி செய்"))}</button>` : `<p class="note">${h(tx("Ask an admin to import the content.", "நிர்வாகியிடம் இறக்குமதி செய்யச் சொல்லுங்கள்."))}</p>`}<p class="msg" role="status" id="cvbImportMsg"></p></div>`;
      const b = q("#cvbImport");
      if (b) b.onclick = async () => {
        b.disabled = true;
        try {
          const items = [].concat(...["video", "news", "photo", "event"].map(t => U.staticContent[t].map(d => ({ type: t, data: d }))));
          const res = await api("POST", "/api/admin/content/bootstrap", { items });
          toast(tx(`Imported ${res.imported} items.`, `${res.imported} உருப்படிகள் இறக்குமதி செய்யப்பட்டன.`));
          await loadPublicContent(); renderContentPanel();
        } catch (e) { b.disabled = false; q("#cvbImportMsg").textContent = e.message; }
      };
      return;
    }
    const live = r.items.filter(x => !x.deletedAt), trash = r.items.filter(x => x.deletedAt);
    const row = (it, trashRow) => `<li class="crow">${thumbOf(it) ? `<img src="${h(thumbOf(it))}" alt="" loading="lazy">` : `<span class="noimg" aria-hidden="true">${it.type === "news" ? "📰" : "🖼"}</span>`}<div><b>${h(titleOf(it))}</b>
      <small>${h((it.data.ch || it.data.src || it.data.cr || "") + (it.data.date ? " · " + it.data.date : ""))}${trashRow ? " · " + h(tx("deleted by ", "நீக்கியவர் ")) + h(it.deletedBy || "—") : ""}</small></div>
      ${isAdmin ? (trashRow ? `<button type="button" class="btn sm" data-restore="${it.id}">${h(tx("↩ Restore", "↩ மீட்டெடு"))}</button>`
        : `<button type="button" class="icon-del" data-del="${it.id}" aria-label="${h(tx("Delete", "நீக்கு") + ": " + titleOf(it))}">🗑 <span>${h(tx("Delete", "நீக்கு"))}</span></button>`) : ""}</li>`;
    p.innerHTML = ["video", "news", "photo", "event"].map(t => {
      const list = live.filter(x => x.type === t); if (!list.length) return "";
      return `<h3 class="xh">${h(tx(...TYPE_LABEL[t]))} <small>(${list.length})</small></h3><ul class="clist">${list.map(x => row(x, false)).join("")}</ul>`;
    }).join("") + (trash.length ? `<h3 class="xh">${h(tx("Trash", "குப்பைத் தொட்டி"))} <small>(${trash.length})</small></h3><ul class="clist trash">${trash.map(x => row(x, true)).join("")}</ul>` : "")
      + (isAdmin ? "" : `<p class="note">${h(tx("Only admins can delete or restore items.", "நிர்வாகிகள் மட்டுமே நீக்க/மீட்க முடியும்."))}</p>`);
    p.querySelectorAll("[data-del]").forEach(b => b.onclick = () => confirmDelete(r.items.find(x => x.id === +b.dataset.del)));
    p.querySelectorAll("[data-restore]").forEach(b => b.onclick = async () => {
      b.disabled = true;
      try { await api("POST", `/api/admin/content/${b.dataset.restore}/restore`); await loadPublicContent(); renderContentPanel(); }
      catch (e) { b.disabled = false; toast(e.message); }
    });
  }
  function confirmDelete(it) {
    let dlg = q("#cvbDelDlg");
    if (!dlg) { dlg = document.createElement("dialog"); dlg.id = "cvbDelDlg"; dlg.className = "cvb-dlg"; dlg.setAttribute("aria-labelledby", "cvbDelTitle"); document.body.appendChild(dlg); }
    const phrase = U.cfg.deletePhraseRequired;
    dlg.innerHTML = `<form method="dialog" class="card"><h3 id="cvbDelTitle">${h(tx("Delete this item?", "இதை நீக்கவா?"))}</h3>
      <p><b>${h(titleOf(it))}</b></p><p class="note">${h(tx("It will be removed from the public site and moved to the trash. You can restore it later. This action is recorded in the audit log.", "இது பொதுத் தளத்திலிருந்து அகற்றப்பட்டு குப்பைத் தொட்டிக்குச் செல்லும். பின்னர் மீட்டெடுக்கலாம். இது தணிக்கைப் பதிவில் பதிவாகும்."))}</p>
      ${phrase ? `<label>${h(tx("Type the confirmation phrase", "உறுதிப்படுத்தும் சொற்றொடரை எழுதுங்கள்"))}<input id="cvbPhrase" autocomplete="off"></label>` : ""}
      <p class="msg bad" id="cvbDelMsg" role="status"></p>
      <div class="btns"><button type="button" class="btn" id="cvbDelCancel">${h(tx("Cancel", "ரத்து"))}</button><button type="button" class="btn danger" id="cvbDelOk">🗑 ${h(tx("Delete", "நீக்கு"))}</button></div></form>`;
    dlg.showModal(); q("#cvbDelCancel").focus();
    q("#cvbDelCancel").onclick = () => dlg.close();
    q("#cvbDelOk").onclick = async () => {
      const ok = q("#cvbDelOk"); ok.disabled = true; q("#cvbDelMsg").textContent = "";
      try {
        await api("DELETE", "/api/admin/content/" + it.id, phrase ? { confirmPhrase: q("#cvbPhrase").value } : {});
        dlg.close(); toast(tx("Moved to trash.", "குப்பைத் தொட்டிக்கு நகர்த்தப்பட்டது."));
        await loadPublicContent(); renderContentPanel();       // UI changes only after the server confirms
      } catch (e) { ok.disabled = false; q("#cvbDelMsg").textContent = e.message; }
    };
  }

  const TOPICS = ["public_service", "development", "event", "health", "welfare", "party", "election", "allegation", "raid", "debate", "court", "other"];
  const SENSITIVE = new Set(["raid", "allegation", "court", "debate"]);
  let reviewStatus = "pending";
  async function renderReviewPanel() {
    const p = q("#pX_review"); p.innerHTML = `<p class="note">${h(tx("Loading…", "ஏற்றுகிறது…"))}</p>`;
    let r; try { r = await api("GET", "/api/admin/candidates?status=" + reviewStatus); } catch (e) { p.innerHTML = `<p class="bad">${h(e.message)}</p>`; return; }
    const tabs = ["pending", "approved", "rejected"].map(s => `<button type="button" class="btn sm${s === reviewStatus ? " fill" : ""}" data-rs="${s}">${h({ pending: tx("Pending", "நிலுவை"), approved: tx("Approved", "ஏற்கப்பட்டவை"), rejected: tx("Rejected", "நிராகரிக்கப்பட்டவை") }[s])}</button>`).join(" ");
    const card = c => {
      const topic = (c.corrections && c.corrections.topic) || c.topic || "other", sent = (c.corrections && c.corrections.sentiment) || c.sentiment || "neutral";
      const conf = v => v != null ? ` (${Math.round(v * 100)}%)` : "";
      return `<li class="rcard" data-id="${c.id}">
        <div class="rtop"><span class="chip">${c.type === "video" ? "▶ YouTube" : "📰 " + h(tx("News", "செய்தி"))}</span>${SENSITIVE.has(topic) ? `<span class="chip warn">⚠ ${h(tx("Sensitive topic", "உணர்திறன் தலைப்பு"))}</span>` : ""}</div>
        <a href="${h(c.source_url)}" target="_blank" rel="noopener noreferrer"><b>${h(c.title)}</b></a>
        <small>${h(c.publisher || "")}${c.published_at ? " · " + h(tx("published ", "வெளியீடு ") + c.published_at.slice(0, 10)) : ""} · ${h(tx("retrieved ", "எடுக்கப்பட்டது ") + c.retrieved_at.slice(0, 10))}</small>
        ${c.summary ? `<p class="rsum">${h(c.summary)}</p>` : ""}
        <div class="rlabels">
          <label>${h(tx("Topic", "தலைப்பு"))}${conf(c.topic_conf)} <select data-f="topic" ${reviewStatus !== "pending" ? "disabled" : ""}>${TOPICS.map(t => `<option ${t === topic ? "selected" : ""}>${t}</option>`).join("")}</select></label>
          <label>${h(tx("Sentiment", "உணர்வு"))}${conf(c.sentiment_conf)} <select data-f="sentiment" ${reviewStatus !== "pending" ? "disabled" : ""}>${["positive", "neutral", "negative"].map(t => `<option ${t === sent ? "selected" : ""}>${t}</option>`).join("")}</select></label>
          ${c.type === "news" && reviewStatus === "pending" ? `<label>${h(tx("Tamil title", "தமிழ்த் தலைப்பு"))} <input data-f="titleTa" value="${h((c.corrections && c.corrections.titleTa) || "")}" maxlength="200"></label>` : ""}
        </div>
        ${reviewStatus === "pending" ? `<div class="btns"><button type="button" class="btn sm fill" data-act="approve">✔ ${h(tx("Approve and publish", "ஏற்று வெளியிடு"))}</button><button type="button" class="btn sm" data-act="reject">✖ ${h(tx("Reject", "நிராகரி"))}</button></div>` : `<small>${h(tx("Reviewed by ", "மதிப்பாய்வு: ") + (c.reviewer || "—") + (c.reviewed_at ? " · " + c.reviewed_at.slice(0, 10) : ""))}</small>`}
        <p class="msg" role="status"></p></li>`;
    };
    p.innerHTML = `<div class="card note-card"><p>${h(tx("Items found by the content agent from YouTube and news feeds. Nothing appears on the public site until an admin or editor approves it. Topic and sentiment labels are automatic hints from keyword rules, not decisions – correct them if wrong.", "உள்ளடக்க முகவர் யூடியூப், செய்தி ஊட்டங்களிலிருந்து கண்டவை. நிர்வாகி/ஆசிரியர் ஏற்கும் வரை பொதுத் தளத்தில் தோன்றாது. தலைப்பு, உணர்வு லேபிள்கள் தானியங்கி குறிப்புகள் மட்டுமே; தவறானால் திருத்துங்கள்."))}</p>
      <p class="note">${h(tx("To fetch new items, run  npm run agent  on the server (needs a YouTube API key and/or permitted RSS feeds in server/.env).", "புதியவற்றைப் பெற சர்வரில்  npm run agent  இயக்கவும் (server/.env-ல் YouTube API key அல்லது அனுமதிக்கப்பட்ட RSS ஊட்டங்கள் தேவை)."))}</p>
      ${U.cfg.demoMode ? `<p class="demo-flag">${h(tx("DEMO: no keys are configured, so you can load a sample feed. The items are invented, labelled [DEMO SAMPLE], and go through the same steps: labels → review → approve or reject → public site.", "டெமோ: key அமைக்கப்படவில்லை; மாதிரி ஊட்டத்தை ஏற்றலாம். இவை கற்பனை உருப்படிகள் ([DEMO SAMPLE]); அதே படிகள்: லேபிள் → மதிப்பாய்வு → ஏற்பு/நிராகரிப்பு → பொதுத் தளம்."))}</p>
        <button class="btn sm fill" type="button" id="cvbDemoLoad">▶ ${h(tx("Load demo items (run sample agent)", "டெமோ உருப்படிகளை ஏற்று (மாதிரி முகவர்)"))}</button>` : ""}</div>
      <div class="btns">${tabs}</div>${r.items.length ? `<ul class="rlist">${r.items.map(card).join("")}</ul>` : `<p class="note">${h(tx("Nothing here.", "எதுவும் இல்லை."))}</p>`}`;
    p.querySelectorAll("[data-rs]").forEach(b => b.onclick = () => { reviewStatus = b.dataset.rs; renderReviewPanel(); });
    const dl = q("#cvbDemoLoad");
    if (dl) dl.onclick = async () => {
      dl.disabled = true;
      try { const r = await api("POST", "/api/admin/candidates/demo-load"); toast(tx(`${r.added} demo items added to the queue (${r.flagged.length} flagged as sensitive).`, `${r.added} டெமோ உருப்படிகள் சேர்க்கப்பட்டன (${r.flagged.length} உணர்திறன்).`)); reviewStatus = "pending"; renderReviewPanel(); }
      catch (e) { dl.disabled = false; toast(e.message); }
    };
    p.querySelectorAll(".rcard").forEach(li => {
      const id = li.dataset.id, msg = li.querySelector(".msg");
      li.querySelectorAll("[data-f]").forEach(el => el.addEventListener("change", async () => {
        try { await api("PATCH", "/api/admin/candidates/" + id, { [el.dataset.f]: el.value }); msg.textContent = tx("Saved.", "சேமிக்கப்பட்டது."); }
        catch (e) { msg.textContent = e.message; }
      }));
      li.querySelectorAll("[data-act]").forEach(b => b.onclick = async () => {
        b.disabled = true;
        try {
          if (b.dataset.act === "approve") { await api("POST", `/api/admin/candidates/${id}/approve`); await loadPublicContent(); }
          else await api("POST", `/api/admin/candidates/${id}/reject`, { note: "" });
          renderReviewPanel();
        } catch (e) { b.disabled = false; msg.textContent = e.message; }
      });
    });
  }

  async function renderCallbacksPanel() {
    const p = q("#pX_callbacks"); p.innerHTML = `<p class="note">${h(tx("Loading…", "ஏற்றுகிறது…"))}</p>`;
    let r; try { r = await api("GET", "/api/staff/callbacks"); } catch (e) { p.innerHTML = `<p class="bad">${h(e.message)}</p>`; return; }
    const ST = { new: tx("New", "புதியது"), called: tx("Called", "அழைக்கப்பட்டது"), no_answer: tx("No answer", "பதில் இல்லை"), closed: tx("Closed", "முடிந்தது") };
    p.innerHTML = r.items.length ? `<div class="tbl"><table><thead><tr><th>${h(tx("No.", "எண்"))}</th><th>${h(tx("Name", "பெயர்"))}</th><th>${h(tx("Mobile", "கைபேசி"))}</th><th>${h(tx("Best time", "நேரம்"))}</th><th>${h(tx("About", "பற்றி"))}</th><th>${h(tx("Requested", "கோரியது"))}</th><th>${h(tx("Status", "நிலை"))}</th></tr></thead><tbody>
      ${r.items.map(c => `<tr><td>${h(c.id)}</td><td>${h(c.name)}</td><td><a href="tel:${h(c.phone)}">${h(c.phone)}</a></td><td>${h(c.preferred)}</td><td>${h(c.topic || "")}</td><td>${h(fmt(c.created_at))}</td>
        <td><select data-cb="${h(c.id)}" aria-label="${h(tx("Status for ", "நிலை: ") + c.id)}">${Object.keys(ST).map(s => `<option value="${s}" ${s === c.status ? "selected" : ""}>${h(ST[s])}</option>`).join("")}</select></td></tr>`).join("")}</tbody></table></div>`
      : `<p class="note">${h(tx("No call-back requests yet.", "திரும்ப அழைக்கும் கோரிக்கைகள் இல்லை."))}</p>`;
    p.querySelectorAll("[data-cb]").forEach(s => s.onchange = async () => {
      try { await api("PATCH", "/api/staff/callbacks/" + s.dataset.cb, { status: s.value }); toast(tx("Saved.", "சேமிக்கப்பட்டது.")); } catch (e) { toast(e.message); }
    });
  }

  async function renderAuditPanel() {
    const p = q("#pX_audit"); p.innerHTML = `<p class="note">${h(tx("Loading…", "ஏற்றுகிறது…"))}</p>`;
    let r; try { r = await api("GET", "/api/admin/audit"); } catch (e) { p.innerHTML = `<p class="bad">${h(e.message)}</p>`; return; }
    p.innerHTML = `<div class="tbl"><table><thead><tr><th>${h(tx("When", "எப்போது"))}</th><th>${h(tx("Who", "யார்"))}</th><th>${h(tx("Action", "செயல்"))}</th><th>${h(tx("Item", "உருப்படி"))}</th><th>${h(tx("Details", "விவரம்"))}</th></tr></thead><tbody>
      ${r.items.map(a => `<tr><td>${h(new Date(a.at).toLocaleString(isTa() ? "ta-IN" : "en-IN"))}</td><td>${h(a.username || "—")}</td><td>${h(a.action)}</td><td>${h(a.entity + (a.entity_id ? " " + a.entity_id : ""))}</td><td><small>${h(a.detail || "")}</small></td></tr>`).join("")}</tbody></table></div>`;
  }

  // ---------------------------------------------------------------- 7. Published content from the server
  async function loadPublicContent() {
    if (!U.server) return;
    let r; try { r = await api("GET", "/api/content"); } catch (e) { return; }
    if (!r.items.length) return;                    // not imported yet: keep the built-in content
    const by = t => r.items.filter(x => x.type === t).map(x => Object.assign({}, x.data, { _cid: x.id }));
    VIDEOS.splice(0, VIDEOS.length, ...by("video")); NEWS.splice(0, NEWS.length, ...by("news"));
    PHOTOS.splice(0, PHOTOS.length, ...by("photo")); EVENTS.splice(0, EVENTS.length, ...by("event"));
    for (const f of [renderHome, renderNews, renderGallery]) { try { f(); } catch (e) { /* page not built yet */ } }
  }
  function editorialNotes() {
    ["news", "gallery"].forEach(pg => {
      const sec = q(`section.page[data-page="${pg}"]`); if (!sec) return;
      let n = sec.querySelector(".editorial-note");
      if (!n) { n = document.createElement("p"); n.className = "editorial-note wrap"; const ph = sec.querySelector(".phead"); (ph || sec.firstChild).after(n); }
      n.textContent = tx("Selected highlights chosen and approved by Dr. C. Vijayabaskar's office. This section is not complete or neutral news coverage; each item links to its original source.",
        "டாக்டர் சி. விஜயபாஸ்கர் அலுவலகம் தேர்ந்தெடுத்து ஒப்புதல் அளித்த முக்கியப் பதிவுகள். இது முழுமையான அல்லது நடுநிலையான செய்தித் தொகுப்பு அல்ல; ஒவ்வொன்றும் அதன் மூலத்துக்கு இணைக்கப்பட்டுள்ளது.");
    });
  }

  // ---------------------------------------------------------------- language refresh
  function relabel() {
    document.querySelectorAll(".backbtn[data-back]").forEach(b => { b.textContent = tx("← Back", "← பின்செல்"); b.setAttribute("aria-label", tx("Go back to the previous page", "முந்தைய பக்கத்துக்குச் செல்")); });
    const lb = q("#loginBack"); if (lb) lb.textContent = tx("← Back to Home", "← முகப்புக்குத் திரும்பு");
    const ab = q("#appBack"); if (ab) ab.textContent = tx("← Back to site", "← தளத்துக்குத் திரும்பு");
    renderHelpRow(); editorialNotes(); serverLoginLook();
    const bn = q("#brandText .brand-name"), bs = q("#brandText .brand-sub"), ng = q("#newGrv .lbl"), mb = q("#navMore .more-btn"), lg = q("#goAdmin");
    if (bn) bn.textContent = tx("Dr. C. Vijayabaskar", "டாக்டர் சி. விஜயபாஸ்கர்");
    if (bs) bs.textContent = tx("TVK · VIRALIMALAI", "தவெக · விராலிமலை");
    if (ng) ng.textContent = tx("New grievance", "புதிய புகார்");
    if (mb) mb.textContent = tx("More ▾", "மேலும் ▾");
    if (lg) { lg.setAttribute("aria-label", tx("Staff sign in", "பணியாளர் உள்நுழைவு")); lg.title = lg.getAttribute("aria-label"); }
    const lgb = q("#lang"); if (lgb) lgb.setAttribute("aria-label", tx("Switch language (English / Tamil)", "மொழியை மாற்று (ஆங்கிலம் / தமிழ்)"));
    if (window.CVB_HD) window.CVB_HD.relabel();
    if (q("#adminApp .tabs")) EXTRA.forEach(x => { const b = q("#aTabX_" + x.k); if (b) b.textContent = tx(x.en, x.ta); });
  }

  // ---------------------------------------------------------------- start
  async function detectServer() {
    if (!/^https?:$/.test(location.protocol)) return false;
    try {
      const ctrl = new AbortController(); const tm = setTimeout(() => ctrl.abort(), 3000);
      const r = await fetch("/api/health", { signal: ctrl.signal, credentials: "same-origin" }); clearTimeout(tm);
      return r.ok;
    } catch (e) { return false; }
  }
  async function start() {
    U.staticContent = { video: VIDEOS.slice(), news: NEWS.slice(), photo: PHOTOS.slice(), event: EVENTS.slice() };
    setupNav(); setupBack(); setupChatStrings(); setupChatFlow(); setupSuggest(); setupVoiceConsent(); setupHelpRow();
    setupFormAndStatus(); setupSaveSync(); setupLogin();
    relabel();
    const langBtn = q("#lang"); if (langBtn) langBtn.addEventListener("click", () => setTimeout(() => { relabel(); fitBar(); }, 50));
    fitBar();
    U.server = await detectServer();
    document.documentElement.classList.toggle("cvb-online", U.server);
    const useOfficialLogo = () => { const i = q("#tvkLogo"); if (i) { i.src = AS + "brand/tvk-logo.png"; i.alt = "TVK logo"; i.removeAttribute("title"); i.classList.add("official"); } };
    if (U.server) {
      try { U.cfg = await api("GET", "/api/config"); } catch (e) { U.cfg = {}; }
      if (U.cfg.tvkLogo) useOfficialLogo();
    } else {
      // Offline file: try the official logo, keep the placeholder if it is not there.
      const probe = new Image(); probe.onload = useOfficialLogo; probe.src = AS + "brand/tvk-logo.png";
    }
    if (U.server) {
      try { const me = await api("GET", "/api/auth/me"); if (me.user) { U.user = me.user; U.csrf = me.csrf; } } catch (e) {}
      await loadPublicContent();
    }
    arrangeNav(); relabel(); fitBar();
    document.dispatchEvent(new CustomEvent("cvb:ready"));
  }
  window.CVB_UPGRADE = { get state() { return { server: U.server, user: U.user && U.user.role, config: U.cfg }; } };
  // Shared helpers for the helpdesk/alerts module (helpdesk.js).
  window.CVB = { api, tx, h, U, toast, isTa, afterLogin: () => afterLogin(), ensureAdminTabs: () => ensureAdminTabs(), openExtraTab: k => openExtraTab(k), loadServerComplaints: () => loadServerComplaints() };
  start();
})();
