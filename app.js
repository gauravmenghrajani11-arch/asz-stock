// ASZ Stock: A Sports Zone stock counter. Firebase (free) for data + Google sign-in, Gemini (free key) for AI.
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, GoogleAuthProvider, signInWithPopup, signInWithRedirect, getRedirectResult, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, collection, doc, getDoc, setDoc, updateDoc, deleteDoc, addDoc, onSnapshot, query, where, getDocs, runTransaction, increment } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const fb = initializeApp({
  apiKey: "AIzaSyDWONCJSpujtLznRwZzydHpDYzaswnTzqk",
  authDomain: "asz-stock.firebaseapp.com",
  projectId: "asz-stock",
  storageBucket: "asz-stock.firebasestorage.app",
  messagingSenderId: "151856188485",
  appId: "1:151856188485:web:b61523160c26cce4f6272c"
});
const auth = getAuth(fb);
let db;
try { db = initializeFirestore(fb, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) }); }
catch (_) { db = initializeFirestore(fb, {}); }

const OWNER = "gauravmenghrajani11@gmail.com";
const OWNER_HASH = "8be499fa5fe275066ab29a8aa71b4e1a272f7b16d842a8637e324cf932ffa1cd";
const FLOORS = [["G", "Ground"], ["F1", "First"], ["F2", "Second"], ["GD", "Godown"]];
const CATS = { Cricket: "CRK", Clothing: "CLO", Shoes: "SHO", Swimming: "SWM", "Gym Accessories": "GYM", Football: "FTB", Skates: "SKT", Balls: "BAL", "Small Accessories": "ACC", Other: "OTH" };
const DEFAULT_STAFF = ["Gyanesh", "Abuzar", "Danish"];
const NUM = { ek: 1, one: 1, do: 2, two: 2, teen: 3, three: 3, char: 4, chaar: 4, four: 4, panch: 5, paanch: 5, five: 5, chhe: 6, che: 6, six: 6, saat: 7, seven: 7, aath: 8, eight: 8, nau: 9, nine: 9, das: 10, ten: 10, barah: 12, dozen: 12, bees: 20, pachas: 50 };

// HSN + GST per CBIC Notification 9/2025-CT(Rate), in force 22 Sep 2025. 4th value 1 = depends on exact product, confirm with CA.
// "A" = apparel rule, "F" = footwear rule: 5% up to Rs 2,500 per piece/pair, 18% above.
const TAX = [[/gym|dumb+el|kettle|weight plate|skipping|resistance|tummy|hand grip|gripper|push ?up|ab roller|exercise|bench|pull ?up|yoga/, "950691", 18, 1],
  [/goggle/, "900490", 18, 1], [/swim(ming)? cap/, "650699", 18, 1], [/swim ?suit|swimwear|costume|trunk/, "6112", "A", 1],
  [/football|volleyball|basketball|handball|throwball/, "950662", 5], [/tennis ball|cosco ball|tennis/, "950661", 5], [/ball/, "950669", 5],
  [/shuttle|cock|disc|frisbee|cone|net|stump/, "950699", 5, 1], [/racket|racquet/, "950659", 5], [/skate|skating/, "950670", 5], [/chess|carrom|ludo/, "950490", 5],
  [/glove/, "420321", 5, 1], [/kit ?bag|bag|cover/, "420292", 18, 1], [/bottle|sipper/, "392490", 18, 1],
  [/shoe|spike|boot|footwear|slipper|sandal|chappal/, "6404", "F"], [/sock/, "6115", "A"],
  [/hoodie|sweat ?shirt|jacket|pullover/, "6110", "A", 1], [/track|lower|pant|trouser|short|capri/, "6103", "A", 1], [/t ?shirt|tee|jersey|vest|kit|uniform|polo/, "6109", "A", 1],
  [/bat|pad|guard|bail|helmet|grip|mallet|wicket/, "950699", 5, 1]];
const CATTAX = { Cricket: ["950699", 5, 1], Balls: ["950669", 5], "Gym Accessories": ["950691", 18, 1], Skates: ["950670", 5], Football: ["950662", 5], Clothing: ["6109", "A", 1], Shoes: ["6404", "F"], Swimming: ["950699", 5, 1] };
const CATRULES = [[/swim|goggle|costume|nose clip|ear plug|kickboard|float/, "Swimming"], [/skate|skating/, "Skates"], [/football|stud|shin guard|goal ?keeper/, "Football"],
  [/shoe|spike|boot|footwear|slipper|sandal|chappal/, "Shoes"], [/gym|dumb+el|kettle|weight|skipping|resistance|tummy|gripper|push ?up|ab roller|exercise|bench|yoga/, "Gym Accessories"],
  [/t ?shirt|tee|jersey|track|lower|pant|trouser|short|hoodie|jacket|sock|vest|uniform|polo|cap|whites/, "Clothing"],
  [/bat|pad|thigh|abdomen|arm guard|guard|helmet|stump|bail|keeping|batting|willow|cricket|kit ?bag/, "Cricket"], [/ball|shuttle|cock/, "Balls"],
  [/bottle|sipper|disc|frisbee|whistle|cone|sweat ?band|wrist ?band|grip|bag|pump|needle|net|marker|medal|trophy|rope/, "Small Accessories"],
  [/ (ss|sg|kookaburra|gray nicolls|gm|mrf|spartan|sf|bdm|dsc|ceat|bas|a2|ihitt) /, "Cricket"]];

// ---------- helpers ----------
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const inr = n => n == null || n === "" || isNaN(n) ? "" : "₹" + Math.round(Number(n)).toLocaleString("en-IN");
const ls = { get(k, d = "") { try { return localStorage.getItem(k) ?? d; } catch (_) { return d; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (_) {} } };
const norm = s => String(s || "").toLowerCase().replace(/[^a-z0-9ऀ-ॿ ]/g, " ").replace(/\s+/g, " ").trim();
const todayStr = () => new Date().toLocaleDateString("en-CA");
let toastT; function toast(m, ms = 2600) { const t = $("toast"); t.textContent = m; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => t.hidden = true, ms); }
async function sha(s) { const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("asz-stock:" + s)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join(""); }
function loadLib(src) { return new Promise((res, rej) => { if (document.querySelector(`script[src="${src}"]`)) return res(); const s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); }); }

// ---------- state ----------
let user = null, isOwner = false, access = { emails: [], names: {} }, geminiKey = "", items = {}, entries = [], pending = [], lastSaid = "", ownerOpen = false, bill = [];
let floor = ls.get("asz_floor", "G"), staff = ls.get("asz_staff", ""), unsubs = [];
$("lang").value = ls.get("asz_lang", "en-IN");
$("lang").onchange = () => ls.set("asz_lang", $("lang").value);
$("catF").innerHTML = `<option value="">All</option>` + Object.keys(CATS).map(c => `<option>${c}</option>`).join("");

// ---------- auth ----------
const provider = new GoogleAuthProvider(); provider.setCustomParameters({ prompt: "select_account" });
$("googleBtn").onclick = async () => {
  $("loginErr").textContent = "";
  try { await signInWithPopup(auth, provider); }
  catch (e) {
    if (["auth/popup-blocked", "auth/operation-not-supported-in-this-environment", "auth/cancelled-popup-request"].includes(e.code)) { try { await signInWithRedirect(auth, provider); } catch (e2) { $("loginErr").textContent = e2.message; } }
    else if (e.code !== "auth/popup-closed-by-user") $("loginErr").textContent = "Sign-in failed: " + (e.code || e.message);
  }
};
getRedirectResult(auth).catch(e => { $("loginErr").textContent = "Sign-in failed: " + (e.code || e.message); });
$("naOut").onclick = $("signOut").onclick = () => signOut(auth);
$("naRetry").onclick = () => checkAccess();

function show(id) { for (const s of ["login", "noaccess", "app"]) $(s).hidden = s !== id; }
onAuthStateChanged(auth, u => {
  user = u; unsubs.forEach(f => f()); unsubs = [];
  if (!u) { show("login"); return; }
  isOwner = (u.email || "").toLowerCase() === OWNER;
  checkAccess();
});
async function checkAccess() {
  try { const s = await getDoc(doc(db, "config", "access")); access = s.exists() ? { emails: [], names: {}, ...s.data() } : { emails: [], names: {} }; }
  catch (_) { access = { emails: [], names: {} }; }
  const email = (user.email || "").toLowerCase();
  // Open to every Google account (Gaurav's choice). Owner-only: Gaurav panel, AI key, bill edits.
  if (!staff) staff = isOwner ? "Gaurav" : (access.names?.[email] || "");
  show("app"); $("ownerBtn").hidden = !isOwner;
  $("who").textContent = user.email; showStaff(); start();
}

// ---------- live data ----------
function start() {
  unsubs.push(onSnapshot(doc(db, "config", "access"), s => { access = s.exists() ? { emails: [], names: {}, ...s.data() } : { emails: [], names: {} }; renderAccess(); }));
  unsubs.push(onSnapshot(doc(db, "config", "secrets"), s => { geminiKey = s.data()?.geminiKey || ""; $("keyMsg").textContent = geminiKey ? "AI key is saved. Smart voice and bill reading are on." : "No AI key yet: voice works in simple form only."; }, () => {}));
  unsubs.push(onSnapshot(collection(db, "items"), s => { items = {}; s.forEach(d => items[d.id] = { ...d.data(), code: d.id }); draw(); }, e => toast("Could not load items: " + e.code)));
  unsubs.push(onSnapshot(collection(db, "entries"), s => { entries = []; s.forEach(d => entries.push({ ...d.data(), id: d.id })); draw(); }, e => toast("Could not load entries: " + e.code)));
}

// ---------- team picker ----------
function staffNames() { return [...new Set([...Object.values(access.names || {}), ...DEFAULT_STAFF, ...(isOwner ? ["Gaurav"] : [])])].filter(Boolean); }
function showStaff() { $("staffBtn").textContent = "Counting as: " + (staff || "—"); $("staffPick").hidden = !!staff; $("staffList").innerHTML = staffNames().map(n => `<button class="btn ghost" style="font-size:18px;min-height:52px" data-s="${esc(n)}">${esc(n)}</button>`).join(""); }
function setStaff(n) { staff = n.trim().slice(0, 30); ls.set("asz_staff", staff); showStaff(); }
$("staffList").onclick = e => { const n = e.target.dataset?.s; if (n) setStaff(n); };
$("staffOther").onsubmit = e => { e.preventDefault(); if ($("staffName").value.trim()) setStaff($("staffName").value); };
$("staffBtn").onclick = () => { staff = ""; $("staffPick").hidden = false; showStaff(); $("staffPick").hidden = false; };

// ---------- stock math ----------
function stock() { const s = {}; for (const e of entries) { const k = e.code; (s[k] ??= { G: 0, F1: 0, F2: 0, GD: 0 }); s[k][e.floor] = (s[k][e.floor] || 0) + (Number(e.qty) || 0); } return s; }
const tot = c => c ? c.G + c.F1 + c.F2 + c.GD : 0;
function soldMap(days) { const since = Date.now() - days * 864e5, m = {}; for (const e of entries) { const q = Number(e.qty) || 0; if (q < 0 && e.at >= since && e.reason === "sale") m[e.code] = (m[e.code] || 0) - q; } return m; }
// Over quantity: item in stock 30+ days, 10+ pieces, and more than 3x what sold in the last 90 days.
const aged = it => (Date.now() - (Number(it?.createdAt) || Date.now())) > 30 * 864e5;
const overQty = (st, sold90, it) => aged(it) && st >= 10 && st > 3 * (sold90 || 0);
function rateOf(g, price) { return g === "A" || g === "F" ? ((Number(price) || 0) > 2500 ? 18 : 5) : g; }
function taxFor(name, cat, price) { const n = " " + norm(name) + " "; for (const [re, h, g, c] of TAX) if (re.test(n)) return { hsn: h, gst: rateOf(g, price), check: !!c }; const d = CATTAX[cat]; return d ? { hsn: d[0], gst: rateOf(d[1], price), check: !!d[2] } : { hsn: null, gst: null, check: true }; }
function gstNow(it) { const h = String(it.hsn || ""); return /^6[1-4]/.test(h) ? rateOf("A", it.price || it.mrp) : it.gst; }
function catFor(name) { const n = " " + norm(name) + " "; for (const [re, c] of CATRULES) if (re.test(n)) return c; return "Other"; }

// ---------- render ----------
function draw() { renderFloors(); renderItems(); renderRecent(); if (ownerOpen) renderOwner(); }
function renderFloors() {
  const s = stock(), t = { G: 0, F1: 0, F2: 0, GD: 0 }; let val = 0, cost = 0;
  for (const k in s) { for (const f in t) t[f] += s[k][f] || 0; const it = items[k]; if (it) { const n = tot(s[k]); val += n * (Number(it.price) || Number(it.mrp) || 0); cost += n * (Number(it.cost) || 0); } }
  $("floors").innerHTML = FLOORS.map(([c, n]) => `<button class="fl ${c === floor ? "on" : ""}" data-f="${c}"><b>${c}</b><span>${n} · ${t[c]}</span></button>`).join("");
  $("totPcs").textContent = (t.G + t.F1 + t.F2 + t.GD).toLocaleString("en-IN");
  $("totSub").textContent = `pieces · ${Object.keys(items).length} items`;
  $("net").textContent = `${inr(val) || "₹0"} at selling price` + (isOwner && cost ? ` · ${inr(cost)} at cost` : "");
}
$("floors").onclick = e => { const b = e.target.closest(".fl"); if (!b) return; floor = b.dataset.f; ls.set("asz_floor", floor); renderFloors(); };

function renderItems() {
  const s = stock(), q = norm($("search").value), cf = $("catF").value, s90 = soldMap(90);
  const list = Object.values(items).filter(it => (!cf || it.category === cf) && (!q || norm(it.name + " " + it.code + " " + (it.brand || "") + " " + (it.size || "")).includes(q))).sort((a, b) => a.name.localeCompare(b.name));
  if (!list.length) { $("items").innerHTML = `<div class="empty">${q || cf ? "No match" : "No items yet. Speak the first one."}</div>`; return; }
  $("items").innerHTML = list.slice(0, 400).map(it => {
    const c = s[it.code] || { G: 0, F1: 0, F2: 0, GD: 0 }, t = tot(c);
    return `<li data-code="${esc(it.code)}"><div class="grow">${esc(it.name)}${overQty(t, s90[it.code], it) ? ` <span class="new">▲ OVER QTY</span>` : ""}<div class="code">${esc(it.code)}${it.size ? " · " + esc(it.size) : ""}${it.price ? " · " + inr(it.price) : ""}${it.mrp ? " · MRP " + inr(it.mrp) : ""}${it.packSize ? " · box of " + esc(it.packSize) : ""}</div></div><div class="cnt"><span>${c.G}</span><span>${c.F1}</span><span>${c.F2}</span><span>${c.GD}</span><b>${t}</b></div></li>`;
  }).join("") + (list.length > 400 ? `<p class="sub">Showing 400 of ${list.length}. Search to narrow.</p>` : "");
}
$("search").oninput = renderItems; $("catF").onchange = renderItems;
$("items").onclick = e => { const li = e.target.closest("li[data-code]"); if (li) openItem(li.dataset.code); };

function entryLabel(e) { const it = items[e.code]; return `${e.qty > 0 ? "+" : "−"}${Math.abs(e.qty)} ${it ? it.name : e.code} (${e.floor})`; }
function renderRecent() {
  const r = entries.slice().sort((a, b) => b.at - a.at).slice(0, 15);
  $("recent").innerHTML = r.length ? r.map(e => { const it = items[e.code]; const mine = e.uid === user?.uid || isOwner;
    return `<li><span class="q" style="color:${e.qty < 0 ? "var(--red)" : "var(--green)"}">${e.qty > 0 ? "+" : "−"}${Math.abs(e.qty)}</span><div class="grow">${esc(it ? it.name : e.code)}<div class="code">${esc(e.floor)} · ${esc(e.reason || "count")} · ${new Date(e.at).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })}${e.staff ? " · " + esc(e.staff) : ""}</div></div>${mine ? `<button class="btn ghost" data-undo="${esc(e.id)}">Undo</button>` : ""}</li>`; }).join("") : `<div class="empty">Nothing counted yet</div>`;
}
$("recent").onclick = async e => { const id = e.target.dataset?.undo; if (!id) return; e.target.disabled = true; try { await deleteDoc(doc(db, "entries", id)); toast("Undone"); } catch (err) { e.target.disabled = false; toast("Undo failed: " + err.code); } };

// ---------- parsing ----------
function candidates(text, n = 40) {
  const A = new Set(norm(text).split(" ").filter(Boolean));
  return Object.values(items).map(it => { const B = norm(it.name + " " + (it.brand || "") + " " + (it.size || "") + " " + (it.color || "")).split(" "); let h = 0; for (const w of B) if (A.has(w)) h++; return { it, s: h / Math.max(B.length, 1) }; })
    .filter(x => x.s > 0).sort((a, b) => b.s - a.s).slice(0, n).map(x => x.it);
}
function matchCode(name, strict = .6) {
  const sw = norm(name).split(" ").filter(Boolean), best = candidates(name, 1)[0]; if (!best || !sw.length) return null;
  const iw = new Set(norm(best.name + " " + (best.brand || "") + " " + (best.size || "")).split(" ")); const hit = sw.filter(w => iw.has(w)).length;
  return hit / sw.length >= strict && hit >= Math.min(2, sw.length) ? best.code : null;
}
const FW = { G: /ground|neeche|niche|nichay/, F1: /first|pehli|pahli|pehla|upar/, F2: /second|dusri|doosri|dusra/, GD: /godown|godam|gowdown/ };
function floorIn(t) { for (const f in FW) if (FW[f].test(t)) return f; return null; }
function localParse(text) {
  let t = " " + norm(text) + " ", f = floor, toF = null, action = "add", reason = "count";
  const mv = t.match(/ (ground|neeche|niche|first|pehli|second|dusri|godown|godam)( floor)? (se|from) (ground|neeche|niche|first|pehli|second|dusri|godown|godam)/);
  if (mv) { f = floorIn(mv[1]); toF = floorIn(mv[4]); action = "transfer"; reason = "transfer"; t = t.replace(mv[0], " "); }
  else { const fl = floorIn(t); if (fl) f = fl; }
  if (action !== "transfer" && / (remove|hatao|hata|minus|kam|le gaya|bik gaya|bika|sold|nikal|nikalo|delete|becha|bech diya) /.test(t)) { action = "remove"; reason = / (galti|mistake|wrong|correction)/.test(t) ? "correction" : "sale"; }
  let mrp = null, price = null, cost = null, hsn = null, gst = null;
  t = t.replace(/ mrp (\d+)/, (m, n) => { mrp = +n; return " "; }).replace(/ (price|rate|daam|dam|selling) (\d+)/, (m, w, n) => { price = +n; return " "; }).replace(/ (cost|kharid|khareed|purchase|landing) (\d+)/, (m, w, n) => { cost = +n; return " "; }).replace(/ hsn (\d{4,8})/, (m, n) => { hsn = n; return " "; }).replace(/ gst (\d{1,2}) ?(percent)?/, (m, n) => { gst = +n; return " "; });
  let size = ""; t = t.replace(/ size (\w+)/, (m, n) => { size = n; return " "; });
  const W = Object.keys(NUM).join("|"), N = n => NUM[n] || +n;
  let qty = null; t = t.replace(new RegExp(" (\\d+|" + W + ") (piece|pieces|pcs|pc|pis|nos|peace|pair|pairs) "), (m, n) => { qty = N(n); return " "; });
  let boxes = null, perBox = null;
  t = t.replace(new RegExp(" (\\d+|" + W + ") (dabba|dabbe|dibba|dibbe|box|boxes|packet|packets|pack|packs) "), (m, n) => { boxes = N(n); return " "; });
  t = t.replace(new RegExp(" (?:har (?:dabbe|dibbe|box) (?:me|mein) )?(\\d+|" + W + ") (?:[a-z]+ )?(wale|wala|vale|vala|ki packing) "), (m, n) => { perBox = N(n); return " "; });
  t = t.replace(new RegExp(" har (?:dabbe|dibbe|box) (?:me|mein) (\\d+|" + W + ") "), (m, n) => { perBox = N(n); return " "; });
  if (boxes != null) qty = null;
  else if (qty == null) { const ns = [...t.matchAll(/ (\d+)(?= )/g)]; if (ns.length) { const l = ns[ns.length - 1]; qty = +l[1]; t = t.slice(0, l.index) + t.slice(l.index + l[0].length); } }
  if (qty == null && boxes == null) for (const w in NUM) if (t.includes(" " + w + " ")) { qty = NUM[w]; t = t.replace(" " + w + " ", " "); break; }
  let name = t; for (let k = 0; k < 2; k++) name = name.replace(/ (ground|neeche|niche|first|pehli|pahli|upar|second|dusri|doosri|godown|godam|floor|par|pe|ka|ki|ke|hai|hain|piece|pieces|pcs|remove|hatao|minus|customer|le gaya|bik gaya|bika|sold|nikal|nikalo|add|plus|jodo|mrp|price|pada|padi|pade|rakha|rakhe|isme|usme|aur|wale|wala|har|me|mein|bhai|ye|yeh|wo|vo|is|ek|se|from|galti|correction) /g, " "); name = name.replace(/\s+/g, " ").trim();
  const code = matchCode(name);
  return [{ action, reason, code, newItem: code ? null : { name: name.replace(/\b\w/g, c => c.toUpperCase()).replace(/\b([A-Za-z]{2})\b/g, w => w.toUpperCase()), brand: "", category: catFor(name), size, color: "" }, floor: f, toFloor: toF, qty, boxes, perBox, mrp, price, cost, hsn, gst }];
}

async function gemini(parts, { model = "gemini-flash-lite-latest", fallback = "gemini-flash-latest" } = {}) {
  if (!geminiKey) throw new Error("no key");
  for (const m of [model, fallback]) {
    try {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`, { method: "POST", headers: { "content-type": "application/json", "x-goog-api-key": geminiKey }, body: JSON.stringify({ contents: [{ role: "user", parts }], generationConfig: { responseMimeType: "application/json", temperature: 0.1 } }) });
      const j = await r.json(); if (!r.ok) throw new Error(j.error?.message || r.status);
      const txt = (j.candidates?.[0]?.content?.parts || []).map(p => p.text || "").join("");
      return JSON.parse(txt);
    } catch (e) { if (m === fallback) throw e; }
  }
}
const RULES = `You are the stock assistant of A Sports Zone, a sports shop in Jodhpur, India. The team speaks Hindi, English or Hinglish; the text is speech-to-text and may have errors or Devanagari.
Floors: G = ground/neeche, F1 = first/pehli/upar, F2 = second/dusri, GD = godown/godam.
Actions:
- "add" (reason "count") for stock counted or found. Default.
- "remove" for sold/taken: bik gaya, becha, customer le gaya, sold, nikal do, hatao, minus, kam karo -> reason "sale"; if they say galti/mistake/wrong entry -> reason "correction".
- "transfer" when moving stock between floors, e.g. "godown se ground 5 piece" -> floor GD, toFloor G.
Quantities: qty = pieces. Hindi number words count (ek, do, teen, char, paanch, chhe, saat, aath, nau, das, barah/dozen=12, bees, pachas). Boxes: "10 dabbe, har dabbe me 6" or "10 dabbe 6 wale" -> boxes 10, perBox 6, qty 60. If only boxes are said and the known item has packSize, perBox = packSize. Pairs count as pieces.
Prices: "MRP X" -> mrp. "price/rate/daam/bechne ka/selling X" -> price (selling price, NEVER mrp). "MRP nahi, price X" -> price. "cost/kharid/purchase/landing X" -> cost. "HSN X" -> hsn. "GST X" -> gst (percent).
Same item said several times on the same floor ("is shelf me 6 aur us shelf me 2") -> ONE line with the total. Long rambling speech: ignore filler and repeats; the last number said for a thing wins.
Item names: short and clean, brand first, then model and key spec (size, color if said), e.g. "SS Red Devil", "Yonex Mavis 350 Shuttlecock", "Nivia Storm Football Size 5". Pick a known item's code ONLY if it is clearly the same item (same size/color when said); otherwise code null and give newItem.
Category: one of ${Object.keys(CATS).join(", ")}. Cricket gear incl. bats, pads, thigh pads, gloves, guards, helmets, kit bags and brands like SS, SG, Kookaburra, GM, MRF, Spartan, SF, BDM, DSC. Balls of any sport except footballs go to Balls; footballs to Football.`;
async function aiParse(text) {
  const c = candidates(text).map(it => ({ code: it.code, name: it.name, brand: it.brand || "", size: it.size || "", color: it.color || "", packSize: it.packSize || null }));
  const r = await gemini([{ text: `${RULES}
Current floor (use unless the speech names another): ${floor}.
Known items that may match: ${JSON.stringify(c)}
Speech: ${JSON.stringify(text)}
Answer only JSON: {"lines":[{"action","reason","code","newItem":{"name","brand","category","size","color"},"floor","toFloor","qty","boxes","perBox","mrp","price","cost","hsn","gst"}]}` }]);
  return Array.isArray(r?.lines) ? r.lines : [];
}
function combine(list) { const out = []; for (const p of list) { const k = [p.action, p.code || "new:" + norm(p.newItem?.name), p.floor, p.toFloor || ""].join("|"); const o = out.find(x => x._k === k); if (o) { o.qty += p.qty; o.boxes = p.boxes && o.perBox === p.perBox ? (o.boxes || 0) + p.boxes : null; o.mrp ??= p.mrp; o.price ??= p.price; o.cost ??= p.cost; } else out.push({ ...p, _k: k }); } return out; }

async function handle(text) {
  text = text.trim(); if (!text) return; $("heard").textContent = "“" + text + "” …"; let lines = [];
  if (geminiKey) { try { lines = await aiParse(text); } catch (_) { lines = []; } }
  if (!lines.length) lines = localParse(text);
  lastSaid = text;
  pending = combine(lines.map(l => {
    const code = l.code && items[l.code] ? l.code : null, boxes = parseInt(l.boxes) || null, perBox = parseInt(l.perBox) || (boxes && code ? Number(items[code].packSize) || null : null);
    const qty = boxes ? (perBox ? boxes * perBox : boxes) : Math.max(1, Math.abs(parseInt(l.qty) || 1));
    const action = ["remove", "transfer"].includes(l.action) ? l.action : "add";
    const fl = FLOORS.some(f => f[0] === l.floor) ? l.floor : floor, toF = FLOORS.some(f => f[0] === l.toFloor) ? l.toFloor : null;
    return { action: action === "transfer" && !toF ? "add" : action, reason: action === "remove" ? (l.reason === "correction" ? "correction" : "sale") : action === "transfer" ? "transfer" : "count", code, newItem: code ? null : { name: "", brand: "", category: "Other", size: "", color: "", ...(l.newItem || {}), name: String(l.newItem?.name || text).slice(0, 80) }, floor: fl, toFloor: toF, qty, boxes, perBox, mrp: l.mrp ? +l.mrp : null, price: l.price ? +l.price : null, cost: l.cost ? +l.cost : null, hsn: l.hsn ? String(l.hsn) : null, gst: l.gst != null && l.gst !== "" ? +l.gst : null };
  }));
  for (const p of pending) if (!p.code) {
    if (!CATS[p.newItem.category] || p.newItem.category === "Other") p.newItem.category = catFor(p.newItem.name + " " + (p.newItem.brand || ""));
    const sameName = matchCode(p.newItem.name, .9); if (sameName) { p.code = sameName; p.newItem = null; continue; }
    if (p.hsn == null) { const tx = taxFor(p.newItem.name, p.newItem.category, p.price || p.mrp); p.hsn = tx.hsn; if (p.gst == null) p.gst = tx.gst; p.guess = tx.check; }
  }
  $("heard").textContent = "“" + text + "”"; renderSlip();
}

// ---------- slip ----------
function renderSlip() {
  if (!pending.length) { $("slip").innerHTML = ""; return; }
  const opts = Object.values(items).sort((a, b) => a.name.localeCompare(b.name));
  $("slip").innerHTML = `<div class="slip">${pending.map((p, i) => { const it = p.code ? items[p.code] : null;
    const tg = p.action === "transfer" ? `<span class="tag mov">${p.qty} → ${p.toFloor}</span>` : `<span class="tag ${p.action === "add" ? "add" : "rem"}">${p.action === "add" ? "+" : "−"}${p.qty}</span>`;
    return `<div class="line">${tg}<div><b>${esc(it ? it.name : p.newItem.name)}</b>${it ? "" : `<span class="new">NEW</span>`}<div class="code">${p.boxes && p.perBox ? p.boxes + " box × " + p.perBox + " = " + p.qty + " pcs · " : ""}${esc(p.floor)}${p.action === "remove" ? " · " + p.reason : ""}${it ? " · " + esc(it.code) : " · " + esc(p.newItem.category)}${p.mrp ? " · MRP " + inr(p.mrp) : ""}${p.price ? " · Price " + inr(p.price) : ""}${p.cost ? " · Cost " + inr(p.cost) : ""}${p.hsn ? " · HSN " + esc(p.hsn) : ""}${p.gst != null ? " · GST " + esc(p.gst) + "%" : ""}${p.guess ? " (check HSN)" : ""}</div></div>
    <details style="grid-column:1/-1"><summary class="sub">Fix this line</summary><div class="edit" style="margin-top:6px">
    <div><label>Item</label><select data-i="${i}" data-k="code"><option value="">New: ${esc(p.newItem?.name || "")}</option>${opts.map(o => `<option value="${esc(o.code)}" ${o.code === p.code ? "selected" : ""}>${esc(o.name)}</option>`).join("")}</select></div>
    ${p.code ? "" : `<div><label>New name</label><input data-i="${i}" data-k="name" value="${esc(p.newItem.name)}"></div><div><label>Category</label><select data-i="${i}" data-k="category">${Object.keys(CATS).map(c => `<option ${c === p.newItem.category ? "selected" : ""}>${c}</option>`).join("")}</select></div><div><label>Size</label><input data-i="${i}" data-k="size" value="${esc(p.newItem.size || "")}"></div>`}
    <div><label>Action</label><select data-i="${i}" data-k="action">${[["add", "Add"], ["remove", "Sold / remove"], ["transfer", "Move floor"]].map(([v, l]) => `<option value="${v}" ${p.action === v ? "selected" : ""}>${l}</option>`).join("")}</select></div>
    <div><label>Qty (pieces)</label><input type="number" min="1" data-i="${i}" data-k="qty" value="${p.qty}"></div>
    <div><label>Boxes</label><input type="number" min="0" data-i="${i}" data-k="boxes" value="${p.boxes ?? ""}"></div>
    <div><label>Per box</label><input type="number" min="0" data-i="${i}" data-k="perBox" value="${p.perBox ?? ""}"></div>
    <div><label>Floor</label><select data-i="${i}" data-k="floor">${FLOORS.map(([c]) => `<option ${c === p.floor ? "selected" : ""}>${c}</option>`).join("")}</select></div>
    ${p.action === "transfer" ? `<div><label>To floor</label><select data-i="${i}" data-k="toFloor">${FLOORS.map(([c]) => `<option ${c === p.toFloor ? "selected" : ""}>${c}</option>`).join("")}</select></div>` : ""}
    <div><label>MRP</label><input type="number" data-i="${i}" data-k="mrp" value="${p.mrp ?? ""}"></div>
    <div><label>Selling price</label><input type="number" data-i="${i}" data-k="price" value="${p.price ?? ""}"></div>
    <div><label>Cost price</label><input type="number" data-i="${i}" data-k="cost" value="${p.cost ?? ""}"></div>
    <div><label>HSN</label><input data-i="${i}" data-k="hsn" value="${esc(p.hsn ?? "")}"></div>
    <div><label>GST %</label><input type="number" data-i="${i}" data-k="gst" value="${p.gst ?? ""}"></div>
    <div style="align-self:end"><button class="btn ghost" data-drop="${i}" style="width:100%">Remove line</button></div></div></details></div>`; }).join("")}
    <div class="row"><button class="btn ok" id="save">Save</button><button class="btn ghost" id="cancel">Cancel</button></div></div>`;
}
$("slip").onchange = e => { const el = e.target, i = el.dataset.i, k = el.dataset.k; if (i == null) return; const p = pending[i], v = el.value;
  if (k === "code") { p.code = v || null; if (!v) p.newItem ??= { name: lastSaid, category: "Other" }; }
  else if (["name", "category", "size"].includes(k)) p.newItem[k] = v;
  else if (k === "qty") p.qty = Math.max(1, parseInt(v) || 1);
  else if (["mrp", "price", "cost", "gst"].includes(k)) p[k] = v !== "" ? +v : null;
  else if (k === "hsn") { p.hsn = v.trim() || null; p.guess = false; }
  else if (k === "boxes" || k === "perBox") { p[k] = parseInt(v) || null; if (p.boxes && p.perBox) p.qty = p.boxes * p.perBox; }
  else if (k === "action") { p.action = v; p.reason = v === "remove" ? "sale" : v === "transfer" ? "transfer" : "count"; if (v === "transfer" && !p.toFloor) p.toFloor = p.floor === "GD" ? "G" : "GD"; }
  else p[k] = v;
  renderSlip(); };
$("slip").onclick = async e => {
  const d = e.target.dataset?.drop; if (d != null) { pending.splice(+d, 1); renderSlip(); return; }
  if (e.target.id === "cancel") { pending = []; renderSlip(); return; }
  if (e.target.id !== "save") return;
  e.target.disabled = true; const batch = Date.now() + "-" + Math.random().toString(36).slice(2, 6); let done = 0; const newTags = [];
  try {
    for (const p of pending) {
      let code = p.code;
      if (!code) code = await createItem({ name: (p.newItem.name || "Item").trim(), brand: p.newItem.brand || "", category: p.newItem.category || "Other", size: p.newItem.size || "", color: p.newItem.color || "", mrp: p.mrp, price: p.price, cost: p.cost, hsn: p.hsn, gst: p.gst, hsnCheck: !!p.guess, packSize: p.perBox || null });
      else await patchItem(code, p);
      const base = { code, staff: staff || "", uid: user.uid, email: user.email, said: lastSaid.slice(0, 300), batch, isNew: !p.code, boxes: p.boxes || null, perBox: p.perBox || null, at: Date.now() };
      if (p.action === "transfer") {
        await addDoc(collection(db, "entries"), { ...base, floor: p.floor, qty: -p.qty, reason: "transfer", to: p.toFloor });
        await addDoc(collection(db, "entries"), { ...base, floor: p.toFloor, qty: p.qty, reason: "transfer", from: p.floor });
        moveTagged(code, p.floor, p.toFloor, p.qty); // tags travel with the pieces, never printed again
      } else await addDoc(collection(db, "entries"), { ...base, floor: p.floor, qty: p.action === "remove" ? -p.qty : p.qty, reason: p.reason });
      if (p.action === "add" && p.qty > 0) newTags.push({ code, n: p.qty, fl: p.floor });
      done++;
    }
    pending = []; renderSlip(); $("typed").value = ""; toast("Saved ✓");
  } catch (err) { e.target.disabled = false; pending = pending.slice(done); renderSlip(); toast("Save failed: " + (err.code || err.message) + ". Saved lines were removed from the slip.", 5000); }
  if (newTags.length) autoTags(newTags, "tags-" + todayStr() + "-" + batch.slice(-4));
};
async function nextCode(cat) {
  const pre = CATS[cat] || "OTH";
  try { const n = await runTransaction(db, async tx => { const ref = doc(db, "config", "counter"); const s = await tx.get(ref); const v = (Number(s.data()?.n) || 0) + 1; tx.set(ref, { n: v }, { merge: true }); return v; }); return pre + "-" + String(n).padStart(4, "0"); }
  catch (_) { return pre + "-X" + Date.now().toString(36).slice(-5).toUpperCase(); } // offline fallback, still unique
}
async function createItem(f) { const code = await nextCode(f.category); const it = { ...f, tagged: {}, createdBy: staff || "", createdAt: Date.now() }; await setDoc(doc(db, "items", code), it); items[code] = { ...it, code }; return code; }
async function patchItem(code, p) { const up = {}; for (const k of ["mrp", "price", "cost", "hsn", "gst"]) if (p[k] != null) up[k] = p[k]; if (p.hsn) up.hsnCheck = false; if (p.perBox && p.perBox !== items[code]?.packSize) up.packSize = p.perBox; if (Object.keys(up).length) await updateDoc(doc(db, "items", code), up); }

$("typeForm").onsubmit = e => { e.preventDefault(); handle($("typed").value); };

// ---------- voice ----------
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
function listen(btn, onText, onPartial) {
  if (!SR) { toast("Voice needs Chrome. You can type, or use the keyboard mic.", 4000); return null; }
  const r = new SR(); r.lang = $("lang").value; r.interimResults = true; r.continuous = true; r.maxAlternatives = 1;
  let finalText = "", silence;
  const stopSoon = () => { clearTimeout(silence); silence = setTimeout(() => r.stop(), 2200); };
  r.onresult = ev => { let interim = ""; for (let i = ev.resultIndex; i < ev.results.length; i++) { const t = ev.results[i][0].transcript; if (ev.results[i].isFinal) finalText += " " + t; else interim += t; } onPartial?.((finalText + " " + interim).trim()); stopSoon(); };
  r.onerror = ev => { if (ev.error === "not-allowed") toast("Mic blocked. Allow the microphone for this app in Chrome settings.", 5000); else if (ev.error !== "no-speech" && ev.error !== "aborted") toast("Mic error: " + ev.error); };
  r.onend = () => { clearTimeout(silence); btn.classList.remove("live"); if (finalText.trim()) onText(finalText.trim()); };
  btn.classList.add("live"); try { r.start(); } catch (_) { btn.classList.remove("live"); return null; }
  silence = setTimeout(() => r.stop(), 7000); // stop if nothing is said
  return r;
}
let rec = null;
$("micBtn").onclick = () => { if (rec) { rec.stop(); rec = null; return; } rec = listen($("micBtn"), t => { rec = null; handle(t); }, t => $("heard").textContent = t || "Listening…"); if (rec) $("heard").textContent = "Listening… speak, then pause."; };

// ---------- item sheet ----------
function openItem(code) {
  const it = items[code]; if (!it) return; const c = stock()[code] || { G: 0, F1: 0, F2: 0, GD: 0 }, s90 = soldMap(90);
  const F = [["name", "Name"], ["brand", "Brand"], ["size", "Size"], ["color", "Color / pattern"], ["mrp", "MRP"], ["price", "Selling price"], ...(isOwner ? [["cost", "Cost price"]] : []), ["packSize", "Pieces per box"], ["hsn", "HSN"], ["gst", "GST %"], ["supplier", "Supplier"]];
  const others = Object.values(items).filter(o => o.code !== code).sort((a, b) => a.name.localeCompare(b.name));
  $("sheet").innerHTML = `<div class="top"><div><h2 style="margin:0">${esc(it.name)}</h2><div class="code">${esc(code)} · ${esc(it.category)}${overQty(tot(c), s90[code], it) ? ` · <span class="new">▲ OVER QTY</span>` : ""}</div></div><button class="btn ghost" id="shClose">Close</button></div>
  <div class="nums">${FLOORS.map(([f]) => `<div>${c[f]}<small>${f}</small></div>`).join("")}<div style="color:var(--green)">${tot(c)}<small>total</small></div><div>${s90[code] || 0}<small>sold 90d</small></div></div>
  <div class="row" style="margin-top:0"><button class="btn ok" data-q="1">+1 on ${floor}</button><button class="btn bad" data-q="-1">Sold 1 from ${floor}</button><button class="btn ghost" id="shTag1">Reprint 1 tag</button>${isOwner ? `<button class="btn ghost" id="shTags">Reprint all tags</button>` : ""}</div>
  ${it.hsnCheck ? `<p class="err">HSN/GST set by rule. Please confirm once with your CA.</p>` : ""}
  <div class="edit" style="margin-top:12px"><div><label>Category</label><select id="e_category">${Object.keys(CATS).map(k => `<option ${k === it.category ? "selected" : ""}>${k}</option>`).join("")}</select></div>${F.map(([k, l]) => `<div><label>${l}</label><input id="e_${k}" value="${esc(it[k] ?? "")}"></div>`).join("")}</div>
  <div class="row"><button class="btn dark" id="shSave">Save item</button></div>
  <h3 style="margin-top:18px">Merge a duplicate into this item</h3><p class="sub" style="margin:0 0 6px">Its counts move here, then the duplicate is deleted. Barcode of this item stays.</p>
  <div style="display:flex;gap:8px"><select id="mFrom"><option value="">Choose duplicate…</option>${others.map(o => `<option value="${esc(o.code)}">${esc(o.name)} · ${esc(o.code)}</option>`).join("")}</select><button class="btn dark" id="mGo">Merge</button></div>`;
  $("sheet").hidden = false; $("sheet").dataset.code = code;
}
$("sheet").onclick = async e => {
  const code = $("sheet").dataset.code, it = items[code]; const t = e.target;
  if (t.id === "shClose") { $("sheet").hidden = true; return; }
  if (t.dataset.q) { const q = +t.dataset.q; t.disabled = true; try { await addDoc(collection(db, "entries"), { code, floor, qty: q, reason: q < 0 ? "sale" : "count", staff, uid: user.uid, email: user.email, said: q < 0 ? "Sold 1 (button)" : "+1 (button)", batch: "btn-" + Date.now(), at: Date.now() }); toast(q < 0 ? "Sold 1 ✓" : "+1 ✓"); openItem(code); } catch (err) { toast("Failed: " + err.code); t.disabled = false; } return; }
  if (t.id === "shTags") { tagsPdf({ only: code }); return; }
  if (t.id === "shTag1") { tagsPdf({ only: code, one: true }); return; }
  if (t.id === "shSave") {
    const up = { category: $("e_category").value, hsnCheck: false }; for (const k of ["name", "brand", "size", "color", "hsn", "supplier"]) if ($("e_" + k)) up[k] = $("e_" + k).value.trim();
    for (const k of ["mrp", "price", "cost", "packSize", "gst"]) if ($("e_" + k)) { const v = $("e_" + k).value.trim(); up[k] = v === "" ? null : +v; }
    if (!up.name) { toast("Name cannot be empty"); return; }
    try { await updateDoc(doc(db, "items", code), up); toast("Saved ✓"); } catch (err) { toast("Save failed: " + err.code); } return;
  }
  if (t.id === "mGo") {
    const from = $("mFrom").value; if (!from) { toast("Choose the duplicate first"); return; }
    t.disabled = true; t.textContent = "Merging…";
    try {
      const s = await getDocs(query(collection(db, "entries"), where("code", "==", from)));
      for (const d of s.docs) await updateDoc(doc(db, "entries", d.id), { code, mergedFrom: from });
      const b = items[from], up = {}; for (const k of ["mrp", "price", "cost", "packSize", "brand", "size", "color", "hsn", "gst", "supplier"]) if ((it[k] == null || it[k] === "") && b?.[k] != null && b[k] !== "") up[k] = b[k];
      if (Object.keys(up).length) await updateDoc(doc(db, "items", code), up);
      await deleteDoc(doc(db, "items", from)); toast("Merged ✓"); setTimeout(() => openItem(code), 300);
    } catch (err) { t.disabled = false; t.textContent = "Merge"; toast("Merge failed: " + err.code); }
  }
};

// ---------- barcode tags (50 x 25 mm) ----------
// Each item gets ONE code (made once, at creation, from a locked counter). Each piece gets ONE tag:
// tags print automatically on save, and items.tagged[floor] counts them, so no button prints them twice.
async function drawTags(list, fileName) { // list: [{ it, n, fl }]
  try { if (!window.jspdf) await loadLib("./vendor/jspdf.umd.min.js"); if (!window.JsBarcode) await loadLib("./vendor/JsBarcode.all.min.js"); }
  catch (_) { toast("Could not load the tag maker. Check internet."); return false; }
  const pdf = new window.jspdf.jsPDF({ orientation: "landscape", unit: "mm", format: [25, 50] }), cv = document.createElement("canvas"); let first = true;
  for (const { it, n, fl } of list) {
    window.JsBarcode(cv, it.code, { format: "CODE128", displayValue: false, margin: 0, height: 50, width: 2 }); const img = cv.toDataURL("image/png");
    const pr = it.price ? "Rs. " + it.price : (it.mrp ? "MRP Rs. " + it.mrp : ""), nm = (it.name + (it.size ? " " + it.size : "")).replace(/[^\x20-\x7e]/g, "").slice(0, 32);
    for (let i = 0; i < n; i++) {
      if (!first) pdf.addPage([25, 50], "landscape"); first = false;
      pdf.setFont("helvetica", "bold"); pdf.setFontSize(7.5); pdf.text(nm, 2, 4); pdf.addImage(img, "PNG", 2, 5.2, 46, 10.5);
      pdf.setFontSize(8); pdf.text(it.code, 2, 19.6); pdf.setFontSize(9); pdf.text(pr, 48, 19.6, { align: "right" });
      pdf.setFont("helvetica", "normal"); pdf.setFontSize(5.5); pdf.text("A SPORTS ZONE", 2, 23.4); pdf.text(fl || "", 48, 23.4, { align: "right" });
    }
  }
  pdf.save(fileName + ".pdf");
  return true;
}
function markTagged(code, fl, n) { return updateDoc(doc(db, "items", code), { ["tagged." + fl]: increment(n) }).catch(() => {}); }
function moveTagged(code, from, to, n) { return updateDoc(doc(db, "items", code), { ["tagged." + from]: increment(-n), ["tagged." + to]: increment(n) }).catch(() => {}); }
async function autoTags(lines, fileName) { // right after a save: tags only for the pieces just added
  const list = lines.map(l => ({ it: items[l.code] || { code: l.code, name: l.code }, n: l.n, fl: l.fl })), total = list.reduce((a, l) => a + l.n, 0);
  if (total > 3000) { toast(total + " tags is too many at once. Use the floor button item by item.", 4000); return; }
  if (await drawTags(list, fileName)) { for (const l of lines) await markTagged(l.code, l.fl, l.n); toast(total + " barcode tags ready — print the PDF now", 4000); }
}
async function tagsPdf({ all = false, only = null, one = false } = {}) {
  const s = stock(), list = []; let total = 0;
  for (const it of Object.values(items).sort((a, b) => a.code.localeCompare(b.code))) {
    if (only && it.code !== only) continue;
    const have = Math.max(0, (s[it.code]?.[floor]) || 0), done = all || only ? 0 : Math.max(0, Number(it.tagged?.[floor]) || 0), n = one ? 1 : only ? Math.max(1, tot(s[it.code])) : have - done;
    if (n > 0) { list.push({ it, n, have, fl: only ? "" : floor }); total += n; }
  }
  if (!total) { toast("All pieces on floor " + floor + " already have tags ✓"); return; }
  if (total > 3000) { toast(total + " labels is too many at once. Print item by item.", 4000); return; }
  if ((all || (only && !one)) && !confirm("This REPRINTS " + total + " tags that were already printed. Duplicate tags can cause confusion. Continue?")) return;
  toast("Making " + total + " tags…");
  if (!await drawTags(list, only ? `tag-${only}${one ? "-1" : ""}` : `tags-${floor}-${todayStr()}`)) return;
  if (!only && !all) for (const { it, have } of list) { try { await updateDoc(doc(db, "items", it.code), { ["tagged." + floor]: have }); } catch (_) {} }
  toast(total + " tags ready (50×25 mm)");
}
$("tagBtn").onclick = () => tagsPdf(); $("tagAll").onclick = () => { if (!isOwner) { toast("Only Gaurav can reprint tags"); return; } tagsPdf({ all: true }); };

// ---------- scan tag ----------
let scanStream = null, scanLoop = null;
$("scanBtn").onclick = async () => {
  if (!("BarcodeDetector" in window)) { toast("Scanning needs Chrome on Android. Search the code instead.", 4000); return; }
  $("scanner").hidden = false; $("scanMsg").textContent = "Point the camera at the barcode on the tag.";
  try {
    scanStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } }); const v = $("video"); v.srcObject = scanStream; await v.play();
    const det = new BarcodeDetector({ formats: ["code_128", "ean_13", "qr_code"] });
    scanLoop = setInterval(async () => { try { const r = await det.detect(v); if (r.length) { const code = r[0].rawValue.trim().toUpperCase(); if (items[code]) { stopScan(); openItem(code); } else $("scanMsg").textContent = "Code " + code + " is not in stock list."; } } catch (_) {} }, 300);
  } catch (e) { $("scanMsg").textContent = "Camera not allowed: " + (e.message || e.name); }
};
function stopScan() { clearInterval(scanLoop); scanStream?.getTracks().forEach(t => t.stop()); scanStream = null; $("scanner").hidden = true; }
$("scanClose").onclick = stopScan;

// ---------- Gaurav panel ----------
$("ownerBtn").onclick = () => { if (ownerOpen) { $("owner").scrollIntoView({ behavior: "smooth" }); return; } $("ownLock").hidden = false; $("ownPass").value = ""; $("ownErr").textContent = ""; setTimeout(() => $("ownPass").focus(), 50); };
$("ownCancel").onclick = () => $("ownLock").hidden = true;
$("ownForm").onsubmit = async e => { e.preventDefault(); if (!isOwner || await sha($("ownPass").value.trim()) !== OWNER_HASH) { $("ownErr").textContent = "Wrong password"; return; }
  ownerOpen = true; $("ownLock").hidden = true; $("owner").hidden = false; if (!$("oDay").value) $("oDay").value = todayStr(); renderOwner(); renderAccess(); $("owner").scrollIntoView({ behavior: "smooth" }); };
$("oClose").onclick = () => { ownerOpen = false; $("owner").hidden = true; $("oSum").hidden = true; };
$("oDay").onchange = () => { $("oSum").hidden = true; renderOwner(); };
$("mvDays").onchange = renderMovers;

function dayData() {
  const d = $("oDay").value || todayStr(), start = new Date(d + "T00:00:00").getTime(), end = start + 864e5, by = {};
  for (const e of entries.filter(x => x.at >= start && x.at < end).sort((a, b) => a.at - b.at)) {
    const n = e.staff || e.email || "Unknown", s = (by[n] ??= { add: 0, rem: 0, sold: 0, moved: 0, newItems: new Set(), cats: {}, phrases: {} });
    const it = items[e.code], cat = it?.category || "Other", q = Number(e.qty) || 0, c = (s.cats[cat] ??= { add: 0, rem: 0 });
    if (e.reason === "transfer") { if (q > 0) s.moved += q; }
    else if (q > 0) { s.add += q; c.add += q; } else { s.rem += -q; c.rem += -q; if (e.reason === "sale") s.sold += -q; }
    if (e.isNew) s.newItems.add(e.code);
    const k = e.batch || e.id, ph = (s.phrases[k] ??= { at: e.at, said: e.said || "", res: [] }); ph.res.push(entryLabel(e));
  }
  return by;
}
function renderOwner() {
  if (!ownerOpen) return; renderMovers(); const by = dayData(), names = Object.keys(by);
  $("oBody").innerHTML = names.length ? `<div class="scards">${names.map(n => { const s = by[n], ph = Object.values(s.phrases).sort((a, b) => b.at - a.at);
    return `<div class="scard"><h3>${esc(n)}</h3><div class="nums"><div style="color:var(--green)">+${s.add}<small>added</small></div><div style="color:var(--red)">−${s.rem}<small>removed (${s.sold} sold)</small></div><div>${s.moved}<small>moved</small></div><div>${s.newItems.size}<small>new items</small></div></div>
    <table class="ctab">${Object.entries(s.cats).sort((a, b) => (b[1].add + b[1].rem) - (a[1].add + a[1].rem)).map(([c, v]) => `<tr><td>${esc(c)}</td><td style="color:var(--green)">+${v.add}</td><td style="color:var(--red)">${v.rem ? "−" + v.rem : ""}</td></tr>`).join("")}</table>
    <details style="margin-top:8px"><summary class="sub">What ${esc(n)} said (${ph.length})</summary>${ph.slice(0, 100).map(p => `<p class="said">${new Date(p.at).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })} · <b>“${esc(p.said || "edit")}”</b> → ${esc(p.res.join(", "))}</p>`).join("")}</details></div>`; }).join("")}</div>` : `<div class="empty">No stock entries on this day</div>`;
}
$("oAi").onclick = async () => {
  const by = dayData(); $("oSum").hidden = false;
  if (!Object.keys(by).length) { $("oSum").textContent = "No entries on this day."; return; }
  if (!geminiKey) { $("oSum").textContent = "Save the Gemini AI key in Settings first."; return; }
  const data = Object.fromEntries(Object.entries(by).map(([n, s]) => [n, { added: s.add, removed: s.rem, sold: s.sold, moved: s.moved, newItems: s.newItems.size, byCategory: s.cats, said: Object.values(s.phrases).slice(-40).map(p => p.said + " => " + p.res.join(", ")) }]));
  const noPrice = Object.values(items).filter(i => !i.price && !i.mrp).length, check = Object.values(items).filter(i => i.hsnCheck).length;
  $("oSum").textContent = "Thinking…"; $("oAi").disabled = true;
  try { const r = await gemini([{ text: `Write a short stock-taking report for Gaurav, owner of A Sports Zone (sports shop, Jodhpur). Plain simple English, at most 10 short lines, no markdown. For each team member: pieces added, removed/sold, moved, main categories, and anything odd (big removals, many corrections, unclear speech). End with one line of what to fix today. Items with no price: ${noPrice}. Items whose HSN needs confirming: ${check}. Day: ${$("oDay").value}. Data: ${JSON.stringify(data).slice(0, 15000)}. Answer JSON {"report": "..."}` }], { model: "gemini-flash-latest", fallback: "gemini-flash-lite-latest" });
    $("oSum").textContent = r.report || "No summary."; }
  catch (e) { $("oSum").textContent = "AI summary failed: " + e.message; } finally { $("oAi").disabled = false; }
};
function renderMovers() {
  const days = +$("mvDays").value, s = stock(), sold = soldMap(days), s90 = soldMap(90);
  const rows = Object.values(items).map(it => { const st = tot(s[it.code]), sd = sold[it.code] || 0, left = sd ? Math.round(st / (sd / days)) : null; return { it, st, sd, left }; });
  const since = Date.now() - days * 864e5;
  const fast = rows.filter(r => r.sd > 0).sort((a, b) => b.sd - a.sd).slice(0, 15);
  const valOf = r => r.st * (Number(r.it.cost) || Number(r.it.price) || Number(r.it.mrp) || 0);
  const slow = rows.filter(r => r.st > 0 && !r.sd && (r.it.createdAt || 0) < since).sort((a, b) => valOf(b) - valOf(a)).slice(0, 15);
  const catS = {}; for (const r of rows) { const k = r.it.category || "Other"; catS[k] = (catS[k] || 0) + r.sd; }
  const li = (r, x) => `<tr><td style="text-align:left">${esc(r.it.name)}${overQty(r.st, s90[r.it.code], r.it) ? ` <span class="new">▲ OVER QTY</span>` : ""}<div class="code">${esc(r.it.code)}</div></td><td>${r.sd}</td><td>${r.st}</td><td>${x}</td></tr>`;
  $("movers").innerHTML = `<div class="scards"><div class="scard"><h3>Selling fast</h3>${fast.length ? `<table class="ctab"><tr class="sub"><td style="text-align:left">Item</td><td>Sold</td><td>Stock</td><td>Days left</td></tr>${fast.map(r => li(r, r.left == null ? "" : `<b style="color:${r.left < 15 ? "var(--red)" : "inherit"}">${r.left}${r.left < 15 ? " · reorder" : ""}</b>`)).join("")}</table>` : `<p class="sub">No sales yet in this period. Sales count when the team says “bik gaya” or press Sold.</p>`}</div>
  <div class="scard"><h3 style="color:var(--red)">● Not selling: sell fast</h3>${slow.length ? `<table class="ctab"><tr class="sub"><td style="text-align:left">Item</td><td>Sold</td><td>Stock</td><td>Value</td></tr>${slow.map(r => li(r, inr(valOf(r)))).join("")}</table><p class="sub">Put on offer, display in front, or push online.</p>` : `<p class="sub">Nothing stuck in this period.</p>`}</div>
  <div class="scard"><h3>Sales by category</h3><table class="ctab">${Object.entries(catS).filter(x => x[1]).sort((a, b) => b[1] - a[1]).map(([c, v]) => `<tr><td style="text-align:left">${esc(c)}</td><td>${v} pcs</td></tr>`).join("") || `<tr><td class="sub">No sales yet</td></tr>`}</table></div></div>`;
}

// supplier bill
const BF = [["name", "Item"], ["qty", "Qty"], ["cost", "Cost"], ["mrp", "MRP"], ["price", "Sell"], ["hsn", "HSN"], ["gst", "GST%"], ["category", "Category"]];
function renderBill() {
  $("bInstrRow").hidden = $("bSaveRow").hidden = !bill.length; if (!bill.length) { $("bLines").innerHTML = ""; return; }
  const totc = bill.reduce((s, l) => s + (Number(l.qty) || 0) * (Number(l.cost) || 0), 0);
  $("bLines").innerHTML = `<div class="scroll"><table class="ctab" style="min-width:780px"><tr>${BF.map(f => `<td class="sub" style="text-align:left">${f[1]}</td>`).join("")}<td class="sub">Match</td><td></td></tr>${bill.map((l, i) => `<tr>${BF.map(([k]) => `<td style="text-align:left">${k === "category" ? `<select data-b="${i}" data-k="category">${Object.keys(CATS).map(c => `<option ${c === l.category ? "selected" : ""}>${c}</option>`).join("")}</select>` : `<input data-b="${i}" data-k="${k}" value="${esc(l[k] ?? "")}" style="padding:6px;${k === "name" ? "min-width:190px" : "width:78px"}">`}</td>`).join("")}<td class="sub">${l.code && items[l.code] ? esc(l.code) : "NEW"}</td><td><button class="btn ghost" data-del="${i}" style="min-height:32px;padding:4px 8px">✕</button></td></tr>`).join("")}</table></div><p class="sub">${bill.length} lines · ${bill.reduce((s, l) => s + (Number(l.qty) || 0), 0)} pcs · cost total ${inr(totc)}</p>`;
}
$("bLines").onchange = e => { const i = e.target.dataset.b, k = e.target.dataset.k; if (i == null) return; const v = e.target.value; bill[i][k] = ["qty", "cost", "mrp", "price", "gst"].includes(k) ? (v === "" ? null : +v) : v; if (k === "name") bill[i].code = matchCode(v, .7); renderBill(); };
$("bLines").onclick = e => { const d = e.target.dataset?.del; if (d != null) { bill.splice(+d, 1); renderBill(); } };
$("bClear").onclick = () => { bill = []; $("bFile").value = ""; renderBill(); };
async function fileParts(files) {
  const parts = [];
  for (const f of files) {
    if (f.type === "application/pdf") parts.push({ inline_data: { mime_type: "application/pdf", data: await b64(f) } });
    else { const bmp = await createImageBitmap(f); const sc = Math.min(1, 2400 / Math.max(bmp.width, bmp.height)); const cv = document.createElement("canvas"); cv.width = Math.round(bmp.width * sc); cv.height = Math.round(bmp.height * sc); cv.getContext("2d").drawImage(bmp, 0, 0, cv.width, cv.height); parts.push({ inline_data: { mime_type: "image/jpeg", data: cv.toDataURL("image/jpeg", .9).split(",")[1] } }); }
  }
  return parts;
}
function b64(f) { return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(",")[1]); r.onerror = rej; r.readAsDataURL(f); }); }
$("bRead").onclick = async () => {
  const fs = $("bFile").files; if (!fs.length) { $("bMsg").textContent = "Pick the bill photo or PDF first."; return; }
  if (!geminiKey) { $("bMsg").textContent = "Save the Gemini AI key in Settings first."; return; }
  $("bRead").disabled = true; $("bMsg").textContent = "Reading bill… (up to a minute)";
  try {
    const parts = await fileParts(fs);
    parts.push({ text: `These files are one supplier purchase bill (invoice) for a sports shop in India, pages in order. Read EVERY item line exactly; do not invent or skip lines. If a value is unreadable use null.
Return JSON {"supplier","billNo","billDate","lines":[{"name","qty","cost","mrp","hsn","gst"}]}.
name: short clean product name, brand first (e.g. "SS Ton Elite Bat SH"). qty: pieces (convert dozens/boxes to pieces when the bill shows it). cost: per-piece rate BEFORE GST as on the bill (if only an amount is shown, amount / qty). mrp: only if printed. hsn and gst % as printed.` });
    const r = await gemini(parts, { model: "gemini-flash-latest", fallback: "gemini-flash-lite-latest" });
    $("bSup").value = $("bSup").value || r.supplier || ""; $("bNo").value = $("bNo").value || [r.billNo, r.billDate].filter(Boolean).join(" / ");
    bill = (r.lines || []).filter(l => l && l.name).map(l => { const name = String(l.name).slice(0, 80), code = matchCode(name, .7), it = code ? items[code] : null, category = it?.category || catFor(name), tx = taxFor(name, category, l.mrp);
      return { name, qty: Math.max(1, parseInt(l.qty) || 1), cost: l.cost != null ? +l.cost : null, mrp: l.mrp != null ? +l.mrp : (it?.mrp ?? null), price: it?.price ?? null, hsn: l.hsn ? String(l.hsn) : (it?.hsn || tx.hsn), gst: l.gst != null ? +l.gst : (it?.gst ?? tx.gst), category, code }; });
    $("bMsg").textContent = bill.length + " lines read. Check them, then speak or type the pricing."; renderBill();
  } catch (e) { $("bMsg").textContent = "Could not read the bill: " + e.message + ". Try a clearer photo."; } finally { $("bRead").disabled = false; }
};
async function applyInstr(text) {
  text = text.trim(); if (!text || !bill.length) return; if (!geminiKey) { $("bMsg").textContent = "Save the Gemini AI key first."; return; }
  $("bMsg").textContent = "Applying: “" + text + "”…";
  try { const r = await gemini([{ text: `Shop owner's pricing instruction (Hindi/English/Hinglish, spoken): ${JSON.stringify(text)}
Apply it to these purchase lines. Fields: cost (purchase per piece), mrp, price (selling price; NOT mrp unless he says so), qty, gst, hsn, category, name. Round prices the way he says; if he says nothing about rounding, round selling price to a whole rupee. Change only what the instruction covers. Keep the same order and number of lines.
Lines: ${JSON.stringify(bill.map(({ name, qty, cost, mrp, price, hsn, gst, category }) => ({ name, qty, cost, mrp, price, hsn, gst, category })))}
Answer only JSON {"lines":[...same fields...]}` }], { model: "gemini-flash-latest", fallback: "gemini-flash-lite-latest" });
    if (Array.isArray(r.lines) && r.lines.length === bill.length) { bill = bill.map((l, i) => ({ ...l, ...r.lines[i], code: l.code })); $("bMsg").textContent = "Applied. Check, then Add all to stock."; $("bInstr").value = ""; renderBill(); }
    else $("bMsg").textContent = "Could not apply that. Say it again more simply."; }
  catch (e) { $("bMsg").textContent = "AI failed: " + e.message; }
}
$("bInstrForm").onsubmit = e => { e.preventDefault(); applyInstr($("bInstr").value); };
let bRec = null;
$("bMic").onclick = () => { if (bRec) { bRec.stop(); bRec = null; return; } bRec = listen($("bMic"), t => { bRec = null; $("bInstr").value = t; applyInstr(t); }, t => $("bInstr").value = t); };
$("bSave").onclick = async e => {
  if (!bill.length) return; e.target.disabled = true; const fl = $("bFloor").value, sup = $("bSup").value.trim(), no = $("bNo").value.trim(), batch = "bill-" + Date.now(); let n = 0; const newTags = [];
  try {
    for (const l of bill) {
      let code = l.code && items[l.code] ? l.code : null; const f = { mrp: l.mrp ?? null, price: l.price ?? null, cost: l.cost ?? null, hsn: l.hsn || null, gst: l.gst ?? null };
      if (!code) code = await createItem({ name: l.name, brand: "", category: l.category || "Other", size: "", color: "", ...f, supplier: sup || null, hsnCheck: false, packSize: null });
      else { const up = { supplier: sup || null }; for (const k in f) if (f[k] != null) up[k] = f[k]; await updateDoc(doc(db, "items", code), up); }
      await addDoc(collection(db, "entries"), { code, floor: fl, qty: Math.abs(parseInt(l.qty) || 1), reason: "purchase", supplier: sup, billNo: no, staff: "Gaurav", uid: user.uid, email: user.email, said: "Bill " + no + " " + sup, batch, isNew: !l.code, at: Date.now() }); n++;
      newTags.push({ code, n: Math.abs(parseInt(l.qty) || 1), fl });
    }
    await addDoc(collection(db, "bills"), { supplier: sup, billNo: no, floor: fl, lines: bill.map(({ name, qty, cost, mrp, price, hsn, gst }) => ({ name, qty, cost, mrp, price, hsn, gst })), at: Date.now() });
    $("bMsg").textContent = n + " lines added to " + fl + ". Their barcode tags PDF is downloading now."; bill = []; $("bFile").value = ""; renderBill();
  } catch (err) { bill = bill.slice(n); renderBill(); $("bMsg").textContent = "Stopped after " + n + " lines (" + (err.code || err.message) + "). The saved lines were removed from the list; press Add again for the rest."; }
  finally { e.target.disabled = false; if (newTags.length) autoTags(newTags, "tags-bill-" + (no || todayStr()).replace(/[^\w-]/g, "")); }
};

// team access
function renderAccess() {
  if (!ownerOpen) return; const em = access.emails || [];
  $("accList").innerHTML = em.length ? em.map(m => `<li><div class="grow">${esc(access.names?.[m] || "")}<div class="code">${esc(m)}</div></div><button class="btn ghost" data-rm="${esc(m)}">Remove</button></li>`).join("") : `<div class="empty">No team added yet</div>`;
}
$("accForm").onsubmit = async e => { e.preventDefault(); const m = $("accEmail").value.trim().toLowerCase(), n = $("accName").value.trim(); if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(m)) { toast("Enter a valid Google email"); return; }
  const emails = [...new Set([...(access.emails || []), m])], names = { ...(access.names || {}), [m]: n || m.split("@")[0] };
  try { await setDoc(doc(db, "config", "access"), { emails, names }); $("accEmail").value = ""; $("accName").value = ""; toast("Added " + (n || m)); } catch (err) { toast("Failed: " + err.code); } };
$("accList").onclick = async e => { const m = e.target.dataset?.rm; if (!m) return; const emails = (access.emails || []).filter(x => x !== m), names = { ...(access.names || {}) }; delete names[m];
  try { await setDoc(doc(db, "config", "access"), { emails, names }); toast("Removed"); } catch (err) { toast("Failed: " + err.code); } };
$("keySave").onclick = async () => { const k = $("keyIn").value.trim(); if (k.length < 20) { toast("Paste the full key"); return; }
  $("keyMsg").textContent = "Checking key…";
  try { const r = await fetch("https://generativelanguage.googleapis.com/v1beta/models?pageSize=1", { headers: { "x-goog-api-key": k } }); if (!r.ok) throw new Error("key not accepted (" + r.status + ")");
    await setDoc(doc(db, "config", "secrets"), { geminiKey: k }); $("keyIn").value = ""; toast("AI key saved ✓"); } catch (e) { $("keyMsg").textContent = "Not saved: " + (e.code || e.message); } };

// CSV
$("csv").onclick = () => {
  const s = stock(), s90 = soldMap(90), rows = [["Code", "Item", "Brand", "Category", "Size", "Color", "G", "F1", "F2", "GD", "Total", "MRP", "Selling Price", "Cost Price", "Pieces per Box", "HSN", "GST %", "HSN to confirm", "Supplier", "Sold 90 days", "Flag"]];
  for (const it of Object.values(items).sort((a, b) => a.code.localeCompare(b.code))) { const c = s[it.code] || { G: 0, F1: 0, F2: 0, GD: 0 }, t = tot(c);
    rows.push([it.code, it.name, it.brand, it.category, it.size, it.color, c.G, c.F1, c.F2, c.GD, t, it.mrp ?? "", it.price ?? "", it.cost ?? "", it.packSize ?? "", it.hsn ?? "", gstNow(it) ?? "", it.hsnCheck ? "Yes" : "", it.supplier ?? "", s90[it.code] || 0, overQty(t, s90[it.code], it) ? "OVER QTY" : (t > 0 && !s90[it.code] && aged(it) ? "NOT SELLING" : "")]); }
  const csv = "﻿" + rows.map(r => r.map(v => { v = String(v ?? ""); if (/^[=+\-@]/.test(v)) v = "'" + v; return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(",")).join("\n");
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" })); a.download = `asz-stock-${todayStr()}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
};

// expose a tiny hook for automated tests
window.__asz = { localParse, taxFor, catFor, combine, get state() { return { items, entries, pending, floor }; } };
