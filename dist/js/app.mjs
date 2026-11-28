import * as C from './catalog.mjs';
import {
  copy,
  uid,
  History,
  newRecipe,
  saveProgress,
  loadProgress,
  listEntries,
  saveEntry,
} from './store.mjs';
import {
  KitchenCanvas,
  localPoint,
  tablePoint,
  toppingAt,
  breadHit,
  breadPath,
  coatPath,
  knifeDuration,
  surfacePath,
  toppingPath,
  imageAt,
  watchAssets,
  loadImages,
  fileURL,
  clamp,
  TW,
  TH,
} from './render.mjs';
import { icon } from './icons.mjs';
import { sound } from './sound.mjs';

const app = document.querySelector('#app'),
  overlay = document.querySelector('#overlay');
const safe = (s) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch],
  );
const attr = (s) => safe(s),
  photo = (src, label = '', cls = '') =>
    '<img class="' +
    cls +
    '" src="' +
    attr(fileURL(src)) +
    '" alt="' +
    attr(label) +
    '" draggable="false">';
const btn = (action, html, cls = '', extra = '') =>
  '<button type="button" class="' +
  cls +
  '" data-action="' +
  action +
  '" ' +
  extra +
  '>' +
  html +
  '</button>';
const smallBtn = (ac, key, name, extra = '') =>
  btn(ac, icon(key, 17), 'round small', 'title="' + name + '" aria-label="' + name + '" ' + extra);
const formats = {
  entry: new Intl.DateTimeFormat('en', { year: 'numeric', month: 'short', day: 'numeric' }),
};
const showcases = [
  {
    id: 'strawberry',
    name: 'Strawberry Kiss',
    items: [
      ['bread', 'Milk bread'],
      ['cream', 'Whipped cream'],
      ['strawberry', 'Strawberry'],
      ['pistachio', 'Pistachio'],
      ['mint', 'Mint'],
    ],
  },
  {
    id: 'egg',
    name: 'Little Forest',
    items: [
      ['bread', 'Milk bread'],
      ['avocado', 'Avocado'],
      ['egg', 'Egg'],
      ['salt', 'Sea salt'],
      ['parsley', 'Fresh herbs'],
    ],
  },
  {
    id: 'salmon',
    name: 'Salmon Garden',
    items: [
      ['bread', 'Milk bread'],
      ['cream-cheese', 'Cream cheese'],
      ['salmon', 'Smoked salmon'],
      ['cucumber', 'Cucumber'],
      ['tomato', 'Tomato'],
    ],
  },
];
const history = new History();
const r = () => history.r;
let view = 'home',
  step = 0,
  reached = 0,
  showcase = 0,
  category = '',
  chosen = { 2: null, 3: 'strawberry', 4: 'pepper' },
  picked = null,
  propPicked = 'toast';
let board,
  frame = 0,
  gesture = null,
  bakeTimer = 0,
  holdTimer = 0,
  entries = [],
  active = false,
  editing = null,
  metadata = {},
  enjoying = false,
  modal = '',
  savedTimer,
  saveQueue = Promise.resolve(),
  diaryEpoch = 0,
  noticeTimer,
  portraitObserver;
const notice = (s) => {
  const e = document.querySelector('#status');
  e.textContent = s;
  e.classList.add('visible');
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => e.classList.remove('visible'), 3000);
};
function storeNow() {
  clearTimeout(savedTimer);
  if (!active) return;
  const payload = copy({ recipe: r(), step, reached, editing, metadata, active: true });
  saveQueue = saveQueue
    .catch(() => {})
    .then(() => saveProgress(payload))
    .catch(() => notice('Local storage is unavailable. You can still export your breakfast.'));
}
function persist() {
  clearTimeout(savedTimer);
  savedTimer = setTimeout(storeNow, 110);
}
function dirty() {
  board?.invalidate();
  draw();
}
function draw() {
  if (frame || !board || view !== 'game') return;
  frame = requestAnimationFrame(() => {
    frame = 0;
    if (view !== 'game' || !board) return;
    if (board.render(r(), step)) draw();
  });
}
watchAssets(dirty);
function route(v) {
  if (gesture) endGesture();
  if (bakeTimer) {
    clearTimeout(bakeTimer);
    bakeTimer = 0;
    sound.stopHeat();
    if (board) board.baking = 0;
  }
  portraitObserver?.disconnect();
  board = null;
  view = v;
  overlay.innerHTML = '';
  modal = '';
  window.scrollTo(0, 0);
  render();
}
function header() {
  return (
    '<header><div class="mast"><button class="brand" data-action="home" aria-label="Toast and Sunshine home"><span class="brand-symbol">' +
    icon('sunrise', 37) +
    '</span><span>Toast <em>&amp;</em> Sunshine</span></button>' +
    '<nav aria-label="Main navigation">' +
    btn(
      'kitchen',
      icon('bread', 17) + '<span>Kitchen</span>',
      'navbtn ' + (view !== 'diary' ? 'current' : ''),
    ) +
    btn(
      'diary',
      icon('book', 17) + '<span>Toast diary</span>',
      'navbtn ' + (view === 'diary' ? 'current' : ''),
    ) +
    '</nav>' +
    btn(
      'settings',
      icon(
        sound.settings.music || sound.settings.ambience || sound.settings.effects
          ? 'sound'
          : 'mute',
        17,
      ) + '<span>Sound</span>',
      'soundbtn',
      'aria-label="Sound settings"',
    ) +
    '</div></header>'
  );
}
function footer() {
  return (
    '<footer><span class="foot-line"></span>' +
    icon('sunrise', 19) +
    '<em>Little joys on a slice of toast.</em><span class="foot-line"></span></footer>'
  );
}
function render() {
  const h = header();
  if (view === 'home') {
    app.innerHTML = h + '<main class="home">' + homeHTML() + '</main>' + footer();
    preHome();
    return;
  }
  if (view === 'diary') {
    app.innerHTML = h + '<main class="diary">' + diaryHTML() + '</main>' + footer();
    return;
  }
  app.innerHTML = h + '<main class="studio">' + gameHTML() + '</main>';
  board = new KitchenCanvas(document.querySelector('#worktop'));
  board.selection = picked;
  board.liquid = chosen[4].endsWith('drizzle');
  setupBoard();
  loadStage();
  dirty();
}
function preHome() {
  for (const s of showcases) imageAt('assets/editorial/' + s.id + '.webp');
}
function homeHTML() {
  const s = showcases[showcase];
  const foods = s.items
    .map(
      ([id, name]) =>
        '<li>' +
        photo('assets/reference/' + id + '.webp', '') +
        '<span>' +
        safe(name) +
        '</span></li>',
    )
    .join('');
  return `<section class="morning-desk">
    <div class="desk-heading"><h1>Good morning, <i>Sadong.</i></h1><p>What shall we make today?</p></div>
    <div class="breakfast-bench">
      <aside class="morning-ingredients"><h2 class="rail-heading">On this slice</h2><ul class="ingredient-list">${foods}</ul></aside>
      <figure class="featured-breakfast">${photo('assets/editorial/' + s.id + '.webp', s.name + ' on a ceramic plate', 'featured-photo')}
        <figcaption>${smallBtn('prev-preset', 'left', 'Previous breakfast')}<span class="caption-title"><i>${s.name}</i></span>${smallBtn('next-preset', 'right', 'Next breakfast')}</figcaption>
      </figure>
      <aside class="morning-actions">${btn('start', icon('bread', 18) + (active ? 'Continue my toast' : 'Let’s make toast'), 'primary')}${btn('diary', icon('book', 16) + 'My toast diary', 'linkbtn')}</aside>
    </div></section>`;
}
const catMap = {
  2: ['Sweet', 'Savoury'],
  3: ['Fruit', 'Garden', 'Deli', 'Sweet', 'Dairy', 'Garnish'],
  5: ['Plates', 'Cloths', 'Drinks', 'Extras'],
};
const groupMap = { Plates: C.plates, Cloths: C.cloths, Drinks: C.drinks, Extras: C.props };
const pantryNames = [
  'Bread',
  'Your bread',
  'Spreads',
  'Toppings',
  'Seasonings',
  'Tableware',
  'Ingredients',
];
let drawer = 'pantry';
function setDrawer(name) {
  drawer = name;
  const layout = document.querySelector('.making-desk');
  if (!layout) return;
  layout.dataset.drawer = drawer;
  for (const tab of layout.querySelectorAll('[data-panel]'))
    tab.setAttribute('aria-pressed', String(tab.dataset.panel === name));
}
function gameHTML() {
  const [, title, desc] = C.stages[step];
  const options = C.stages
    .map(
      ([name], i) =>
        `<option value="${i}" ${i === step ? 'selected' : ''} ${i > reached ? 'disabled' : ''}>${i + 1}. ${name}</option>`,
    )
    .join('');
  const panelTab = (id, label, symbol) =>
    btn(
      'drawer',
      icon(symbol, 15) + label,
      'panel-tab tab-' + id,
      `data-panel="${id}" aria-controls="${id === 'pantry' ? 'pantry' : 'toolbox'}" aria-pressed="${drawer === id}"`,
    );
  return `<div class="desk-heading"><h1>${title}</h1><p>${desc}</p></div>
    <div class="making-desk" data-drawer="${drawer}" data-step="${step}">
      ${panelTab('pantry', pantryNames[step], 'bread')}${panelTab('tools', step === 6 ? 'Breakfast' : 'Tools', 'hand')}
      <aside class="pantry-rail" aria-label="${pantryNames[step]}"><h2 class="rail-heading">${pantryNames[step]}</h2><div id="pantry">${pantryHTML()}</div></aside>
      <div class="plate-column">
        <canvas id="worktop" width="768" height="640" tabindex="0" role="application" aria-label="Breakfast worktop. Tap the toast to apply a selected spread. Use Enter for the selected tool and arrow keys to move a selection."></canvas>
        <label class="stage-picker"><span>Step ${step + 1} / 7</span>${icon('right', 12)}<select id="stage-select" aria-label="Go to a completed step">${options}</select></label>
      </div>
      <aside class="tool-rail" aria-label="Kitchen tools"><h2 class="rail-heading">${step === 6 ? 'Breakfast' : 'Tools'}</h2><div id="toolbox">${toolsHTML()}</div>
      <div class="desk-nav" id="desk-nav">${navigationHTML()}</div></aside>
    </div>`;
}
function shelf(items, selected) {
  return (
    '<div class="shelf-wrap">' +
    smallBtn('shelf-left', 'left', 'Scroll choices left') +
    '<div class="shelf">' +
    items
      .map((i) =>
        btn(
          'item',
          photo(i.image, '') + '<span>' + safe(i.en) + '</span>',
          'item ' + (i.id === selected ? 'selected' : ''),
          'data-id="' +
            i.id +
            '" title="' +
            attr(i.en) +
            '" aria-pressed="' +
            (i.id === selected) +
            '"',
        ),
      )
      .join('') +
    '</div>' +
    smallBtn('shelf-right', 'right', 'Scroll choices right') +
    '</div>'
  );
}
function selectionBar() {
  const t = r().toppings.find((x) => x.uid === picked);
  if (!t) return '';
  return (
    '<div class="edit-bar"><div class="edit-title">' +
    safe(C.toppings[t.id].en) +
    '</div><div class="edit-tools">' +
    [
      ['rotate', 'rotate', 'Rotate'],
      ['shrink', 'minus', 'Make smaller'],
      ['grow', 'plus', 'Make larger'],
      ['backward', 'down', 'Move backward'],
      ['forward', 'up', 'Move forward'],
      ['duplicate', 'copy', 'Add a copy'],
      ['remove', 'trash', 'Remove topping'],
    ]
      .map((v) => smallBtn(...v))
      .join('') +
    '</div></div>'
  );
}
function pantryHTML() {
  const a = r(),
    cats = catMap[step] || [];
  if (!cats.includes(category)) category = cats[0] || '';
  const tabs = cats.length
    ? '<div class="tabs">' +
      cats
        .map((c) =>
          btn(
            'cat',
            c,
            'tab ' + (c === category ? 'active-tab' : ''),
            'data-cat="' + c + '" aria-pressed="' + (c === category) + '"',
          ),
        )
        .join('') +
      '</div>'
    : '';
  if (step === 1 || step === 6) {
    const ids = step === 1 ? [a.bread] : C.usedIngredients(a);
    return (
      '<ul class="ingredient-list">' +
      ids
        .map((id) => {
          const it = C.breads[id] || C.spreads[id] || C.toppings[id] || C.seasonings[id];
          return it ? '<li>' + photo(it.image, '') + '<span>' + safe(it.en) + '</span></li>' : '';
        })
        .join('') +
      '</ul>'
    );
  }
  const groups = {
    0: C.breads,
    2: C.spreads,
    3: C.toppings,
    4: C.seasonings,
    5: groupMap[category],
  };
  const items = Object.values(groups[step]).filter(
    (i) => (step !== 2 && step !== 3) || i.category === category,
  );
  const selected =
    step === 0
      ? a.bread
      : step === 5
        ? { Plates: a.plate, Cloths: a.cloth, Drinks: a.drink }[category]
        : chosen[step];
  return tabs + shelf(items, selected);
}
function toolsHTML() {
  const a = r();
  let out = '';
  if (step === 1) {
    out +=
      '<div class="roast-level"><div class="roast-caption"><span>Roast level</span><b>' +
      a.level +
      ' / 5</b></div><div class="dial-row"><div class="knob" id="knob" role="slider" tabindex="0" aria-label="Roasting dial" aria-valuemin="1" aria-valuemax="5" aria-valuenow="' +
      a.level +
      '" style="--turn:' +
      (-120 + (a.level - 1) * 60) +
      'deg"><i></i></div><div><div class="roast-name">' +
      C.levels[a.level - 1] +
      '</div></div></div><input aria-label="Roast level" type="range" min="1" max="5" value="' +
      a.level +
      '" id="roast" ' +
      (bakeTimer ? 'disabled' : '') +
      '></div>' +
      '<div class="toast-actions">' +
      (a.baked
        ? btn('rebake', icon('redo', 16) + 'Toast again', 'secondary')
        : !a.loaded
          ? btn('load', icon('hand', 17) + 'Place in toaster', 'secondary')
          : btn(
              'bake',
              icon('timer', 17) + (bakeTimer ? 'Toasting…' : 'Press lever'),
              'primary',
              bakeTimer ? 'disabled' : '',
            )) +
      '</div>';
  }
  if (step === 2 && a.strokes.length) {
    out += btn(
      'coat-layer',
      icon('plus', 15) + 'Layer another spread',
      'layer-toggle',
      'aria-pressed="' + addCoat + '"',
    );
  }
  if (step === 3) out += selectionBar();
  if (step === 5) {
    if (category === 'Drinks' && a.drink) out += btn('no-drink', 'Remove drink', 'textbtn');
    out +=
      '<div class="table-tools"><span>' +
      ({ toast: 'Toast', drink: 'Drink' }[propPicked] ||
        C.props[a.props.find((p) => p.uid === propPicked)?.id]?.en ||
        'Toast') +
      '</span>' +
      (propPicked !== 'drink' ? smallBtn('table-rotate', 'rotate', 'Rotate selected item') : '') +
      (propPicked === 'toast'
        ? smallBtn('table-shrink', 'minus', 'Smaller toast') +
          smallBtn('table-grow', 'plus', 'Larger toast')
        : '') +
      (a.props.some((p) => p.uid === propPicked)
        ? smallBtn('table-remove', 'trash', 'Remove decoration')
        : '') +
      '</div>';
  }
  if (step === 6) {
    out +=
      '<div class="finish-actions">' +
      btn(
        'enjoy',
        icon('heart', 18) + (enjoying ? 'Tap your breakfast' : 'Enjoy'),
        'primary',
        enjoying ? 'aria-pressed="true"' : '',
      ) +
      btn('save-dialog', icon('book', 17) + 'Save to Diary', 'secondary') +
      btn('export', icon('download', 17) + 'Save Image', 'secondary') +
      btn('another', icon('bread', 17) + 'Make Another', 'linkbtn') +
      '</div>';
  }
  if (step < 6)
    out +=
      '<div class="history-pair">' +
      btn('undo', icon('undo', 16) + 'Undo', 'tool-link', 'aria-label="Undo"') +
      btn('redo', icon('redo', 16) + 'Redo', 'tool-link', 'aria-label="Redo"') +
      '</div>';
  return out;
}
function navigationHTML() {
  if (step === 6) return '';
  const next = [
    'Toast the bread',
    'Choose a spread',
    'Add toppings',
    'Add seasoning',
    'Set the table',
    'Serve breakfast',
  ];
  return (
    btn(
      'next',
      next[step] + icon('arrow', 16),
      'primary',
      'id="next-step" ' + (step === 1 && !r().baked ? 'disabled' : ''),
    ) + (step ? btn('back', icon('left', 12) + 'Back', 'back-link') : '')
  );
}
function refreshTools() {
  const pantry = document.querySelector('#pantry'),
    tools = document.querySelector('#toolbox');
  if (!pantry || !tools) return;
  const old = pantry.querySelector('.shelf'),
    x = old?.scrollLeft || 0,
    y = old?.scrollTop || 0;
  pantry.innerHTML = pantryHTML();
  const shelf = pantry.querySelector('.shelf');
  if (shelf) {
    shelf.scrollLeft = x;
    shelf.scrollTop = y;
  }
  tools.innerHTML = toolsHTML();
  document.querySelector('#desk-nav').innerHTML = navigationHTML();
  const select = document.querySelector('#stage-select');
  select.disabled = !!bakeTimer;
  for (const opt of select.options) opt.disabled = +opt.value > reached;
  updateUndo();
}
function updateUndo() {
  for (const [ac, off] of [
    ['undo', !history.past.length],
    ['redo', !history.future.length],
  ]) {
    const e = document.querySelector('[data-action="' + ac + '"]');
    if (e) e.disabled = off || !!bakeTimer;
  }
}
function loadStage() {
  const g = r();
  const paths = [
    breadPath(g),
    C.plates[g.plate].image,
    ...g.strokes.map((s) => (s.kind === 'coat' ? coatPath(s.id) : C.spreads[s.id].image)),
    ...g.toppings.map((t) => toppingPath(t)),
    ...g.sprinkles.map((s) => (s.kind === 'coat' ? coatPath(s.id) : C.seasonings[s.id].image)),
  ];
  if (g.baked) paths.push('assets/art/toasted-breads/' + g.bread + '-' + g.baked + '.webp');
  if (step === 1)
    paths.push('assets/art/props/toaster-body.webp', 'assets/art/props/toaster-lever.webp');
  if (step === 4) paths.push('assets/art/props/shaker.webp');
  if (step === 2 || step === 3 || g.strokes.some((s) => s.knifeFrom))
    paths.push(C.props.knife.image);
  if (
    g.strokes.some((s) => s.kind === 'coat') ||
    g.sprinkles.some((s) => s.kind === 'coat') ||
    coatingChoice()
  )
    paths.push(surfacePath(g.bread));
  if (coatingChoice()) paths.push(coatPath(coatingChoice()));
  if (step >= 5) {
    paths.push(C.cloths[g.cloth].image);
    if (g.drink) {
      const drink = C.drinks[g.drink].image;
      paths.push(
        drink,
        drink.replace('.webp', '-half.webp'),
        drink.replace('.webp', '-empty.webp'),
      );
    }
    paths.push(...g.props.map((p) => C.props[p.id].image));
  }
  for (const p of paths) imageAt(p);
  updateUndo();
  return paths;
}
function change(fn, fx) {
  history.change(fn);
  if (fx) sound.play(fx);
  dirty();
  refreshTools();
  persist();
}
function enterGame(destination = step) {
  step = clamp(destination, 0, 6);
  drawer = step === 1 || step === 6 ? 'tools' : 'pantry';
  addCoat = false;
  coatRequest++;
  reached = Math.max(step, reached);
  category = '';
  picked = null;
  propPicked = 'toast';
  enjoying = false;
  active = true;
  route('game');
  persist();
}
function addTopping(id, p) {
  const t = {
    id,
    uid: uid(),
    x: p.x,
    y: p.y,
    angle: Math.round(Math.random() * 20 - 10),
    flip: Math.random() > 0.5,
    scale: 0.94 + Math.random() * 0.12,
    variant: Math.random() > 0.5,
  };
  r().toppings.push(t);
  picked = t.uid;
  board.selection = t.uid;
  board.drop = { id: t.uid, start: performance.now() };
  sound.play('place');
  return t;
}
let addCoat = false,
  coatRequest = 0;
function coatingChoice() {
  if (step === 2) return chosen[2];
  if (step === 3 && chosen[3] === 'cream') return 'cream';
  if (step === 4 && chosen[4].endsWith('drizzle')) return chosen[4];
  return null;
}
async function applyCoating(origin, id) {
  if (!id || id !== coatingChoice() || !breadHit(origin, r())) return;
  const here = board,
    recipe = r(),
    ticket = ++coatRequest;
  const drizzle = id.endsWith('drizzle');
  const paths = [surfacePath(recipe.bread), coatPath(id)];
  if (!drizzle) paths.push(C.props.knife.image);
  if (paths.some((path) => !imageAt(path))) await loadImages(paths);
  if (
    board !== here ||
    r() !== recipe ||
    ticket !== coatRequest ||
    id !== coatingChoice() ||
    paths.some((path) => !imageAt(path))
  )
    return;
  const coats = drizzle ? recipe.sprinkles : recipe.strokes;
  const top = coats.at(-1);
  const playMotion = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const stack = !drizzle && (step === 3 ? !!top && top.id !== 'cream' : addCoat);
  const sameContact =
    top?.knifeFrom && Math.hypot(top.knifeFrom.x - origin.x, top.knifeFrom.y - origin.y) < 1;
  const motion = (uid) =>
    playMotion
      ? { uid, origin, start: performance.now(), ...(drizzle ? {} : { duration: knifeDuration }) }
      : null;
  if (!stack && top?.kind === 'coat' && top.id === id && (drizzle || sameContact)) {
    here.spreading = motion(top.uid);
    dirty();
    return;
  }
  const coat = {
    id,
    kind: 'coat',
    uid: uid(),
    accent: stack ? 1 + ((Number(top?.accent) || 0) % 2) : top?.accent || 0,
  };
  if (!drizzle) coat.knifeFrom = { x: origin.x, y: origin.y };
  here.spreading = motion(coat.uid);
  addCoat = false;
  change((b) => {
    if (drizzle) {
      b.sprinkles = b.sprinkles.filter((s) => s.kind !== 'coat' || s.id !== id);
      b.sprinkles.push(coat);
    } else if (stack || !b.strokes.length) b.strokes.push(coat);
    else if (top?.kind === 'coat') b.strokes[b.strokes.length - 1] = coat;
    else b.strokes = [coat];
  }, 'spread');
}
function selectItem(id) {
  const a = r();
  if (step === 0) {
    change((b) => {
      if (b.bread !== id) {
        b.bread = id;
        b.baked = 0;
        b.loaded = false;
        reached = 1;
      }
    }, 'bread');
    board.breadDrop = performance.now();
    board.crumbs({ x: 400, y: 440 });
    draw();
    return;
  }
  if (step >= 2 && step <= 4) {
    chosen[step] = id;
    picked = null;
    board.selection = null;
    board.liquid = chosen[4].endsWith('drizzle');
    coatRequest++;
    const coating = coatingChoice();
    if (coating) {
      imageAt(coatPath(coating));
      imageAt(surfacePath(a.bread));
      sound.play('jar');
    }
    refreshTools();
    dirty();
    return;
  }
  if (step === 5)
    change((b) => {
      if (category === 'Plates') b.plate = id;
      if (category === 'Cloths') b.cloth = id;
      if (category === 'Drinks') {
        b.drink = id;
        b.sips = 0;
        propPicked = 'drink';
      }
      if (category === 'Extras') {
        const p = {
          id,
          uid: uid(),
          x: 140 + Math.random() * 30,
          y: 145 + (b.props.length % 4) * 78,
          angle: id === 'fork' ? -12 : 8,
        };
        b.props.push(p);
        propPicked = p.uid;
      }
    }, 'plate');
}
function setLevel(value) {
  if (bakeTimer || value === r().level) return;
  change((b) => {
    b.level = clamp(value, 1, 5);
    if (b.baked) {
      b.baked = 0;
      b.loaded = true;
      reached = 1;
    }
  });
}
function bake() {
  if (bakeTimer || !r().loaded || r().baked) return;
  sound.play('press');
  sound.startHeat();
  board.baking = performance.now();
  bakeTimer = setTimeout(() => {
    bakeTimer = 0;
    board.baking = 0;
    board.doneAt = performance.now();
    board.breadDrop = performance.now();
    change((b) => {
      b.baked = b.level;
      b.loaded = false;
    }, 'pop');
    notice(C.levels[r().level - 1] + ' toast is ready.');
  }, 2200);
  refreshTools();
  draw();
}
function editTopping(action) {
  const a = r(),
    idx = a.toppings.findIndex((t) => t.uid === picked);
  if (idx < 0) return;
  change((b) => {
    const t = b.toppings[idx];
    if (action === 'remove') {
      b.toppings.splice(idx, 1);
      picked = null;
    }
    if (action === 'rotate') t.angle = (t.angle + 15) % 360;
    if (action === 'grow' || action === 'shrink')
      t.scale = clamp(t.scale * (action === 'grow' ? 1.14 : 1 / 1.14), 0.38, 2.5);
    if (action === 'duplicate') {
      const n = {
        ...t,
        uid: uid(),
        x: clamp(t.x + 17, 45, TW - 45),
        y: clamp(t.y + 13, 45, TH - 45),
      };
      b.toppings.push(n);
      picked = n.uid;
    }
    if (action === 'forward' && idx < b.toppings.length - 1)
      [b.toppings[idx], b.toppings[idx + 1]] = [b.toppings[idx + 1], t];
    if (action === 'backward' && idx > 0)
      [b.toppings[idx], b.toppings[idx - 1]] = [b.toppings[idx - 1], t];
    board.selection = picked;
  }, 'place');
}
function seasonAt(s, p) {
  if (s.id.endsWith('drizzle')) {
    if (!s.points.length || Math.hypot(s.points.at(-1).x - p.x, s.points.at(-1).y - p.y) > 1)
      s.points.push(p);
  } else {
    const size =
      {
        sugar: 2,
        cocoa: 2.2,
        pepper: 2.8,
        cinnamon: 2,
        sesame: 3.7,
        pistachio: 4.3,
        sprinkles: 3.1,
        rose: 6.2,
      }[s.id] || 3.4;
    const count = size < 2.5 ? 13 : 6;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2,
        d = Math.sqrt(Math.random()) * 18;
      s.points.push({
        x: p.x + Math.cos(a) * d,
        y: p.y + Math.sin(a) * d,
        size: size * (0.38 + Math.random()),
        a: Math.random() * 6,
        u: Math.random(),
        v: Math.random(),
      });
    }
  }
  board.sprinkled = performance.now();
  sound.play('sprinkle');
  dirty();
}
function biteAt(p) {
  const a = r();
  const l = localPoint(p, a.toastPose),
    layer = board.breadLayer(a, 1, false),
    ctx = layer.getContext('2d'),
    pixels = ctx.getImageData(0, 0, TW, TH).data;
  const opaque = (x, y) =>
    x >= 0 &&
    y >= 0 &&
    x < TW &&
    y < TH &&
    pixels[(Math.floor(y) * TW + Math.floor(x)) * 4 + 3] > 90;
  if (!opaque(l.x, l.y)) {
    if (a.drink && Math.hypot(p.x - a.drinkPose.x, p.y - a.drinkPose.y) < 75 && a.sips < 6)
      change((b) => b.sips++, 'sip');
    return;
  }
  const ang = Math.atan2(l.y - TH / 2, l.x - TW / 2),
    vx = Math.cos(ang),
    vy = Math.sin(ang);
  let x = l.x + vx * 600,
    y = l.y + vy * 600;
  for (let i = 0; i < 602 && !opaque(x, y); i++) {
    x -= vx;
    y -= vy;
  }
  const center = { x: x - vx * 6, y: y - vy * 6 },
    lobes = [{ x: 0, y: 0, r: 25 }];
  for (let j = -2; j <= 2; j++)
    lobes.push({
      x: -vy * j * 10 - vx * (14 - Math.abs(j) * 4),
      y: vx * j * 10 - vy * (14 - Math.abs(j) * 4),
      r: 10 + Math.random() * 5,
    });
  change((b) => b.bites.push({ ...center, lobes }), 'bite');
  board.crumbs(tablePoint(center, a.toastPose));
  draw();
}
function begin(p, e, fromShelf = false) {
  if (!board || gesture || bakeTimer) return;
  const a = r(),
    l = localPoint(p, a.toastPose);
  board.tool = p;
  if (step === 6) {
    if (!enjoying) {
      enjoying = true;
      refreshTools();
    }
    biteAt(p);
    return;
  }
  if (step === 0) {
    board.breadDrop = performance.now();
    board.crumbs(p);
    sound.play('bread');
    draw();
    return;
  }
  if (coatingChoice()) {
    applyCoating(l, coatingChoice());
    return;
  }
  if (step === 2) {
    notice('Choose a spread, then tap the toast.');
    return;
  }
  history.begin();
  gesture = { step, origin: p, last: p, pointerId: e?.pointerId };
  if (step === 1) {
    if (a.loaded && p.x > 536 && p.x < 652 && p.y > 302 && p.y < 456) {
      endGesture();
      bake();
      return;
    }
    if (a.loaded || a.baked || (Math.hypot(p.x - 177, p.y - 189) > 140 && !fromShelf)) {
      endGesture();
      return;
    }
    board.dragBread = p;
  }
  if (step === 3) {
    let t = !fromShelf && toppingAt(l, a);
    if (!t) {
      if (!breadHit(l, a) && !fromShelf) {
        picked = null;
        board.selection = null;
        endGesture();
        refreshTools();
        dirty();
        return;
      }
      t = addTopping(chosen[3], l);
    }
    board.lifted = t.uid;
    gesture.obj = t;
    gesture.offset = { x: t.x - l.x, y: t.y - l.y };
    picked = t.uid;
    board.selection = picked;
    refreshTools();
  }
  if (step === 4) {
    if (l.x < 24 || l.x > TW - 24 || l.y < 24 || l.y > TH - 24) {
      endGesture();
      return;
    }
    const s = { id: chosen[4], points: [] };
    a.sprinkles.push(s);
    gesture.stroke = s;
    seasonAt(s, l);
    if (!s.id.endsWith('drizzle'))
      holdTimer = setInterval(() => {
        if (gesture && s.points.length < 1200) seasonAt(s, localPoint(gesture.last, r().toastPose));
      }, 105);
  }
  if (step === 5) {
    let hit = [...a.props].reverse().find((o) => Math.hypot(p.x - o.x, p.y - o.y) < 60);
    if (breadHit(l, a) || toppingAt(l, a)) {
      hit = a.toastPose;
      propPicked = 'toast';
    } else if (!hit && a.drink && Math.hypot(p.x - a.drinkPose.x, p.y - a.drinkPose.y) < 80) {
      hit = a.drinkPose;
      propPicked = 'drink';
    } else if (hit) propPicked = hit.uid;
    if (!hit) {
      endGesture();
      return;
    }
    gesture.obj = hit;
    gesture.offset = { x: hit.x - p.x, y: hit.y - p.y };
    refreshTools();
  }
  dirty();
}
function move(p, e) {
  if (!board) return;
  board.tool = p;
  if (!gesture) {
    if (step === 4 && !board.liquid) draw();
    return;
  }
  gesture.last = p;
  const l = localPoint(p, r().toastPose);
  if (step === 1) board.dragBread = p;
  if (step === 3 && gesture.obj) {
    gesture.obj.x = clamp(l.x + gesture.offset.x, 35, TW - 35);
    gesture.obj.y = clamp(l.y + gesture.offset.y, 30, TH - 30);
  }
  if (step === 4) {
    const s = gesture.stroke;
    if (
      s.points.length < 1800 &&
      (!gesture.scatterTime ||
        performance.now() - gesture.scatterTime > (s.id.endsWith('drizzle') ? 6 : 43))
    ) {
      gesture.scatterTime = performance.now();
      seasonAt(s, { x: clamp(l.x, 12, TW - 12), y: clamp(l.y, 12, TH - 12) });
    }
  }
  if (step === 5 && gesture.obj) {
    const isToast = propPicked === 'toast';
    gesture.obj.x = clamp(p.x + gesture.offset.x, isToast ? 170 : 42, isToast ? 598 : 726);
    gesture.obj.y = clamp(p.y + gesture.offset.y, isToast ? 145 : 42, isToast ? 495 : 598);
  }
  dirty();
}
function endGesture(cancel = false) {
  if (!gesture) return;
  clearInterval(holdTimer);
  holdTimer = 0;
  if (step === 1 && board) {
    const p = gesture.last;
    if (!cancel && p.x > 260 && p.x < 575 && p.y > 130 && p.y < 490) {
      r().loaded = true;
      sound.play('bread');
    }
    board.dragBread = null;
  }
  if (board && board.lifted) {
    board.drop = { id: board.lifted, start: performance.now() };
    board.lifted = null;
  }
  gesture = null;
  if (history.commit()) {
    persist();
  }
  refreshTools();
  dirty();
}
function setupBoard() {
  const el = board.el;
  let coatTap;
  el.onpointerdown = (e) => {
    if (e.button !== 0 || gesture) return;
    e.preventDefault();
    el.setPointerCapture(e.pointerId);
    const id = coatingChoice();
    if (id) {
      coatTap = { id, pid: e.pointerId, x: e.clientX, y: e.clientY };
      return;
    }
    begin(board.point(e), e);
  };
  el.onpointermove = (e) => {
    if (gesture && e.pointerId !== gesture.pointerId) return;
    move(board.point(e), e);
  };
  el.onpointerup = (e) => {
    if (coatTap) {
      if (coatTap.pid !== e.pointerId) return;
      const tap = coatTap;
      coatTap = null;
      if (Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 14)
        applyCoating(localPoint(board.point(e), r().toastPose), tap.id);
      return;
    }
    if (gesture && gesture.pointerId !== e.pointerId) return;
    endGesture();
  };
  el.onpointercancel = () => {
    coatTap = null;
    endGesture(true);
  };
  el.onpointerleave = () => {
    if (!gesture) {
      board.tool = null;
      draw();
    }
  };
  el.onkeydown = (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      const centre = { x: TW / 2, y: TH / 2 };
      const contact =
        coatingChoice() && !breadHit(centre, r()) ? { x: TW / 2 - 85, y: TH / 2 } : centre;
      const p = tablePoint(contact, r().toastPose);
      if (step === 1) {
        if (r().loaded) bake();
        else change((b) => (b.loaded = true), 'bread');
      } else {
        begin(p, {}, step === 3);
        endGesture();
      }
      return;
    }
    const delta = { ArrowLeft: [-6, 0], ArrowRight: [6, 0], ArrowUp: [0, -6], ArrowDown: [0, 6] }[
      e.key
    ];
    if (delta && (step === 3 || step === 5)) {
      e.preventDefault();
      const target =
        step === 3
          ? r().toppings.find((t) => t.uid === picked)
          : propPicked === 'toast'
            ? r().toastPose
            : propPicked === 'drink'
              ? r().drinkPose
              : r().props.find((p) => p.uid === propPicked);
      if (target)
        change(() => {
          target.x = clamp(target.x + delta[0], 40, step === 3 ? TW - 40 : 710);
          target.y = clamp(target.y + delta[1], 40, step === 3 ? TH - 40 : 590);
        });
    }
  };
  portraitObserver = new ResizeObserver(draw);
  portraitObserver.observe(el);
}
let shelfDrag = null,
  skipClickUntil = 0;
document.addEventListener(
  'pointerdown',
  (e) => {
    sound.unlock();
    const item = e.target.closest('[data-action="item"]');
    if (item && item.dataset.id !== 'cream' && view === 'game' && step === 3)
      shelfDrag = {
        id: item.dataset.id,
        el: item,
        x: e.clientX,
        y: e.clientY,
        pid: e.pointerId,
        engaged: false,
      };
    const knob = e.target.closest('#knob');
    if (knob && !bakeTimer) {
      knob.setPointerCapture(e.pointerId);
      const rect = knob.getBoundingClientRect();
      const dial = (ev) => {
        const angle =
          (Math.atan2(
            ev.clientX - rect.left - rect.width / 2,
            rect.top + rect.height / 2 - ev.clientY,
          ) *
            180) /
          Math.PI;
        const level = clamp(Math.round((angle + 120) / 60) + 1, 1, 5);
        knob.style.setProperty('--turn', -120 + (level - 1) * 60 + 'deg');
        knob.setAttribute('aria-valuenow', level);
        document.querySelector('#roast').value = level;
        document.querySelector('.roast-name').textContent = C.levels[level - 1];
        return level;
      };
      dial(e);
      knob.onpointermove = dial;
      knob.onpointerup = (ev) => {
        knob.onpointermove = null;
        setLevel(dial(ev));
      };
    }
  },
  { passive: true },
);
document.addEventListener('pointermove', (e) => {
  if (!shelfDrag || e.pointerId !== shelfDrag.pid) return;
  if (!shelfDrag.engaged && Math.hypot(e.clientX - shelfDrag.x, e.clientY - shelfDrag.y) > 9) {
    shelfDrag.engaged = true;
    shelfDrag.el.setPointerCapture(e.pointerId);
    shelfDrag.el.classList.add('dragging');
    const ghost = document.createElement('img');
    ghost.className = 'drag-ghost';
    ghost.src = fileURL(C.toppings[shelfDrag.id].image);
    document.body.append(ghost);
    shelfDrag.ghost = ghost;
  }
  if (shelfDrag.ghost) {
    shelfDrag.ghost.style.left = e.clientX + 'px';
    shelfDrag.ghost.style.top = e.clientY + 'px';
  }
});
document.addEventListener('pointerup', (e) => {
  if (!shelfDrag || e.pointerId !== shelfDrag.pid) return;
  const d = shelfDrag;
  shelfDrag = null;
  d.ghost?.remove();
  d.el.classList.remove('dragging');
  if (!d.engaged || !board) return;
  skipClickUntil = performance.now() + 350;
  const box = board.el.getBoundingClientRect();
  if (
    e.clientX < box.left ||
    e.clientX > box.right ||
    e.clientY < box.top ||
    e.clientY > box.bottom
  )
    return;
  chosen[3] = d.id;
  const p = board.point(e),
    l = localPoint(p, r().toastPose);
  if (l.x < 25 || l.x > TW - 25 || l.y < 25 || l.y > TH - 25) return;
  begin(p, e, true);
  endGesture();
});
document.addEventListener('pointercancel', () => {
  shelfDrag?.ghost?.remove();
  shelfDrag?.el.classList.remove('dragging');
  shelfDrag = null;
});
function diaryHTML() {
  const sorted = entries,
    discovered = [...new Set(entries.flatMap((e) => e.stamps || []))];
  return (
    '<div class="diary-heading"><div><div class="step-label"><span></span>Your breakfast collection</div><h1>My toast <i>diary.</i></h1></div>' +
    btn('start', icon('bread', 18) + (active ? 'Back to my toast' : 'Make a toast'), 'secondary') +
    '</div>' +
    (sorted.length
      ? '<p class="diary-count">' +
        sorted.length +
        ' ' +
        (sorted.length === 1 ? 'breakfast' : 'breakfasts') +
        ' · ' +
        discovered.length +
        ' of 6 recipe stamps</p><div class="diary-grid">' +
        sorted
          .map(
            (e) =>
              '<article class="entry">' +
              btn(
                'entry',
                '<img src="' + attr(e.photo) + '" alt="' + attr(e.name) + '">',
                'entry-photo',
                'data-id="' + e.id + '"',
              ) +
              '<div class="entry-body"><time>' +
              formats.entry.format(new Date(e.created)) +
              '</time><h2>' +
              safe(e.name) +
              '</h2>' +
              (e.mood ? '<span class="mood">' + safe(e.mood) + '</span>' : '') +
              (e.note ? '<p>' + safe(e.note) + '</p>' : '') +
              (e.stamps || [])
                .map((s) => '<span class="stamp">' + icon('sunrise', 14) + safe(s) + '</span>')
                .join('') +
              btn(
                'entry',
                'Open breakfast ' + icon('arrow', 15),
                'textbtn',
                'data-id="' + e.id + '"',
              ) +
              '</div></article>',
          )
          .join('') +
        '</div>'
      : '<div class="empty-diary"><div class="bookplate">' +
        icon('book', 42) +
        '</div><h2>Your first page is waiting.</h2><p>Save a finished breakfast here with its ingredients, a mood and a little note.</p>' +
        btn(
          'start',
          icon('bread', 18) + (active ? 'Continue my toast' : 'Let’s make toast'),
          'primary',
        ) +
        '</div>')
  );
}
let previousFocus;
function showDialog(type, html, title) {
  previousFocus = document.activeElement;
  modal = type;
  overlay.innerHTML =
    '<div class="scrim"><section class="dialog" role="dialog" aria-modal="true" aria-label="' +
    attr(title) +
    '">' +
    smallBtn('dismiss', 'close', 'Close dialog') +
    html +
    '</section></div>';
  document.body.classList.add('has-dialog');
  requestAnimationFrame(() => {
    const dest = overlay.querySelector('input:not([type="checkbox"]),[data-first],button');
    dest?.focus();
  });
}
function dismiss() {
  modal = '';
  overlay.innerHTML = '';
  document.body.classList.remove('has-dialog');
  if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true });
}
function showSound() {
  const s = sound.settings;
  showDialog(
    'sound',
    '<div class="bookplate mini">' +
      icon('sound', 25) +
      '</div><h2>Kitchen sounds</h2><p>Choose the sounds for your morning.</p><div class="sound-list">' +
      [
        ['music', 'music', 'Morning guitar', 'Gentle acoustic music'],
        ['ambience', 'leaf', 'Outside the window', 'Birdsong and morning air'],
        ['effects', 'bread', 'Kitchen sounds', 'Toast, spread and sprinkle'],
      ]
        .map(
          ([k, i, l, desc]) =>
            '<label class="sound-setting">' +
            icon(i, 21) +
            '<span>' +
            l +
            '<small>' +
            desc +
            '</small></span><input type="checkbox" data-setting="' +
            k +
            '" ' +
            (s[k] ? 'checked' : '') +
            '><i aria-hidden="true"></i></label>',
        )
        .join('') +
      '</div>',
    'Sound settings',
  );
}
function saveForm() {
  const known = C.stamps(r());
  showDialog(
    'save',
    '<div class="bookplate mini">' +
      icon('book', 25) +
      '</div><h2>A page for your toast.</h2><p>Keep the plated breakfast and its editable recipe together.</p><form id="save-form"><label>Toast name<input required maxlength="64" name="name" value="' +
      attr(metadata.name || known[0] || 'My morning toast') +
      '"></label><label>Mood<input maxlength="48" name="mood" placeholder="How does this morning feel?" value="' +
      attr(metadata.mood || '') +
      '"></label><label>Breakfast note<textarea maxlength="260" name="note" placeholder="One little thing to remember…">' +
      safe(metadata.note || '') +
      '</textarea></label>' +
      (known.length
        ? '<div class="stamps">' +
          known
            .map((s) => '<span class="stamp">' + icon('sunrise', 15) + safe(s) + '</span>')
            .join('') +
          '</div>'
        : '') +
      '<button type="submit" class="primary">' +
      icon('book', 18) +
      'Save to Diary</button></form>',
    'Save breakfast to diary',
  );
}
function pristineRecipe() {
  const a = copy(r());
  a.bites = [];
  a.sips = 0;
  return a;
}
async function saveToDiary(form) {
  const submit = form.querySelector('[type="submit"]');
  submit.disabled = true;
  try {
    const fd = new FormData(form),
      name = String(fd.get('name')).trim();
    if (!name) {
      form.elements.name.setCustomValidity('Give your breakfast a name.');
      form.elements.name.reportValidity();
      return;
    }
    const a = pristineRecipe();
    await loadImages(loadStage());
    const c = board.snapshot(a, 1);
    const now = Date.now(),
      known = C.stamps(a),
      newStamp = known.some((s) => !entries.some((e) => (e.stamps || []).includes(s)));
    const id = editing || uid(),
      old = entries.find((e) => e.id === id),
      data = { name, mood: String(fd.get('mood')).trim(), note: String(fd.get('note')).trim() };
    const e = {
      id,
      created: old?.created || now,
      updated: now,
      ...data,
      recipe: a,
      ingredients: C.usedIngredients(a),
      stamps: known,
      photo: c.toDataURL('image/webp', 0.84),
    };
    await saveEntry(e);
    entries = await listEntries();
    editing = id;
    metadata = data;
    storeNow();
    dismiss();
    sound.play(newStamp ? 'unlock' : 'save');
    notice(
      newStamp
        ? 'Recipe stamp discovered · ' + known.join(', ')
        : 'Breakfast saved to your toast diary.',
    );
  } catch {
    notice('Your diary could not be saved on this device. Try Save Image.');
  } finally {
    submit.disabled = false;
  }
}
async function exportImage() {
  if (!board) return;
  const recipe = pristineRecipe();
  await loadImages(loadStage());
  const c = board.snapshot(recipe, 3);
  c.toBlob((blob) => {
    if (!blob) {
      notice('Image export was unavailable. Please try again.');
      return;
    }
    const u = URL.createObjectURL(blob),
      a = document.createElement('a');
    a.href = u;
    a.download = (metadata.name || 'Toast and Sunshine').replace(/[^\p{L}\p{N} -]/gu, '') + '.png';
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 30000);
    notice('Your 2304 × 1920 breakfast image is ready.');
  }, 'image/png');
}
function entryDialog(entry) {
  showDialog(
    'entry',
    '<img class="detail-img" src="' +
      attr(entry.photo) +
      '" alt="' +
      attr(entry.name) +
      '"><time>' +
      formats.entry.format(new Date(entry.created)) +
      '</time><h2>' +
      safe(entry.name) +
      '</h2>' +
      (entry.mood ? '<span class="mood">' + safe(entry.mood) + '</span>' : '') +
      (entry.note ? '<p>' + safe(entry.note) + '</p>' : '') +
      '<h3>Ingredients</h3><p class="ingredients-text">' +
      entry.ingredients.map((id) => safe(C.ingredientNames[id] || id)).join(' · ') +
      '</p>' +
      (entry.stamps || [])
        .map((s) => '<span class="stamp">' + icon('sunrise', 15) + safe(s) + '</span>')
        .join('') +
      btn(
        'edit-entry',
        'Edit this breakfast ' + icon('arrow', 16),
        'primary',
        'data-id="' + entry.id + '"',
      ),
    'Breakfast recipe',
  );
}
function fresh() {
  chosen[2] = null;
  dismiss();
  history.reset(newRecipe());
  editing = null;
  metadata = {};
  reached = 0;
  enterGame(0);
}
function confirmNew() {
  showDialog(
    'new',
    '<h2>Make another toast?</h2><p>Your kitchen will start with a fresh slice. You can save this breakfast to your diary first.</p><div class="confirm-actions">' +
      btn('save-dialog', 'Save to Diary', 'secondary') +
      btn('fresh', 'Start a fresh slice', 'primary') +
      '</div>',
    'Start another breakfast',
  );
}
async function openDiary() {
  const token = ++diaryEpoch;
  try {
    const rows = await listEntries();
    if (token !== diaryEpoch) return;
    entries = rows;
  } catch {
    notice('Your browser could not open local storage.');
  }
  route('diary');
}
function tableAction(action) {
  change((b) => {
    const p = propPicked === 'toast' ? b.toastPose : b.props.find((x) => x.uid === propPicked);
    if (!p) return;
    if (action === 'table-rotate') p.angle = (p.angle + 15) % 360;
    if (action === 'table-shrink' || action === 'table-grow')
      p.scale = clamp(p.scale * (action === 'table-grow' ? 1.1 : 1 / 1.1), 0.65, 1.3);
    if (action === 'table-remove') {
      b.props = b.props.filter((o) => o.uid !== p.uid);
      propPicked = 'toast';
    }
  }, 'place');
}
document.addEventListener('click', (e) => {
  const target = e.target.closest('[data-action]');
  if (!target) {
    if (e.target.classList.contains('scrim')) dismiss();
    return;
  }
  const a = target.dataset.action;
  if (target.disabled) return;
  if (a === 'dismiss') {
    dismiss();
    return;
  }
  if (a === 'settings') {
    showSound();
    return;
  }
  if (a === 'diary') {
    openDiary();
    return;
  }
  if (a === 'home' || a === 'kitchen') {
    diaryEpoch++;
    route('home');
    return;
  }
  if (a === 'start') {
    if (active) enterGame(step);
    else fresh();
    return;
  }
  if (a === 'next-preset' || a === 'prev-preset') {
    showcase = (showcase + (a === 'next-preset' ? 1 : 2)) % 3;
    render();
    document.querySelector('[data-action="' + a + '"]')?.focus({ preventScroll: true });
    return;
  }
  if (a === 'fresh') {
    fresh();
    return;
  }
  if (a === 'another') {
    confirmNew();
    return;
  }
  if (a === 'save-dialog') {
    if (modal) dismiss();
    saveForm();
    return;
  }
  if (a === 'entry') {
    const entry = entries.find((x) => x.id === target.dataset.id);
    if (entry) entryDialog(entry);
    return;
  }
  if (a === 'edit-entry') {
    const id = target.dataset.id,
      entry = entries.find((x) => x.id === id);
    if (!entry) return;
    if (active && editing !== id && modal !== 'confirm-edit') {
      showDialog(
        'confirm-edit',
        '<h2>Open this breakfast?</h2><p>It will replace the current worktop. Saved diary entries are kept.</p><div class="confirm-actions">' +
          btn('dismiss', 'Keep cooking', 'secondary') +
          btn('edit-entry', 'Open recipe', 'primary', 'data-id="' + id + '"') +
          '</div>',
        'Open diary recipe',
      );
      return;
    }
    dismiss();
    history.reset(entry.recipe);
    metadata = { name: entry.name, note: entry.note, mood: entry.mood };
    editing = id;
    reached = 6;
    enterGame(3);
    return;
  }
  if (view !== 'game') return;
  if (a === 'shelf-left' || a === 'shelf-right') {
    document
      .querySelector('.shelf')
      ?.scrollBy({ left: a === 'shelf-right' ? 160 : -160, behavior: 'smooth' });
    return;
  }
  if (a === 'coat-layer') {
    addCoat = !addCoat;
    refreshTools();
    return;
  }
  if (a === 'drawer') {
    setDrawer(target.dataset.panel);
    return;
  }
  if (a === 'item') {
    if (performance.now() > skipClickUntil) selectItem(target.dataset.id);
    return;
  }
  if (a === 'cat') {
    category = target.dataset.cat;
    refreshTools();
    return;
  }
  if (a === 'next' || a === 'back') {
    const to = step + (a === 'next' ? 1 : -1);
    if ((a === 'next' && step === 1 && !r().baked) || bakeTimer) return;
    enterGame(to);
    return;
  }
  if (a === 'load') {
    change((b) => (b.loaded = true), 'bread');
    return;
  }
  if (a === 'bake') {
    bake();
    return;
  }
  if (a === 'rebake') {
    change((b) => {
      b.baked = 0;
      b.loaded = true;
      reached = 1;
    });
    return;
  }
  if (a === 'undo' || a === 'redo') {
    if (bakeTimer) return;
    if (history[a]()) {
      coatRequest++;
      addCoat = false;
      board.spreading = null;
      if (!r().toppings.some((t) => t.uid === picked)) picked = null;
      board.selection = picked;
      if (!r().baked && step > 1) {
        reached = 1;
        enterGame(1);
      } else {
        refreshTools();
        dirty();
        persist();
      }
    }
    return;
  }
  if (['rotate', 'grow', 'shrink', 'backward', 'forward', 'duplicate', 'remove'].includes(a)) {
    editTopping(a);
    return;
  }
  if (a.startsWith('table-')) {
    tableAction(a);
    return;
  }
  if (a === 'no-drink') {
    change((b) => {
      b.drink = null;
      b.sips = 0;
      propPicked = 'toast';
    });
    return;
  }
  if (a === 'enjoy') {
    enjoying = true;
    refreshTools();
    notice('Tap the toast for a bite, or the drink for a sip.');
    return;
  }
  if (a === 'export') exportImage();
});
document.addEventListener('input', (e) => {
  if (e.target.id === 'roast') {
    const v = +e.target.value;
    const n = document.querySelector('#knob');
    n.style.setProperty('--turn', -120 + (v - 1) * 60 + 'deg');
    n.setAttribute('aria-valuenow', v);
    document.querySelector('.roast-name').textContent = C.levels[v - 1];
    document.querySelector('.roast-caption b').textContent = v + ' / 5';
  }
  if (e.target.name === 'name') e.target.setCustomValidity('');
});
document.addEventListener('change', (e) => {
  if (e.target.id === 'stage-select' && !bakeTimer) {
    const to = Number(e.target.value);
    if (to >= 0 && to <= reached) enterGame(to);
    return;
  }
  if (e.target.id === 'roast') setLevel(+e.target.value);
  if (e.target.dataset.setting) {
    sound.set(e.target.dataset.setting, e.target.checked);
    const b = document.querySelector('.soundbtn');
    if (b)
      b.innerHTML =
        icon(Object.values(sound.settings).some(Boolean) ? 'sound' : 'mute', 17) +
        '<span>Sound</span>';
  }
});
document.addEventListener('submit', (e) => {
  if (e.target.id === 'save-form') {
    e.preventDefault();
    saveToDiary(e.target);
  }
});
document.addEventListener('keydown', (e) => {
  sound.unlock();
  if (modal) {
    if (e.key === 'Escape') {
      e.preventDefault();
      dismiss();
    }
    if (e.key === 'Tab') {
      const f = [...overlay.querySelectorAll('button:not([disabled]),input,textarea')];
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) {
        e.preventDefault();
        f.at(-1).focus();
      } else if (!e.shiftKey && document.activeElement === f.at(-1)) {
        e.preventDefault();
        f[0].focus();
      }
    }
    return;
  }
  if (view !== 'game') return;
  if (e.target.id === 'knob' && e.key.startsWith('Arrow')) {
    e.preventDefault();
    setLevel(clamp(r().level + (['ArrowUp', 'ArrowRight'].includes(e.key) ? 1 : -1), 1, 5));
    document.querySelector('#knob')?.focus();
  }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
    e.preventDefault();
    document.querySelector('[data-action="' + (e.shiftKey ? 'redo' : 'undo') + '"]')?.click();
  }
  if (step === 3 && picked && (e.key === 'Delete' || e.key === 'Backspace')) {
    e.preventDefault();
    editTopping('remove');
  }
});
window.addEventListener('pagehide', () => {
  if (active) storeNow();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && active) storeNow();
});
async function boot() {
  try {
    const [draft, rows] = await Promise.all([loadProgress(), listEntries()]);
    entries = rows;
    if (draft?.active && draft.recipe?.version === 1) {
      history.reset(draft.recipe);
      step = draft.step;
      reached = draft.reached;
      editing = draft.editing;
      metadata = draft.metadata || {};
      active = true;
    }
  } catch {}
  render();
}
boot();
