/* TVK Helpdesk + simulated alerts – ZERO-COST DEMO module.
   - Citizen sign-up / sign-in with a DEMO OTP (shown on screen; no SMS is sent).
   - Internet voice calls between a citizen demo account and a helpdesk agent demo account:
     browser-to-browser WebRTC audio; the local Node server only connects the two browsers. No phone network.
   - AI voice assistant demo: the Vetri Kural assistant with the browser's free speech recognition/synthesis.
   - Announcements and SIMULATED cyclone / flood / heatwave alerts with area targeting, live delivery and history.
   Needs the portal server (server/). Opened as a plain file, the page explains how to start it. */
(function () {
  "use strict";
  const q = s => document.querySelector(s);
  let C = null;                                   // shared helpers from upgrade.js (set on cvb:ready)
  const tx = (en, ta) => (C ? C.tx(en, ta) : en);
  const h = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const S = { es: null, call: null, unread: 0, alerts: [], agentAvail: false, ringing: null, areas: [] };
  const DEMO = () => tx("DEMO – SIMULATED", "டெமோ – மாதிரி");
  const TYPE_IC = { cyclone: "🌀", flood: "🌊", heatwave: "🔥", general: "⚠️" };
  const TYPE_LBL = { cyclone: ["Cyclone", "புயல்"], flood: ["Flood", "வெள்ளம்"], heatwave: ["Heatwave", "வெப்ப அலை"], general: ["General alert", "பொது எச்சரிக்கை"] };
  const SEV_LBL = { info: ["Info", "தகவல்"], watch: ["Watch", "கண்காணிப்பு"], warning: ["Warning", "எச்சரிக்கை"], severe: ["Severe", "கடுமையான"] };
  const role = () => (C && C.U.user ? C.U.user.role : null);

  // ------------------------------------------------------------ pages + nav
  function addPage(key, labelEn, labelTa) {
    if (!PAGES.includes(key)) PAGES.push(key);
    const nav = q(".mainnav");
    if (nav && !nav.querySelector(`[data-go="${key}"]`)) {
      const a = document.createElement("a"); a.href = "#" + key; a.dataset.go = key; a.className = "hd-nav";
      a.dataset.en = labelEn; a.dataset.ta = labelTa; nav.appendChild(a);
    }
    let sec = q(`section.page[data-page="${key}"]`);
    if (!sec) {
      sec = document.createElement("section"); sec.className = "page"; sec.dataset.page = key; sec.hidden = true;
      sec.innerHTML = `<div class="backrow wrap"><button type="button" class="backbtn" data-back="1"></button></div><div class="wrap pbody hd-body"></div>`;
      const pages = document.querySelectorAll("section.page"); pages[pages.length - 1].after(sec);
    }
    return sec;
  }
  function relabelNav() {
    document.querySelectorAll(".mainnav a.hd-nav").forEach(a => {
      a.textContent = C && C.isTa() ? a.dataset.ta : a.dataset.en;
      if (a.dataset.go === "alerts" && S.unread) a.insertAdjacentHTML("beforeend", ` <span class="hd-badge" aria-label="${S.unread} unread">${S.unread}</span>`);
    });
    if (window.CVB_fitBar) window.CVB_fitBar();
  }

  // ------------------------------------------------------------ live events (one stream per signed-in tab)
  function connectEvents() {
    disconnectEvents();
    if (!C || !C.U.server || !C.U.user) return;
    const es = new EventSource("/api/events"); S.es = es;
    es.addEventListener("alert", e => onAlert(JSON.parse(e.data)));
    es.addEventListener("call-incoming", e => onIncoming(JSON.parse(e.data)));
    es.addEventListener("call-accepted", e => onAccepted(JSON.parse(e.data)));
    es.addEventListener("call-ended", e => onEnded(JSON.parse(e.data)));
    es.addEventListener("rtc", e => onRtc(JSON.parse(e.data)));
    es.onerror = () => { /* the browser reconnects automatically */ };
  }
  function disconnectEvents() { if (S.es) { S.es.close(); S.es = null; } }

  // ------------------------------------------------------------ helpdesk page
  function renderHelpdesk() {
    const body = q('section.page[data-page="helpdesk"] .hd-body'); if (!body) return;
    const r = role();
    const head = `<div class="hd-hero"><div><span class="hd-demo">${h(tx("ZERO-COST DEMO", "செலவில்லா டெமோ"))}</span>
      <h1>${h(tx("TVK Helpdesk", "தவெக உதவி மையம்"))}</h1>
      <p>${h(tx("Call the helpdesk over the internet from this website, or talk to the voice assistant. Demo accounts only – no phone network, no SMS, no charges.", "இந்தத் தளத்திலிருந்தே இணையம் வழியாக உதவி மையத்தை அழையுங்கள், அல்லது குரல் உதவியாளரிடம் பேசுங்கள். டெமோ கணக்குகள் மட்டும் – தொலைபேசி நெட்வொர்க் இல்லை, SMS இல்லை, கட்டணம் இல்லை."))}</p></div></div>`;
    if (!C || !C.U.server) {
      body.innerHTML = head + `<div class="card"><p class="bad">${h(tx("The helpdesk demo needs the local portal server. Start it with  npm start  in the server folder, then open http://localhost:8090", "உதவி மைய டெமோவுக்கு உள்ளூர் சர்வர் தேவை. server கோப்புறையில்  npm start  இயக்கி http://localhost:8090 திறக்கவும்."))}</p></div>` + aiCard();
      bindAi(body); return;
    }
    if (r === "agent") { body.innerHTML = head + agentConsole(); bindAgent(body); return; }
    if (r === "citizen") { body.innerHTML = head + callScreen() + aiCard(); bindCall(body); bindAi(body); return; }
    body.innerHTML = head + `<div class="hd-grid">${authCard()}${aiCard()}</div>`
      + (r ? `<p class="note">${h(tx("You are signed in as staff. Helpdesk calls are made from citizen demo accounts; agents answer them here.", "நீங்கள் பணியாளராக உள்நுழைந்துள்ளீர்கள். குடிமக்கள் டெமோ கணக்கிலிருந்து அழைப்புகள்; முகவர்கள் இங்கே பதில் அளிப்பார்கள்."))}</p>` : "");
    bindAuth(body); bindAi(body);
  }

  // ---- demo OTP sign-up / sign-in
  function authCard() {
    const areas = (C.U.cfg.areas || []).map(a => `<option>${h(a)}</option>`).join("");
    return `<div class="card hd-auth"><div class="hd-tabs" role="tablist">
        <button type="button" role="tab" aria-selected="true" data-at="register">${h(tx("Register", "பதிவு"))}</button>
        <button type="button" role="tab" aria-selected="false" data-at="login">${h(tx("Sign in", "உள்நுழை"))}</button></div>
      <form class="hd-form" id="hdAuth" novalidate data-mode="register">
        <label class="reg">${h(tx("Name", "பெயர்"))}<input name="name" autocomplete="name" maxlength="60"></label>
        <label>${h(tx("Mobile number", "கைபேசி எண்"))}<input name="phone" inputmode="numeric" maxlength="10" autocomplete="tel"></label>
        <label class="reg">${h(tx("Your area (sample list)", "உங்கள் பகுதி (மாதிரி)"))}<select name="area"><option value="">${h(tx("Choose…", "தேர்ந்தெடு…"))}</option>${areas}</select></label>
        <label class="ck reg"><input type="checkbox" name="consent"> ${h(tx("I agree that the office may store my name, number and area for this demo.", "இந்த டெமோவுக்காக என் பெயர், எண், பகுதியைச் சேமிக்க ஒப்புதல் அளிக்கிறேன்."))}</label>
        <button class="btn fill" type="submit" data-step="otp">${h(tx("Send demo OTP", "டெமோ OTP அனுப்பு"))}</button>
        <div class="hd-otp" hidden><div class="hd-sms" role="status"></div>
          <label>${h(tx("Enter the 6-digit code", "6 இலக்கக் குறியீட்டை உள்ளிடவும்"))}<input name="code" inputmode="numeric" maxlength="6" autocomplete="one-time-code"></label>
          <button class="btn fill" type="button" data-step="verify">${h(tx("Verify and continue", "சரிபார்த்துத் தொடர்"))}</button></div>
        <p class="msg bad" role="status"></p></form></div>`;
  }
  function bindAuth(body) {
    const f = body.querySelector("#hdAuth"); if (!f) return;
    const msg = f.querySelector(".msg");
    body.querySelectorAll("[data-at]").forEach(b => b.onclick = () => {
      body.querySelectorAll("[data-at]").forEach(x => x.setAttribute("aria-selected", x === b ? "true" : "false"));
      f.dataset.mode = b.dataset.at; f.querySelectorAll(".reg").forEach(el => { el.hidden = b.dataset.at === "login"; });
      f.querySelector(".hd-otp").hidden = true; msg.textContent = "";
    });
    f.addEventListener("submit", async e => {
      e.preventDefault(); msg.textContent = "";
      const mode = f.dataset.mode, phone = f.phone.value.trim();
      if (mode === "register") {
        if (!f.name.value.trim()) { msg.textContent = tx("Please enter your name.", "பெயரை உள்ளிடவும்."); return f.name.focus(); }
        if (!f.area.value) { msg.textContent = tx("Please choose your area.", "பகுதியைத் தேர்ந்தெடுக்கவும்."); return f.area.focus(); }
        if (!f.consent.checked) { msg.textContent = tx("Please tick the consent box.", "ஒப்புதல் பெட்டியைத் தேர்ந்தெடுக்கவும்."); return; }
      }
      try {
        const r = await C.api("POST", "/api/citizen/otp", { phone, purpose: mode });
        const box = f.querySelector(".hd-otp"); box.hidden = false;
        box.querySelector(".hd-sms").innerHTML = `<b>📩 ${h(tx("Demo SMS (not sent)", "டெமோ SMS (அனுப்பப்படவில்லை)"))}</b><br>${h(tx("Your Vetri Kural OTP is", "உங்கள் வெற்றி குரல் OTP"))} <span class="hd-code">${h(r.demoCode)}</span><br><small>${h(tx("Demo mode: no real SMS is sent. Valid for 5 minutes.", "டெமோ: உண்மையான SMS இல்லை. 5 நிமிடம் செல்லும்."))}</small>`;
        f.code.focus();
      } catch (err) { msg.textContent = err.message; }
    });
    f.querySelector('[data-step="verify"]').onclick = async () => {
      msg.textContent = "";
      const mode = f.dataset.mode, body2 = { phone: f.phone.value.trim(), code: f.code.value.trim() };
      if (mode === "register") Object.assign(body2, { name: f.name.value.trim(), area: f.area.value, consent: f.consent.checked, lang: C.isTa() ? "ta" : "en" });
      try {
        const r = await C.api("POST", mode === "register" ? "/api/citizen/register" : "/api/citizen/login", body2);
        C.U.user = r.user; C.U.csrf = r.csrf;
        C.toast(tx(`Welcome, ${r.user.name}!`, `வணக்கம், ${r.user.name}!`));
        onSignedIn();
      } catch (err) { msg.textContent = err.message; }
    };
  }

  // ---- citizen call screen
  function callScreen() {
    const u = C.U.user;
    return `<div class="card hd-call" id="hdCall">
      <div class="hd-who">${h(tx("Signed in as", "உள்நுழைவு:"))} <b>${h(u.name)}</b> · ${h(u.area || "")} · ${h(u.phone || "")}
        <button type="button" class="btn sm" id="hdOut">${h(tx("Sign out", "வெளியேறு"))}</button></div>
      <div class="hd-dial"><button type="button" class="hd-bigbtn" id="hdDial" aria-describedby="hdState">📞<span>${h(tx("Call TVK Helpdesk", "உதவி மையத்தை அழை"))}</span></button>
        <p class="hd-agents-line" id="hdAgents" aria-live="polite"></p>
        <p class="hd-state" id="hdState" role="status">${h(tx("Internet call to a helpdesk agent (demo).", "உதவி மைய முகவருக்கு இணைய அழைப்பு (டெமோ)."))}</p>
        <div class="hd-incall" hidden><span class="hd-timer" id="hdTimer">00:00</span>
          <button type="button" class="btn" id="hdMute" aria-pressed="false">🔇 ${h(tx("Mute", "ஒலியடக்கு"))}</button>
          <button type="button" class="btn danger" id="hdHang">⏹ ${h(tx("Hang up", "துண்டி"))}</button></div></div>
      <p class="note">${h(tx("Your voice goes directly between the two browsers (WebRTC). The portal server only connects the call and records who called, when, and how long – no audio is recorded.", "உங்கள் குரல் இரு உலாவிகளுக்கும் இடையே நேரடியாகச் செல்கிறது (WebRTC). சர்வர் அழைப்பை இணைத்து, யார், எப்போது, எவ்வளவு நேரம் என்பதை மட்டும் பதிவு செய்கிறது – குரல் பதிவு இல்லை."))}</p>
      <div class="hd-howto" id="hdHowto" hidden></div>
      <p class="note"><a href="#alerts" data-go="alerts">🔔 ${h(tx("My alerts", "என் எச்சரிக்கைகள்"))}</a></p></div>`;
  }
  function bindCall(body) {
    body.querySelector("#hdOut").onclick = signOut;
    body.querySelector("#hdDial").onclick = startCall;
    body.querySelector("#hdHang").onclick = () => hangUp(true);
    body.querySelector("#hdMute").onclick = e => toggleMute(e.currentTarget);
    if (S.call) showInCall(S.call.state === "connected");
    pollAgents();
  }
  // Live "agents available" line, refreshed every 5 s while the citizen call screen is open.
  let agentPoll = null;
  async function pollAgents() {
    clearTimeout(agentPoll);
    const line = q("#hdAgents"); if (!line || role() !== "citizen" || page !== "helpdesk") return;
    try {
      const r = await C.api("GET", "/api/agents/available");
      line.className = "hd-agents-line " + (r.free ? "ok" : "none");
      line.textContent = r.free ? tx(`🟢 ${r.free} helpdesk agent${r.free > 1 ? "s" : ""} available now`, `🟢 இப்போது ${r.free} முகவர் தயார்`)
        : r.onCall ? tx("🟠 All agents are on other calls", "🟠 அனைத்து முகவர்களும் அழைப்பில் உள்ளனர்")
        : tx("⚪ No helpdesk agent is online right now", "⚪ இப்போது எந்த முகவரும் ஆன்லைனில் இல்லை");
      showHowto(!r.free && !S.call);
    } catch (e) { line.textContent = ""; }
    agentPoll = setTimeout(pollAgents, 5000);
  }
  // Explains how to run both sides of the demo on one computer.
  function showHowto(show) {
    const box = q("#hdHowto"); if (!box) return;
    box.hidden = !show; if (!show) return;
    const url = location.origin + location.pathname + "#helpdesk";
    box.innerHTML = `<b>${h(tx("To see a call connect in the demo, someone must answer as a helpdesk agent:", "டெமோவில் அழைப்பு இணைவதைக் காண, ஒருவர் உதவி மைய முகவராகப் பதில் அளிக்க வேண்டும்:"))}</b>
      <ol><li>${h(tx("Open a second window: Ctrl + Shift + N (Chrome) or Ctrl + Shift + P (Edge), or use another phone / laptop on the same Wi-Fi.", "இரண்டாவது சாளரத்தைத் திறக்கவும்: Ctrl + Shift + N (Chrome) அல்லது Ctrl + Shift + P (Edge), அல்லது அதே Wi-Fi-ல் உள்ள மற்றொரு சாதனம்."))}</li>
      <li>${h(tx("Go to", "இந்த முகவரிக்குச் செல்லவும்:"))} <code>${h(url)}</code></li>
      <li>${h(tx("Tap the 👤 account button and sign in as", "👤 பொத்தானைத் தொட்டு உள்நுழையவும்:"))} <code>agent-priya</code> / <code>Demo@Agent2026</code></li>
      <li>${h(tx("Tap “Away – tap to go available”. This line turns green.", "“இல்லை – தயார் நிலைக்குத் தொடவும்” என்பதைத் தொடவும். இந்த வரி பச்சையாக மாறும்."))}</li>
      <li>${h(tx("Come back here and press Call TVK Helpdesk. The agent window rings – press Accept.", "இங்கே திரும்பி “உதவி மையத்தை அழை” அழுத்தவும். முகவர் சாளரம் ஒலிக்கும் – ஏற்க அழுத்தவும்."))}</li></ol>
      <p class="note">${h(tx("Both windows can be on this computer. Allow the microphone when the browser asks.", "இரண்டு சாளரங்களும் இதே கணினியில் இருக்கலாம். உலாவி கேட்கும்போது மைக்ரோஃபோனை அனுமதிக்கவும்."))}</p>`;
  }
  const setState = t => { const el = q("#hdState") || q("#hdAgentState"); if (el) el.textContent = t; };

  // ---- AI voice assistant (free browser speech + the existing rule-based assistant)
  function aiCard() {
    return `<div class="card hd-ai"><h3>🤖 ${h(tx("Voice assistant (demo)", "குரல் உதவியாளர் (டெமோ)"))}</h3>
      <p>${h(tx("Talk to Vetri Kural in Tamil or English to register a complaint. It uses your browser's free speech recognition and voices; the conversation logic is rule-based (no paid AI service).", "புகாரைப் பதிவு செய்ய வெற்றி குரலிடம் தமிழிலோ ஆங்கிலத்திலோ பேசுங்கள். உலாவியின் இலவசப் பேச்சு அறிதலும் குரலும் பயன்படுகின்றன; உரையாடல் விதிமுறை அடிப்படையிலானது (கட்டண AI இல்லை)."))}</p>
      <div class="btns"><button type="button" class="btn fill" data-ai="voice">🎤 ${h(tx("Talk to the assistant", "உதவியாளரிடம் பேசு"))}</button>
      <button type="button" class="btn" data-ai="text">⌨️ ${h(tx("Type instead", "எழுது"))}</button></div>
      <p class="note">${h(tx("Works best in Chrome or Edge. Speech recognition needs internet (the browser's own service); voices come from your device.", "Chrome / Edge-ல் சிறப்பாக இயங்கும். பேச்சு அறிதலுக்கு இணையம் தேவை (உலாவியின் சேவை); குரல்கள் உங்கள் சாதனத்திலிருந்து."))}</p></div>`;
  }
  function bindAi(body) {
    body.querySelectorAll("[data-ai]").forEach(b => b.onclick = () => {
      const el = document.querySelector(`[data-chat="${b.dataset.ai}"]`);
      if (el) el.click(); else openChat(b.dataset.ai);
    });
  }

  // ---- agent console
  function agentConsole() {
    const u = C.U.user;
    return `<div class="card hd-agent"><div class="hd-who">${h(tx("Helpdesk agent", "உதவி மைய முகவர்"))}: <b>${h(u.name)}</b>
        <button type="button" class="btn sm" id="hdOut">${h(tx("Sign out", "வெளியேறு"))}</button></div>
      <div class="hd-avail"><button type="button" class="hd-toggle" id="hdAvail" aria-pressed="${S.agentAvail}">${S.agentAvail ? "🟢 " + h(tx("Available for calls", "அழைப்புக்குத் தயார்")) : "⚪ " + h(tx("Away – tap to go available", "இல்லை – தயார் நிலைக்குத் தொடவும்"))}</button></div>
      <p class="hd-state" id="hdAgentState" role="status">${h(S.agentAvail ? tx("Waiting for calls…", "அழைப்புக்காகக் காத்திருக்கிறது…") : tx("You will not receive calls while away.", "இல்லாத நிலையில் அழைப்புகள் வராது."))}</p>
      <div class="hd-incall" hidden><span class="hd-timer" id="hdTimer">00:00</span> <span id="hdCaller"></span>
        <button type="button" class="btn" id="hdMute" aria-pressed="false">🔇 ${h(tx("Mute", "ஒலியடக்கு"))}</button>
        <button type="button" class="btn danger" id="hdHang">⏹ ${h(tx("Hang up", "துண்டி"))}</button></div>
      <details class="hd-file" id="hdFile"><summary>📝 ${h(tx("File a complaint for this caller", "அழைப்பவருக்காகப் புகார் பதிவு"))}</summary>
        <form id="hdFileForm" class="hd-form" novalidate>
          <label>${h(tx("Category", "வகை"))}<select name="cat">${Object.keys(CAT).filter(k => k !== "general").map(k => `<option value="${k}">${h(L(CAT[k]))}</option>`).join("")}</select></label>
          <label>${h(tx("What did the caller report?", "அழைப்பவர் என்ன சொன்னார்?"))}<textarea name="desc" rows="3" maxlength="1000"></textarea></label>
          <label>${h(tx("Area / street / landmark", "பகுதி / தெரு / அடையாளம்"))}<input name="area" maxlength="120"></label>
          <button class="btn fill" type="submit">${h(tx("Create complaint", "புகார் உருவாக்கு"))}</button><p class="msg" role="status"></p></form></details>
      <h3 class="xh">${h(tx("My recent calls", "என் சமீபத்திய அழைப்புகள்"))}</h3><div id="hdMyCalls"><p class="note">…</p></div></div>
      <dialog id="hdRing" class="cvb-dlg" aria-labelledby="hdRingT"><div class="card"><h3 id="hdRingT">📞 ${h(tx("Incoming helpdesk call", "உள்வரும் அழைப்பு"))}</h3>
        <p id="hdRingWho"></p><div class="btns"><button type="button" class="btn fill" id="hdAccept">✅ ${h(tx("Accept", "ஏற்க"))}</button><button type="button" class="btn danger" id="hdDecline">✖ ${h(tx("Decline", "நிராகரி"))}</button></div></div></dialog>`;
  }
  function bindAgent(body) {
    body.querySelector("#hdOut").onclick = signOut;
    body.querySelector("#hdAvail").onclick = async () => {
      try { const r = await C.api("POST", "/api/agents/me/status", { available: !S.agentAvail }); S.agentAvail = r.available; renderHelpdesk(); }
      catch (e) { C.toast(e.message); }
    };
    body.querySelector("#hdHang").onclick = () => hangUp(true);
    body.querySelector("#hdMute").onclick = e => toggleMute(e.currentTarget);
    body.querySelector("#hdAccept").onclick = acceptCall;
    body.querySelector("#hdDecline").onclick = declineCall;
    body.querySelector("#hdFileForm").addEventListener("submit", async e => {
      e.preventDefault(); const f = e.target, m = f.querySelector(".msg");
      try {
        const kind = CAT[f.cat.value] && ["road", "pole", "light", "water", "drain", "garbage", "other"].includes(f.cat.value) ? "local" : "self";
        const r = await C.api("POST", "/api/complaints", { kind, cat: f.cat.value, desc: f.desc.value, area: f.area.value, name: S.call && S.call.peerName ? S.call.peerName.replace(/\s*\(demo\)/, "") : "", via: "phone", lang: C.isTa() ? "ta" : "en" });
        m.textContent = tx(`Complaint ${r.id} created. Tell the caller this reference number.`, `புகார் ${r.id} உருவாக்கப்பட்டது. இந்த எண்ணை அழைப்பவரிடம் சொல்லுங்கள்.`); f.desc.value = "";
      } catch (err) { m.textContent = err.message; }
    });
    if (S.call) showInCall(S.call.state === "connected");
    loadMyCalls();
  }
  async function loadMyCalls() {
    const el = q("#hdMyCalls"); if (!el) return;
    try { const r = await C.api("GET", "/api/calls"); el.innerHTML = callTable(r.items, false); } catch (e) { el.innerHTML = `<p class="bad">${h(e.message)}</p>`; }
  }
  const dur = c => c.answered_at && c.ended_at ? Math.max(0, Math.round((new Date(c.ended_at) - new Date(c.answered_at)) / 1000)) + "s" : "—";
  function callTable(items, showAgent) {
    if (!items.length) return `<p class="note">${h(tx("No calls yet.", "அழைப்புகள் இல்லை."))}</p>`;
    return `<div class="tbl"><table><thead><tr><th>${h(tx("When", "எப்போது"))}</th><th>${h(tx("Caller", "அழைப்பவர்"))}</th><th>${h(tx("Area", "பகுதி"))}</th>${showAgent ? `<th>${h(tx("Agent", "முகவர்"))}</th>` : ""}<th>${h(tx("Status", "நிலை"))}</th><th>${h(tx("Talk time", "பேச்சு நேரம்"))}</th></tr></thead><tbody>
      ${items.map(c => `<tr><td>${h(new Date(c.created_at).toLocaleString(C.isTa() ? "ta-IN" : "en-IN"))}</td><td>${h(c.citizen)}</td><td>${h(c.area || "")}</td>${showAgent ? `<td>${h(c.agent || "—")}</td>` : ""}<td>${h(c.status)}${c.ended_reason && c.ended_reason !== c.status ? " · " + h(c.ended_reason) : ""}</td><td>${dur(c)}</td></tr>`).join("")}</tbody></table></div>`;
  }

  // ------------------------------------------------------------ WebRTC call engine
  const micOk = () => window.isSecureContext && navigator.mediaDevices && navigator.mediaDevices.getUserMedia;
  async function getMic() {
    if (!micOk()) throw new Error(tx("The microphone only works on https or localhost. On other devices run  npm run cert  and open the https address.", "மைக்ரோஃபோன் https அல்லது localhost-ல் மட்டும் இயங்கும். பிற சாதனங்களில்  npm run cert  இயக்கி https முகவரியைத் திறக்கவும்."));
    return navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true }, video: false });
  }
  function newPeer(callId) {
    // Local demo: no STUN/TURN servers. Devices on the same PC or Wi-Fi connect directly.
    const pc = new RTCPeerConnection({ iceServers: [] });
    const audio = q("#hdRemote") || Object.assign(document.body.appendChild(document.createElement("audio")), { id: "hdRemote", autoplay: true });
    pc.ontrack = e => { audio.srcObject = e.streams[0]; };
    pc.onicecandidate = e => { if (e.candidate) signal(callId, "ice", e.candidate.toJSON()); };
    pc.onconnectionstatechange = () => {
      if (!S.call) return;
      S.call.state = pc.connectionState;
      if (pc.connectionState === "connected") { setState(tx("Connected – you can talk now.", "இணைக்கப்பட்டது – இப்போது பேசலாம்.")); showInCall(true); startTimer(); }
      if (["failed", "disconnected"].includes(pc.connectionState)) setState(tx("Connection problem…", "இணைப்புச் சிக்கல்…"));
    };
    return pc;
  }
  const signal = (callId, kind, data) => C.api("POST", `/api/calls/${callId}/signal`, { kind, data }).catch(() => {});

  async function startCall() {
    if (S.call) return;
    try {
      const stream = await getMic();
      setState(tx("Calling the helpdesk…", "உதவி மையத்தை அழைக்கிறது…")); ringtone(true, "out");
      const r = await C.api("POST", "/api/calls", {});
      if (r.status === "no_agent") {
        stream.getTracks().forEach(t => t.stop()); ringtone(false);
        setState(tx("No helpdesk agent answered – nobody is signed in as an agent right now. See the steps below, or try the voice assistant.", "எந்த முகவரும் பதிலளிக்கவில்லை – இப்போது முகவராக யாரும் உள்நுழையவில்லை. கீழே உள்ள படிகளைப் பாருங்கள், அல்லது குரல் உதவியாளரை முயலுங்கள்."));
        showHowto(true); pollAgents();
        return;
      }
      S.call = { id: r.callId, role: "caller", stream, pc: null, pending: [], state: "ringing", peerName: r.agentName };
      showHowto(false);
      setState(tx(`Ringing ${r.agentName}…`, `${r.agentName} அழைக்கப்படுகிறார்…`)); showInCall(false);
    } catch (e) { ringtone(false); setState(e.message); }
  }
  async function onAccepted(d) {
    if (!S.call || S.call.id !== d.callId) return;
    ringtone(false); setState(tx(`${d.agentName} answered. Connecting…`, `${d.agentName} பதிலளித்தார். இணைக்கிறது…`));
    const pc = newPeer(d.callId); S.call.pc = pc;
    S.call.stream.getTracks().forEach(t => pc.addTrack(t, S.call.stream));
    const offer = await pc.createOffer(); await pc.setLocalDescription(offer);
    signal(d.callId, "offer", pc.localDescription.toJSON());
  }
  function onIncoming(d) {
    if (role() !== "agent") return;
    if (S.call) { C.api("POST", `/api/calls/${d.callId}/decline`).catch(() => {}); return; }
    S.ringing = d;
    const dlg = q("#hdRing"); if (!dlg) { go("helpdesk"); setTimeout(() => onIncoming(d), 300); return; }
    q("#hdRingWho").textContent = `${d.caller.name}${d.caller.area ? " · " + d.caller.area : ""}`;
    if (!dlg.open) dlg.showModal(); ringtone(true, "in");
    notifyOs(tx("Incoming helpdesk call", "உள்வரும் அழைப்பு"), d.caller.name);
  }
  async function acceptCall() {
    const d = S.ringing; if (!d) return; q("#hdRing").close(); ringtone(false); S.ringing = null;
    try {
      const stream = await getMic();
      await C.api("POST", `/api/calls/${d.callId}/accept`);
      S.call = { id: d.callId, role: "agent", stream, pc: newPeer(d.callId), pending: [], state: "connecting", peerName: d.caller.name };
      stream.getTracks().forEach(t => S.call.pc.addTrack(t, stream));
      q("#hdCaller").textContent = "· " + d.caller.name + (d.caller.area ? " (" + d.caller.area + ")" : "");
      setState(tx("Connecting…", "இணைக்கிறது…")); showInCall(false);
      const f = q("#hdFile"); if (f) { f.open = true; f.querySelector("[name=area]").value = d.caller.area || ""; }
    } catch (e) { setState(e.message); C.api("POST", `/api/calls/${d.callId}/decline`).catch(() => {}); }
  }
  function declineCall() { const d = S.ringing; if (!d) return; q("#hdRing").close(); ringtone(false); S.ringing = null; C.api("POST", `/api/calls/${d.callId}/decline`).catch(() => {}); }
  async function onRtc(d) {
    const call = S.call; if (!call || call.id !== d.callId) return;
    const pc = call.pc; if (!pc) return;
    if (d.kind === "offer") {
      await pc.setRemoteDescription(d.data); for (const c of call.pending.splice(0)) await pc.addIceCandidate(c).catch(() => {});
      const ans = await pc.createAnswer(); await pc.setLocalDescription(ans); signal(call.id, "answer", pc.localDescription.toJSON());
    } else if (d.kind === "answer") {
      await pc.setRemoteDescription(d.data); for (const c of call.pending.splice(0)) await pc.addIceCandidate(c).catch(() => {});
    } else if (d.kind === "ice") {
      if (pc.remoteDescription) await pc.addIceCandidate(d.data).catch(() => {}); else call.pending.push(d.data);
    }
  }
  function onEnded(d) {
    if (S.ringing && S.ringing.callId === d.callId) { const dlg = q("#hdRing"); if (dlg && dlg.open) dlg.close(); ringtone(false); S.ringing = null; }
    if (S.call && S.call.id === d.callId) {
      const why = { declined: tx("The agent could not take the call.", "முகவரால் அழைப்பை ஏற்க முடியவில்லை."), no_answer: tx("No answer. Please try again or use the voice assistant.", "பதில் இல்லை. மீண்டும் முயலுங்கள் அல்லது குரல் உதவியாளரைப் பயன்படுத்துங்கள்."),
        hangup: tx("Call ended by the other side.", "மறுமுனையில் அழைப்பு முடிக்கப்பட்டது."), disconnected: tx("The other side disconnected.", "மறுமுனை துண்டிக்கப்பட்டது.") }[d.reason] || tx("Call ended.", "அழைப்பு முடிந்தது.");
      cleanupCall(); setState(why);
    }
  }
  function hangUp(notify) { if (!S.call) return; const id = S.call.id; if (notify) C.api("POST", `/api/calls/${id}/end`).catch(() => {}); cleanupCall(); setState(tx("Call ended.", "அழைப்பு முடிந்தது.")); }
  function cleanupCall() {
    ringtone(false); stopTimer();
    if (S.call) { try { S.call.pc && S.call.pc.close(); } catch (e) {} if (S.call.stream) S.call.stream.getTracks().forEach(t => t.stop()); }
    S.call = null; const a = q("#hdRemote"); if (a) a.srcObject = null;
    document.querySelectorAll(".hd-incall").forEach(el => { el.hidden = true; }); const dial = q("#hdDial"); if (dial) dial.disabled = false;
    if (role() === "agent") loadMyCalls();
    if (role() === "citizen") pollAgents();
  }
  function showInCall(connected) {
    document.querySelectorAll(".hd-incall").forEach(el => { el.hidden = false; });
    const dial = q("#hdDial"); if (dial) dial.disabled = true;
    if (!connected) { const t = q("#hdTimer"); if (t) t.textContent = "00:00"; }
  }
  function toggleMute(btn) {
    if (!S.call || !S.call.stream) return;
    const tr = S.call.stream.getAudioTracks()[0]; tr.enabled = !tr.enabled;
    btn.setAttribute("aria-pressed", tr.enabled ? "false" : "true");
    btn.textContent = tr.enabled ? "🔇 " + tx("Mute", "ஒலியடக்கு") : "🔊 " + tx("Unmute", "ஒலி இயக்கு");
  }
  let timer = null, t0 = 0;
  function startTimer() { stopTimer(); t0 = Date.now(); timer = setInterval(() => { const s = Math.floor((Date.now() - t0) / 1000), el = q("#hdTimer"); if (el) el.textContent = String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0"); }, 1000); }
  function stopTimer() { clearInterval(timer); timer = null; }
  // Ring tones generated in the browser (no audio files, no service).
  let ringCtx = null, ringIv = null;
  function ringtone(on, kind) {
    clearInterval(ringIv); ringIv = null;
    if (!on) return;
    try {
      ringCtx = ringCtx || new (window.AudioContext || window.webkitAudioContext)();
      const beep = () => { const o = ringCtx.createOscillator(), g = ringCtx.createGain(); o.frequency.value = kind === "in" ? 660 : 425; g.gain.value = 0.06; o.connect(g); g.connect(ringCtx.destination); o.start(); o.stop(ringCtx.currentTime + 0.4); };
      beep(); ringIv = setInterval(beep, kind === "in" ? 1200 : 2500);
    } catch (e) { /* audio blocked until user interacts */ }
  }

  // ------------------------------------------------------------ alerts
  function alertCard(a, withRead) {
    const ta = C.isTa(), title = (ta && a.titleTa) || a.titleEn, bodyTxt = (ta && a.bodyTa) || a.bodyEn;
    const ic = a.kind === "alert" ? TYPE_IC[a.alertType] || "⚠️" : "📢";
    const typeLbl = a.kind === "alert" ? tx(...(TYPE_LBL[a.alertType] || TYPE_LBL.general)) : tx("Announcement", "அறிவிப்பு");
    const areas = a.areas.includes("all") ? tx("All areas", "அனைத்துப் பகுதிகள்") : a.areas.join(", ");
    return `<article class="hd-alert sev-${h(a.severity)} ${a.kind}${withRead && !a.read ? " unread" : ""}" data-id="${a.id}">
      <div class="hd-ah"><span class="hd-ic" aria-hidden="true">${ic}</span><span class="hd-demo">${h(DEMO())}</span><span class="chip">${h(typeLbl)}</span>${a.kind === "alert" ? `<span class="chip sev">${h(tx(...SEV_LBL[a.severity]))}</span>` : ""}</div>
      <h3>${h(title)}</h3><p>${h(bodyTxt)}</p>
      <small>📍 ${h(areas)} · ${h(new Date(a.publishedAt || a.createdAt).toLocaleString(ta ? "ta-IN" : "en-IN"))}</small>
      ${withRead && !a.read ? `<button type="button" class="btn sm" data-read="${a.id}">${h(tx("Mark as read", "படித்ததாகக் குறி"))}</button>` : ""}</article>`;
  }
  async function renderAlerts() {
    const body = q('section.page[data-page="alerts"] .hd-body'); if (!body) return;
    const head = `<div class="hd-hero"><div><span class="hd-demo">${h(tx("SIMULATED ALERTS – DEMO ONLY", "மாதிரி எச்சரிக்கைகள் – டெமோ மட்டும்"))}</span>
      <h1>${h(tx("Alerts & announcements", "எச்சரிக்கைகள் & அறிவிப்புகள்"))}</h1>
      <p>${h(tx("These are sample announcements and simulated cyclone, flood and heatwave alerts for demonstration. They are not real warnings. For real emergencies follow official government sources and call 112.", "இவை டெமோவுக்கான மாதிரி அறிவிப்புகளும், புயல், வெள்ளம், வெப்ப அலை மாதிரி எச்சரிக்கைகளும். இவை உண்மையான எச்சரிக்கைகள் அல்ல. உண்மையான அவசரத்துக்கு அரசின் அதிகாரப்பூர்வ தகவல்களைப் பின்பற்றி 112 அழையுங்கள்."))}</p></div></div>`;
    if (!C || !C.U.server) { body.innerHTML = head + `<div class="card"><p class="bad">${h(tx("Alerts need the local portal server (npm start).", "எச்சரிக்கைகளுக்கு உள்ளூர் சர்வர் தேவை (npm start)."))}</p></div>`; return; }
    const signed = Boolean(C.U.user);
    body.innerHTML = head + `<div class="btns hd-tools">${"Notification" in window ? `<button type="button" class="btn sm" id="hdNotif">🔔 ${h(tx("Enable demo pop-up notifications", "டெமோ அறிவிப்புகளை இயக்கு"))}</button>` : ""}
      ${signed ? "" : `<a class="btn sm fill" href="#helpdesk" data-go="helpdesk">${h(tx("Sign in to see alerts for your area", "உங்கள் பகுதி எச்சரிக்கைகளைக் காண உள்நுழையுங்கள்"))}</a>`}</div><div id="hdAlertList"><p class="note">…</p></div>`;
    const nb = q("#hdNotif"); if (nb) nb.onclick = async () => { try { const p = await Notification.requestPermission(); C.toast(p === "granted" ? tx("Demo notifications enabled.", "டெமோ அறிவிப்புகள் இயக்கப்பட்டன.") : tx("Notifications blocked in this browser.", "இந்த உலாவியில் அறிவிப்புகள் தடுக்கப்பட்டன.")); } catch (e) {} };
    try {
      const r = await C.api("GET", signed ? "/api/alerts/mine" : "/api/alerts/public");
      S.alerts = r.items; S.unread = signed ? r.items.filter(x => !x.read).length : 0; relabelNav();
      const list = q("#hdAlertList");
      list.innerHTML = (signed && r.area ? `<p class="note">${h(tx("Showing alerts for everyone and for your area: ", "அனைவருக்கும் மற்றும் உங்கள் பகுதிக்குமான எச்சரிக்கைகள்: "))}<b>${h(r.area)}</b></p>` : "")
        + (r.items.length ? r.items.map(a => alertCard(a, signed)).join("") : `<p class="note">${h(tx("No alerts yet.", "எச்சரிக்கைகள் இல்லை."))}</p>`);
      list.querySelectorAll("[data-read]").forEach(b => b.onclick = async () => { try { await C.api("POST", `/api/alerts/${b.dataset.read}/read`); renderAlerts(); } catch (e) { C.toast(e.message); } });
    } catch (e) { q("#hdAlertList").innerHTML = `<p class="bad">${h(e.message)}</p>`; }
  }
  function onAlert(a) {
    S.unread++; relabelNav();
    const ta = C.isTa(), title = (ta && a.titleTa) || a.titleEn;
    let bar = q("#hdAlertBar");
    if (!bar) { bar = document.createElement("div"); bar.id = "hdAlertBar"; bar.setAttribute("role", "alert"); document.body.appendChild(bar); }
    bar.className = `sev-${a.severity} ${a.kind}`;
    bar.innerHTML = `<span class="hd-ic">${a.kind === "alert" ? TYPE_IC[a.alertType] || "⚠️" : "📢"}</span><div><b class="hd-demo">${h(DEMO())}</b> <b>${h(title)}</b><br><small>${h((ta && a.bodyTa) || a.bodyEn)}</small></div>
      <a href="#alerts" data-go="alerts" class="btn sm">${h(tx("View", "காண்"))}</a><button type="button" class="x" aria-label="${h(tx("Close", "மூடு"))}">×</button>`;
    bar.hidden = false; bar.querySelector(".x").onclick = () => { bar.hidden = true; };
    notifyOs("[" + DEMO() + "] " + title, (ta && a.bodyTa) || a.bodyEn);
    if (page === "alerts") renderAlerts();
  }
  function notifyOs(title, body) {
    try { if ("Notification" in window && Notification.permission === "granted" && document.hidden) new Notification(title, { body, icon: "viralimalai-portal-assets/app/icon-192.png", tag: "cvb-demo" }); } catch (e) {}
  }

  // ------------------------------------------------------------ admin panels
  const TEMPLATES = {
    cyclone: { severity: "warning", titleEn: "Cyclone warning (simulated)", titleTa: "புயல் எச்சரிக்கை (மாதிரி)",
      bodyEn: "SIMULATED DEMO ALERT. A cyclone may bring strong winds and heavy rain in the next 48 hours. Secure loose objects, charge your phone and keep documents safe.",
      bodyTa: "மாதிரி டெமோ எச்சரிக்கை. அடுத்த 48 மணி நேரத்தில் புயலால் பலத்த காற்றும் கனமழையும் வரலாம். தளர்வான பொருட்களைப் பாதுகாக்கவும், கைபேசியை சார்ஜ் செய்யவும், ஆவணங்களைப் பத்திரப்படுத்தவும்." },
    flood: { severity: "watch", titleEn: "Flood watch (simulated)", titleTa: "வெள்ள கண்காணிப்பு (மாதிரி)",
      bodyEn: "SIMULATED DEMO ALERT. Water levels may rise in low-lying streets. Move valuables higher and note the nearest relief centre.",
      bodyTa: "மாதிரி டெமோ எச்சரிக்கை. தாழ்வான தெருக்களில் நீர்மட்டம் உயரலாம். மதிப்புமிக்க பொருட்களை உயரத்தில் வைத்து, அருகிலுள்ள நிவாரண மையத்தைத் தெரிந்துகொள்ளுங்கள்." },
    heatwave: { severity: "warning", titleEn: "Heatwave advisory (simulated)", titleTa: "வெப்ப அலை எச்சரிக்கை (மாதிரி)",
      bodyEn: "SIMULATED DEMO ALERT. Avoid going out between 12 noon and 3 pm, drink water often and check on elderly neighbours.",
      bodyTa: "மாதிரி டெமோ எச்சரிக்கை. மதியம் 12 முதல் 3 மணி வரை வெளியே செல்வதைத் தவிர்க்கவும், அடிக்கடி தண்ணீர் குடிக்கவும், முதியோரைக் கவனிக்கவும்." },
  };
  async function alertsPanel(p) {
    p.innerHTML = `<p class="note">…</p>`;
    let r; try { r = await C.api("GET", "/api/admin/announcements"); } catch (e) { p.innerHTML = `<p class="bad">${h(e.message)}</p>`; return; }
    p.innerHTML = `<p class="demo-flag">${h(tx("Demo: alerts go only to signed-in demo accounts inside this portal and are always labelled SIMULATED. No SMS, WhatsApp or public broadcast is sent.", "டெமோ: எச்சரிக்கைகள் இந்தத் தளத்தில் உள்நுழைந்த டெமோ கணக்குகளுக்கு மட்டும்; எப்போதும் 'மாதிரி' எனக் குறிக்கப்படும். SMS, WhatsApp, பொது ஒளிபரப்பு இல்லை."))}</p>
      <form class="card hd-compose" id="hdCompose" novalidate>
        <div class="btns">${Object.keys(TEMPLATES).map(k => `<button type="button" class="btn sm" data-tpl="${k}">${TYPE_IC[k]} ${h(tx(...TYPE_LBL[k]))} ${h(tx("template", "மாதிரி"))}</button>`).join("")}</div>
        <div class="hd-row"><label>${h(tx("Type", "வகை"))}<select name="kind"><option value="announcement">${h(tx("Announcement", "அறிவிப்பு"))}</option><option value="alert">${h(tx("Alert (simulated)", "எச்சரிக்கை (மாதிரி)"))}</option></select></label>
          <label>${h(tx("Alert type", "எச்சரிக்கை வகை"))}<select name="alertType">${Object.keys(TYPE_LBL).map(k => `<option value="${k}">${h(tx(...TYPE_LBL[k]))}</option>`).join("")}</select></label>
          <label>${h(tx("Severity", "தீவிரம்"))}<select name="severity">${Object.keys(SEV_LBL).map(k => `<option value="${k}">${h(tx(...SEV_LBL[k]))}</option>`).join("")}</select></label></div>
        <div class="hd-row"><label>${h(tx("Title (English)", "தலைப்பு (ஆங்கிலம்)"))}<input name="titleEn" maxlength="120"></label><label>${h(tx("Title (Tamil)", "தலைப்பு (தமிழ்)"))}<input name="titleTa" maxlength="120"></label></div>
        <div class="hd-row"><label>${h(tx("Message (English)", "செய்தி (ஆங்கிலம்)"))}<textarea name="bodyEn" rows="3" maxlength="1000"></textarea></label><label>${h(tx("Message (Tamil)", "செய்தி (தமிழ்)"))}<textarea name="bodyTa" rows="3" maxlength="1000"></textarea></label></div>
        <fieldset class="hd-areas"><legend>${h(tx("Send to (sample areas)", "யாருக்கு (மாதிரிப் பகுதிகள்)"))}</legend>
          <label class="ck"><input type="checkbox" value="all" checked> <b>${h(tx("All areas", "அனைத்துப் பகுதிகள்"))}</b></label>
          ${r.areas.map(a => `<label class="ck"><input type="checkbox" value="${h(a)}"> ${h(a)}</label>`).join("")}</fieldset>
        <p class="note" id="hdReach"></p>
        <div class="btns"><button type="button" class="btn" data-save="draft">💾 ${h(tx("Save draft", "வரைவாகச் சேமி"))}</button><button type="button" class="btn fill" data-save="publish">📣 ${h(tx("Publish to demo users", "டெமோ பயனர்களுக்கு வெளியிடு"))}</button></div>
        <p class="msg bad" role="status"></p></form>
      <h3 class="xh">${h(tx("Notification history", "அறிவிப்பு வரலாறு"))}</h3>
      <div class="tbl"><table><thead><tr><th>${h(tx("Type", "வகை"))}</th><th>${h(tx("Title", "தலைப்பு"))}</th><th>${h(tx("Areas", "பகுதிகள்"))}</th><th>${h(tx("Status", "நிலை"))}</th><th>${h(tx("Recipients", "பெறுநர்"))}</th><th>${h(tx("Read", "படித்தவர்"))}</th><th>${h(tx("When", "எப்போது"))}</th><th></th></tr></thead><tbody>
      ${r.items.map(a => `<tr><td>${a.kind === "alert" ? TYPE_IC[a.alertType] + " " + h(tx(...TYPE_LBL[a.alertType])) : "📢 " + h(tx("Announcement", "அறிவிப்பு"))}</td><td>${h(a.titleEn)}</td><td>${h(a.areas.includes("all") ? tx("All", "அனைத்தும்") : a.areas.join(", "))}</td>
        <td>${h(a.status === "published" ? tx("Published", "வெளியிடப்பட்டது") : tx("Draft", "வரைவு"))}</td><td>${a.recipients}</td><td>${a.reads}</td><td>${h(new Date(a.publishedAt || a.createdAt).toLocaleString(C.isTa() ? "ta-IN" : "en-IN"))}</td>
        <td>${a.status === "draft" ? `<button type="button" class="btn sm fill" data-pub="${a.id}">${h(tx("Publish", "வெளியிடு"))}</button>` : ""}</td></tr>`).join("")}</tbody></table></div>`;
    const f = q("#hdCompose"), msg = f.querySelector(".msg");
    const areas = () => { const all = f.querySelector('.hd-areas input[value="all"]'); return all.checked ? ["all"] : [...f.querySelectorAll(".hd-areas input:checked")].map(i => i.value); };
    const reach = async () => { try { const x = await C.api("GET", "/api/admin/announcements/reach?areas=" + encodeURIComponent(areas().join(","))); q("#hdReach").textContent = tx(`Will reach ${x.recipients} demo citizen account(s), plus staff who are online.`, `${x.recipients} டெமோ குடிமக்கள் கணக்குகளுக்கும், ஆன்லைனில் உள்ள பணியாளர்களுக்கும் செல்லும்.`); } catch (e) {} };
    f.querySelectorAll(".hd-areas input").forEach(i => i.onchange = () => {
      if (i.value === "all" && i.checked) f.querySelectorAll('.hd-areas input:not([value="all"])').forEach(x => { x.checked = false; });
      if (i.value !== "all" && i.checked) f.querySelector('.hd-areas input[value="all"]').checked = false;
      reach();
    });
    reach();
    f.querySelectorAll("[data-tpl]").forEach(b => b.onclick = () => {
      const t = TEMPLATES[b.dataset.tpl]; f.kind.value = "alert"; f.alertType.value = b.dataset.tpl; f.severity.value = t.severity;
      f.titleEn.value = t.titleEn; f.titleTa.value = t.titleTa; f.bodyEn.value = t.bodyEn; f.bodyTa.value = t.bodyTa;
    });
    f.querySelectorAll("[data-save]").forEach(b => b.onclick = async () => {
      msg.textContent = "";
      const payload = { kind: f.kind.value, alertType: f.alertType.value, severity: f.severity.value, titleEn: f.titleEn.value, titleTa: f.titleTa.value, bodyEn: f.bodyEn.value, bodyTa: f.bodyTa.value, areas: areas(), publish: b.dataset.save === "publish" };
      if (payload.publish && !confirmPublish()) return;
      try {
        const x = await C.api("POST", "/api/admin/announcements", payload);
        C.toast(payload.publish ? tx(`Published to ${x.recipients} demo citizen(s); ${x.deliveredLive} online now.`, `${x.recipients} டெமோ குடிமக்களுக்கு வெளியிடப்பட்டது; இப்போது ஆன்லைனில் ${x.deliveredLive}.`) : tx("Draft saved.", "வரைவு சேமிக்கப்பட்டது."));
        alertsPanel(p);
      } catch (e) { msg.textContent = e.message + (e.fields ? " (" + Object.values(e.fields).join(" ") + ")" : ""); }
    });
    p.querySelectorAll("[data-pub]").forEach(b => b.onclick = async () => {
      if (!confirmPublish()) return;
      try { const x = await C.api("POST", `/api/admin/announcements/${b.dataset.pub}/publish`); C.toast(tx(`Published to ${x.recipients} demo citizen(s).`, `${x.recipients} டெமோ குடிமக்களுக்கு வெளியிடப்பட்டது.`)); alertsPanel(p); } catch (e) { C.toast(e.message); }
    });
  }
  // Built into the page instead of window.confirm (keeps the confirmation visible and translatable).
  function confirmPublish() {
    const box = q("#hdCompose .msg");
    if (box.dataset.confirm === "1") { box.dataset.confirm = ""; box.textContent = ""; return true; }
    box.dataset.confirm = "1";
    box.textContent = tx("This is a SIMULATED demo item. It goes only to demo accounts inside this portal – no SMS or public broadcast. Press Publish again to confirm.", "இது மாதிரி டெமோ. இந்தத் தளத்தின் டெமோ கணக்குகளுக்கு மட்டும் – SMS, பொது ஒளிபரப்பு இல்லை. உறுதிசெய்ய மீண்டும் வெளியிடு அழுத்தவும்.");
    return false;
  }
  async function helpdeskPanel(p) {
    p.innerHTML = `<p class="note">…</p>`;
    try {
      const [ag, calls] = await Promise.all([C.api("GET", "/api/agents"), C.api("GET", "/api/calls")]);
      p.innerHTML = `<h3 class="xh">${h(tx("Helpdesk agents (demo)", "உதவி மைய முகவர்கள் (டெமோ)"))}</h3><ul class="hd-agents">${ag.items.map(a => `<li><b>${h(a.name)}</b> <span class="chip">${a.busy ? "🔴 " + h(tx("On a call", "அழைப்பில்")) : a.online && a.available ? "🟢 " + h(tx("Available", "தயார்")) : a.online ? "🟡 " + h(tx("Online, away", "ஆன்லைன், இல்லை")) : "⚪ " + h(tx("Offline", "ஆஃப்லைன்"))}</span></li>`).join("")}</ul>
        <h3 class="xh">${h(tx("Call log", "அழைப்புப் பதிவு"))}</h3>${callTable(calls.items, true)}`;
    } catch (e) { p.innerHTML = `<p class="bad">${h(e.message)}</p>`; }
  }

  // ------------------------------------------------------------ sign-in state changes
  function onSignedIn() {
    connectEvents();
    if (role() === "agent") {
      const login = q("#adminLogin"); if (login) { login.hidden = false; }
      if (typeof showAdmin === "function") showAdmin(false);
      go("helpdesk");
    } else if (page === "helpdesk") renderHelpdesk();
    refreshUnread();
  }
  async function refreshUnread() {
    if (!C || !C.U.user || !C.U.server) { S.unread = 0; relabelNav(); return; }
    try { const r = await C.api("GET", "/api/alerts/mine"); S.unread = r.items.filter(x => !x.read).length; } catch (e) { S.unread = 0; }
    relabelNav();
  }
  async function signOut() {
    if (S.call) hangUp(true);
    if (role() === "agent" && S.agentAvail) { try { await C.api("POST", "/api/agents/me/status", { available: false }); } catch (e) {} }
    try { await C.api("POST", "/api/auth/logout"); } catch (e) {}
    C.U.user = null; C.U.csrf = null; onSignedOut(); renderHelpdesk();
  }
  function onSignedOut() { disconnectEvents(); S.agentAvail = false; S.unread = 0; relabelNav(); if (page === "helpdesk") renderHelpdesk(); }

  // ------------------------------------------------------------ boot
  window.CVB_HD = {
    panels: { alerts: alertsPanel, helpdesk: helpdeskPanel },
    onSignedIn, onSignedOut,
    relabel() { relabelNav(); if (page === "helpdesk" && !S.call) renderHelpdesk(); if (page === "alerts") renderAlerts(); },
    get state() { return { call: S.call ? { id: S.call.id, state: S.call.state, role: S.call.role } : null, unread: S.unread, agentAvail: S.agentAvail, events: Boolean(S.es) }; },
  };
  addPage("helpdesk", "Helpdesk", "உதவி மையம்");
  addPage("alerts", "Alerts", "எச்சரிக்கைகள்");
  const _go = go;
  go = function (p) { _go(p); if (p === "helpdesk") renderHelpdesk(); if (p === "alerts") renderAlerts(); };
  document.addEventListener("cvb:ready", () => {
    C = window.CVB;
    relabelNav();
    if (C.U.user) onSignedIn();
    const hash = location.hash.slice(1);
    if (hash === "helpdesk" || hash === "alerts") go(hash);
  });
})();
