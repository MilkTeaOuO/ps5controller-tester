// ===== 按鍵名稱(Chrome 標準 mapping)=====
const NAMES = {
  0: "✕", 1: "○", 2: "□", 3: "△", 4: "L1", 5: "R1", 6: "L2", 7: "R2",
  8: "Create", 9: "Options", 10: "L3", 11: "R3",
  12: "↑", 13: "↓", 14: "←", 15: "→", 16: "PS", 17: "觸控板",
};

const $ = (id) => document.getElementById(id);
$("ver").textContent += " / tester v4";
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
    $("summary").textContent = `按鍵 ${done}/${total}   搖桿 ${stickOk}/2   扳機 ${trigDone}/2   震動 ${vOk}/${VTESTS.length}`;
    const left = Object.entries(NAMES).filter(([i]) => !tested.has(Number(i))).map(([, n]) => n);
    $("todo").textContent = left.length ? "尚未測試的按鍵:" + left.join("、") : "所有按鍵都已測試完成 ✓";
  }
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

$("vtests").onclick = async (e) => {
  const run = e.target.dataset.run, mark = e.target.dataset.mark;
  if (mark) {
    const [id, v] = mark.split(":");
    vmark[id] = v === "1";
    renderV();
    return;
  }
  if (!run) return;
  const act = pad?.vibrationActuator;
  if (!act) {
    $("vmsg").textContent = "偵測不到震動功能:請確認手把已連接並按過任意鍵,且使用 Chrome / Edge。";
    return;
  }
  $("vmsg").textContent = "";
  const k = Number($("vint").value) / 100;
  try { await VTESTS.find((t) => t.id === run).run(act, k); }
  catch (err) { $("vmsg").textContent = "震動失敗:" + err.message; }
};

$("vstop").onclick = () => { try { pad?.vibrationActuator?.reset(); } catch (e) {} };

// ===== 重置 =====
$("reset").onclick = () => {
  tested.clear();
  triggerMax = { 6: 0, 7: 0 };
  range = { 0: [0, 0], 1: [0, 0], 2: [0, 0], 3: [0, 0] };
  Object.keys(vmark).forEach((k) => delete vmark[k]);
  renderV();
};

// ===== 電量(WebHID,次要功能)=====
if (!navigator.hid) {
  $("hid").disabled = true;
  $("battery").textContent = "電量:此瀏覽器不支援 WebHID,請改用 Chrome 或 Edge";
}

$("hid").onclick = async () => {
  try {
    const [device] = await navigator.hid.requestDevice({
      filters: [
        { vendorId: 0x054c, productId: 0x0ce6 }, // DualSense
        { vendorId: 0x054c, productId: 0x0df2 }, // DualSense Edge
      ],
    });
    if (!device) return;
    if (!device.opened) await device.open();
    try { await device.receiveFeatureReport(0x05); } catch (e) {} // 藍牙需先讀,手把才送完整封包

    device.addEventListener("inputreport", (e) => {
      if (e.reportId !== 0x01 && e.reportId !== 0x31) return;
      const idx = e.reportId === 0x31 ? 53 : 52; // 藍牙 53 / USB 52
      if (e.data.byteLength <= idx) return;
      const b = e.data.getUint8(idx);
      const level = Math.min((b & 0x0f) * 10 + 5, 100);
      const state = ["放電中", "充電中", "已充飽"][b >> 4] ?? "未知";
      $("battery").textContent = `電量:${level}%(${state})`;
    });
    $("battery").textContent = "電量:讀取中…";
  } catch (err) {
    $("battery").textContent = "電量:連接失敗(" + err.message + ")";
  }
};
