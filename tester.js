// ===== 按鍵定義(Chrome 標準對應 standard mapping)=====
const BUTTONS = [
  ["✕", 0], ["○", 1], ["□", 2], ["△", 3],
  ["L1", 4], ["R1", 5], ["L2", 6], ["R2", 7],
  ["Create", 8], ["Options", 9], ["L3", 10], ["R3", 11],
  ["↑", 12], ["↓", 13], ["←", 14], ["→", 15],
  ["PS", 16], ["觸控板", 17],
];

const $ = (id) => document.getElementById(id);
const tested = new Set();            // 已按過的按鍵 index
const range = { 0: [0, 0], 1: [0, 0], 2: [0, 0], 3: [0, 0] }; // 各軸 min/max
let triggerMax = { 6: 0, 7: 0 };
let pad = null;

// ===== 建立按鍵格子 =====
const btnEls = {};
for (const [label, idx] of BUTTONS) {
  const el = document.createElement("div");
  el.className = "btn";
  el.textContent = label;
  if (idx === 6 || idx === 7) {
    const bar = document.createElement("div");
    bar.className = "bar";
    el.appendChild(bar);
  }
  $("buttons").appendChild(el);
  btnEls[idx] = el;
}

// ===== 取得手把 =====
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

// ===== 搖桿繪製 =====
function drawStick(canvas, x, y, ok) {
  const c = canvas.getContext("2d");
  const w = canvas.width, r = w / 2;
  c.clearRect(0, 0, w, w);
  c.strokeStyle = ok ? "#2e7d4f" : "#3a4050";
  c.lineWidth = 3;
  c.beginPath(); c.arc(r, r, r - 3, 0, Math.PI * 2); c.stroke();
  c.strokeStyle = "#2a2f3b"; c.lineWidth = 1;
  c.beginPath(); c.moveTo(r, 4); c.lineTo(r, w - 4); c.moveTo(4, r); c.lineTo(w - 4, r); c.stroke();
  c.fillStyle = "#3d7eff";
  c.beginPath(); c.arc(r + x * (r - 12), r + y * (r - 12), 9, 0, Math.PI * 2); c.fill();
}

function stickDone(ax, ay) {
  const [x0, x1] = range[ax], [y0, y1] = range[ay];
  return x0 < -0.9 && x1 > 0.9 && y0 < -0.9 && y1 > 0.9;
}

// ===== 主迴圈 =====
function loop() {
  pad = findPad();
  if (pad) {
    // 按鍵
    for (const [, idx] of BUTTONS) {
      const b = pad.buttons[idx];
      if (!b) continue;
      const el = btnEls[idx];
      el.classList.toggle("down", b.pressed);
      if (b.pressed) tested.add(idx);
      el.classList.toggle("tested", tested.has(idx));
      if (idx === 6 || idx === 7) el.querySelector(".bar").style.width = b.value * 100 + "%";
    }
    // 扳機
    for (const [idx, key] of [[6, "l2"], [7, "r2"]]) {
      const v = pad.buttons[idx]?.value ?? 0;
      triggerMax[idx] = Math.max(triggerMax[idx], v);
      $(key + "v").textContent = v.toFixed(2) + (triggerMax[idx] > 0.95 ? " ✓" : "");
      $(key + "m").style.width = v * 100 + "%";
    }
    // 搖桿
    pad.axes.slice(0, 4).forEach((v, i) => {
      range[i][0] = Math.min(range[i][0], v);
      range[i][1] = Math.max(range[i][1], v);
    });
    const [lx, ly, rx, ry] = pad.axes;
    const lok = stickDone(0, 1), rok = stickDone(2, 3);
    drawStick($("ls"), lx, ly, lok);
    drawStick($("rs"), rx, ry, rok);
    $("lsInfo").innerHTML = `X ${lx.toFixed(2)} / Y ${ly.toFixed(2)}<br>` +
      (lok ? '<span class="ok">四個方向都推到底 ✓</span>' : '<span class="wait">請把搖桿四個方向推到底</span>');
    $("rsInfo").innerHTML = `X ${rx.toFixed(2)} / Y ${ry.toFixed(2)}<br>` +
      (rok ? '<span class="ok">四個方向都推到底 ✓</span>' : '<span class="wait">請把搖桿四個方向推到底</span>');

    // 總結
    const doneCount = BUTTONS.filter(([, i]) => tested.has(i)).length;
    $("summary").textContent = `按鍵 ${doneCount}/${BUTTONS.length}  搖桿 ${(lok ? 1 : 0) + (rok ? 1 : 0)}/2  扳機 ` +
      `${(triggerMax[6] > 0.95 ? 1 : 0) + (triggerMax[7] > 0.95 ? 1 : 0)}/2`;
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

// ===== 震動測試 =====
$("rumble").onclick = () => {
  const act = pad?.vibrationActuator;
  if (!act) { alert("偵測不到手把,或此連線方式不支援震動。"); return; }
  act.playEffect("dual-rumble", { duration: 600, strongMagnitude: 1.0, weakMagnitude: 1.0 });
};

// ===== 重置 =====
$("reset").onclick = () => {
  tested.clear();
  triggerMax = { 6: 0, 7: 0 };
  for (const k in range) range[k] = [0, 0];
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
    // 藍牙時要先讀 feature report 0x05,手把才會送完整封包
    try { await device.receiveFeatureReport(0x05); } catch (e) {}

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
