/* மதுவிலக்கு – Prohibition & Excise page for Minister K. Vignesh's portal.
   - What the department has done (each point links to its public source).
   - Get help: report illicit liquor / drugs (confidential), TASMAC overcharging, de-addiction help, helplines.
   - A simple "take the pledge" counter kept in this browser only (demo).
   Loaded before upgrade.js so the page and nav link exist when the top bar is arranged. */
(function () {
  "use strict";
  const $p = s => document.querySelector(s);
  const T2 = (en, ta) => (typeof lang !== "undefined" && lang === "ta" ? ta : en);
  const E = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // (the new request categories and their resolution notes are defined in the page itself, before the demo data is built)
  // chatbot: these words lead to the new categories (checked before the other categories)
  KW.unshift(
    ["illicit", ["illicit liquor", "illicit", "arrack", "hooch", "kalla sarayam", "sarayam", "ganja", "drugs", "drug", "narcotics", "கள்ளச் சாராயம்", "கள்ளச்சாராயம்", "சாராயம்", "கஞ்சா", "போதைப்பொருள்", "போதை மாத்திரை"]],
    ["tasmac", ["tasmac", "mrp", "wine shop", "liquor shop", "bar", "extra 10", "டாஸ்மாக்", "மதுக்கடை", "ஒயின் ஷாப்", "கூடுதல் விலை"]],
    ["rehab", ["de-addiction", "deaddiction", "rehab", "rehabilitation", "addiction", "alcoholic", "quit drinking", "stop drinking", "மறுவாழ்வு", "போதை மீட்பு", "குடிப்பழக்கம்", "குடிநோய்", "போதைப் பழக்கம்"]]);

  // ---- page + nav link
  if (!PAGES.includes("prohibition")) PAGES.splice(2, 0, "prohibition");
  const nav = $p(".mainnav");
  if (nav && !nav.querySelector('[data-go="prohibition"]')) {
    const a = document.createElement("a"); a.href = "#prohibition"; a.dataset.go = "prohibition"; a.className = "hd-nav pr-nav";
    a.dataset.en = "Prohibition"; a.dataset.ta = "மதுவிலக்கு";
    const about = nav.querySelector('[data-go="about"]'); (about ? about.after(a) : nav.appendChild(a));
  }
  let sec = $p('section.page[data-page="prohibition"]');
  if (!sec) {
    sec = document.createElement("section"); sec.className = "page"; sec.dataset.page = "prohibition"; sec.hidden = true;
    const about = $p('section.page[data-page="about"]'); about.before(sec);
  }

  const ACTIONS = [
    ["🏥", "De-addiction centres in all 234 constituencies", "234 தொகுதிகளிலும் போதை மீட்பு மையங்கள்", "De-addiction and rehabilitation centres announced for every Assembly constituency (Nov 2026).", "ஒவ்வொரு சட்டமன்றத் தொகுதியிலும் போதை மீட்பு, மறுவாழ்வு மையங்கள் அறிவிப்பு (நவ. 2026).", "https://thenewsmill.com/2026/11/tamil-nadu-minister-calls-tasmac-liquor-sales-a-matter-of-shame-vows-action-on-drug-related-crimes/", "The News Mill"],
    ["🚓", "Free hand to act against drugs", "போதைப்பொருளுக்கு எதிராக முழு சுதந்திரம்", "Police given complete freedom to curb drug trafficking and consumption.", "போதைப்பொருள் கடத்தல், பயன்பாட்டைத் தடுக்கக் காவல்துறைக்கு முழு சுதந்திரம்.", "https://thenewsmill.com/2026/11/tamil-nadu-minister-calls-tasmac-liquor-sales-a-matter-of-shame-vows-action-on-drug-related-crimes/", "The News Mill"],
    ["♻️", "Empty-bottle buyback", "காலி பாட்டில் திரும்பப் பெறுதல்", "Running at TASMAC since 1 November 2026; the Minister reported 53–54% returns.", "2026 நவம்பர் 1 முதல் டாஸ்மாக்கில் அமல்; 53–54% பாட்டில்கள் திரும்பின என அமைச்சர் தகவல்.", "https://theprint.in/india/tasmac-bottle-buyback-success-says-minister-vignesh/3095326/", "ThePrint"],
    ["🏷️", "Only the MRP", "MRP விலை மட்டும்", "Liquor bottles carry only the MRP – pay nothing extra. Report overcharging below.", "மதுபாட்டில்களில் MRP விலை மட்டும் – கூடுதலாக எதுவும் கொடுக்க வேண்டாம். அதிக விலையைக் கீழே புகார் செய்யுங்கள்.", "https://www.youtube.com/watch?v=g0tjMjoV4AM", "Polimer News"],
    ["📉", "“Rising sales are a shame”", "“விற்பனை உயர்வு அவமானம்”", "Liquor revenue is not something to celebrate; the government will campaign against the habit.", "மது வருவாய் கொண்டாடும் விஷயம் அல்ல; பழக்கத்துக்கு எதிராக அரசு பிரச்சாரம் செய்யும்.", "https://www.deccanchronicle.com/southern-states/tamil-nadu/increase-in-tasmac-sale-is-not-achievement-but-shame-minister-vignesh-2003368", "Deccan Chronicle"],
    ["🎓", "Students' anti-liquor pledge", "மாணவர்களின் மது ஒழிப்பு உறுதிமொழி", "Students took the pledge against liquor under the Minister's leadership.", "அமைச்சர் தலைமையில் மாணவர்கள் மது ஒழிப்பு உறுதிமொழி ஏற்றனர்.", "https://www.youtube.com/watch?v=tmroG2-VUCo", "Dinamalar"],
  ];
  const HELP = [
    ["illicit", "local", "🚫", "Report illicit liquor or drugs", "கள்ளச் சாராயம் / போதைப்பொருள் புகார்", "Arrack, ganja or drug sale near you. Your name and number are kept confidential and never shown publicly.", "உங்கள் பகுதியில் சாராயம், கஞ்சா, போதைப்பொருள் விற்பனை. உங்கள் பெயர், எண் ரகசியமாக வைக்கப்படும்; பொதுவில் காட்டப்படாது."],
    ["tasmac", "local", "🏷️", "TASMAC overcharging or rules broken", "டாஸ்மாக் அதிக விலை / விதிமீறல்", "Charged above the MRP, selling outside hours, or a shop near a school or temple.", "MRP-க்கு மேல் விலை, நேரம் தாண்டி விற்பனை, பள்ளி / கோவில் அருகே கடை."],
    ["rehab", "self", "💚", "Help for a family member", "குடும்பத்தினருக்கு உதவி", "Free counselling and de-addiction support. The office will call you back privately.", "இலவச ஆலோசனை, போதை மீட்பு உதவி. அலுவலகம் உங்களைத் தனிப்பட்ட முறையில் அழைக்கும்."],
  ];
  // Phone numbers: 10581 is the Tamil Nadu anti-drug helpline already listed on this portal's emergency card; 14416 is Tele-MANAS (national, free, 24×7).
  const LINES = [["10581", "Drug abuse helpline (Tamil Nadu)", "போதைப்பொருள் புகார் உதவி எண் (தமிழ்நாடு)"], ["14416", "Tele-MANAS – free mental health & addiction counselling, 24×7", "டெலி-மனஸ் – இலவச மனநல & போதை ஆலோசனை, 24×7"], ["112", "Emergency", "அவசர உதவி"]];
  const PKEY = "knk_pledge_v1";
  const pledge = () => { try { return JSON.parse(localStorage.getItem(PKEY) || "null"); } catch (e) { return null; } };

  function render() {
    const p = pledge();
    sec.innerHTML = `<div class="phead phead-img pr-head" style="--bg:url('kinathukadavu-portal-assets/front/kv-banner.jpg')"><div class="wrap">
        <span class="badge">${E(T2("Prohibition & Excise", "மதுவிலக்கு & ஆயத்தீர்வை"))}</span>
        <h1>${E(T2("A Kinathukadavu free of liquor and drugs", "மதுவும் போதையும் இல்லாத கிணத்துக்கடவு"))}</h1>
        <p>${E(T2("What Minister K. Vignesh's department is doing, and how you can get help or report a problem – safely.", "அமைச்சர் விக்னேஷின் துறை என்ன செய்கிறது, நீங்கள் எப்படி உதவி பெறலாம், பாதுகாப்பாகப் புகார் செய்யலாம்."))}</p></div></div>
      <div class="wrap pbody pr-body">
        <h2 class="pr-h">${E(T2("Get help or report – confidentially", "உதவி பெற / புகார் செய்ய – ரகசியமாக"))}</h2>
        <div class="pr-help">${HELP.map(([cat, kind, ic, en, ta, den, dta]) => `<article class="pr-card"><span class="pr-ic" aria-hidden="true">${ic}</span><h3>${E(T2(en, ta))}</h3><p>${E(T2(den, dta))}</p>
          <button type="button" class="btn fill" data-pr="${cat}" data-kind="${kind}">${E(T2("Send to the office", "அலுவலகத்துக்கு அனுப்பு"))} →</button></article>`).join("")}</div>
        <div class="pr-lines" role="list">${LINES.map(([n, en, ta]) => `<a role="listitem" href="tel:${n}"><b>${n}</b><span>${E(T2(en, ta))}</span></a>`).join("")}</div>
        <p class="note">${E(T2("In danger right now? Call 112. Reports here reach the Minister's office; they are not a police FIR.", "இப்போதே ஆபத்தா? 112 அழையுங்கள். இங்குள்ள புகார்கள் அமைச்சர் அலுவலகத்துக்குச் செல்லும்; இது காவல்துறை FIR அல்ல."))}</p>
        <h2 class="pr-h">${E(T2("What the department is doing", "துறை என்ன செய்கிறது"))}</h2>
        <div class="pr-acts">${ACTIONS.map(([ic, en, ta, den, dta, url, src]) => `<article class="pr-act"><span class="pr-ic" aria-hidden="true">${ic}</span><div><h3>${E(T2(en, ta))}</h3><p>${E(T2(den, dta))}</p>
          <a href="${E(url)}" target="_blank" rel="noopener">${E(T2("Source", "ஆதாரம்"))}: ${E(src)} ↗</a></div></article>`).join("")}</div>
        <div class="pr-pledge"><img src="kinathukadavu-portal-assets/front/kv-nodrugs.jpg" alt="${E(T2("K. Vignesh with Chief Minister Vijay holding a Say NO to drugs sign", "போதைக்கு NO பதாகையுடன் முதல்வர் விஜயுடன் விக்னேஷ்"))}">
          <div><h2>${E(T2("Take the pledge", "உறுதிமொழி ஏற்போம்"))}</h2>
          <p class="pr-oath">${E(T2("“I will stay away from liquor and drugs, and I will help my family and friends do the same.”", "“நான் மதுவையும் போதையையும் தவிர்ப்பேன்; என் குடும்பத்தினரும் நண்பர்களும் அவ்வாறே இருக்க உதவுவேன்.”"))}</p>
          ${p ? `<p class="pr-done">✅ ${E(T2("You took the pledge on ", "நீங்கள் உறுதிமொழி ஏற்ற நாள்: "))}${E(new Date(p.at).toLocaleDateString(T2("en-IN", "ta-IN")))}. ${E(T2("Thank you!", "நன்றி!"))}</p>`
              : `<button type="button" class="btn fill" id="prPledge">✋ ${E(T2("I take the pledge", "நான் உறுதிமொழி ஏற்கிறேன்"))}</button>`}
          <p class="note">${E(T2("Saved only in this browser (demo).", "இந்த உலாவியில் மட்டும் சேமிக்கப்படும் (டெமோ)."))}</p></div></div>
      </div>`;
    sec.querySelectorAll("[data-pr]").forEach(b => b.onclick = () => { go("voice"); openFormWith({ kind: b.dataset.kind, cat: b.dataset.pr }); });
    const pb = $p("#prPledge"); if (pb) pb.onclick = () => { try { localStorage.setItem(PKEY, JSON.stringify({ at: new Date().toISOString() })); } catch (e) {} render(); };
  }
  function relabel() { const a = document.querySelector('.mainnav [data-go="prohibition"]'); if (a) a.textContent = T2(a.dataset.en, a.dataset.ta); }
  const _go = go;
  go = function (pg) { _go(pg); if (pg === "prohibition") render(); };
  const lb = $p("#lang"); if (lb) lb.addEventListener("click", () => setTimeout(() => { relabel(); if (!sec.hidden) render(); }, 30));
  relabel();
  if (location.hash === "#prohibition") setTimeout(() => go("prohibition"), 0);
})();

/* ---- Election 2026 result card on the About page (figures from Wikipedia and Oneindia, see links) ---- */
(function () {
  "use strict";
  const T2 = (en, ta) => (typeof lang !== "undefined" && lang === "ta" ? ta : en);
  const E = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const ROWS = [ // candidate, party, votes, winner
    ["K. Vignesh", "விக்னேஷ்", "TVK", "தவெக", 99950, true],
    ["Sabari Karthikeyan", "சபரி கார்த்திகேயன்", "DMK", "திமுக", 88240, false],
    ["S. Damodaran", "எஸ். தாமோதரன்", "AIADMK", "அதிமுக", 67789, false],
  ];
  const fmt = n => n.toLocaleString("en-IN");
  function renderElec() {
    const box = document.getElementById("elecBox"); if (!box) return;
    const max = ROWS[0][4];
    box.innerHTML = `<h2 id="elecT">🗳️ ${E(T2("Election 2026 – Kinathukadavu (AC 122)", "தேர்தல் 2026 – கிணத்துக்கடவு (தொகுதி 122)"))}</h2>
      <div class="elec-kpi">
        <div><b>${fmt(99950)}</b><span>${E(T2("votes for K. Vignesh (37.31%)", "விக்னேஷுக்கு வாக்குகள் (37.31%)"))}</span></div>
        <div><b>${fmt(11710)}</b><span>${E(T2("winning margin", "வெற்றி வித்தியாசம்"))}</span></div>
        <div><b>87.58%</b><span>${E(T2("voter turnout", "வாக்குப்பதிவு"))}</span></div></div>
      <ul class="elec-bars">${ROWS.map(([en, ta, pen, pta, v, win]) => `<li class="${win ? "win" : ""}">
        <span class="elec-n">${E(T2(en, ta))} <small>${E(T2(pen, pta))}</small>${win ? ` <em>✓ ${E(T2("Won", "வெற்றி"))}</em>` : ""}</span>
        <span class="elec-track"><span class="elec-fill" style="width:${(v / max * 100).toFixed(1)}%"></span></span>
        <span class="elec-v">${fmt(v)}</span></li>`).join("")}</ul>
      <p class="note">${E(T2("Top three candidates shown. Sources:", "முதல் மூன்று வேட்பாளர்கள். ஆதாரம்:"))}
        <a href="https://en.wikipedia.org/wiki/Kinathukadavu_Assembly_constituency" target="_blank" rel="noopener">Wikipedia ↗</a> ·
        <a href="https://www.oneindia.com/kinathukadavu-assembly-elections-tn-122/" target="_blank" rel="noopener">Oneindia ↗</a></p>`;
  }
  const _rb = renderBio;
  renderBio = function () { _rb.apply(this, arguments); renderElec(); };
  renderElec();
})();
