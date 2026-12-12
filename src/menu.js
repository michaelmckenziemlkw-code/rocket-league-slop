import { cars, compounds } from './catalog.js';
import { trackId, tracks } from './course.js';
import { modes, drivingMode } from './arcade.js';
import { actions } from './bindings.js';
import { releaseButtons } from './release.js';
import { difficulties } from './room.js';
import { prefs, save } from './preferences.js';
import { normalizeNickname } from './nickname.js';
import flag from 'lucide/icons/flag.svg?raw';
import car from 'lucide/icons/car-front.svg?raw';
import users from 'lucide/icons/users.svg?raw';
import pad from 'lucide/icons/gamepad-2.svg?raw';
import eye from 'lucide/icons/aperture.svg?raw';
import globe from 'lucide/icons/radio.svg?raw';
export const by = (id) => document.getElementById(id);
const tabs = ['Заезд', 'Гараж', 'Соперники', 'Управление', 'Камера и звук', 'Сеть'];
const icons = [flag, car, users, pad, eye, globe];
export const brand = '<span class="logo"><i></i><i></i><i></i></span> APEX <em>NEXT</em>';
const button = (id, label, style = '') =>
  '<button id="' + id + '" class="' + style + '">' + label + '</button>';
const label = (text) => '<h3>' + text + '</h3>';
function range(key, text, min, max, step = 1, unit = '%') {
  return `<label class="control"><span>${text}</span><output id="${key}Out"></output>
 <input data-pref="${key}" type="range" min="${min}" max="${max}" step="${step}" data-unit="${unit}" id="${key}"></label>`;
}
function toggle(key, text) {
  return `<button data-toggle="${key}" id="${key}" class="toggle"><span>${text}</span><b></b></button>`;
}
function choice(key, values) {
  return (
    '<div class="choices">' +
    values.map(([id, text]) => `<button data-choose="${key}" data-value="${id}">${text}</button>`).join('') +
    '</div>'
  );
}
function carsList(key) {
  return (
    '<div class="carlist">' +
    cars
      .map(
        (s, i) =>
          `<button data-choose="${key}" data-value="${i}"><i style="background:#${s.paint.toString(16).padStart(6, '0')}"></i>${s.name}<small>${s.drive}　${s.power} л.с.</small></button>`,
      )
      .join('') +
    '</div>'
  );
}
export function menu({ session, bindings, act }) {
  const dialog = by('pit'),
    updates = !!document.querySelector('meta[name=apex-browser-updates]');
  dialog.innerHTML = `
 <aside>
 <div class="brand">${brand}</div>
 ${button('resume', 'Продолжить　 ↗', 'primary')}
 <nav>${tabs.map((name, i) => `<button data-tab="${i}">${icons[i]}${name}</button>`).join('')}</nav>
 <div class="spacer"></div>
 <small>LB　 /　 RB　•　РАЗДЕЛЫ</small>
 ${button('screen', 'На весь экран　 F')}
 <a href="/version" target="_blank" rel="noopener" ${session.online ? '' : 'hidden'}>NEXT　/　${session.client?.slice(0, 8) ?? 'DEV'}</a>
 </aside>
 <article><header><div><small id="section"></small><h2 id="heading"></h2></div>${button('close', '×')}</header>
 <main>
 <section>
 <div class="route"><div><small id="country"></small><strong id="courseName"></strong><p id="length"></p></div><svg id="routePreview" viewBox="0 0 120 100"></svg></div>
 ${choice(
   'track',
   Object.entries(tracks).map(([k, t]) => [k, t.title]),
 )}
 ${label('Правила лобби')}${choice('mode', Object.entries(modes))}
 ${toggle('showGhost', 'Призрак лучшего круга')}<small id="ghostStatus"></small>
 <p id="roster"></p>
 <div class="choices">${button('race', 'Начать заезд　 →', 'primary')}${button('recover', 'Вернуть на трассу')}</div>
 <p class="hint">Старт через 5 секунд для всех. Зачёт от линии до линии. После финиша можно ехать дальше.</p>
 </section>
 <section>
 <div class="garage">
 <div>${carsList('index')}</div>
 <div><div class="showroom" id="showroom"></div><div id="specs"></div></div>
 </div>
 <div class="paint">${['', '#f83622', '#ffc227', '#413ef0', '#75eead', '#f4f3eb', '#222933'].map((c) => `<button aria-label="${c || 'Заводская окраска'}" data-choose="paint" data-value="${c}" style="--paint:${c || 'linear-gradient(45deg,#f63116,#67a9ff)'}"></button>`).join('')}</div>
 <div class="split"><div>${label('Шины')}${choice(
   'tire',
   compounds.map((t) => [t.name, t.name]),
 )}</div>
 <div>${label('Коробка')}${choice('transmission', [
   ['auto', 'Автомат'],
   ['manual', 'Ручная'],
 ])}</div></div>
 ${toggle('tc', 'Контроль тяги · TC')}${toggle('abs', 'Антиблокировка · ABS')}${toggle('stability', 'Ограничение угла по сцеплению')}
 ${range('bias', 'Баланс тормозов вперёд', 45, 78)}${range('front', 'Передняя колея', -0.15, 0.15, 0.01, ' м')}${range('rear', 'Задняя колея', -0.15, 0.15, 0.01, ' м')}
 <p class="hint">Смена машины или шин прерывает текущую попытку.</p>
 </section>
 <section>
 ${label('Автомобиль соперника')}${carsList('botCar')}
 ${choice(
   'botLevel',
   difficulties.map((name, i) => [i, name]),
 )}${button('add', '+　 Добавить бота', 'primary full')}
 ${label('На трассе')}<div id="bots"></div>
 </section>
 <section>
 ${range('curve', 'Нелинейность руля', 0, 100)}
 ${range('deadZone', 'Мёртвая зона', 0, 35)}
 ${range('brakeCurve', 'Нелинейность тормоза', 0, 100)}
 ${label('Назначения · текущий режим')}
 <p class="hint">Выбери клавишу или кнопку, затем нажми новую. Esc отменяет назначение.</p>
 <div id="bindings"></div>${button('defaults', 'Сбросить назначения')}
 </section>
 <section>
 ${toggle('sunset', 'Закатное освещение')}${range('quality', 'Разрешение рендера', 0.5, 1.25, 0.05, '×')}
 ${toggle('sound', 'Звук')}${range('volume', 'Громкость', 0, 100)}
 ${toggle('cockpit', 'Камера в кокпите')}${range('distance', 'Расстояние', 3.3, 11, 0.1, ' м')}
 ${range('speedPullback', 'Отдаление на скорости', 0, 4, 0.1, ' м')}${range('lookSpeed', 'Обзор', 0.25, 3, 0.05, '×')}
 ${label('Телеметрия')}${toggle('guide', 'Подсказки перед поворотом')}
 ${range('ghostTransparency', 'Прозрачность призрака', 0, 100)}
 ${range('minimapWindowed', 'Карта в окне', 60, 300, 5)}
 ${range('minimapFullscreen', 'Карта на весь экран', 60, 300, 5)}
 ${range('minimapTransparency', 'Прозрачность фона карты', 0, 100)}
 <div class="choices">${button('mapReset', 'Вернуть карту')}${button('dashReset', 'Вернуть приборы')}</div>
 </section>
 <section>
 ${label('Профиль')}<label>Имя пилота <input autocomplete="off" type="text" maxlength="24" id="nickname" placeholder="Игрок"></label>
 <p id="netInfo"></p>
 ${toggle('diagnostics', 'Записывать сетевые логи')}${button('download', 'Скачать JSON')}
 <p class="hint">До 600 последних замеров. Повторы TCP относятся ко всему серверу.</p>
 <div ${updates ? '' : 'hidden'}>${label('Версия сервера　/　NEXT')}<div class="choices">${button('check-update', 'Проверить обновления')}${button('switch-release', 'Вернуться в Classic')}</div>
 <button id="reload-update" hidden>Перезагрузить игру</button><p role="status" id="update-status"></p>
 <a href="/version" target="_blank" rel="noopener" class="hint">Версии и запуск Genesis ↗</a></div>
 </section>
 </main></article>`;
  if (updates) releaseButtons('apex-next');
  const nodes = (s) => [...dialog.querySelectorAll(s)];
  let tab = 0,
    binding = null;
  function update() {
    if (!prefs.bias) prefs.bias = Math.round((cars[prefs.index].brakes?.frontBias ?? 0.62) * 100);
    for (const el of nodes('[data-pref]')) {
      el.value = prefs[el.id];
      by(el.id + 'Out').textContent = el.value + el.dataset.unit;
    }
    for (const el of nodes('[data-toggle]')) {
      el.setAttribute('aria-pressed', !!prefs[el.id]);
      el.lastElementChild.textContent = prefs[el.id] ? 'ВКЛ' : 'ВЫКЛ';
    }
    for (const el of nodes('[data-choose]')) {
      const k = el.dataset.choose;
      el.setAttribute(
        'aria-pressed',
        el.dataset.value === String(k === 'track' ? trackId : k === 'mode' ? drivingMode : (prefs[k] ?? '')),
      );
    }
    const spec = cars[prefs.index];
    by('specs').textContent = spec.type + '　/　' + spec.mass + ' кг';
    by('screen').textContent = document.fullscreenElement ? 'В окне　 F' : 'На весь экран　 F';
    by('bindings').innerHTML = Object.keys(bindings.defaults)
      .map(
        (k) =>
          `<div class="binding"><span>${actions[k]}</span>${['key', 'pad'].map((d) => `<button data-bind="${k}" data-device="${d}"></button>`).join('')}</div>`,
      )
      .join('');
    for (const el of nodes('[data-bind]'))
      el.textContent = bindings.label(el.dataset.bind, el.dataset.device);
  }
  function show(i) {
    tab = (i + tabs.length) % tabs.length;
    binding = null;
    by('section').textContent = 'APEX   /   0' + (tab + 1) + '　—　0' + tabs.length;
    by('heading').textContent = tabs[tab];
    nodes('section').forEach((el, k) => (el.hidden = k !== tab));
    nodes('[data-tab]').forEach((el, k) => el.classList.toggle('selected', k === tab));
    dialog.querySelector('main').scrollTop = 0;
    update();
  }
  const toggleMenu = () => {
    if (dialog.open) {
      dialog.close();
      binding = null;
      document.activeElement?.blur();
    } else {
      dialog.showModal();
      show(0);
      by('resume').focus();
    }
  };
  function lobby(data) {
    const bots = data.drivers.filter((d) => d.bot);
    by('roster').textContent =
      'Пилотов　' + (data.drivers.length - bots.length) + '　　 Ботов　' + bots.length + ' / 6';
    by('add').disabled = bots.length >= 6;
    by('bots').innerHTML = bots
      .map(
        (d) =>
          `<div class="botrow"><span>${cars[d.car].name}　•　${difficulties[d.level]}</span><button data-bot="${d.id}">Убрать</button></div>`,
      )
      .join('');
    if (!bots.length) by('bots').textContent = 'Ботов пока нет';
    update();
  }
  by('nickname').value = prefs.nickname;
  by('nickname').oninput = (e) => {
    prefs.nickname = normalizeNickname(e.target.value);
    save();
    session.identify();
  };
  for (const el of nodes('[data-pref]'))
    el.oninput = () => {
      prefs[el.id] = Number(el.value);
      by(el.id + 'Out').textContent = el.value + el.dataset.unit;
      save();
      act(el.id);
    };
  dialog.onclick = (e) => {
    const el = e.target.closest('button');
    if (!el) return;
    const { choose, value, bot, bind, device, toggle } = el.dataset;
    if (bind) {
      if (binding) update();
      binding = { action: bind, device };
      const active = nodes('[data-bind]').find((b) => b.dataset.bind === bind && b.dataset.device === device);
      active.textContent = '…';
      active.focus();
      return;
    }
    if (el.dataset.tab !== undefined) return show(Number(el.dataset.tab));
    if (['resume', 'close'].includes(el.id)) return toggleMenu();
    if (el.id === 'race' || el.id === 'recover') toggleMenu();
    if (el.id === 'defaults') bindings.reset();
    if (el.id === 'add') session.send({ type: 'bot', car: prefs.botCar, level: prefs.botLevel });
    if (bot) session.send({ type: 'remove', id: Number(bot) });
    if (toggle) prefs[toggle] = !prefs[toggle];
    if (choose) {
      if (choose === 'track' || choose === 'mode') {
        session.send({
          type: 'rules',
          track: choose === 'track' ? value : trackId,
          mode: choose === 'mode' ? value : drivingMode,
        });
        return;
      }
      const val = ['index', 'botLevel', 'botCar'].includes(choose) ? Number(value) : value;
      if (prefs[choose] === val) return;
      prefs[choose] = val;
      if (choose === 'index') {
        prefs.car = cars[val].name;
        prefs.bias = null;
        prefs.paint = '';
      }
    }
    if (el.id === 'download') {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([JSON.stringify(session.logs)], { type: 'application/json' }));
      a.download = 'apex-next-network.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    }
    if (choose || toggle || el.id === 'defaults') {
      update();
      save();
    }
    act(choose || toggle || el.id);
  };
  function capture(device, value) {
    if (!binding) return false;
    if (value === 'Escape') binding = null;
    else if (binding.device === device && value) {
      bindings.set(binding.action, device, value);
      binding = null;
    }
    if (!binding) update();
    return true;
  }
  function padInput(pad) {
    if (capture('pad', pad.captured)) return;
    if (pad.pressed('b') || pad.pressed('start')) return toggleMenu();
    if (pad.pressed('lb') || pad.pressed('rb')) {
      show(tab + (pad.pressed('rb') ? 1 : -1));
      nodes('[data-tab]')[tab].focus();
      return;
    }
    const focus = document.activeElement;
    if (pad.pressed('a')) focus?.click();
    if (!pad.move) return;
    if (focus.type === 'range' && pad.horizontalMove) {
      focus.stepUp(pad.horizontalMove);
      focus.dispatchEvent(new Event('input'));
      return;
    }
    const all = nodes('button:enabled,input').filter((el) => el.offsetWidth);
    all[(all.indexOf(focus) + pad.move + all.length) % all.length]?.focus();
  }
  document.addEventListener('fullscreenchange', update);
  show(0);
  return {
    toggleMenu,
    capture,
    padInput,
    lobby,
    get opened() {
      return dialog.open;
    },
    get garage() {
      return dialog.open && tab === 1;
    },
  };
}
