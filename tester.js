// 程式發生錯誤時,直接顯示在畫面上方的狀態列
window.addEventListener("error", (e) => {
  const st = document.getElementById("status");
  if (st && e.message) { st.style.color = "#ffb84d"; st.textContent = "程式錯誤:" + e.message; }
});

// ===== 按鍵名稱(Chrome 標準 mapping)=====
const NAMES = {
  0: "✕", 1: "○", 2: "□", 3: "△", 4: "L1", 5: "R1", 6: "L2", 7: "R2",
  8: "Create", 9: "Options", 10: "L3", 11: "R3",
  12: "↑", 13: "↓", 14: "←", 15: "→", 16: "PS", 17: "觸控板",
};

const $ = (id) => document.getElementById(id);
$("ver").textContent += " / tester v7";
const els = {};
document.querySelectorAll("[data-btn]").forEach((e) => (els[e.dataset.btn] = e));

const tested = new Set();
let range = { 0: [0, 0], 1: [0, 0], 2: [0, 0], 3: [0, 0] };
let triggerMax = { 6: 0, 7: 0 };
let pad = null;

// ===== 找手把 =====
function findPad() {
  const list = [...navigator.getGamepads()].filter(Boolean);
  return list.find((g) => /dualsense|054c|wireless controller/i.test(g.id)) || list[0] || null;
}
window.addEventListener("gamepadconnected", (e) => {
  $("status").textContent = `已連接:${e.gamepad.id}(mapping: ${e.gamepad.mapping || "非標準"})`;
});
window.addEventListener("gamepaddisconnected", () => {
  $("status").textContent = "手把已中斷,請重新連接。";
});

// ===== 搖桿 =====
const STICK_MOVE = 16; // 圓點最大位移(SVG 單位)
function moveCap(id, cx, cy, x, y) {
  $(id).setAttribute("transform", `translate(${cx + x * STICK_MOVE},${cy + y * STICK_MOVE})`);
}
function stickDone(ax, ay) {
  const [x0, x1] = range[ax], [y0, y1] = range[ay];
  return x0 < -0.9 && x1 > 0.9 && y0 < -0.9 && y1 > 0.9;
}

// ===== 主迴圈 =====
function loop() {
  pad = findPad();
  if (pad) {
    // 按鍵:按下亮黃色,按過留綠框
    for (const idx in NAMES) {
      const b = pad.buttons[idx];
      const el = els[idx];
      if (!b || !el) continue;
      el.classList.toggle("down", b.pressed);
      if (b.pressed) tested.add(Number(idx));
      el.classList.toggle("tested", tested.has(Number(idx)));
    }

    // 扳機:由下往上填黃色
    for (const [idx, key] of [[6, "l2"], [7, "r2"]]) {
      const v = pad.buttons[idx]?.value ?? 0;
      triggerMax[idx] = Math.max(triggerMax[idx], v);
      const fill = $(key + "fill");
      fill.setAttribute("y", 110 - 38 * v);
      fill.setAttribute("height", 38 * v);
      els[idx].classList.toggle("lit", v > 0.4); // 黃色填到一半時,文字改深色才看得清楚
      $(key + "v").textContent = `${key.toUpperCase()} ${v.toFixed(2)}` + (triggerMax[idx] > 0.95 ? "  ✓" : "");
    }

    // 搖桿
    pad.axes.slice(0, 4).forEach((v, i) => {
      range[i][0] = Math.min(range[i][0], v);
      range[i][1] = Math.max(range[i][1], v);
    });
    const [lx, ly, rx, ry] = pad.axes;
    const lok = stickDone(0, 1), rok = stickDone(2, 3);
    moveCap("lsCap", 365, 335, lx, ly);
    moveCap("rsCap", 535, 335, rx, ry);
    $("lsRing").classList.toggle("done", lok);
    $("rsRing").classList.toggle("done", rok);
    $("lsInfo").innerHTML = `左 X ${lx.toFixed(2)} / Y ${ly.toFixed(2)} ` +
      (lok ? '<span class="ok">✓ 四向通過</span>' : '<span class="wait">請四個方向推到底</span>');
    $("rsInfo").innerHTML = `右 X ${rx.toFixed(2)} / Y ${ry.toFixed(2)} ` +
      (rok ? '<span class="ok">✓ 四向通過</span>' : '<span class="wait">請四個方向推到底</span>');

    // 總結與待測清單
    const total = Object.keys(NAMES).length;
    const done = [...tested].length;
    const trigDone = (triggerMax[6] > 0.95 ? 1 : 0) + (triggerMax[7] > 0.95 ? 1 : 0);
    const stickOk = (lok ? 1 : 0) + (rok ? 1 : 0);
    const vOk = VTESTS.filter((t) => vmark[t.id] === true).length;
    $("summary").textContent = `按鍵 ${done}/${total}   搖桿 ${stickOk}/2   扳機 ${trigDone}/2   震動 ${vOk}/${VTESTS.length}   扳機效果 ${TTESTS.filter((t) => tmark[t.id] === true).length}/${TTESTS.length}   觸控板 ${Math.round((tpCells.size / (TP_COLS * TP_ROWS)) * 100)}%`;
    const left = Object.entries(NAMES).filter(([i]) => !tested.has(Number(i))).map(([, n]) => n);
    $("todo").textContent = left.length ? "尚未測試的按鍵:" + left.join("、") : "所有按鍵都已測試完成 ✓";
  }
  drawTouchpad();
  updateDiag();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

// ===== 震動回饋測試 =====
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const rumble = (act, strong, weak, duration) =>
  act.playEffect("dual-rumble", { duration, strongMagnitude: strong, weakMagnitude: weak });

const VTESTS = [
  { id: "left",  name: "左側馬達(重、低頻)",  run: (a, k) => rumble(a, k, 0, 800) },
  { id: "right", name: "右側馬達(輕、高頻)",  run: (a, k) => rumble(a, 0, k, 800) },
  { id: "both",  name: "雙馬達同時",            run: (a, k) => rumble(a, k, k, 800) },
  { id: "ramp",  name: "漸強(由弱到強)",      run: async (a, k) => { for (let i = 1; i <= 10; i++) await rumble(a, k * i / 10, k * i / 10, 250); } },
  { id: "pulse", name: "脈衝 × 3",              run: async (a, k) => { for (let i = 0; i < 3; i++) { await rumble(a, k, k, 200); await sleep(200); } } },
];
const vmark = {}; // id -> true(有震動)/ false(沒感覺)

function renderV() {
  VTESTS.forEach((t) => {
    const el = $("vres-" + t.id);
    if (!el) return;
    const v = vmark[t.id];
    el.textContent = v === true ? "✓ 有震動" : v === false ? "✗ 沒感覺" : "未標記";
    el.className = "vres " + (v === true ? "ok" : v === false ? "bad" : "");
  });
}

VTESTS.forEach((t) => {
  const row = document.createElement("div");
  row.className = "vrow";
  row.innerHTML = `<span class="vname">${t.name}</span>
    <button data-run="${t.id}">測試</button>
    <button class="mk" data-mark="${t.id}:1">✓ 有震動</button>
    <button class="mk" data-mark="${t.id}:0">✗ 沒感覺</button>
    <span class="vres" id="vres-${t.id}"></span>`;
  $("vtests").appendChild(row);
});
renderV();

function updateVInt() {
  const el = $("vint");
  const v = Number(el.value), min = Number(el.min), max = Number(el.max);
  const ratio = (v - min) / (max - min);
  $("vbubble").style.left = `calc(${ratio * 100}% + ${(0.5 - ratio) * 16}px)`; // 氣泡跟著滑桿圓點移動
  $("vbubble").textContent = v + "%";
  $("vintv").textContent = v + "%";
}
$("vint").addEventListener("input", updateVInt);
$("vint").addEventListener("change", updateVInt);
updateVInt();

// ===== WebHID:電量 + 直接控制 DualSense 馬達 =====
const HID_FILTERS = [
  { vendorId: 0x054c, productId: 0x0ce6 }, // DualSense
  { vendorId: 0x054c, productId: 0x0df2 }, // DualSense Edge
];
let hidDev = null, hidBT = false, hidSeq = 0;

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(bytes) {
  let c = 0xffffffff;
  for (const b of bytes) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

let hidLenOk = null, hidInfo = "";

// 讀取手把描述檔裡每個輸出報告的資料長度(不含 report ID)
function hidOutputReports() {
  const map = new Map();
  for (const c of hidDev.collections) {
    for (const r of c.outputReports) {
      const bits = (r.items || []).reduce((sum, i) => sum + i.reportSize * i.reportCount, 0);
      map.set(r.reportId, Math.ceil(bits / 8));
    }
  }
  return map;
}

function makeReportData(id, len, common) {
  if (id === 0x02) {                           // USB
    const d = new Uint8Array(len);
    d.set(common.subarray(0, Math.min(47, len)));
    return d;
  }
  const total = len + 1;                       // 藍牙 0x31:含 ID,最後 4 bytes 是 CRC32
  const buf = new Uint8Array(total);
  buf[0] = 0x31;
  buf[1] = (hidSeq++ & 0x0f) << 4;
  buf[2] = 0x10;
  buf.set(common, 3);
  const seed = new Uint8Array(total - 3);
  seed[0] = 0xa2;
  seed.set(buf.subarray(0, total - 4), 1);
  const crc = crc32(seed);
  buf[total - 4] = crc & 0xff; buf[total - 3] = (crc >>> 8) & 0xff;
  buf[total - 2] = (crc >>> 16) & 0xff; buf[total - 1] = (crc >>> 24) & 0xff;
  return buf.subarray(1);                      // WebHID 的資料不含 report ID
}

// 送出一包輸出報告(依手把回報的長度送出,失敗會自動換長度重試)
async function hidSend(common) {
  if (!hidDev) throw new Error("WebHID 尚未連接");
  const id = hidBT ? 0x31 : 0x02;
  const descLen = hidOutputReports().get(id);
  const cands = [...new Set([hidLenOk, descLen, hidBT ? 77 : 47, hidBT ? 546 : 62].filter(Boolean))];
  const tried = [];
  for (const len of cands) {
    try {
      await hidDev.sendReport(id, makeReportData(id, len, common));
      hidLenOk = len;
      return;
    } catch (e) {
      tried.push(`${len}B(${e.message})`);
    }
  }
  throw new Error(`寫入失敗,報告 0x${id.toString(16).padStart(2, "0")} 已試長度:${tried.join("、")}`);
}

// strong / weak:0 ~ 1(strong = 左側重馬達,weak = 右側輕馬達)
async function hidRumble(strong, weak) {
  const common = new Uint8Array(47);
  common[0] = 0x01 | 0x02;                     // valid_flag0:compatible vibration + haptics select
  common[2] = Math.round(Math.max(0, Math.min(1, weak)) * 255);   // 右馬達(輕)
  common[3] = Math.round(Math.max(0, Math.min(1, strong)) * 255); // 左馬達(重)
  common[38] = 0x04;                           // valid_flag2:新版韌體的 vibration2
  await hidSend(common);
}

// ===== 自適應扳機 =====
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// 回傳 11 bytes:[模式, 參數 × 10]
function triggerEffect(kind, p) {
  const d = new Uint8Array(11);
  const zonesFrom = (pos) => { let m = 0; for (let i = pos; i < 10; i++) m |= 1 << i; return m; };
  const strengthZones = (pos, s) => { let f = 0; for (let i = pos; i < 10; i++) f = (f | (((s - 1) & 7) << (3 * i))) >>> 0; return f; };
  const putU32 = (off, v) => { d[off] = v & 0xff; d[off + 1] = (v >>> 8) & 0xff; d[off + 2] = (v >>> 16) & 0xff; d[off + 3] = (v >>> 24) & 0xff; };

  if (kind === "off") { d[0] = 0x05; return d; }      // 重設
  if (kind === "zero") { return d; }                   // 全 0 = 無效果
  const str = clamp(p.str, 1, 8);
  if (kind === "feedback") {                           // 持續阻力
    const pos = clamp(p.pos, 0, 9), z = zonesFrom(pos);
    d[0] = 0x21; d[1] = z & 0xff; d[2] = (z >> 8) & 0xff;
    putU32(3, strengthZones(pos, str));
  } else if (kind === "weapon") {                      // 武器:卡住後釋放
    const start = clamp(p.pos, 2, 7), end = clamp(p.end, start + 1, 8);
    const z = (1 << start) | (1 << end);
    d[0] = 0x25; d[1] = z & 0xff; d[2] = (z >> 8) & 0xff; d[3] = str - 1;
  } else if (kind === "vibration") {                   // 震動扳機
    const pos = clamp(p.pos, 0, 9), z = zonesFrom(pos);
    d[0] = 0x26; d[1] = z & 0xff; d[2] = (z >> 8) & 0xff;
    putU32(3, strengthZones(pos, str));
    d[9] = clamp(p.freq, 1, 255);
  }
  return d;
}

// side:"left" | "right" | "both"
async function hidTrigger(side, kind, p) {
  const eff = triggerEffect(kind, p || {});
  const common = new Uint8Array(47);
  if (side !== "left")  { common[0] |= 0x04; common.set(eff, 10); } // 右扳機 L2/R2 的 R2
  if (side !== "right") { common[0] |= 0x08; common.set(eff, 21); } // 左扳機 L2
  await hidSend(common);
}

// 外型仿 Gamepad 的 vibrationActuator,讓上面的測試可以共用
const hidActuator = {
  playEffect: async (_type, p) => {
    await hidRumble(p.strongMagnitude ?? 0, p.weakMagnitude ?? 0);
    await sleep(p.duration ?? 100);
    await hidRumble(0, 0);
    return "complete";
  },
  reset: () => hidRumble(0, 0),
};

function getActuator() {
  const mode = $("vmode").value;
  const gp = pad?.vibrationActuator || null;
  const hid = hidDev ? hidActuator : null;
  if (mode === "gp") return gp;
  if (mode === "hid") return hid;
  return gp || hid;
}

function updateDiag() {
  const gp = pad ? `Gamepad:已偵測(瀏覽器震動:${pad.vibrationActuator ? "支援" : "不支援"})` : "Gamepad:未偵測到手把";
  const hd = hidDev ? `WebHID:已連接(${hidBT ? "藍牙" : "USB"}) ${hidInfo}${hidLenOk ? "|寫入長度 " + hidLenOk + "B 成功" : ""}` : "WebHID:未連接";
  $("vdiag").textContent = gp + "  ｜  " + hd;
}

$("vtests").onclick = async (e) => {
  const run = e.target.dataset.run, mark = e.target.dataset.mark;
  if (mark) {
    const [id, v] = mark.split(":");
    vmark[id] = v === "1";
    renderV();
    return;
  }
  if (!run) return;
  const act = getActuator();
  if (!act) {
    const mode = $("vmode").value;
    $("vmsg").textContent = mode === "gp" && pad
      ? "瀏覽器沒有提供這支手把的震動功能,請把「震動方式」改成 WebHID,並先按「連接手把(WebHID)」授權。"
      : "沒有可用的震動管道:請先按「連接手把(WebHID)」授權 DualSense,震動就會改由 WebHID 控制。";
    return;
  }
  $("vmsg").textContent = "";
  const k = Number($("vint").value) / 100;
  try { await VTESTS.find((t) => t.id === run).run(act, k); }
  catch (err) { $("vmsg").textContent = "震動失敗:" + (err.name ? err.name + ": " : "") + err.message; }
};

$("vstop").onclick = async () => {
  try { pad?.vibrationActuator?.reset(); } catch (e) {}
  try { if (hidDev) await hidRumble(0, 0); } catch (e) {}
};

// ===== 電量 + WebHID 連接 =====
// ===== 觸控板 =====
const TP_W = 1919, TP_H = 1079, TP_COLS = 16, TP_ROWS = 9;
const touch = [{ active: false, x: 0, y: 0 }, { active: false, x: 0, y: 0 }];
const tpCells = new Set();
let tpSeen = false;

function onHidReport(e) {
  if (e.reportId !== 0x01 && e.reportId !== 0x31) return;
  const base = e.reportId === 0x31 ? 1 : 0;    // 藍牙資料多 1 byte
  const d = e.data;

  // 觸控板:兩個接觸點,每個 4 bytes
  if (d.byteLength >= base + 40) {
    for (let i = 0; i < 2; i++) {
      const o = base + 32 + i * 4;
      const c = d.getUint8(o), b2 = d.getUint8(o + 2);
      const t = touch[i];
      t.active = !(c & 0x80);
      t.x = d.getUint8(o + 1) | ((b2 & 0x0f) << 8);
      t.y = (b2 >> 4) | (d.getUint8(o + 3) << 4);
      if (t.active) {
        tpSeen = true;
        const cx = Math.min(TP_COLS - 1, Math.floor((t.x / (TP_W + 1)) * TP_COLS));
        const cy = Math.min(TP_ROWS - 1, Math.floor((t.y / (TP_H + 1)) * TP_ROWS));
        tpCells.add(cy * TP_COLS + cx);
      }
    }
  }

  // 電量
  const idx = base + 52;
  if (d.byteLength > idx) {
    const b = d.getUint8(idx);
    const level = Math.min((b & 0x0f) * 10 + 5, 100);
    const state = ["放電中", "充電中", "已充飽"][b >> 4] ?? "未知";
    $("battery").textContent = `電量:${level}%(${state})`;
  }
}

function drawTouchpad() {
  const cv = $("tpCanvas"), c = cv.getContext("2d");
  const W = cv.width, H = cv.height, cw = W / TP_COLS, ch = H / TP_ROWS;
  c.clearRect(0, 0, W, H);
  c.fillStyle = "rgba(61,220,132,.45)";
  for (const k of tpCells) c.fillRect((k % TP_COLS) * cw, Math.floor(k / TP_COLS) * ch, cw, ch);
  c.strokeStyle = "#2a2f3b"; c.lineWidth = 1;
  for (let i = 0; i <= TP_COLS; i++) { c.beginPath(); c.moveTo(i * cw, 0); c.lineTo(i * cw, H); c.stroke(); }
  for (let j = 0; j <= TP_ROWS; j++) { c.beginPath(); c.moveTo(0, j * ch); c.lineTo(W, j * ch); c.stroke(); }
  const colors = ["#ffd23f", "#4dd8ff"];
  touch.forEach((t, i) => {
    const dot = $("tpd" + i);
    if (t.active) {
      c.fillStyle = colors[i]; c.strokeStyle = "#fff"; c.lineWidth = 2;
      c.beginPath(); c.arc((t.x / TP_W) * W, (t.y / TP_H) * H, 11, 0, Math.PI * 2); c.fill(); c.stroke();
      dot.style.display = "";
      dot.setAttribute("cx", 320 + (t.x / TP_W) * 260);
      dot.setAttribute("cy", 160 + (t.y / TP_H) * 100);
    } else {
      dot.style.display = "none";
    }
  });
  const total = TP_COLS * TP_ROWS;
  let msg;
  if (!hidDev) msg = "請先按「連接手把(WebHID)」,觸控板的座標只能透過 WebHID 讀取。";
  else if (!tpSeen) msg = "已連接,請用手指在觸控板上滑動。";
  else {
    const f = touch.map((t, i) => (t.active ? `手指${i + 1} (${t.x}, ${t.y})` : `手指${i + 1} 未接觸`)).join("  ｜  ");
    msg = `${f}  ｜  覆蓋 ${tpCells.size}/${total}(${Math.round((tpCells.size / total) * 100)}%)`;
  }
  $("tpInfo").textContent = msg;
}
$("tpReset").onclick = () => { tpCells.clear(); };

// ===== 自適應扳機測試介面 =====
const TPARAMS = [
  { id: "tpos",  label: "起點(0 = 一壓就有感覺,9 = 壓到底才有)", min: 0, max: 9, val: 2 },
  { id: "tend",  label: "結束位置(只有武器扳機用)", min: 3, max: 8, val: 6 },
  { id: "tstr",  label: "強度(1 ~ 8)", min: 1, max: 8, val: 6 },
  { id: "tfreq", label: "頻率(只有震動扳機用,1 ~ 255)", min: 1, max: 255, val: 40 },
];
TPARAMS.forEach((p) => {
  const row = document.createElement("div");
  row.className = "vrow";
  row.innerHTML = `<span class="vname">${p.label}</span>
    <input type="range" id="${p.id}" min="${p.min}" max="${p.max}" step="1" value="${p.val}">
    <b class="vnum" id="${p.id}v">${p.val}</b>`;
  $("tparams").appendChild(row);
  $(p.id).addEventListener("input", () => { $(p.id + "v").textContent = $(p.id).value; });
});
const tparam = () => ({ pos: +$("tpos").value, end: +$("tend").value, str: +$("tstr").value, freq: +$("tfreq").value });

const TTESTS = [
  { id: "feedback", kind: "feedback",  name: "持續阻力(壓下去一路有阻力)" },
  { id: "weapon",   kind: "weapon",    name: "武器扳機(壓到某點像卡住,再突然放開)" },
  { id: "vibrate",  kind: "vibration", name: "震動扳機(壓下去扳機會震動)" },
];
const tmark = {};
function renderT() {
  TTESTS.forEach((t) => {
    const v = tmark[t.id], el = $("tres-" + t.id);
    el.textContent = v === true ? "✓ 有感覺" : v === false ? "✗ 沒感覺" : "未標記";
    el.className = "vres " + (v === true ? "ok" : v === false ? "bad" : "");
  });
}
TTESTS.forEach((t) => {
  const row = document.createElement("div");
  row.className = "vrow";
  row.innerHTML = `<span class="vname">${t.name}</span>
    <button data-trun="${t.id}">測試</button>
    <button class="mk" data-tmark="${t.id}:1">✓ 有感覺</button>
    <button class="mk" data-tmark="${t.id}:0">✗ 沒感覺</button>
    <span class="vres" id="tres-${t.id}"></span>`;
  $("ttests").appendChild(row);
});
renderT();

$("ttests").onclick = async (e) => {
  const run = e.target.dataset.trun, mark = e.target.dataset.tmark;
  if (mark) { const [id, v] = mark.split(":"); tmark[id] = v === "1"; renderT(); return; }
  if (!run) return;
  if (!hidDev) { $("tmsg").textContent = "請先按「連接手把(WebHID:電量/震動)」授權手把,自適應扳機要透過 WebHID 控制。"; return; }
  const t = TTESTS.find((x) => x.id === run), side = $("tside").value;
  try {
    await hidTrigger(side, t.kind, tparam());
    const where = side === "both" ? "L2 和 R2" : side === "left" ? "L2" : "R2";
    $("tmsg").textContent = `已套用「${t.name}」,請用手指慢慢壓 ${where} 感受。測完請按「關閉扳機效果」。`;
  } catch (err) {
    $("tmsg").textContent = "套用失敗:" + (err.name ? err.name + ": " : "") + err.message;
  }
};

$("toff").onclick = async () => {
  if (!hidDev) { $("tmsg").textContent = "WebHID 尚未連接。"; return; }
  try {
    await hidTrigger("both", "off");
    await sleep(60);
    await hidTrigger("both", "zero");
    $("tmsg").textContent = "已關閉扳機效果。";
  } catch (err) { $("tmsg").textContent = "關閉失敗:" + err.message; }
};

// ===== 重置全部測試結果(v5、v6 誤刪,這版補回)=====
$("reset").onclick = () => {
  tested.clear();
  triggerMax = { 6: 0, 7: 0 };
  range = { 0: [0, 0], 1: [0, 0], 2: [0, 0], 3: [0, 0] };
  Object.keys(vmark).forEach((k) => delete vmark[k]);
  renderV();
  Object.keys(tmark).forEach((k) => delete tmark[k]);
  renderT();
  tpCells.clear();
};

async function attachHid(device) {
  if (!device.opened) await device.open();
  if (hidDev) hidDev.removeEventListener("inputreport", onHidReport);
  hidDev = device;
  hidBT = device.collections.some((c) => c.outputReports.some((r) => r.reportId === 0x31));
  hidLenOk = null;
  hidInfo = "輸出報告:" + ([...hidOutputReports()].map(([id, n]) => `0x${id.toString(16).padStart(2, "0")}=${n}B`).join(" ") || "無");
  try { await device.receiveFeatureReport(0x05); } catch (e) {} // 藍牙需先讀,手把才送完整封包
  device.addEventListener("inputreport", onHidReport);
  $("battery").textContent = `電量:讀取中…(WebHID 已連接:${hidBT ? "藍牙" : "USB"})`;
}

if (!navigator.hid) {
  $("hid").disabled = true;
  $("battery").textContent = "電量:此瀏覽器不支援 WebHID,請改用 Chrome 或 Edge";
  $("vmode").querySelector('[value="hid"]').disabled = true;
} else {
  $("hid").onclick = async () => {
    try {
      const [device] = await navigator.hid.requestDevice({ filters: HID_FILTERS });
      if (device) await attachHid(device);
    } catch (err) {
      $("battery").textContent = "電量:連接失敗(" + err.message + ")";
    }
  };
  // 之前授權過的手把,重新整理後自動連上
  navigator.hid.getDevices().then(async (list) => {
    const d = list.find((x) => x.vendorId === 0x054c && (x.productId === 0x0ce6 || x.productId === 0x0df2));
    if (d) { try { await attachHid(d); } catch (e) {} }
  });
  navigator.hid.addEventListener("disconnect", (e) => {
    if (e.device === hidDev) { hidDev = null; $("battery").textContent = "電量:手把已中斷"; }
  });
}
