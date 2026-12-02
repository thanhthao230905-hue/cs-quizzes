(() => {
  'use strict';

  /* ---------- helpers ---------- */
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const app = $('#app');
  const LS_KEY = 'studyquiz.v1';
  const COLORS = ['#ff79c6', '#bd93f9', '#8be9fd', '#50fa7b', '#ffb86c', '#f1fa8c'];
  const state = { level: 'all' };
  let keyHandler = null;

  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // `inline code` + line breaks
  const rich = s => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\n/g, '<br>');
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const uid = () => 'u' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const pick = arr => arr[Math.random() * arr.length | 0];
  const byLevel = cards => [1, 2, 3].flatMap(l => cards.filter(c => c.level === l));

  /* ---------- storage ---------- */
  // custom subjects/cards are shared by everyone; progress + streak are per user (store.data[userId])
  const defaultStore = () => ({ theme: null, lang: null, customSubjects: [], customCards: {}, users: [], currentUser: null, data: {} });
  const defaultUserData = () => ({ known: {}, best: {}, streak: { count: 0, best: 0, last: null }, activity: {} });
  const AVATARS = ['🐱', '🐰', '🦊', '🐼', '🐸', '🦄', '🐧', '🌸', '👾', '🍓'];
  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(LS_KEY));
      if (s && typeof s === 'object') return Object.assign(defaultStore(), s);
    } catch (e) { /* ignore */ }
    return defaultStore();
  }
  function migrate() {
    if (!Array.isArray(store.users)) store.users = [];
    if (!store.data || typeof store.data !== 'object') store.data = {};
    if (!store.users.length) {
      // first run, or data from before users existed: move old progress into a default user
      const u = { id: uid(), name: 'Coder girl', avatar: AVATARS[0] };
      store.users.push(u);
      store.data[u.id] = Object.assign(defaultUserData(), { known: store.known || {}, best: store.best || {} });
    }
    delete store.known; delete store.best;
    store.users.forEach(u => {
      const d = Object.assign(defaultUserData(), store.data[u.id] || {});
      d.streak = Object.assign(defaultUserData().streak, d.streak || {});
      store.data[u.id] = d;
    });
    if (!store.users.some(u => u.id === store.currentUser)) store.currentUser = store.users[0].id;
  }
  let store = load();
  function save() { try { localStorage.setItem(LS_KEY, JSON.stringify(store)); } catch (e) { /* ignore */ } }
  migrate(); save();
  const me = () => store.data[store.currentUser];
  const meUser = () => store.users.find(u => u.id === store.currentUser);

  /* ---------- daily streak ---------- */
  const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const addDays = (key, n) => { const [y, m, d] = key.split('-').map(Number); return dayKey(new Date(y, m - 1, d + n)); };
  // streak counts only if the last study day is today or yesterday
  const liveStreak = (d = me()) => { const t = dayKey(); return (d.streak.last === t || d.streak.last === addDays(t, -1)) ? d.streak.count : 0; };
  function logActivity() {
    const d = me(), today = dayKey();
    d.activity[today] = (d.activity[today] || 0) + 1;
    if (d.streak.last !== today) {
      d.streak.count = d.streak.last === addDays(today, -1) ? d.streak.count + 1 : 1;
      d.streak.last = today;
      d.streak.best = Math.max(d.streak.best || 0, d.streak.count);
      toast(T('streakUp', d.streak.count));
    }
    save(); updateUserBtn();
  }

  /* ---------- i18n ---------- */
  const I18N = {
    en: {
      hiMorning: 'good morning', hiAfternoon: 'good afternoon', hiNight: "it's getting late",
      heroTitle: 'What are we <span class="hl">learning</span> today? <span class="sparkle">✦</span>',
      heroSub: 'Pick a subject → review with <b>flashcards</b> or take a <b>quiz</b>. Questions go from <b>Lv.1</b> (basics) up to <b>Lv.3</b> (advanced). Missing something? Add your own cards.',
      addSubject: 'add new subject',
      nCards: n => `${n} cards`, best: p => `quiz best ${p}%`, noQuiz: 'no quiz yet', knownOf: (k, n) => `mastered ${k}/${n}`,
      lv1: 'Lv.1 · Basic', lv2: 'Lv.2 · Intermediate', lv3: 'Lv.3 · Advanced',
      all: n => `All (${n})`, delSubject: 'delete subject',
      flash: 'Flashcards', flashSub: 'flip cards, mark known / not yet',
      quiz: 'Quiz', quizSub: 'multiple choice, easy → hard, with explanations',
      addCard: 'Add card', addCardSub: 'save knowledge of your own',
      cardList: '// card list', emptySubj: 'No cards here yet. Hit “Add card” to create one ✿',
      yours: 'yours', mastered: 'mastered', delCard: 'delete card', general: 'general',
      confirmDelCard: 'Delete this card?', cardDeleted: 'card deleted',
      confirmDelSubj: n => `Delete "${n}" and all of its cards?`, subjDeleted: 'subject deleted',
      levelAll: 'level: all (easy → hard)', levelIs: n => `level: ${n}`,
      cmdFlash: 'flashcards', cmdQuiz: 'quiz',
      onlyUnknown: 'only not-mastered', shuffle: '⤮ shuffle',
      allKnown: 'You know them all! queen 👑', noCardsLv: 'No cards at this level yet.',
      deckDone: 'deck done! ✿', deckKnown: (k, n) => `mastered <b>${k}/${n}</b> cards this round`,
      again: '↻ study again', reviewUnknown: 'review not-mastered', takeQuiz: '⚡ take the quiz',
      flipHint: 'click or press Space to flip ↻', backHint: 'did you remember it? ↓', answer: '// answer', answerArrow: 'answer →',
      notYet: '✗ not yet', gotIt: '✓ got it', masteredTag: '✓ mastered',
      flashKeys: '<kbd>Space</kbd> flip · <kbd>←</kbd> <kbd>→</kbd> navigate · <kbd>1</kbd> not yet · <kbd>2</kbd> got it',
      retryTag: 'wrong ones', noQuestions: 'No questions at this level yet.',
      qOf: (i, n) => `question ${i}/${n}`, score: 'score', streak: 'combo', levelUp: '⬆ LEVEL UP →',
      next: 'next', results: 'see results',
      quizKeys: '<kbd>1</kbd>–<kbd>4</kbd> or <kbd>A</kbd>–<kbd>D</kbd> to choose · <kbd>Enter</kbd> next',
      ok: ['✓ nailed it!', '✓ compiled successfully ✿', '✓ correct, so smart!', '✓ all tests passed'],
      bad: ['✗ tiny segfault 🥲 read the explanation', '✗ not quite — just a small bug, fixable!', '✗ oops, take another look at this one'],
      res90: 'queen of code! absolutely brilliant', res70: 'nice work — almost maxed out',
      res50: 'not bad — grab a tea and redo the wrong ones', res0: "let's debug that knowledge a bit, you got this!",
      correctLine: (s, n, m) => `${s}/${n} correct · best combo ⚡ ${m}`,
      retryWrong: '↻ retry wrong ones', restart: '⚡ start over', reviewFlash: '🃏 review flashcards',
      wrongList: n => `// wrong answers (${n})`,
      mAddCard: '+ add card', fQ: 'Question / front *', phQ: 'e.g. Time complexity of merge sort?',
      fA: 'Answer / back *', phA: 'e.g. O(n log n)', fLevel: 'Difficulty', fTopic: 'Topic', phTopic: 'e.g. Sorting',
      fCode: 'Code snippet (optional)', fWrong: 'Wrong answers for the quiz (optional)', phW: i => `wrong answer ${i}`,
      tipWrong: 'leave empty and the quiz will borrow answers from other cards.',
      fExplain: 'Explanation (optional)', tipCode: 'tip: wrap text in `backticks` to show it as code.',
      cancel: 'cancel', saveCard: 'save card ✿', cardAdded: 'new card added ✿',
      fName: 'Subject name *', phName: 'e.g. Data Structures', fSub: 'Subtitle (e.g. name in Chinese)', phSub: 'e.g. 数据结构',
      fDesc: 'Short description', phDesc: 'e.g. Linked lists, trees, graphs…', fColor: 'Accent color',
      create: 'create ✿', subjAdded: 'subject created — time to add cards!',
      mData: '⇅ your data',
      dataInfo: 'Your own cards, subjects and progress are saved in this browser. Export a file to back up or move to another device.',
      exportBtn: '⬇ export backup (.json)', importBtn: '⬆ import from backup', resetBtn: '↺ reset my progress (keep cards)',
      confirmReset: 'Reset this user’s progress (mastered cards, quiz scores, streak)?',
      mUsers: '👥 users', addUser: '+ new user', fUserName: 'Name *', phUserName: 'e.g. Linh', fAvatar: 'Avatar',
      createUser: 'create ✿', rename: 'rename', renamePrompt: 'New name:', delUser: 'delete',
      confirmDelUser: n => `Delete user "${n}" and all of their progress?`, hiUser: n => `hi ${n} ✿`,
      userRow: (s, k) => `🔥 ${s} · mastered ${k}`, usersNote: 'Each user has their own progress and streak. Added cards and subjects are shared.',
      whoami: '// whoami', switchUser: 'switch user', tUser: 'Switch user',
      dayStreak: 'day streak', bestStreak: 'best streak', todayCount: 'cards today', totalKnown: 'cards mastered',
      streakUp: n => n === 1 ? '🔥 streak started — come back tomorrow!' : `🔥 ${n}-day streak!`,
      streakHint: 'answer one card to start your streak', streakToday: 'done for today ✓ see you tomorrow', streakKeep: 'study today to keep your streak!',
      heatTitle: '// activity', less: 'less', more: 'more', heatTip: (d, n) => `${d}: ${n} cards`,
      imported: 'data imported ✓', badFile: 'invalid file 🥲', resetDone: 'progress reset',
      tLang: 'Switch language', tData: 'Backup / import data', tTheme: 'Toggle light / dark', close: 'Close',
      foot: '// progress is saved in your browser',
    },
    zh: {
      hiMorning: '早上好', hiAfternoon: '下午好', hiNight: '夜深了',
      heroTitle: '今天<span class="hl">学点什么</span>呢？<span class="sparkle">✦</span>',
      heroSub: '选一门课 → 用<b>闪卡</b>复习，或者做<b>测验</b>。题目从 <b>Lv.1</b>（基础）到 <b>Lv.3</b>（挑战），难度递增。缺什么知识点就自己加卡片吧。',
      addSubject: '添加新科目',
      nCards: n => `${n} 张卡片`, best: p => `测验最佳 ${p}%`, noQuiz: '还没做过测验', knownOf: (k, n) => `已掌握 ${k}/${n}`,
      lv1: 'Lv.1 · 基础', lv2: 'Lv.2 · 进阶', lv3: 'Lv.3 · 挑战',
      all: n => `全部 (${n})`, delSubject: '删除科目',
      flash: '闪卡', flashSub: '翻卡片，标记会了 / 还不会',
      quiz: '测验', quizSub: '选择题，由易到难，附详细解析',
      addCard: '添加卡片', addCardSub: '记录你自己的知识点',
      cardList: '// 卡片列表', emptySubj: '这里还没有卡片，点“添加卡片”来创建吧 ✿',
      yours: '我的', mastered: '已掌握', delCard: '删除卡片', general: '通用',
      confirmDelCard: '确定删除这张卡片？', cardDeleted: '已删除卡片',
      confirmDelSubj: n => `确定删除「${n}」及其所有卡片？`, subjDeleted: '已删除科目',
      levelAll: '难度：全部（由易到难）', levelIs: n => `难度：${n}`,
      cmdFlash: '闪卡', cmdQuiz: '测验',
      onlyUnknown: '只看没掌握的', shuffle: '⤮ 打乱顺序',
      allKnown: '全部掌握啦！queen 👑', noCardsLv: '这个难度还没有卡片。',
      deckDone: '这组刷完啦！✿', deckKnown: (k, n) => `本轮已掌握 <b>${k}/${n}</b> 张`,
      again: '↻ 再来一遍', reviewUnknown: '复习没掌握的', takeQuiz: '⚡ 去做测验',
      flipHint: '点击或按空格翻面 ↻', backHint: '记住了吗？↓', answer: '// 答案', answerArrow: '答案 →',
      notYet: '✗ 还不会', gotIt: '✓ 会了', masteredTag: '✓ 已掌握',
      flashKeys: '<kbd>空格</kbd> 翻面 · <kbd>←</kbd> <kbd>→</kbd> 切换 · <kbd>1</kbd> 还不会 · <kbd>2</kbd> 会了',
      retryTag: '错题重练', noQuestions: '这个难度还没有题目。',
      qOf: (i, n) => `第 ${i}/${n} 题`, score: '得分', streak: '连击', levelUp: '⬆ 升级 →',
      next: '下一题', results: '查看结果',
      quizKeys: '<kbd>1</kbd>–<kbd>4</kbd> 或 <kbd>A</kbd>–<kbd>D</kbd> 选择 · <kbd>Enter</kbd> 下一题',
      ok: ['✓ 完全正确！', '✓ 编译通过 ✿', '✓ 答对啦，太棒了！', '✓ 所有测试通过'],
      bad: ['✗ 小小段错误 🥲 看看解析吧', '✗ 不太对——小 bug 而已，能修！', '✗ 哎呀，这题再看看'],
      res90: '代码女王！太优秀了', res70: '很稳哦，再加把劲就满分',
      res50: '还可以——泡杯茶，再把错题过一遍', res0: '知识点需要 debug 一下，加油！',
      correctLine: (s, n, m) => `答对 ${s}/${n} 题 · 最高连击 ⚡ ${m}`,
      retryWrong: '↻ 重做错题', restart: '⚡ 重新开始', reviewFlash: '🃏 复习闪卡',
      wrongList: n => `// 错题 (${n})`,
      mAddCard: '+ 添加卡片', fQ: '问题 / 正面 *', phQ: '例：归并排序的时间复杂度？',
      fA: '答案 / 背面 *', phA: '例：O(n log n)', fLevel: '难度', fTopic: '知识点', phTopic: '例：排序',
      fCode: '代码示例（可选）', fWrong: '测验用的错误选项（可选）', phW: i => `错误选项 ${i}`,
      tipWrong: '留空的话，测验会自动用其他卡片的答案当干扰项。',
      fExplain: '解析（可选）', tipCode: '小技巧：用 `反引号` 包住文字会显示成代码。',
      cancel: '取消', saveCard: '保存卡片 ✿', cardAdded: '已添加新卡片 ✿',
      fName: '科目名称 *', phName: '例：数据结构', fSub: '副标题（如英文名）', phSub: '例：Data Structures',
      fDesc: '简介', phDesc: '例：链表、树、图……', fColor: '主题色',
      create: '创建 ✿', subjAdded: '科目已创建——开始加卡片吧！',
      mData: '⇅ 我的数据',
      dataInfo: '自建的卡片、科目和学习进度都保存在当前浏览器中。导出文件即可备份或在其他设备上使用。',
      exportBtn: '⬇ 导出备份 (.json)', importBtn: '⬆ 从备份导入', resetBtn: '↺ 清除我的进度（保留卡片）',
      confirmReset: '确定清除当前用户的进度（已掌握、测验分数、连续天数）？',
      mUsers: '👥 用户', addUser: '+ 新用户', fUserName: '名字 *', phUserName: '例：小林', fAvatar: '头像',
      createUser: '创建 ✿', rename: '改名', renamePrompt: '新名字：', delUser: '删除',
      confirmDelUser: n => `确定删除用户「${n}」及其全部进度？`, hiUser: n => `你好，${n} ✿`,
      userRow: (s, k) => `🔥 ${s} · 已掌握 ${k}`, usersNote: '每个用户的进度和连续天数各自独立，自建的卡片和科目大家共用。',
      whoami: '// whoami', switchUser: '切换用户', tUser: '切换用户',
      dayStreak: '天连续学习', bestStreak: '最长连续', todayCount: '今日卡片', totalKnown: '已掌握卡片',
      streakUp: n => n === 1 ? '🔥 开始连续学习——明天也要来哦！' : `🔥 已连续学习 ${n} 天！`,
      streakHint: '答一题就能开始连续学习', streakToday: '今天已完成 ✓ 明天见', streakKeep: '今天学一下，保住连续天数！',
      heatTitle: '// 学习记录', less: '少', more: '多', heatTip: (d, n) => `${d}：${n} 张`,
      imported: '导入成功 ✓', badFile: '文件无效 🥲', resetDone: '进度已清除',
      tLang: '切换语言', tData: '备份 / 导入数据', tTheme: '切换明暗主题', close: '关闭',
      foot: '// 学习进度保存在你的浏览器里',
    },
  };
  let lang = store.lang || ((navigator.language || '').toLowerCase().startsWith('zh') ? 'zh' : 'en');
  const T = (k, ...a) => { const v = I18N[lang][k] ?? I18N.en[k]; return typeof v === 'function' ? v(...a) : v; };
  // bilingual field: plain string or { en, zh }
  const tr = x => x == null ? '' : typeof x === 'string' ? x : (x[lang] ?? x.en ?? '');
  const other = x => (x && typeof x === 'object') ? (x[lang === 'en' ? 'zh' : 'en'] ?? '') : '';
  const lvName = l => T('lv' + l);
  const levelBadge = l => `<span class="lv lv${l}">Lv.${l}</span>`;

  function applyLang() {
    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
    const lb = $('#langBtn');
    lb.textContent = lang === 'en' ? '中' : 'EN';
    lb.title = T('tLang'); lb.setAttribute('aria-label', T('tLang'));
    $('#dataBtn').title = T('tData'); $('#themeBtn').title = T('tTheme');
    $('#footNote').textContent = T('foot');
    $('#userBtn').title = T('tUser');
    updateUserBtn();
  }
  $('#langBtn').onclick = () => {
    lang = lang === 'en' ? 'zh' : 'en';
    store.lang = lang; save(); applyLang(); route();
  };

  /* ---------- users ---------- */
  function updateUserBtn() {
    const u = meUser(), s = liveStreak();
    $('#userBtn').innerHTML = `<span class="av">${esc(u.avatar)}</span><span class="uname">${esc(u.name)}</span>
      <span class="fire ${s ? '' : 'off'}">🔥${s}</span>`;
    $('#userBtn').setAttribute('aria-label', `${T('tUser')}: ${u.name}, ${s} ${T('dayStreak')}`);
  }
  $('#userBtn').onclick = openUsersModal;
  const knownTotal = d => Object.values(d.known || {}).reduce((a, x) => a + x.length, 0);

  function switchUser(id) {
    store.currentUser = id; save(); updateUserBtn(); closeModal(); route();
    toast(T('hiUser', meUser().name));
  }

  function openUsersModal() {
    openModal(`
      <h2>${T('mUsers')}</h2>
      <div class="user-list">
        ${store.users.map(u => {
          const d = store.data[u.id];
          return `<div class="user-row ${u.id === store.currentUser ? 'on' : ''}">
            <button class="user-pick" data-pick="${esc(u.id)}"><span class="av big">${esc(u.avatar)}</span>
              <span><b>${esc(u.name)}</b><small>${T('userRow', liveStreak(d), knownTotal(d))}</small></span></button>
            <button class="btn ghost sm" data-ren="${esc(u.id)}">${T('rename')}</button>
            ${store.users.length > 1 ? `<button class="btn ghost sm danger" data-delu="${esc(u.id)}">${T('delUser')}</button>` : ''}
          </div>`;
        }).join('')}
      </div>
      <p class="tip">${T('usersNote')}</p>
      <form class="form" id="fu">
        <h3>${T('addUser')}</h3>
        <label>${T('fUserName')}<input name="name" required maxlength="24" placeholder="${esc(T('phUserName'))}"></label>
        <label>${T('fAvatar')}<div class="avatars">${AVATARS.map((a, i) => `<label><input type="radio" name="avatar" value="${a}" ${i === 1 ? 'checked' : ''}><span>${a}</span></label>`).join('')}</div></label>
        <div class="row end"><button class="btn primary">${T('createUser')}</button></div>
      </form>`, m => {
      $$('[data-pick]', m).forEach(b => b.onclick = () => switchUser(b.dataset.pick));
      $$('[data-ren]', m).forEach(b => b.onclick = async () => {
        const u = store.users.find(x => x.id === b.dataset.ren);
        const name = String(await ask(T('renamePrompt'), T('rename'), u.name) || '').trim().slice(0, 24);
        if (name) { u.name = name; save(); updateUserBtn(); if (isHome()) renderHome(); }
        openUsersModal();
      });
      $$('[data-delu]', m).forEach(b => b.onclick = async () => {
        const u = store.users.find(x => x.id === b.dataset.delu);
        if (!(await ask(T('confirmDelUser', u.name), T('delUser')))) return openUsersModal();
        store.users = store.users.filter(x => x.id !== u.id);
        delete store.data[u.id];
        if (store.currentUser === u.id) store.currentUser = store.users[0].id;
        save(); updateUserBtn(); route(); openUsersModal();
      });
      $('#fu', m).onsubmit = e => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const name = String(fd.get('name') || '').trim().slice(0, 24);
        if (!name) return;
        const u = { id: uid(), name, avatar: String(fd.get('avatar') || AVATARS[0]) };
        store.users.push(u); store.data[u.id] = defaultUserData();
        switchUser(u.id);
      };
    });
  }

  // GitHub-style activity grid: last 16 weeks, one cell per day
  function heatmap(d) {
    const WEEKS = 16, today = dayKey();
    const dow = (new Date().getDay() + 6) % 7; // Monday = 0
    const start = addDays(today, -((WEEKS - 1) * 7 + dow));
    let cells = '';
    for (let k = start, i = 0; i < WEEKS * 7 && k <= today; k = addDays(k, 1), i++) {
      const n = d.activity[k] || 0;
      const lv = n === 0 ? 0 : n < 5 ? 1 : n < 10 ? 2 : n < 20 ? 3 : 4;
      cells += `<i class="h${lv}${k === today ? ' today' : ''}" title="${esc(T('heatTip', k, n))}"></i>`;
    }
    return `<div class="heat-box"><p class="heat-title">${T('heatTitle')}</p>
      <div class="heat-scroll"><div class="heat">${cells}</div></div>
      <div class="heat-legend">${T('less')} <i class="h0"></i><i class="h1"></i><i class="h2"></i><i class="h3"></i><i class="h4"></i> ${T('more')}</div></div>`;
  }

  function profilePanel() {
    const u = meUser(), d = me(), s = liveStreak(), today = d.activity[dayKey()] || 0;
    const hint = !s ? T('streakHint') : today ? T('streakToday') : T('streakKeep');
    return `
      <section class="panel profile">
        <div class="pf-who">
          <div class="av xl">${esc(u.avatar)}</div>
          <div><p class="comment">${T('whoami')}</p><h3>${esc(u.name)}</h3>
          <button class="linkbtn" id="pfSwitch">${T('switchUser')}</button></div>
        </div>
        <div class="pf-main">
          <div class="pf-stats">
            <div class="stat hot"><b>🔥 ${s}</b><small>${T('dayStreak')}</small></div>
            <div class="stat"><b>${d.streak.best || 0}</b><small>${T('bestStreak')}</small></div>
            <div class="stat"><b>${today}</b><small>${T('todayCount')}</small></div>
            <div class="stat"><b>${knownTotal(d)}</b><small>${T('totalKnown')}</small></div>
          </div>
          <p class="pf-hint ${s && !today ? 'warn' : ''}">${hint}</p>
        </div>
        ${heatmap(d)}
      </section>`;
  }

  /* ---------- data ---------- */
  const allSubjects = () => [
    ...(window.SUBJECTS || []),
    ...store.customSubjects.map(s => ({ ...s, custom: true, cards: [] })),
  ];
  const getSubject = id => allSubjects().find(s => s.id === id);
  const subjName = s => tr(s.name);
  const subjSub = s => s.custom ? (s.zh || '') : other(s.name);
  // resolve a card into the current language
  function cardsOf(subj) {
    const base = (subj.cards || []).map(c => {
      const opts = Array.isArray(c.options) ? c.options : (c.options[lang] || c.options.en);
      return { ...c, q: tr(c.q), explain: tr(c.explain), topic: tr(c.topic), options: opts, answerText: opts[c.answer] };
    });
    const custom = (store.customCards[subj.id] || []).map(c => ({ ...c, answerText: c.a, custom: true }));
    return [...base, ...custom];
  }
  const filterLv = cards => state.level === 'all' ? cards : cards.filter(c => c.level === state.level);
  const knownSet = id => new Set(me().known[id] || []);

  function buildOptions(card, pool) {
    let opts;
    if (card.options) {
      opts = card.options.map((t, i) => ({ t, ok: i === card.answer }));
    } else {
      const wrong = (card.wrong || []).filter(Boolean);
      const others = shuffle(pool.filter(c => c.id !== card.id && c.answerText !== card.answerText).map(c => c.answerText));
      while (wrong.length < 3 && others.length) { const o = others.pop(); if (!wrong.includes(o)) wrong.push(o); }
      opts = [{ t: card.answerText, ok: true }, ...wrong.slice(0, 3).map(t => ({ t, ok: false }))];
    }
    return shuffle(opts);
  }

  /* ---------- theme ---------- */
  function applyTheme() {
    const t = store.theme || (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark');
    document.documentElement.dataset.theme = t;
    $('#themeBtn').textContent = t === 'dark' ? '☀' : '☾';
  }
  $('#themeBtn').onclick = () => {
    store.theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    save(); applyTheme();
  };
  $('#dataBtn').onclick = openDataModal;

  /* ---------- router ---------- */
  function route() {
    keyHandler = null;
    closeModal();
    // routes are plain #names (#home, #s-algo, #s-algo-quiz) so they also survive on hosts that strip "/" from the hash
    const m = location.hash.match(/^#s-([A-Za-z0-9]+)(?:-(flash|quiz))?$/);
    const s = m && getSubject(m[1]);
    if (s) {
      window.scrollTo(0, 0);
      if (m[2] === 'flash') return renderFlash(s);
      if (m[2] === 'quiz') return renderQuiz(s);
      return renderSubject(s);
    }
    renderHome();
  }
  const isHome = () => !/^#s-/.test(location.hash);

  // in-page confirm / text prompt (native confirm() and prompt() are blocked inside sandboxed pages)
  function ask(msg, okLabel, initial) {
    const withInput = initial != null;
    return new Promise(resolve => {
      openModal(`
        <h2>${esc(msg)}</h2>
        <form class="form" id="askF">
          ${withInput ? `<input id="askI" maxlength="24" value="${esc(initial)}">` : ''}
          <div class="row end"><button type="button" class="btn ghost" id="askNo">${T('cancel')}</button>
          <button class="btn primary" id="askYes">${esc(okLabel || 'OK')}</button></div>
        </form>`, m => {
        const done = v => { closeModal(); resolve(v); };
        $('#askNo', m).onclick = () => done(withInput ? null : false);
        $('#askF', m).onsubmit = e => { e.preventDefault(); done(withInput ? $('#askI', m).value : true); };
        if (!withInput) $('#askYes', m).focus();
      });
    });
  }
  window.addEventListener('hashchange', route);
  document.addEventListener('keydown', e => {
    if (!$('#modal').classList.contains('hidden')) { if (e.key === 'Escape') closeModal(); return; }
    if (e.target.closest('input, textarea, select') || e.metaKey || e.ctrlKey || e.altKey) return;
    keyHandler && keyHandler(e);
  });

  /* ================= HOME ================= */
  function renderHome() {
    const h = new Date().getHours();
    const hi = h < 11 ? T('hiMorning') : h < 18 ? T('hiAfternoon') : T('hiNight');
    app.innerHTML = `
      <section class="hero">
        <p class="comment">// ${hi}, ${esc(meUser().name)} ✿ hello(world)</p>
        <h1>${T('heroTitle')}</h1>
        <p class="sub">${T('heroSub')}</p>
      </section>
      ${profilePanel()}
      <section class="grid">
        ${allSubjects().map(subjectCard).join('')}
        <button class="subj-card add-card" id="addSubj">
          <span class="plus">+</span><b>${T('addSubject')}</b><small class="muted">new Subject();</small>
        </button>
      </section>`;
    $('#addSubj').onclick = openAddSubject;
    $('#pfSwitch').onclick = openUsersModal;
    const hs = $('.heat-scroll'); if (hs) hs.scrollLeft = hs.scrollWidth;
  }

  function subjectCard(s) {
    const cards = cardsOf(s);
    const k = knownSet(s.id);
    const known = cards.filter(c => k.has(c.id)).length;
    const pct = cards.length ? Math.round(known / cards.length * 100) : 0;
    const best = me().best[s.id];
    return `
      <a class="subj-card" href="#s-${esc(s.id)}" style="--accent:${esc(s.color || '#ff79c6')}">
        <div class="win-dots"><i></i><i></i><i></i><span class="fname">${esc(s.file || s.id + '.md')}</span></div>
        <div class="subj-emoji">${esc(s.emoji || '📘')}</div>
        <h3>${esc(subjName(s))}</h3>
        <p class="zh">${esc(subjSub(s))}</p>
        <p class="desc">${esc(tr(s.desc))}</p>
        <div class="meta"><span>${T('nCards', cards.length)}</span><span>${best != null ? T('best', best) : T('noQuiz')}</span></div>
        <div class="bar"><div style="width:${pct}%"></div></div>
        <small class="muted">${T('knownOf', known, cards.length)}</small>
      </a>`;
  }

  /* ================= SUBJECT ================= */
  function renderSubject(s) {
    const cards = cardsOf(s);
    const counts = { 1: 0, 2: 0, 3: 0 };
    cards.forEach(c => { counts[c.level] = (counts[c.level] || 0) + 1; });
    const list = byLevel(filterLv(cards));
    const k = knownSet(s.id);
    const lvls = ['all', 1, 2, 3];

    app.innerHTML = `
      <a class="back" href="#home">← cd ..</a>
      <section class="panel subj-head" style="--accent:${esc(s.color || '#ff79c6')}">
        <div class="subj-emoji">${esc(s.emoji || '📘')}</div>
        <div class="info">
          <h1>${esc(subjName(s))}</h1>
          <p class="zh">${esc(subjSub(s))}</p>
          <p class="desc">${esc(tr(s.desc))}</p>
        </div>
        ${s.custom ? `<button class="btn ghost sm danger" id="delSubj">${T('delSubject')}</button>` : ''}
      </section>

      <div class="chips">
        ${lvls.map(l => `<button class="chip ${state.level === l ? 'on' : ''}" data-lv="${l}">
          ${l === 'all' ? T('all', cards.length) : `${lvName(l)} (${counts[l] || 0})`}</button>`).join('')}
      </div>

      <div class="modes">
        <a class="mode" href="#s-${esc(s.id)}-flash"><span class="mode-ico">🃏</span><b>${T('flash')}</b><small>${T('flashSub')}</small></a>
        <a class="mode primary" href="#s-${esc(s.id)}-quiz"><span class="mode-ico">⚡</span><b>${T('quiz')}</b><small>${T('quizSub')}</small></a>
        <button class="mode" id="addCardBtn"><span class="mode-ico">✚</span><b>${T('addCard')}</b><small>${T('addCardSub')}</small></button>
      </div>

      <h2 class="section-title">${T('cardList')} <span class="muted">(${list.length})</span></h2>
      <div class="card-list">
        ${list.length ? list.map(c => listItem(c, k.has(c.id))).join('') : emptyBox(T('emptySubj'))}
      </div>`;

    $$('.chip').forEach(b => b.onclick = () => {
      state.level = b.dataset.lv === 'all' ? 'all' : +b.dataset.lv;
      renderSubject(s);
    });
    $('#addCardBtn').onclick = () => openAddCard(s);
    $$('[data-del]').forEach(b => b.onclick = async () => {
      if (!(await ask(T('confirmDelCard'), T('delCard')))) return;
      store.customCards[s.id] = (store.customCards[s.id] || []).filter(c => c.id !== b.dataset.del);
      save(); renderSubject(s); toast(T('cardDeleted'));
    });
    const del = $('#delSubj');
    if (del) del.onclick = async () => {
      if (!(await ask(T('confirmDelSubj', subjName(s)), T('delSubject')))) return;
      store.customSubjects = store.customSubjects.filter(x => x.id !== s.id);
      delete store.customCards[s.id]; Object.values(store.data).forEach(d => { delete d.known[s.id]; delete d.best[s.id]; });
      save(); location.hash = '#home'; toast(T('subjDeleted'));
    };
  }

  function listItem(c, isKnown) {
    return `
      <details class="li">
        <summary>${levelBadge(c.level)}<span class="li-q">${rich(c.q)}</span>
          ${isKnown ? `<span class="known-dot" title="${T('mastered')}">✓</span>` : ''}
          ${c.custom ? `<span class="tag">${T('yours')}</span>` : ''}</summary>
        <div class="li-body">
          ${c.code ? `<pre><code>${esc(c.code)}</code></pre>` : ''}
          <p class="ans"><span class="k">${T('answerArrow')}</span> ${rich(c.answerText)}</p>
          ${c.explain ? `<p class="exp">${rich(c.explain)}</p>` : ''}
          <div class="row"><span class="muted small">#${esc(c.topic || T('general'))}</span>
          ${c.custom ? `<button class="btn ghost sm danger" data-del="${esc(c.id)}">${T('delCard')}</button>` : ''}</div>
        </div>
      </details>`;
  }

  const emptyBox = msg => `<div class="panel empty"><div class="big">🐈‍⬛</div><p>${msg}</p></div>`;
  const lvlNote = () => `<div class="lvl-note">${state.level === 'all' ? T('levelAll') : T('levelIs', lvName(state.level))}</div>`;

  /* ================= FLASHCARDS ================= */
  function renderFlash(s) {
    const all = cardsOf(s);
    let onlyUnknown = false, deck = [], i = 0;

    function build(shuf) {
      let cards = filterLv(all);
      if (onlyUnknown) { const k = knownSet(s.id); cards = cards.filter(c => !k.has(c.id)); }
      deck = shuf ? shuffle(cards) : byLevel(cards);
      i = 0; draw();
    }
    function mark(known) {
      const c = deck[i]; if (!c) return;
      const k = knownSet(s.id);
      known ? k.add(c.id) : k.delete(c.id);
      me().known[s.id] = [...k]; logActivity();
      i++; draw();
    }
    const next = () => { if (i < deck.length) { i++; draw(); } };
    const prev = () => { if (i > 0) { i--; draw(); } };
    const flip = () => $('#fc')?.classList.toggle('flipped');

    function head() {
      return `
        <a class="back" href="#s-${esc(s.id)}">← cd ..</a>
        <div class="view-head">
          <h2><span class="muted">$</span> ${T('cmdFlash')} <span class="accent">${esc(subjName(s))}</span></h2>
          <div class="view-tools">
            <label class="switch"><input type="checkbox" id="onlyU" ${onlyUnknown ? 'checked' : ''}><span>${T('onlyUnknown')}</span></label>
            <button class="btn ghost sm" id="shuf">${T('shuffle')}</button>
          </div>
        </div>${lvlNote()}`;
    }
    function bindHead() {
      $('#onlyU').onchange = e => { onlyUnknown = e.target.checked; build(false); };
      $('#shuf').onclick = () => build(true);
    }

    function draw() {
      const n = deck.length;
      if (!n) {
        app.innerHTML = head() + emptyBox(onlyUnknown ? T('allKnown') : T('noCardsLv'));
        return bindHead();
      }
      if (i >= n) {
        const k = knownSet(s.id);
        const kc = deck.filter(c => k.has(c.id)).length;
        app.innerHTML = head() + `
          <div class="panel done">
            <div class="big">${kc === n ? '🎀' : '☕'}</div>
            <h2>${T('deckDone')}</h2>
            <p class="muted">${T('deckKnown', kc, n)}</p>
            <div class="row">
              <button class="btn ghost" id="again">${T('again')}</button>
              ${kc < n ? `<button class="btn" id="unk">${T('reviewUnknown')}</button>` : ''}
              <a class="btn primary" href="#s-${esc(s.id)}-quiz">${T('takeQuiz')}</a>
            </div>
          </div>`;
        bindHead();
        $('#again').onclick = () => build(false);
        const u = $('#unk'); if (u) u.onclick = () => { onlyUnknown = true; build(false); };
        if (kc === n) confetti();
        return;
      }
      const c = deck[i];
      const isK = knownSet(s.id).has(c.id);
      app.innerHTML = head() + `
        <div class="progress"><div style="width:${i / n * 100}%"></div></div>
        <p class="counter">${i + 1} / ${n}</p>
        <div class="flashcard" id="fc" tabindex="0">
          <div class="fc-inner">
            <div class="fc-face fc-front">
              <div class="fc-top">${levelBadge(c.level)}<span class="muted small">#${esc(c.topic || T('general'))}</span>
                ${isK ? `<span class="known-dot">${T('masteredTag')}</span>` : ''}</div>
              <div class="fc-q">${rich(c.q)}</div>
              ${c.code ? `<pre><code>${esc(c.code)}</code></pre>` : ''}
              <div class="fc-hint">${T('flipHint')}</div>
            </div>
            <div class="fc-face fc-back">
              <div class="fc-top"><span class="k">${T('answer')}</span></div>
              <div class="fc-a">${rich(c.answerText)}</div>
              ${c.explain ? `<div class="fc-exp">${rich(c.explain)}</div>` : ''}
              <div class="fc-hint">${T('backHint')}</div>
            </div>
          </div>
        </div>
        <div class="flash-ctrl">
          <button class="btn ghost" id="prev" ${i === 0 ? 'disabled' : ''} aria-label="previous">←</button>
          <button class="btn bad" id="no">${T('notYet')}</button>
          <button class="btn ok" id="yes">${T('gotIt')}</button>
          <button class="btn ghost" id="next" aria-label="next">→</button>
        </div>
        <p class="kbd-hint">${T('flashKeys')}</p>`;
      bindHead();
      $('#fc').onclick = flip;
      $('#prev').onclick = prev;
      $('#next').onclick = next;
      $('#no').onclick = () => mark(false);
      $('#yes').onclick = () => mark(true);
    }

    keyHandler = e => {
      if (e.key === ' ') { e.preventDefault(); flip(); }
      else if (e.key === 'ArrowRight') next();
      else if (e.key === 'ArrowLeft') prev();
      else if (e.key === '1') mark(false);
      else if (e.key === '2') mark(true);
    };
    build(false);
  }

  /* ================= QUIZ ================= */
  function renderQuiz(s) {
    const pool = cardsOf(s);
    let qs = [], idx = 0, score = 0, streak = 0, maxStreak = 0, isRetry = false;

    function start(cards, retry) {
      isRetry = !!retry;
      qs = [1, 2, 3].flatMap(l => shuffle(cards.filter(c => c.level === l)))
        .map(card => ({ card, opts: buildOptions(card, pool), picked: null }));
      idx = 0; score = 0; streak = 0; maxStreak = 0;
      draw();
    }
    function choose(k) {
      const q = qs[idx];
      if (!q || q.picked !== null || k >= q.opts.length) return;
      q.picked = k; logActivity();
      if (q.opts[k].ok) { score++; streak++; maxStreak = Math.max(maxStreak, streak); }
      else streak = 0;
      draw();
    }
    function next() { const q = qs[idx]; if (q && q.picked !== null) { idx++; draw(); window.scrollTo({ top: 0, behavior: 'smooth' }); } }

    const head = () => `
      <a class="back" href="#s-${esc(s.id)}">← cd ..</a>
      <div class="view-head"><h2><span class="muted">$</span> ${T('cmdQuiz')} <span class="accent">${esc(subjName(s))}</span>${isRetry ? ` <span class="tag">${T('retryTag')}</span>` : ''}</h2></div>
      ${lvlNote()}`;

    function draw() {
      const n = qs.length;
      if (!n) { app.innerHTML = head() + emptyBox(T('noQuestions')); return; }
      if (idx >= n) return drawEnd();
      const q = qs[idx], c = q.card;
      const prevLv = idx > 0 ? qs[idx - 1].card.level : null;
      const answered = q.picked !== null;
      const ok = answered && q.opts[q.picked].ok;
      app.innerHTML = head() + `
        <div class="quiz-stats">
          <span>${T('qOf', idx + 1, n)}</span>
          <span class="score">${T('score')}: ${score}</span>
          <span class="streak ${streak >= 3 ? 'hot' : ''}">⚡ ${T('streak')} ${streak}</span>
        </div>
        <div class="progress"><div style="width:${(idx + (answered ? 1 : 0)) / n * 100}%"></div></div>
        ${prevLv && c.level > prevLv ? `<div class="levelup">${T('levelUp')} ${lvName(c.level)}</div>` : ''}
        <div class="panel quiz-card">
          <div class="win-dots"><i></i><i></i><i></i><span class="fname">question_${String(idx + 1).padStart(2, '0')}.txt</span></div>
          <div class="fc-top">${levelBadge(c.level)}<span class="muted small">#${esc(c.topic || T('general'))}</span></div>
          <div class="quiz-q">${rich(c.q)}</div>
          ${c.code ? `<pre><code>${esc(c.code)}</code></pre>` : ''}
          <div class="opts">
            ${q.opts.map((o, k) => {
              let cls = '';
              if (answered) cls = o.ok ? 'correct' : k === q.picked ? 'wrong' : 'dim';
              return `<button class="opt ${cls}" data-k="${k}" ${answered ? 'disabled' : ''}>
                <span class="opt-key">${'ABCDEF'[k]}</span><span>${rich(o.t)}</span></button>`;
            }).join('')}
          </div>
          ${answered ? `
            <div class="feedback ${ok ? 'ok' : 'bad'}">
              <b>${ok ? pick(T('ok')) : pick(T('bad'))}</b>
              ${c.explain ? `<p>${rich(c.explain)}</p>` : ''}
            </div>
            <div class="row end"><button class="btn primary" id="nextQ">${idx === n - 1 ? T('results') : T('next')} →</button></div>` : ''}
        </div>
        <p class="kbd-hint">${T('quizKeys')}</p>`;
      $$('.opt').forEach(b => b.onclick = () => choose(+b.dataset.k));
      const nb = $('#nextQ');
      if (nb) { nb.onclick = next; nb.focus({ preventScroll: true }); }
    }

    function drawEnd() {
      const n = qs.length;
      const pct = Math.round(score / n * 100);
      if (!isRetry && state.level === 'all') {
        me().best[s.id] = Math.max(me().best[s.id] || 0, pct); save();
      }
      const wrong = qs.filter(q => !q.opts[q.picked].ok);
      const [emo, msg] = pct >= 90 ? ['👑', T('res90')] : pct >= 70 ? ['🌸', T('res70')] :
        pct >= 50 ? ['☕', T('res50')] : ['🐛', T('res0')];
      app.innerHTML = head() + `
        <div class="panel done">
          <div class="big">${emo}</div>
          <div class="score-big">${pct}%</div>
          <p>${T('correctLine', score, n, maxStreak)}</p>
          <p class="muted">${msg}</p>
          <div class="row">
            ${wrong.length ? `<button class="btn" id="retryWrong">${T('retryWrong')}</button>` : ''}
            <button class="btn ghost" id="restart">${T('restart')}</button>
            <a class="btn primary" href="#s-${esc(s.id)}-flash">${T('reviewFlash')}</a>
          </div>
        </div>
        ${wrong.length ? `<div class="review"><h2 class="section-title">${T('wrongList', wrong.length)}</h2>
          ${wrong.map(q => listItem(q.card, false)).join('')}</div>` : ''}`;
      const rw = $('#retryWrong');
      if (rw) rw.onclick = () => start(wrong.map(q => q.card), true);
      $('#restart').onclick = () => start(filterLv(pool));
      if (pct >= 90) confetti();
    }

    keyHandler = e => {
      const k = e.key.toLowerCase();
      if (/^[1-4]$/.test(k)) choose(+k - 1);
      else if (/^[a-d]$/.test(k)) choose(k.charCodeAt(0) - 97);
      else if (k === 'enter') { e.preventDefault(); next(); }
    };
    start(filterLv(pool));
  }

  /* ================= MODALS ================= */
  function openModal(html, mount) {
    const m = $('#modal');
    m.innerHTML = `<div class="modal-box panel" role="dialog" aria-modal="true">
      <div class="win-dots"><i></i><i></i><i></i><button class="x" id="mClose" aria-label="${T('close')}">✕</button></div>${html}</div>`;
    m.classList.remove('hidden');
    $('#mClose').onclick = closeModal;
    m.onmousedown = e => { if (e.target === m) closeModal(); };
    mount && mount(m);
    const f = m.querySelector('input:not([type=radio]):not([type=file]), textarea');
    f && f.focus();
  }
  function closeModal() { const m = $('#modal'); m.classList.add('hidden'); m.innerHTML = ''; }

  function openAddCard(s) {
    const topics = [...new Set(cardsOf(s).map(c => c.topic).filter(Boolean))];
    openModal(`
      <h2>${T('mAddCard')} <span class="accent">${esc(subjName(s))}</span></h2>
      <form class="form" id="f">
        <label>${T('fQ')}<textarea name="q" rows="3" required placeholder="${esc(T('phQ'))}"></textarea></label>
        <label>${T('fA')}<textarea name="a" rows="2" required placeholder="${esc(T('phA'))}"></textarea></label>
        <div class="two">
          <label>${T('fLevel')}<select name="level">${[1, 2, 3].map(l => `<option value="${l}">${lvName(l)}</option>`).join('')}</select></label>
          <label>${T('fTopic')}<input name="topic" list="topicList" placeholder="${esc(T('phTopic'))}"></label>
        </div>
        <datalist id="topicList">${topics.map(t => `<option value="${esc(t)}">`).join('')}</datalist>
        <label>${T('fCode')}<textarea name="code" rows="3" class="mono" placeholder="int main() { ... }"></textarea></label>
        <fieldset>
          <legend>${T('fWrong')}</legend>
          ${[1, 2, 3].map(i => `<input name="w${i}" placeholder="${esc(T('phW', i))}">`).join('')}
          <p class="tip">${T('tipWrong')}</p>
        </fieldset>
        <label>${T('fExplain')}<textarea name="explain" rows="2"></textarea></label>
        <p class="tip">${esc(T('tipCode'))}</p>
        <div class="row end"><button type="button" class="btn ghost" id="cancel">${T('cancel')}</button><button class="btn primary">${T('saveCard')}</button></div>
      </form>`, m => {
      $('#cancel', m).onclick = closeModal;
      $('#f', m).onsubmit = e => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const g = k => String(fd.get(k) || '').trim();
        if (!g('q') || !g('a')) return;
        const card = {
          id: uid(), level: +g('level') || 1, topic: g('topic'), q: g('q'), a: g('a'),
          code: g('code') || undefined, wrong: [g('w1'), g('w2'), g('w3')].filter(Boolean), explain: g('explain'),
        };
        (store.customCards[s.id] = store.customCards[s.id] || []).push(card);
        save(); closeModal(); route(); toast(T('cardAdded'));
      };
    });
  }

  function openAddSubject() {
    openModal(`
      <h2>new Subject();</h2>
      <form class="form" id="f">
        <label>${T('fName')}<input name="name" required placeholder="${esc(T('phName'))}"></label>
        <div class="two">
          <label>${T('fSub')}<input name="zh" placeholder="${esc(T('phSub'))}"></label>
          <label>Emoji<input name="emoji" maxlength="4" placeholder="📘"></label>
        </div>
        <label>${T('fDesc')}<input name="desc" placeholder="${esc(T('phDesc'))}"></label>
        <label>${T('fColor')}<div class="swatches">${COLORS.map((c, i) => `<label><input type="radio" name="color" value="${c}" ${i === 0 ? 'checked' : ''}><span style="background:${c}"></span></label>`).join('')}</div></label>
        <div class="row end"><button type="button" class="btn ghost" id="cancel">${T('cancel')}</button><button class="btn primary">${T('create')}</button></div>
      </form>`, m => {
      $('#cancel', m).onclick = closeModal;
      $('#f', m).onsubmit = e => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const g = k => String(fd.get(k) || '').trim();
        if (!g('name')) return;
        const subj = { id: uid(), name: g('name'), zh: g('zh'), emoji: g('emoji') || '📘', desc: g('desc'), color: g('color') || COLORS[0], file: 'my_notes.md' };
        store.customSubjects.push(subj); save();
        closeModal(); location.hash = `#s-${subj.id}`; toast(T('subjAdded'));
      };
    });
  }

  function openDataModal() {
    openModal(`
      <h2>${T('mData')}</h2>
      <p class="muted small">${T('dataInfo')}</p>
      <div class="data-actions">
        <button class="btn" id="exp">${T('exportBtn')}</button>
        <label class="btn ghost" style="cursor:pointer">${T('importBtn')}<input type="file" id="imp" accept="application/json,.json" hidden></label>
        <button class="btn ghost danger" id="reset">${T('resetBtn')}</button>
      </div>`, m => {
      $('#exp', m).onclick = () => {
        const blob = new Blob([JSON.stringify(store, null, 2)], { type: 'application/json' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'cs-quizzes-backup.json';
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      };
      $('#imp', m).onchange = async e => {
        const file = e.target.files[0]; if (!file) return;
        try {
          const data = JSON.parse(await file.text());
          if (!data || !Array.isArray(data.customSubjects)) throw new Error('bad');
          store = Object.assign(defaultStore(), data); migrate();
          if (store.lang) lang = store.lang;
          save(); applyTheme(); applyLang(); updateUserBtn(); route(); toast(T('imported'));
        } catch (err) { toast(T('badFile')); }
      };
      $('#reset', m).onclick = async () => {
        if (!(await ask(T('confirmReset'), 'OK'))) return;
        store.data[store.currentUser] = defaultUserData(); save(); updateUserBtn(); route(); toast(T('resetDone'));
      };
    });
  }

  /* ---------- toast & confetti ---------- */
  let toastT;
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg; t.classList.add('show');
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2000);
  }
  function confetti() {
    const chars = ['✦', '♡', '✿', '</>', '★', '{ }', '01'];
    for (let k = 0; k < 40; k++) {
      const sp = document.createElement('span');
      sp.className = 'confetti';
      sp.textContent = chars[k % chars.length];
      sp.style.left = Math.random() * 100 + 'vw';
      sp.style.color = COLORS[k % COLORS.length];
      sp.style.animationDelay = Math.random() * .7 + 's';
      sp.style.fontSize = (12 + Math.random() * 16) + 'px';
      document.body.appendChild(sp);
      setTimeout(() => sp.remove(), 3500);
    }
  }

  applyTheme();
  applyLang();
  route();
})();
