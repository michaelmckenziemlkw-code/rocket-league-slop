import { qrcode } from 'qrcode-generator';
import { SKILLS, ZONES, MODS, VERSION, MAX_PLAYERS, clockString } from '../shared/design.js';
import { paints } from './art/actors/index.js';
import { journal, medals, wakes } from './storage.js';
import { wakePicker, stamp } from './wakes.js';
import { cta, circle } from './menu.js';
import { icon } from './icons.js';
const choices = ['Янтарь', 'Мята', 'Коралл', 'Сирень', 'Лайм', 'Жемчуг'];
const safe = (str) =>
  String(str).replace(
    /[&"'<>]/g,
    (c) => ({ '&': '&amp;', '"': '&quot;', "'": '&#39;', '<': '&lt;', '>': '&gt;' })[c],
  );
const player = (p) => '<img alt="" class="pilot" src="/illustrations/pilot-' + p.paint + '.webp">';
const val = (n) => n.toLocaleString('ru-RU');
const ornament = '<div class="ornament">' + icon('star', 15, true) + '</div>';
const textBtn = (key, ico, value) =>
  '<button type="button" class="text-action" data-do="' + key + '">' + icon(ico, 19) + value + '</button>';
const back = (key = 'back', label = 'Выйти') =>
  '<div class="page-back">' + textBtn(key, 'back', label) + '</div>';
const names = (p) => '<b class="truncate">' + safe(p.name) + '</b>';
const intro = (title, note = '') =>
  '<div class="modal-title"><h2>' + title + '</h2>' + (note ? '<p>' + note + '</p>' : '') + '</div>';
const row = (name, note, ctl) =>
  '<div class="option"><div><b>' +
  name +
  '</b>' +
  (note ? '<p class="mini">' + note + '</p>' : '') +
  '</div>' +
  ctl +
  '</div>';

export function inviteURL(code) {
  return location.origin + '/?room=' + encodeURIComponent(code);
}
export function lobby(m, self) {
  const host = m.host === self,
    me = m.roster.find((p) => p.id === self);
  const roster = m.roster.slice().sort((a, b) => (a.id === self ? -1 : b.id === self ? 1 : a.id - b.id));
  const friends = roster.map(
    (p) => `<div class="seat ${!p.online ? 'offline' : ''}">
 ${player(p)}<div>${names(p)}<span class="mini">${!p.online ? 'Нет связи' : p.id === self ? 'Это вы' : 'На связи'}</span></div>
 ${p.id === m.host ? icon('crown', 16) : ''}</div>`,
  );
  while (friends.length < MAX_PLAYERS)
    friends.push('<button data-do="invite" class="seat empty">' + icon('crew', 20) + ' Позвать</button>');
  const skillBox = `<div class="modes">
 ${SKILLS.map((s, i) => '<button data-do="mode" data-n="' + i + '" aria-pressed="' + (m.skill === i && !m.daily) + '" ' + (host ? '' : 'disabled') + '>' + s.title + '</button>').join('')}
 <button data-do="mode" data-n="3" aria-pressed="${m.daily}" ${host ? '' : 'disabled'}>${icon('compass', 16)} Сегодня</button></div>`;
  return (
    back() +
    `<div class="room-wrap">
   <div class="room window">
    <div class="between"><h1>Экипаж</h1><span class="count">${icon('crew', 20)} ${m.roster.filter((p) => p.online).length} / 4</span></div>
    <div class="invite-line">
      <button class="roomcode" data-do="invite" aria-label="Код комнаты ${m.code}"><span class="kicker">Комната</span><strong>${m.code}</strong></button>
      <button data-do="copy" class="copy-link">${icon('copy', 18)}<span>Скопировать<br>ссылку</span></button>
      <button class="qr" data-do="invite" title="Открыть QR-код" aria-label="Открыть QR-код">${icon('qr', 26)}</button>
    </div>
    <div class="seats">${friends.join('')}</div>
    <div class="choice-label">${host ? 'Выбери маршрут' : 'Маршрут выбирает капитан'}</div>
    ${skillBox}
    <p class="mini desc">${m.daily ? 'Маршрут дня · общая карта до 00:00 UTC' : SKILLS[m.skill].detail}</p>
    <div class="launch">
     ${host ? cta('start', 'Начать', icon('play', 21, true)) : '<div class="waiting"><i></i> Ждём старта от капитана</div>'}
     <button class="circle" data-do="help" aria-label="Как играть">${icon('help', 24)}</button>
    </div>
   </div>
   <div class="customize">
    <div class="pilot-line"><button class="pilot-name" data-do="nickname">${names(me)}${icon('edit', 19)}</button>${journal().sessions ? '<button class="current-wake" data-do="wakes" title="След за кормой" aria-label="Сменить след">' + stamp(me.wake || 0) + '</button>' : ''}</div>
    <div class="colors">${paints.map((color, i) => '<button data-do="paint" data-n="' + i + '" title="' + choices[i] + '" aria-label="' + choices[i] + '" style="--dye:' + color + '" aria-pressed="' + (me.paint === i) + '" ' + (roster.some((q) => q.id !== self && q.paint === i) ? 'disabled' : '') + '>' + icon('check', 15) + '</button>').join('')}</div>
   </div>
 </div>`
  );
}
export function camp(meta, self, selected, vote) {
  const p = meta.roster.find((q) => q.id === self);
  const choice = p.pick === -1 ? selected : p.pick,
    branch = p.vote === -1 ? vote : p.vote;
  const voted = p.pick !== -1;
  const areas = [meta.stage * 2 - 1, meta.stage * 2];
  return `<div class="stage scroll"><div class="window interval">
   <div class="kicker">Глубина ${meta.stage} пройдена · ${meta.lit} ${icon('star', 15, true)}</div>
   <h2>Передышка</h2>
   <p class="short">Выбери одно улучшение до конца экспедиции</p>
   <div class="cards">${p.choices
     .map((n) => {
       const [label, detail, glyph] = MODS[n];
       return (
         '<button class="pick" data-do="pick" data-n="' +
         n +
         '" aria-pressed="' +
         (choice === n) +
         '"><span>' +
         icon(glyph, 31) +
         '</span><b>' +
         label +
         '</b><small>' +
         detail +
         '</small></button>'
       );
     })
     .join('')}</div>
   <div class="choice-label">Куда дальше? ${meta.roster.length > 1 ? 'Голосует весь экипаж' : ''}</div>
   <div class="routes">${areas
     .map(
       (a, i) =>
         '<button class="route z' +
         a +
         '" data-do="route" data-n="' +
         i +
         '" aria-pressed="' +
         (branch === i) +
         '"><b>' +
         ZONES[a].title +
         '</b><small>' +
         ZONES[a].hint +
         '</small><div class="pips">' +
         meta.roster
           .filter((q) => q.vote === i && q.online)
           .map((q) => '<i style="background:' + paints[q.paint] + '"></i>')
           .join('') +
         '</div></button>',
     )
     .join('')}</div>
   <div class="decision">${voted ? '<div class="waiting">' + icon('check', 20) + ' Выбор принят</div>' : cta('ready', 'Готово', icon('check', 20))} <div class="timer">${icon('clock', 18)} <b id="campClock">${clockString(meta.remaining)}</b></div></div>
 </div></div>`;
}
export function vista() {
  return (
    '<div class="vista"><h2>Свет вернулся</h2><button class="text-action" data-do="reveal">Итоги ' +
    icon('arrow', 18) +
    '</button></div>'
  );
}
export function result(m, self, record) {
  const win = m.phase === 'win',
    host = m.host === self;
  return (
    back('leave', 'Выйти') +
    `<div class="stage scroll${win ? ' ending' : ''}"><div class="window results">
  <div class="kicker">${win ? 'Все глубины пройдены' : m.zone === 5 ? 'Последний рывок' : 'Глубина ' + m.stage + ' из 3'} · ${m.daily ? 'Маршрут дня' : SKILLS[m.skill].title}</div>
  <h2>${win ? 'Свет вернулся' : 'Время вышло'}</h2>
  <p>${win ? 'Небо снова помнит каждую звезду.' : 'Море даст ещё один шанс.'}</p>
  <div class="score-total">${icon('star', 29, true)} ${val(m.score)} <small>очков</small></div>
  <div class="high">${record?.record ? 'Личный рекорд · ' : ''}Спасено звёзд · ${m.total}</div>
  ${m.lap > 1 ? '<div class="series">Круг ' + m.lap + ' · За весь рейс ' + val(m.series + m.score) + '</div>' : ''}
  <div class="table" role="table">
   <div class="tr th" role="row"><span>Экипаж</span><span>Звёзды</span><span>Пасы</span><span>Помощь</span><span>Дуэты</span></div>
   ${m.roster.map((p) => '<div class="tr" role="row"><div class="row">' + player(p) + names(p) + '</div><b>' + p.saved + '</b><b>' + p.passes + '</b><b>' + p.saves + '</b><b>' + p.duets + '</b></div>').join('')}
  </div>
  ${record?.unlocked?.length ? '<button class="badge" data-do="wakes">' + icon('wakes', 19) + ' Открыт след · ' + wakes[record.unlocked[0]].title + (record.unlocked.length > 1 ? ' +' + (record.unlocked.length - 1) : '') + '</button>' : record?.fresh?.length ? '<button class="badge" data-do="book">' + icon('book', 19) + ' В журнале · ' + safe(record.fresh.slice(0, 2).join(', ')) + '</button>' : ''}
  ${win && !m.daily ? '<div class="encore">' + (host ? '<button class="more" data-do="continue">' + icon('compass', 22) + ' Дальше · круг ' + (m.lap + 1) + icon('arrow', 18) + '</button>' : '') + '<p class="mini">Следующий круг сложнее. Карты и правила изменятся, очки за рейс сохранятся.</p></div>' : ''}
  <div class="again">${host ? cta('start', 'Ещё раз', icon('play', 19, true)) + '<button class="secondary" data-do="lobby">К экипажу</button>' : '<div class="waiting"><i></i> Ждём капитана</div>'}</div>
 </div></div>`
  );
}
const toggle = (prefs, k, label, note = '') =>
  row(
    label,
    note,
    '<button class="toggle" role="switch" aria-checked="' +
      prefs[k] +
      '" aria-label="' +
      safe(label) +
      '" data-do="toggle" data-id="' +
      k +
      '"><i></i></button>',
  );
function prefsPane(p) {
  const sliders = [
    ['master', 'Общая громкость'],
    ['music', 'Музыка'],
    ['effects', 'Эффекты'],
  ];
  return (
    intro('Настройки') +
    `
 <div class="scroll options">
 <div class="choice-label">Звук</div>
 ${toggle(p, 'muted', 'Без звука', 'Клавиша M')}
 ${sliders.map(([k, name]) => '<label class="volume"><span>' + name + '</span><input aria-label="' + name + '" type="range" min="0" max="100" step="1" value="' + Math.round(p[k] * 100) + '" data-slider="' + k + '"><output>' + Math.round(p[k] * 100) + '</output></label>').join('')}
 <div class="choice-label">Изображение и управление</div>
 <div class="quality">${['Авто', 'Легко', 'Баланс', 'Ультра'].map((v, i) => '<button data-do="quality" data-n="' + (i - 1) + '" aria-pressed="' + (p.quality === i - 1) + '">' + v + '</button>').join('')}</div>
 <label class="volume"><span>Масштаб</span><input aria-label="Масштаб камеры" type="range" min="82" max="122" step="2" value="${Math.round(p.zoom * 100)}" data-slider="zoom"><output>${Math.round(p.zoom * 100)}</output></label>
 ${toggle(p, 'still', 'Меньше движения', 'Мягкая камера без тряски')}
 ${toggle(p, 'leftHand', 'Для левшей', 'Джойстик справа, кнопки слева')}
 ${toggle(p, 'hints', 'Подсказки', '')}
 ${toggle(p, 'signs', 'Сигналы друзей', 'Быстрые реплики на карте')}
 ${toggle(p, 'range', 'Показывать радиус волны', '')}
 ${toggle(p, 'stats', 'FPS и задержка', '')}
 <div class="between"><small class="mini">Светоловы · v${VERSION}</small>${textBtn('credits', 'book', 'Создание игры')}</div></div>
 <div class="modal-foot">${cta('dismiss', 'Готово')}</div>`
  );
}
function help(touch, leftHand) {
  const how = [
    [
      'star',
      'Спасти звёзды',
      'Подплыви к звезде и выпусти волну. Удерживай кнопку, чтобы повторять. Верни звезду в круг маяка. Сколько звёзд нужно спасти вместе, видно вверху, рядом с таймером.',
    ],
    [
      'chain',
      'Рискнуть',
      'Веди до трёх звёзд за раз. Так ты получишь больше очков, но будешь плыть медленнее. Удар срывает последнюю звезду. Когда время истечёт, вы получите ещё 8 секунд, если уже везёте все недостающие звёзды.',
    ],
    [
      'pulse',
      'Помочь другу',
      'Волна оглушает врагов и оживляет друзей. Выпустите две волны рядом почти одновременно. Так вы почините корпус и усилите эффект.',
    ],
    [
      'wakes',
      'Ловить вдвоём',
      'После дуэта между вами на пять секунд протянется нить. Проведите ею по звезде. Нить зацепит её, даже пока волна заряжается. За доставку получите ещё 120 очков. Скалы перекрывают нить, а слишком большое расстояние разрывает.',
    ],
    [
      'boost',
      'Выйти из окружения',
      'Рывок защищает от ударов. Маяк чинит корпус, пузыри с часами дают время. Путь стража отмечен красным. Уйди с него или выпусти волну навстречу.',
    ],
    [
      'arrow',
      'Передать звезду',
      'Если друг рядом и ближе к маяку, колокольчик превращается в стрелку. ' +
        (touch ? 'Нажми её' : 'Нажми Q') +
        ', чтобы отдать пас. За доставленную с пасом звезду команда получит ещё 65 очков.',
    ],
    [
      'compass',
      'Собраться в одной точке',
      'Разверни карту и коснись нужного места. Цветную метку увидит вся команда. Тёмные овалы обозначают скалы, красные точки — врагов, бирюзовый круг — маяк. Под картой можно выбрать короткую реплику для друзей. На клавиатуре работают клавиши 1–4, на геймпаде — крестовина при открытой карте.',
    ],
    [
      'fin',
      'Разбудить реликвию',
      'На второй и третьей глубине ищи на карте кольца со стрелкой. Пройди рывком сквозь кольцо, чтобы разбудить реликвию. Зеркала можно использовать снова.',
    ],
    [
      'heart',
      'Помочь китёнку',
      'Ищи сердечко на второй глубине. Разбуди малыша волной и проводи к маяку за 1250 очков. Если он отстанет, позови снова. Если друг на пути к маяку подхватит его своей волной и доведёт до цели, получите ещё 350 очков.',
    ],
    [
      'shell',
      'Найти жемчужину',
      'Фиолетовая точка на карте — раковина. Подплыви и дай две волны за 5 секунд. Ещё быстрее получится вдвоём. Щит и очки достанутся всем.',
    ],
  ];
  return (
    intro('Как играть') +
    `<div class="scroll guide">
 <p class="mini">Нажми «Играть», пригласи друзей по ссылке или начни в одиночку. Можно присоединиться и на ходу.</p>
 ${how.map(([i, title, v]) => '<section class="guide-item"><span>' + icon(i, 23) + '</span><div><h3>' + title + '</h3><p>' + v + '</p></div></section>').join('')}
 <div class="choice-label">Управление</div>
 <p>${touch ? 'Потяни джойстик или веди пальцем по той же половине экрана. Кнопки волны и рывка ' + (leftHand ? 'слева' : 'справа') + '. Колокольчик зовёт друзей.' : 'WASD, стрелки или зажатая левая кнопка мыши задают направление.'}</p>
 <div class="keys">
  <b>Волна</b><span>Пробел, E или ПКМ</span>
  <b>Рывок</b><span>Shift, X или средняя кнопка</span>
  <b>Позвать или пас</b><span>Q или R</span><b>Карта</b><span>Tab или нажми на неё</span>
  <b>Меню</b><span>Esc или P</span><b>Звук и экран</b><span>M и F</span>
 </div>
 <p class="mini">Геймпад, если доступен в браузере · левый стик, A для волны, B для рывка, X для зова и Y для карты. В меню выбирай стрелками и кнопкой A.</p>
 </div><div class="modal-foot">${cta('dismiss', 'Понятно')}</div>`
  );
}
function book(p) {
  const b = journal(),
    count = medals.filter((m) => m[3](b)).length;
  const today = b.date === Math.floor(Date.now() / 86400000) ? b.daily : 0;
  return (
    intro('Судовой журнал') +
    `<div class="scroll log">
  <div class="metrics">${[
    ['Рекорд', b.score],
    ['Победы', b.wins],
    ['Звёзды', b.saved],
    ['Раковины', b.shells],
  ]
    .map(([k, v]) => '<div><strong>' + val(v) + '</strong><span>' + k + '</span></div>')
    .join('')}</div>
  <button class="collection" data-do="wakes">${stamp(p.wake)}<span><b>След за кормой</b><small>В коллекции · ${wakes.filter((w) => w.open(b)).length} / ${wakes.length}</small></span>${icon('next', 20)}</button>
  ${b.score ? '<div class="records">' + SKILLS.map(({ title }, i) => '<span>' + title + '<b>' + (b['high' + i] ? val(b['high' + i]) : '—') + '</b></span>').join('') + '</div>' : ''}
  ${b.series ? '<div class="series">Лучший рейс · ' + val(b.series) + ' &nbsp; Пройдено кругов подряд · ' + b.laps + '</div>' : ''}
  <div class="between"><div class="choice-label">Знаки отличия · ${count} / ${medals.length}</div><span class="mini">Маршрут дня · ${val(today)}</span></div>
  <div class="medals">${medals.map(([ico, title, note, earned]) => '<section class="medal ' + (earned(b) ? 'earned' : '') + '"><span>' + icon(ico, 23) + '</span><div><b>' + title + '</b><p class="mini">' + note + '</p></div></section>').join('')}</div>
  <p class="mini save-note">Записи хранятся в этом браузере и обновляются по итогам партии.</p>
 </div>`
  );
}
function pause(m, self) {
  const solo = m.roster.filter((p) => p.online).length === 1;
  return (
    intro(solo ? 'Пауза' : 'Экипаж', solo ? 'Экспедиция приостановлена' : 'Пока ты здесь, игра продолжается') +
    '<div class="pause-list">' +
    cta('dismiss', 'Продолжить', icon('play', 19, true)) +
    '<button data-do="invite" class="secondary">' +
    icon('crew') +
    ' Пригласить · ' +
    m.code +
    '</button>' +
    '<button data-do="prefs" class="secondary">' +
    icon('settings') +
    ' Настройки</button>' +
    '<button data-do="help" class="secondary">' +
    icon('help') +
    ' Как играть</button>' +
    (document.fullscreenEnabled
      ? textBtn(
          'full',
          document.fullscreenElement ? 'shrink' : 'full',
          document.fullscreenElement ? 'Свернуть' : 'Во весь экран',
        )
      : '') +
    textBtn('quit', 'leave', 'Покинуть комнату') +
    '</div>'
  );
}
export function modalContent(type, a) {
  const { prefs: p, meta: m, net } = a;
  let html = '',
    big = false;
  switch (type) {
    case 'code':
      html =
        intro('Войти по коду', 'Попроси у капитана код из пяти символов.') +
        `
      <form class="stack" id="code-form"><input id="code" autocomplete="off" autocapitalize="characters" maxlength="5" spellcheck="false" aria-label="Код комнаты" placeholder="· · · · ·">
      ${cta('join', 'Войти', icon('arrow'))}</form>`;
      break;
    case 'nickname':
      html =
        intro('Имя пилота', 'До 16 букв, цифр или знаков') +
        '<form class="stack" id="name-form"><input id="nick" aria-label="Имя" autocomplete="off" type="text" maxlength="16" spellcheck="false" value="' +
        safe(a.self?.name || p.name) +
        '">' +
        cta('saveName', 'Сохранить') +
        '</form>';
      break;
    case 'invite': {
      const link = inviteURL(m.code);
      const qr = qrcode(0, 'M');
      qr.addData(link);
      qr.make();
      html =
        intro('Позвать друзей', 'Покажи QR-код или отправь ссылку.') +
        '<div class="invitation stack"><div class="scan">' +
        qr.createSvgTag({ cellSize: 6, margin: 18, scalable: true }) +
        '</div><strong>' +
        m.code +
        '</strong><input readonly aria-label="Ссылка на комнату" id="shareurl" value="' +
        safe(link) +
        '">' +
        cta('copy', 'Скопировать ссылку', icon('copy', 19)) +
        '</div>';
      break;
    }
    case 'prefs':
      html = prefsPane(p);
      break;
    case 'help':
      html = help(a.input.touch, a.prefs.leftHand);
      big = true;
      break;
    case 'book':
      html = book(p);
      big = true;
      break;
    case 'wakes':
      html =
        intro('След за кормой', 'Друзья увидят его в игре.') +
        wakePicker(p.wake) +
        '<div class="modal-foot">' +
        cta('dismiss', 'Готово') +
        '</div>';
      break;
    case 'pause':
      html = pause(m, net.id);
      break;
    case 'quit':
      html =
        intro('Покинуть комнату?', 'Ты потеряешь текущий прогресс этой партии.') +
        '<div class="pause-list">' +
        cta('dismiss', 'Остаться') +
        textBtn('leave', 'leave', 'Выйти') +
        '</div>';
      break;
    case 'credits':
      html =
        intro('Светоловы') +
        '<div class="scroll credits"><p>Приключение для компании друзей. Рисунки, буквы и анимация созданы для игры с помощью кода.</p><p>Музыка и звуковые фактуры созданы с помощью Sound. Эффекты смешиваются в реальном времени через Web Audio.</p><p>Гарнитуры Manrope и Cormorant Garamond. QR-коды от Kazuhiko Arase. Сеть на Node.js и ws.</p><a href="/licenses/readme.txt" target="_blank" rel="noopener">Материалы и лицензии</a></div>';
      break;
    case 'error':
      html =
        intro('Не удалось войти', safe(a.failure)) +
        '<div class="stack">' +
        cta('retry', a.correctCode ? 'Исправить код' : a.stale ? 'Обновить страницу' : 'Попробовать ещё раз') +
        textBtn('reset', 'home', 'На главный экран') +
        '</div>';
      break;
    case 'opening':
      html = intro('На связи') + '<div class="waiting"><i></i> Подключение к комнате</div>';
      break;
  }
  return `<div class="veil">
 <section role="dialog" aria-modal="true" aria-label="Меню" class="window popup ${big ? 'big' : ''} ${type}">${circle('dismiss', 'close', 'Закрыть')}${html}</section></div>`;
}
