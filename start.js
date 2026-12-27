(() => {
  'use strict';
  const $ = sel => document.querySelector(sel);
  const all = sel => Array.from(document.querySelectorAll(sel));
  const en = document.documentElement.lang === 'en';
  const t = (ru,eng) => en ? eng : ru;
  const locale = t('ru-RU','en-US');
  const publicURL = 'https://duotwtcher2.github.io/iskra-browser/';
  const shareURL = () => publicURL + (en ? 'en/' : '') + layout();
  const offline = location.protocol === 'file:';
  if (offline) {
    $('#language').href = en ? '../index.html' : './en/index.html';
    $('.logo').href = './index.html';
  }
  if (!en && new URLSearchParams(location.search).get('lang') === 'en') {
    location.replace((offline ? './en/index.html' : './en/') + location.hash);
    return;
  }
  const prefix = 'iskra.start.2.';
  let toastId;
  function notice(message) {
    clearTimeout(toastId);
    $('#status').textContent = message;
    toastId = setTimeout(() => { $('#status').textContent = ''; }, 3200);
  }
  function read(key) {
    try { return JSON.parse(localStorage.getItem(prefix + key)); }
    catch { return null; }
  }
  function save(key, val) {
    try { localStorage.setItem(prefix + key, JSON.stringify(val)); }
    catch { notice(t('Сохранение недоступно. Изменения действуют до закрытия страницы.', 'Storage unavailable. Changes last until the page closes.')); }
  }

  // The layout is the only shareable state. Normalized coordinates also support v1 links.
  const cards = all('.card');
  const themes = all('[data-theme]');
  const backdrops = ['sunset','aurora','night'];
  const desk = $('#desk');
  const positions = new Map();
  let activeTheme = 0;
  let z = 2;
  const clamp = f => Math.max(0, Math.min(1, f));
  const area = card => [desk.clientWidth - card.offsetWidth, desk.clientHeight - card.offsetHeight];
  const entryHash = location.hash;
  let preview = false;

  function render(card) {
    const [maxX, maxY] = area(card);
    const [x,y] = positions.get(card);
    card.style.left = Math.round(maxX * x) + 'px';
    card.style.top = Math.round(maxY * y) + 'px';
    card.style.right = 'auto';
  }
  // Fit a desktop layout on a narrower screen without rewriting the original URL.
  function fit() {
    if (cards.some(c => c.classList.contains('dragging'))) return;
    cards.forEach(render);
    const rects = cards.map(c => c.getBoundingClientRect());
    const clashes = rects.some((a,i) => rects.some((b,j) => i !== j &&
      a.x < b.right + 3 && a.right + 3 > b.x && a.y < b.bottom + 3 && a.bottom + 3 > b.y));
    if (!clashes) return;
    const slots = [[.056,.115],[.944,.115],[.056,.885],[.944,.885]];
    let best, least = Infinity;
    function assign(chosen, cost) {
      if (cost >= least) return;
      if (chosen.length === cards.length) { best = chosen; least = cost; return; }
      const [x,y] = positions.get(cards[chosen.length]);
      for (const [u,v] of slots) {
        if (chosen.some(([a,b]) => a===u && b===v)) continue;
        assign([...chosen,[u,v]], cost + (x-u)**2 + (y-v)**2);
      }
    }
    assign([], 0);
    cards.forEach((card,i) => {
      const [w,h] = area(card);
      card.style.left = Math.round(best[i][0] * w) + 'px';
      card.style.top = Math.round(best[i][1] * h) + 'px';
    });
  }
  function place(card,x,y) {
    const [maxX, maxY] = area(card);
    positions.set(card,[clamp(x / Math.max(1,maxX)), clamp(y / Math.max(1,maxY))]);
    render(card);
  }
  function theme(i) {
    activeTheme = i;
    desk.className = backdrops[i];
    themes.forEach((b,j) => b.setAttribute('aria-pressed',String(j === i)));
  }
  function layout() {
    const coords = cards.flatMap(c => positions.get(c).map(n => Math.round(n * 1000)));
    return '#v1-' + [activeTheme,...coords].join('-');
  }
  function restore(hash) {
    if (typeof hash !== 'string' || !/^#v1-[0-2](-\d{1,4}){8}$/.test(hash)) return false;
    const [id,...coords] = hash.slice(4).split('-').map(Number);
    if (coords.some(n => n > 1000)) return false;
    theme(id);
    cards.forEach((card,i) => {
      positions.set(card,[coords[2*i] / 1000,coords[2*i+1] / 1000]);
      render(card);
    });
    return true;
  }
  function initial() {
    theme(0);
    cards.forEach((c,i) => {
      positions.set(c, [i % 2 ? .944 : .056, i < 2 ? .115 : .885]);
      render(c);
    });
  }
  function display(hash) {
    preview = restore(hash);
    if (!preview && !restore(read('layout'))) initial();
    fit();
    $('#fallback').hidden = true;
  }
  function changed() {
    $('#fallback').hidden = true;
    if (preview) {
      // A shared preview must not silently overwrite the visitor's saved desk.
      try { history.replaceState(null,'',layout()); } catch {}
    } else save('layout',layout());
  }
  display(entryHash);
  new ResizeObserver(fit).observe(desk);
  addEventListener('hashchange',() => {
    if (location.hash.startsWith('#v1-') || location.hash === '') display(location.hash);
  });
  themes.forEach((el,i) => el.addEventListener('click',() => { theme(i); changed(); }));
  $('#reset').onclick = () => {
    if (preview) {
      try { history.replaceState(null,'',location.pathname + location.search); } catch {}
      display('');
      notice(t('Возвращён твой макет','Your layout is back'));
    } else {
      initial(); changed();
      notice(t('Расстановка сброшена. Задачи и таймер сохранены.','Layout reset. Tasks and timer kept.'));
    }
  };
  $('#language').onclick = e => {
    e.currentTarget.hash = preview || location.protocol === 'file:' ? layout() : '';
  };
  $('#share').onclick = async () => {
    const link = shareURL();
    try {
      await navigator.clipboard.writeText(link);
      notice(t('Ссылка на макет скопирована','Layout link copied'));
    } catch {
      const field = $('#fallback');
      field.hidden = false;
      field.value = link;
      field.select();
      notice(t('Скопируй выделенную ссылку','Copy the selected link'));
    }
  };
  for (const card of cards) {
    const handle = card.querySelector('.grab');
    let start;
    card.addEventListener('focusin',() => card.style.zIndex = ++z);
    handle.onpointerdown = e => {
      if (!e.isPrimary || e.button !== 0) return;
      handle.setPointerCapture(e.pointerId);
      start = [e.clientX - card.offsetLeft, e.clientY - card.offsetTop, e.pointerId];
      card.style.zIndex = ++z;
      card.classList.add('dragging');
    };
    handle.onpointermove = e => {
      if (start && e.pointerId === start[2]) place(card, e.clientX-start[0], e.clientY-start[1]);
    };
    handle.onlostpointercapture = () => {
      start = null;
      card.classList.remove('dragging');
      fit();
      changed();
    };
    handle.onkeydown = e => {
      const dir = {ArrowUp:[0,-1], ArrowDown:[0,1], ArrowLeft:[-1,0], ArrowRight:[1,0]}[e.key];
      if (!dir) return;
      e.preventDefault();
      const step = e.shiftKey ? 30 : 8;
      place(card,card.offsetLeft + step*dir[0],card.offsetTop + step*dir[1]);
      changed();
    };
  }
  const pictures = all('.shot');
  const buttons = all('[data-shot]');
  buttons.forEach((button,i) => button.onclick = () => {
    buttons.forEach((b,j) => b.setAttribute('aria-pressed',String(i===j)));
    pictures.forEach((p,j) => p.hidden = i!==j);
  });

  // User text is only inserted as text nodes. No form submits and no network calls.
  let tasks = [];
  const taskList = $('#tasks');
  function loadTasks() {
    const data = read('tasks');
    tasks = Array.isArray(data) ? data.filter(v => v && typeof v.text === 'string').slice(0,40) : [];
    drawTasks();
  }
  function drawTasks() {
    taskList.replaceChildren();
    $('#empty').hidden = tasks.length > 0;
    for (const [i,task] of tasks.entries()) {
      const li = document.createElement('li');
      const label = document.createElement('label');
      const box = document.createElement('input');
      box.type = 'checkbox';
      box.checked = Boolean(task.done);
      box.onchange = () => { task.done=box.checked; save('tasks',tasks); };
      const title = document.createElement('span');
      title.textContent = task.text;
      title.title = task.text;
      const remove = document.createElement('button');
      remove.className = 'bare';
      remove.textContent = '×';
      remove.setAttribute('aria-label',t('Удалить','Delete')+' '+task.text);
      remove.onclick = () => {
        tasks.splice(i,1);
        save('tasks',tasks);
        drawTasks();
        (taskList.children[Math.min(i,tasks.length-1)]?.querySelector('button') || $('#entry')).focus({preventScroll:true});
      };
      label.append(box,title);
      li.append(label,remove);
      taskList.append(li);
    }
  }
  $('#new-task').onsubmit = e => {
    e.preventDefault();
    const text = $('#entry').value.trim();
    if (!text) return;
    if (tasks.length >= 40) return notice(t('В списке уже 40 задач','Task limit reached (40)'));
    tasks.unshift({text,done:false});
    save('tasks',tasks);
    $('#entry').value = '';
    drawTasks();
    taskList.scrollTop=0;
  };

  let lastDay, lastMinute;
  function calendar(now) {
    const clockText = now.toTimeString().slice(0,5);
    if (clockText !== lastMinute) {
      $('#clock').textContent = clockText;
      lastMinute = clockText;
    }
    const day = now.toDateString();
    if (lastDay === day) return;
    lastDay = day;
    $('#weekday').textContent = now.toLocaleDateString(locale,{weekday:'long'});
    $('#month').textContent = now.toLocaleDateString(locale,{month:'long'})+' '+now.getFullYear();
    const week = $('#week');
    week.replaceChildren();
    for(let i=0;i<7;i++) {
      const d = new Date(now.getFullYear(),now.getMonth(),now.getDate() - (now.getDay()+6)%7 + i,12);
      const cell = document.createElement('span');
      cell.textContent = d.toLocaleDateString(locale,{weekday:en?'narrow':'short'});
      cell.title = d.toLocaleDateString(locale,{dateStyle:'long'});
      if (d.toDateString()===day) cell.setAttribute('aria-current','date');
      const number = document.createElement('strong');
      number.textContent = d.getDate();
      cell.append(number);
      week.append(cell);
    }
  }
  // An absolute deadline keeps the timer accurate across background tabs.
  let until = 0, left = 1500;
  const duration = $('#duration');
  function saveTimer() { save('timer',{minutes:+duration.value,until,left}); }
  function syncTimer() {
    const data = read('timer');
    if (data && [5,15,25,50].includes(data.minutes) && Number.isFinite(data.left) && Number.isFinite(data.until)) {
      duration.value = String(data.minutes);
      until = data.until;
      left = data.left;
    }
    tick();
  }
  function tick() {
    const now = new Date();
    calendar(now);
    if (until) {
      left = Math.max(0,Math.ceil((until - now.getTime()) / 1000));
      if (!left) {
        until=0;
        saveTimer();
        notice(t('Время вышло. Сделай перерыв.','Time is up. Take a break.'));
      }
    }
    const value = [Math.floor(left/60),left%60].map(n=>String(n).padStart(2,'0')).join(':');
    if ($('#remain').textContent !== value) $('#remain').textContent = value;
    const caption = until ? t('Пауза','Pause') : left && left < duration.value*60 ? t('Дальше','Resume') : t('Старт','Start');
    if ($('#run').textContent !== caption) $('#run').textContent = caption;
    duration.disabled = Boolean(until);
  }
  $('#run').onclick = () => {
    if (until) {
      tick(); until=0;
    } else {
      if (!left) left=duration.value*60;
      until = Date.now()+left*1000;
    }
    saveTimer(); tick();
  };
  duration.onchange = $('#restart').onclick = () => {
    until=0; left=duration.value*60; saveTimer(); tick();
  };
  addEventListener('storage',e=>{
    if (e.key===prefix+'timer') syncTimer();
    if (e.key===prefix+'tasks') loadTasks();
  });
  document.addEventListener('visibilitychange',tick);
  loadTasks();
  syncTimer();
  window.iskraStart = Object.freeze({shareURL, notice});
  setInterval(tick,500);
})();
