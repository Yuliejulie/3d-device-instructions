"use strict";

const $ = (id) => document.getElementById(id);
const modelButtons = [...document.querySelectorAll("[data-model]")];
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const models = {
  router: {
    name: "TP-Link Archer AX55(US) V4.0",
    titles: ["Подключите Ethernet к WAN", "Включите роутер", "Откройте локальную настройку"],
    initial: () => ({ socket: false, port: "", plug: false, power: false, booting: false, wifi: false, offlineWifi: false, network: false, joined: false, admin: false }),
    checks: [
      (s) => s.socket && s.port === "wan",
      (s) => s.power && s.wifi,
      (s) => s.admin
    ]
  },
  ac: {
    name: "LG LW6012ER · США",
    titles: ["Направьте пульт и нажмите Power", "Проверьте, что выбран Cool", "Задайте 74 °F"],
    initial: () => ({ on: false, aimed: false, blocked: false, misses: 0, mode: "Cool", temp: 72, wait: false }),
    checks: [(s) => s.on, (s) => s.on && s.mode === "Cool" && !s.wait, (s) => s.on && s.mode === "Cool" && s.temp === 74 && !s.wait]
  }
};
const ssid = "TP-Link_Demo55";
const wifiKey = "ax55-demo";
const modes = ["Cool", "Fan", "Dry"];
const modeNames = { Cool: "Охлаждение", Fan: "Только вентиляция", Dry: "Осушение" };

let model;
let step;
let furthestStep;
let state;
let angle;
let screen;
let error;
let finished;
let timer;
let replayFrame;
let replaying = false;

function action(id, label, apply, target) {
  return { id, label, apply, target };
}

function still() {
  return reducedMotion.matches || $("static").checked;
}

function stopReplay() {
  cancelAnimationFrame(replayFrame);
  replaying = false;
  $("replay-note").textContent = "";
}

function select(modelId, focus = true) {
  clearTimeout(timer);
  stopReplay();
  model = modelId;
  step = 0;
  furthestStep = 0;
  state = models[model].initial();
  finished = false;
  openStep(false);
  $("prompt").hidden = true;
  $("workspace").hidden = false;
  for (const button of modelButtons) button.setAttribute("aria-pressed", String(button.dataset.model === model));
  $("model").textContent = models[model].name;
  if (focus) $("step-title").focus();
}

function openStep(focus = true) {
  stopReplay();
  angle = 0;
  screen = "label";
  error = "";
  $("practice").open = false;
  render();
  if (focus) $("step-title").focus();
}

function boot() {
  if (!state.plug) {
    error = "Проверьте питание адаптера и подключите штекер.";
    return;
  }
  state.power = true;
  state.booting = true;
  state.wifi = false;
  clearTimeout(timer);
  timer = setTimeout(() => {
    state.booting = false;
    state.wifi = !state.offlineWifi;
    render();
  }, still() ? 200 : 950);
}

function acPower(on) {
  if (!on) {
    state.on = false;
    state.wait = true;
    return;
  }
  state.on = true;
}

function routerCard() {
  if (step === 0) return {
    view: "Задняя панель",
    instruction: "Соедините Ethernet-розетку и синий порт WAN кабелем RJ45.",
    result: "Кабель от розетки подключён к WAN.",
    warning: state.port === "lan" ? "Кабель в LAN. Переставьте его в WAN." : "",
    actions: [
      action("socket", "Подключить к розетке", () => { state.socket = true; }, ["Розетка", 13, 61, !state.socket]),
      action("wan", "Подключить к WAN", () => { state.port = "wan"; }, ["WAN", 51, 60, state.port !== "wan"]),
      action("lan", "Выбрать LAN", () => { state.port = "lan"; }, ["LAN", 70, 65])
    ],
    variants: [action("wrong-port", "Кабель в LAN", () => { state.socket = true; state.port = "lan"; })]
  };
  if (step === 1) return {
    view: state.power ? "Индикаторы" : "Задняя панель",
    instruction: "Вставьте штекер комплектного адаптера, нажмите Power On/Off и дождитесь запуска.",
    result: "Wi-Fi готов.",
    waiting: state.booting ? "Роутер запускается." : "",
    warning: state.power && !state.booting && !state.wifi ? "Wi-Fi выключен. На роутере удерживайте WPS/Wi-Fi более 2 секунд." : "",
    reading: `Power — ${state.power ? "горит" : "выключен"} · 2.4 GHz и 5 GHz — ${state.wifi ? "горят" : "выключены"}. Internet — доступ в интернет ещё не подтверждён.`,
    actions: state.power ? (state.booting || state.wifi ? [] : [
      action("wifi", "Показать удержание WPS/Wi-Fi > 2 с", () => {
        state.offlineWifi = false;
        boot();
      }, ["WPS/Wi-Fi", 66, 65, true])
    ]) : [
      action("plug", "Вставить штекер питания", () => { state.plug = true; }, ["Питание", 29, 65, !state.plug]),
      action("power", "Нажать Power On/Off", boot, ["Power", 49, 64, state.plug])
    ],
    variants: [
      action("no-power", "Штекер отсоединён", () => {
        clearTimeout(timer);
        Object.assign(state, { plug: false, power: false, wifi: false, booting: false, joined: false, admin: false });
      }),
      action("no-wifi", "Wi-Fi выключен", () => {
        clearTimeout(timer);
        Object.assign(state, { offlineWifi: true, plug: true, power: true, wifi: false, booting: false, joined: false, admin: false });
      })
    ]
  };
  return {
    view: screen === "label" ? "Этикетка снизу" : "Учебный экран",
    instruction: "Сверьте сеть и пароль Wi-Fi с этикеткой. Подключитесь к сети и введите локальный адрес в учебном браузере.",
    result: "Открыт экран создания пароля администратора.",
    actions: [
      action("screen", screen === "label" ? "Открыть учебный экран" : "Показать этикетку", () => { screen = screen === "label" ? "browser" : "label"; })
    ],
    reading: screen === "label" ? `Учебный SSID — ${ssid}. Пароль Wi-Fi — ${wifiKey}.` : "Учебный экран использует вымышленные данные. При сбое адреса попробуйте http://192.168.0.1.",
    variants: [action("missing", state.network ? "Вернуть сеть в список" : "Сеть не найдена", () => {
      state.network = !state.network;
      state.joined = state.admin = false;
      screen = "browser";
      if (state.network) error = "Сеть не найдена. Сверьте SSID на этикетке и проверьте индикаторы Wi-Fi на шаге 2.";
    })]
  };
}

function acCard() {
  const panel = state.on ? `${state.mode} — ${modeNames[state.mode]}.${state.mode === "Cool" ? ` Задано ${state.temp} °F.` : ""}` : "Панель выключена.";
  if (step === 0) return {
    view: "Общий вид",
    instruction: "Направьте пульт на приёмник и нажмите Power. Проверьте, что панель включилась.",
    result: "Панель включилась.",
    reading: panel,
    actions: state.on ? [] : [
      action("aim", "Направить пульт на блок", () => { state.aimed = true; }, ["Навести", 66, 44, !state.aimed]),
      action("remote", "Нажать Power на пульте", () => {
        if (state.aimed && !state.blocked) acPower(true);
        else {
          state.misses++;
          error = "Панель не отреагировала. Уберите препятствие, направьте пульт на блок и повторите.";
          if (state.misses > 1) error += " Проверьте батарейку или нажмите Power на панели.";
        }
      }, ["Power", 81, 64, state.aimed]),
      ...(state.blocked ? [action("clear", "Убрать препятствие", () => { state.blocked = false; })] : []),
      ...(state.misses > 1 ? [action("panel", "Нажать Power на панели", () => acPower(true), ["Power блока", 43, 53, true])] : [])
    ],
    variants: [
      action("blocked", "Поставить препятствие", () => { state.blocked = true; state.aimed = false; acPower(false); }),
      action("off", "Выключить блок", () => acPower(false))
    ]
  };

  const cycle = action("mode", "Нажать Mode", () => {
    state.mode = modes[(modes.indexOf(state.mode) + 1) % modes.length];
    if (state.mode === "Fan") state.wait = true;
  }, ["Mode", 80, 66, step === 1 && state.mode !== "Cool"]);
  const pause = action("pause", "Пройти учебное ожидание", () => { state.wait = false; });
  const waitMessage = "После выключения или перехода с Cool на Fan выдержите минимум 3 минуты перед возвратом к охлаждению. В демо ожидание сокращено.";
  const warning = state.mode === "Fan" ? "Сейчас только вентиляция. Нажимайте Mode, пока не загорится Cool." : "";
  if (step === 1) return {
    view: "Пульт и панель",
    instruction: "Если выбран другой режим, нажимайте Mode и проверяйте индикатор после каждого нажатия.",
    result: "Выбран Cool.",
    warning,
    waiting: state.wait ? waitMessage : "",
    reading: panel + " Energy Saver останавливает вентилятор вместе с компрессором и периодически включает его для проверки воздуха.",
    actions: state.wait && state.mode === "Cool" ? [pause] : [cycle],
    variants: [action("fan", "Переключить в Fan", () => { state.mode = "Fan"; state.wait = true; })]
  };
  return {
    view: "Пульт и панель",
    instruction: "Нажимайте Temp ▲ или ▼. Каждое нажатие меняет уставку на 1 °F.",
    result: "Режим Cool, задано 74 °F.",
    warning: state.mode !== "Cool" ? "Вернитесь к шагу 2 и выберите Cool." : state.temp > 74 ? "Нажмите Temp ▼ до 74 °F." : "",
    reading: panel,
    actions: state.mode !== "Cool" ? [] : [
      action("up", "Temp ▲", () => { state.temp = Math.min(86, state.temp + 1); }, ["▲", 75, 76, state.temp < 74]),
      action("down", "Temp ▼", () => { state.temp = Math.max(60, state.temp - 1); }, ["▼", 91, 76, state.temp > 74])
    ],
    variants: [
      action("high", "Уставка 75 °F", () => { state.temp = 75; }),
      action("changed", "Режим сменился на Fan", () => { state.mode = "Fan"; state.wait = true; })
    ]
  };
}

function simulation() {
  const area = $("simulation");
  area.hidden = model !== "router" || step !== 2;
  area.classList.toggle("label", !area.hidden && screen === "label");
  if (area.hidden) {
    area.replaceChildren();
    return;
  }
  const stage = screen === "label" ? screen : state.admin ? "admin" : state.joined ? "address" : state.network ? "missing" : "network";
  if (area.dataset.stage === stage && area.firstChild) return;
  area.dataset.stage = stage;
  const templates = {
    label: `<strong>Заводская этикетка · учебный пример</strong><br>SSID: <b>${ssid}</b><br>Пароль Wi-Fi: <b>${wifiKey}</b>`,
    missing: "<strong>Сеть не найдена</strong><p>Проверьте индикаторы на шаге 2. Чтобы повторить подключение в демо, верните сеть в список через «Проверить ошибку».</p>",
    network: `<form><label for="ssid">Сеть Wi-Fi</label><select id="ssid" required><option value="">Выберите сеть</option><option>${ssid}</option><option>Guest_Demo</option></select><label for="wifi-key">Пароль Wi-Fi с этикетки</label><input id="wifi-key" required autocomplete="off"><br><button>Подключиться</button></form>`,
    address: `<form><p>Подключено к ${ssid}</p><label for="address">Адресная строка</label><input id="address" placeholder="http://tplinkwifi.net" inputmode="url" required autocomplete="off"><br><button>Открыть адрес</button></form>`,
    admin: '<strong id="admin-title" tabindex="-1">Создайте пароль администратора</strong><p>Этот пароль нужен для входа в настройки роутера. На этом экране учебный маршрут завершён.</p><label for="admin-password">Пароль администратора</label><input id="admin-password" type="password" placeholder="Поле для демонстрации" disabled>'
  };
  area.innerHTML = templates[stage];
  area.querySelector("form")?.addEventListener("submit", (event) => {
    event.preventDefault();
    error = "";
    if (stage === "network") {
      if ($("ssid").value !== ssid) error = "Выбрана другая сеть. Сверьте имя с этикеткой.";
      else if ($("wifi-key").value !== wifiKey) error = "Пароль отклонён. Сверьте пароль Wi-Fi с этикеткой.";
      else state.joined = true;
    } else {
      const address = $("address").value.trim().toLowerCase().replace(/^http:\/\//, "").replace(/\/$/, "");
      if (["tplinkwifi.net", "192.168.0.1"].includes(address)) state.admin = true;
      else error = "Учебная страница не открылась. Проверьте сеть и введите http://tplinkwifi.net или http://192.168.0.1.";
    }
    render();
    if (error) $(stage === "network" ? "ssid" : "address").focus();
    else $(stage === "network" ? "address" : "admin-title").focus();
  });
}

function syncButtons(container, actions, inScene = false) {
  const focused = document.activeElement?.dataset.action;
  const buttons = new Map([...container.children].map((button) => [button.dataset.action, button]));
  actions.forEach(({ id, label, apply, target }, index) => {
    const button = buttons.get(id) ?? document.createElement("button");
    buttons.delete(id);
    button.type = "button";
    button.dataset.action = id;
    button.textContent = inScene ? target[0] : label;
    if (inScene) {
      button.setAttribute("aria-label", label);
      button.style.left = `${target[1]}%`;
      button.style.top = `${target[2]}%`;
      button.classList.toggle("active", Boolean(target[3]));
    }
    button.onclick = () => {
      stopReplay();
      error = "";
      finished = false;
      apply();
      render();
    };
    if (container.children[index] !== button) container.insertBefore(button, container.children[index] ?? null);
  });
  const losingFocus = [...buttons.values()].includes(document.activeElement);
  for (const unused of buttons.values()) unused.remove();
  if (losingFocus && focused) {
    const nextFocus = container.firstElementChild ?? $("actions").firstElementChild;
    (nextFocus || ($("next").disabled ? $("step-title") : $("next"))).focus();
  }
}

function render() {
  const definition = models[model];
  const card = model === "router" ? routerCard() : acCard();
  const states = definition.checks.map((check) => check(state));
  const done = states[step];
  const count = states.slice(0, furthestStep + 1).filter(Boolean).length;
  $("view").textContent = scene.available ? card.view : `${card.view} · текстовый режим`;
  $("counter").textContent = `Шаг ${step + 1} из 3`;
  $("completed").textContent = `Готово ${count} из 3`;
  $("progress").value = count;
  $("step-title").textContent = definition.titles[step];
  $("instruction").textContent = card.instruction;
  const feedback = error || card.warning;
  $("feedback").className = feedback ? "error" : done ? "done" : "";
  $("feedback").textContent = feedback ? `! Проверьте. ${feedback}` : done ? `✓ Готово. ${card.result}` : `⋯ Ожидание. ${card.waiting || "Выполните действие."}`;
  if (card.waiting && feedback) $("feedback").textContent += ` ${card.waiting}`;
  $("reading").textContent = card.reading || "";
  $("back").disabled = step === 0;
  $("next").disabled = !done || finished;
  $("next").textContent = finished ? "Сценарий завершён" : step === 2 ? "Завершить" : "Далее";
  $("practice").hidden = !card.variants.length;
  syncButtons($("actions"), card.actions);
  syncButtons($("variants"), card.variants);
  simulation();
  const visual = scene.available && (model !== "router" || step !== 2 || screen === "label");
  syncButtons($("targets"), visual ? card.actions.filter(({ target }) => target) : [], true);
  $("targets").classList.toggle("rotated", angle !== 0 || replaying);
  $("rotate-left").disabled = $("rotate-right").disabled = !visual;
  scene.draw(model, step, state, angle);
}

const replayNotes = {
  router: [
    "Соедините розетку и WAN кабелем RJ45.",
    "Вставьте штекер, нажмите Power On/Off и проверьте индикаторы.",
    "Сверьте этикетку, подключитесь к сети и откройте локальный адрес."
  ],
  ac: [
    "Направьте пульт на блок и нажмите Power.",
    "Проверьте Cool на панели. При другом режиме нажмите Mode.",
    "Два нажатия Temp ▲ меняют уставку с 72 до 74 °F."
  ]
};

function replay() {
  stopReplay();
  $("replay-note").textContent = `Показ. ${replayNotes[model][step]}`;
  if (still() || !scene.available) return;
  const start = performance.now();
  replaying = true;
  $("targets").classList.add("rotated");
  const animate = (now) => {
    const t = Math.min(1, (now - start) / 1700);
    const example = models[model].initial();
    if (model === "router") {
      Object.assign(example, { socket: t > .18, port: t > .7 ? "wan" : "", plug: t > .28, power: t > .5, wifi: t > .75 });
      if (step === 2) {
        $("replay-note").textContent = t < .35 ? `Показ. На этикетке указана сеть ${ssid}.`
          : t < .68 ? "Показ. Выберите эту сеть и введите пароль Wi-Fi."
          : "Показ. Адрес tplinkwifi.net открывает создание пароля администратора.";
      }
    } else {
      Object.assign(example, { on: step !== 0 || t > .45, mode: step === 1 && t < .45 ? "Fan" : "Cool",
        temp: step === 2 ? 72 + Number(t > .35) + Number(t > .68) : 72 });
    }
    scene.draw(model, step, example, 0, t);
    if (t < 1) replayFrame = requestAnimationFrame(animate);
    else {
      replaying = false;
      render();
    }
  };
  replayFrame = requestAnimationFrame(animate);
}

function rotate(delta) {
  stopReplay();
  angle = Math.round((angle + delta) * 1000) / 1000;
  render();
}

let drag;
scene.canvas.addEventListener("pointerdown", (event) => {
  drag = { id: event.pointerId, x: event.clientX };
  scene.canvas.setPointerCapture(event.pointerId);
});
scene.canvas.addEventListener("pointermove", (event) => {
  if (drag?.id !== event.pointerId || Math.abs(drag.x - event.clientX) < 3) return;
  rotate((event.clientX - drag.x) / 120);
  drag.x = event.clientX;
});
scene.canvas.addEventListener("lostpointercapture", () => { drag = null; });

$("rotate-left").onclick = () => rotate(-.35);
$("rotate-right").onclick = () => rotate(.35);
$("reset").onclick = () => {
  stopReplay();
  angle = 0;
  screen = "label";
  render();
};
$("replay").onclick = replay;
$("static").onchange = () => { stopReplay(); render(); };
reducedMotion.addEventListener("change", () => { if (model) { stopReplay(); render(); } });
$("back").onclick = () => { step--; finished = false; openStep(); };
$("next").onclick = () => {
  if (step === 2) {
    finished = true;
    render();
    $("step-title").focus();
  } else {
    step++;
    furthestStep = Math.max(step, furthestStep);
    openStep();
  }
};

for (const button of modelButtons) button.onclick = () => {
  history.replaceState(null, "", `#${button.dataset.model}`);
  if (button.dataset.model !== model) select(button.dataset.model);
};
function openHash(focus) {
  const id = location.hash.slice(1);
  if (Object.hasOwn(models, id) && id !== model) select(id, focus);
}
window.addEventListener("hashchange", () => openHash(true));
openHash(false);
