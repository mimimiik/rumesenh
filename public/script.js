/* ================= STATE ================= */
const state = {
  online: true,
  user: { username:'alexsmith', name:'Александр', bio:'Люблю горы и тишину. Пишите, если по делу.', avatarLetter:'А', usernameChangesLeft:2 },
  chats: [
    { id:'fav', name:'Избранное', sub:'Личные заметки', type:'saved', pinned:true, unread:0, time:'', messages:[] },
    { id:'todo', name:'Тудушка', sub:'Список задач', type:'todo', pinned:true, unread:0, time:'', messages:[] },
    { id:'rumesen', name:'Rumesen', sub:'Канал с обновлениями', type:'channel', pinned:true, unread:1, time:'10:02', messages:[
      {from:'them', text:'Добро пожаловать в Rumesen! Здесь будут новости и обновления мессенджера.', time:'10:02'}
    ]}
  ],
  friends: [],
  requests: [],
  calls: [],
  settings: {
    accentMode:'fixed', // fixed | rgb
    accentColor:'#4fd1ff',
    animProfile:'default',
    fontSize:15,
    muteUntil:null,
    saveMediaGb:15,
    dataSaver:false,
    batterySaver:false,
  },
  currentDialog:null,
  currentCallType:null, // 'audio' | 'video'
  callTimer:0,
  callTimerInterval:null,
};

/* ================= NAVIGATION ================= */
function goScreen(id){
  document.querySelectorAll('.screen').forEach(s=>{
    if(s.id===id){ s.classList.remove('offscreen-r','offscreen-l'); s.dataset.active='true'; }
    else if(s.dataset.active==='true'){ s.classList.add('offscreen-r'); s.dataset.active='false'; }
  });
  closeDlgMenuIfOpen();
}

function switchTab(tab){
  document.querySelectorAll('.tab-page').forEach(t=>t.classList.add('hidden'));
  document.getElementById('tab-'+tab).classList.remove('hidden');
  document.querySelectorAll('.nav-item').forEach(n=>{
    n.classList.toggle('active', n.dataset.tab===tab);
  });
}

/* ================= STATUS LETTER ANIMATION ================= */
function setOnlineStatus(online){
  state.online = online;
  const pill = document.getElementById('status-pill-chats');
  const text = document.getElementById('status-text-chats');
  const brand = document.getElementById('brand-name-chats');
  text.textContent = online ? 'в сети' : 'офлайн';
  pill.classList.toggle('offline', !online);
  // letters "shake/wave" briefly on transition, then settle
  brand.classList.add('shake');
  setTimeout(()=>brand.classList.remove('shake'), 1400);
}
// simulate connectivity check on load
window.addEventListener('online', ()=>setOnlineStatus(true));
window.addEventListener('offline', ()=>setOnlineStatus(false));

/* ================= AUTH: LOGIN ================= */
function setLoginTab(tab){
  document.getElementById('login-tab-pass').classList.toggle('active', tab==='pass');
  document.getElementById('login-tab-phone').classList.toggle('active', tab==='phone');
  document.getElementById('login-pass-fields').classList.toggle('hidden', tab!=='pass');
  document.getElementById('login-phone-fields').classList.toggle('hidden', tab!=='phone');
}
function doLogin(){
  const u = document.getElementById('login-username').value.trim();
  const p = document.getElementById('login-password').value;
  if(!u || !p){ showToast('Введите логин и пароль'); return; }
  state.user.username = u;
  enterApp();
}

/* ================= AUTH: REGISTER ================= */
function validateUsername(){
  const v = document.getElementById('reg-username').value;
  const hint = document.getElementById('username-hint');
  const re = /^[A-Za-z0-9]{5,}$/;
  if(v.length===0){ hint.textContent='от 5 символов, только английские буквы и цифры'; hint.style.color='var(--txt-faint)'; return; }
  if(re.test(v)){ hint.textContent='Логин доступен ✓'; hint.style.color='var(--ok)'; }
  else { hint.textContent='Только латиница и цифры, минимум 5 символов'; hint.style.color='var(--danger)'; }
}
function checkPasswordStrength(){
  const v = document.getElementById('reg-password').value;
  const fill = document.getElementById('pw-fill');
  const label = document.getElementById('pw-label');
  let score = 0;
  if(v.length>=8) score++;
  if(v.length>=12) score++;
  if(/[A-Z]/.test(v)) score++;
  if(/[0-9]/.test(v)) score++;
  if(/[^A-Za-z0-9]/.test(v)) score++;
  if(v.length>16){ label.textContent='Оценка ИИ: превышен лимит (макс. 16)'; label.style.color='var(--danger)'; fill.style.width='100%'; fill.style.background='var(--danger)'; return; }
  const levels = [
    {w:'5%', c:'var(--danger)', t:'плохой'},
    {w:'25%', c:'var(--danger)', t:'слабый'},
    {w:'50%', c:'var(--warn)', t:'средний'},
    {w:'75%', c:'var(--ok)', t:'хороший'},
    {w:'90%', c:'var(--ok)', t:'отличный'},
    {w:'100%', c:'var(--accent)', t:'великолепный'},
  ];
  const lvl = levels[Math.min(score, levels.length-1)];
  fill.style.width = v.length? lvl.w : '0%';
  fill.style.background = lvl.c;
  label.textContent = v.length? ('Оценка ИИ: '+lvl.t) : 'Оценка ИИ: —';
  label.style.color = v.length? lvl.c : 'var(--txt-faint)';
}
function doRegister(){
  const u = document.getElementById('reg-username').value.trim();
  const p1 = document.getElementById('reg-password').value;
  const p2 = document.getElementById('reg-password2').value;
  const re = /^[A-Za-z0-9]{5,}$/;
  if(!re.test(u)){ showToast('Проверьте логин: от 5 латинских букв/цифр'); return; }
  if(p1.length<8 || p1.length>16){ showToast('Пароль должен быть от 8 до 16 символов'); return; }
  if(p1!==p2){ showToast('Пароли не совпадают'); return; }
  state.user.username = u;
  state.user.avatarLetter = u[0].toUpperCase();
  enterApp();
}
function enterApp(){
  document.getElementById('my-name').textContent = state.user.name;
  document.getElementById('my-handle').textContent = '@'+state.user.username;
  document.getElementById('my-avatar').textContent = state.user.avatarLetter;
  goScreen('screen-main');
  renderChats();
  renderFriends();
  renderRequests();
  renderCalls();
  setOnlineStatus(true);
}

/* ================= TOAST ================= */
let toastTimer=null;
function showToast(msg){
  let t = document.getElementById('toast');
  if(!t){
    t = document.createElement('div');
    t.id='toast'; t.className='toast';
    document.getElementById('app').appendChild(t);
  }
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(()=>t.classList.remove('show'), 2200);
}


/* ================= RENDER: CHATS ================= */
function chatIcon(chat){
  if(chat.id==='fav') return '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" stroke="none"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26"/></svg>';
  if(chat.id==='todo') return '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 11 12 14 22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>';
  if(chat.id==='rumesen') return '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 2 11 13"/><path d="M22 2 15 22l-4-9-9-4 20-7Z"/></svg>';
  return chat.name? chat.name[0].toUpperCase() : '?';
}
function renderChats(){
  const list = document.getElementById('chats-list');
  if(state.chats.length===0){
    list.innerHTML = emptyStateHtml('chats');
    return;
  }
  list.innerHTML = state.chats.map(c=>{
    const isIcon = ['fav','todo','rumesen'].includes(c.id);
    const lastMsg = c.messages.length? c.messages[c.messages.length-1] : null;
    const preview = lastMsg ? (lastMsg.from==='me' ? 'Вы: '+lastMsg.text : lastMsg.text) : c.sub;
    return `<div class="chat-item" onclick="openDialog('${c.id}')">
      <div class="avatar ${isIcon?'pinned-icon':''}">${isIcon ? chatIcon(c) : chatIcon(c)}</div>
      <div class="chat-meta">
        <div class="chat-meta-top">
          <div class="chat-name">${c.name}</div>
          <div class="chat-time">${c.time||''}</div>
        </div>
        <div class="chat-sub">
          <div class="chat-preview">${preview}</div>
          ${c.unread>0?`<div class="unread-badge">${c.unread}</div>`:''}
        </div>
      </div>
    </div>`;
  }).join('');
}
function emptyStateHtml(kind){
  const map = {
    chats:{icon:'💬', title:'Пока нет сообщений', text:'Начните разговор — найдите друга через поиск или поделитесь своим QR-кодом'},
    friends:{icon:'👥', title:'Список друзей пуст', text:'Добавьте контакт по юзернейму, номеру или отсканируйте QR-код'},
    requests:{icon:'✦', title:'Нет новых заявок', text:'Здесь появятся люди, которые хотят добавить вас в друзья'},
    calls:{icon:'☎', title:'Звонков пока не было', text:'История звонков и потраченное время появятся здесь'},
  };
  const d = map[kind];
  return `<div class="empty-state"><div class="empty-icon" style="font-size:34px;">${d.icon}</div><b>${d.title}</b><p>${d.text}</p></div>`;
}
function filterChats(q){
  q=q.toLowerCase();
  document.querySelectorAll('#chats-list .chat-item').forEach(el=>{
    el.style.display = el.textContent.toLowerCase().includes(q) ? 'flex' : 'none';
  });
}
document.addEventListener('click', e=>{
  const btn = e.target.closest && e.target.closest('.search-scope button');
  if(btn){
    document.querySelectorAll('.search-scope button').forEach(b=>b.classList.remove('active'));
    btn.classList.add('active');
  }
});

/* ================= RENDER: FRIENDS / REQUESTS ================= */
function renderFriends(){
  const list = document.getElementById('friends-list');
  if(state.friends.length===0){
    list.innerHTML = emptyStateHtml('friends');
    return;
  }
  list.innerHTML = state.friends.map(f=>`
    <div class="friend-row" onclick="openDialog('${f.id}')">
      <div class="avatar sm">${f.name[0].toUpperCase()}</div>
      <div class="chat-meta">
        <div class="chat-name">${f.name}</div>
        <div class="friend-status ${f.online?'online':''}">${f.online?'в сети':'был(а) недавно'}</div>
      </div>
    </div>`).join('');
}
function renderRequests(){
  const list = document.getElementById('requests-list');
  if(state.requests.length===0){
    list.innerHTML = `<div class="empty-state" style="padding:24px 30px;"><p style="font-size:12.5px;">Здесь появятся люди, которые хотят добавить вас в друзья</p></div>`;
    updateFriendsBadge();
    return;
  }
  list.innerHTML = state.requests.map(r=>`
    <div class="request-card">
      <div class="avatar sm">${r.name[0].toUpperCase()}</div>
      <div class="request-info">
        <div class="request-name">${r.name}</div>
        <div class="request-date">${r.date}</div>
      </div>
      <div class="request-actions">
        <button class="btn-round accept" onclick="acceptRequest('${r.id}')"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg></button>
        <button class="btn-round decline" onclick="declineRequest('${r.id}')"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg></button>
      </div>
    </div>`).join('');
  updateFriendsBadge();
}
function updateFriendsBadge(){
  const badge = document.getElementById('friends-badge');
  badge.classList.toggle('hidden', state.requests.length===0);
}
function acceptRequest(id){
  const r = state.requests.find(x=>x.id===id);
  if(!r) return;
  state.requests = state.requests.filter(x=>x.id!==id);
  state.friends.push({id:r.id, name:r.name, online:false});
  renderRequests(); renderFriends();
  showToast(r.name+' теперь у вас в друзьях');
}
function declineRequest(id){
  state.requests = state.requests.filter(x=>x.id!==id);
  renderRequests();
}
function filterFriends(q){
  q=q.toLowerCase();
  document.querySelectorAll('#friends-list .friend-row').forEach(el=>{
    el.style.display = el.textContent.toLowerCase().includes(q) ? 'flex' : 'none';
  });
}

/* ================= QR ================= */
function openQR(mode){
  document.getElementById('qr-title').textContent = mode==='show' ? 'Мой QR-код' : 'Сканировать QR-код';
  const body = document.getElementById('qr-body');
  if(mode==='show'){
    body.innerHTML = `<div style="width:220px; height:220px; background:repeating-linear-gradient(45deg,#26262b 0 10px,#1a1a1d 10px 20px); clip-path:var(--jag); display:flex; align-items:center; justify-content:center;">
      <svg width="90" height="90" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" stroke-width="1.5"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><line x1="14" y1="14" x2="14" y2="21"/><line x1="21" y1="14" x2="21" y2="21"/><line x1="14" y1="17.5" x2="21" y2="17.5"/></svg>
    </div><p style="margin-top:20px; color:var(--txt-faint); font-size:13px; text-align:center; padding:0 40px;">Покажите этот код другому пользователю Rumesen, чтобы добавиться в друзья</p>`;
  } else {
    body.innerHTML = `<div style="width:220px; height:220px; border:2px dashed var(--line); clip-path:var(--jag); display:flex; align-items:center; justify-content:center; color:var(--txt-faint);">
      <svg width="60" height="60" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M3 7V4a1 1 0 0 1 1-1h3"/><path d="M17 3h3a1 1 0 0 1 1 1v3"/><path d="M21 17v3a1 1 0 0 1-1 1h-3"/><path d="M7 21H4a1 1 0 0 1-1-1v-3"/></svg>
    </div><p style="margin-top:20px; color:var(--txt-faint); font-size:13px; text-align:center; padding:0 40px;">Наведите камеру на QR-код собеседника</p>`;
  }
  goScreen('screen-qr');
}

/* ================= CREATE GROUP / CHANNEL / CONTACT ================= */
function openCreate(kind){
  const title = document.getElementById('create-title');
  const body = document.getElementById('create-body');
  if(kind==='group'){
    title.textContent='Новая группа';
    body.innerHTML = `
      <div class="field-block">
        <label>Фото группы</label>
        <div class="avatar" style="clip-path:var(--jag); width:64px;height:64px;" onclick="showToast('Выбор фото')">+</div>
      </div>
      <div class="field-block"><label>Название группы</label><input class="field-input" id="grp-name" placeholder="Например: Команда проекта"></div>
      <div class="field-block"><label>Лимит участников</label><div style="color:var(--txt-faint); font-size:13px;">до 125 человек</div></div>
      <div class="section-label">Добавить из друзей</div>
      ${state.friends.length? state.friends.map(f=>`<div class="friend-row"><div class="avatar sm">${f.name[0]}</div><div class="chat-meta"><div class="chat-name">${f.name}</div></div><div class="radio-dot" onclick="this.classList.toggle('sel')"></div></div>`).join('') : '<div class="empty-state" style="padding:20px 30px;"><p>Сначала добавьте друзей</p></div>'}
      <div style="padding:18px;"><button class="auth-btn" onclick="createGroupConfirm()">Создать группу</button></div>
    `;
  } else if(kind==='channel'){
    title.textContent='Новый канал';
    body.innerHTML = `
      <div class="field-block">
        <label>Фото канала</label>
        <div class="avatar" style="clip-path:var(--jag); width:64px;height:64px;" onclick="showToast('Выбор фото')">+</div>
      </div>
      <div class="field-block"><label>Название канала</label><input class="field-input" id="ch-name" placeholder="Например: Новости проекта" oninput="updateChannelLink(this.value)"></div>
      <div class="field-block"><label>Ссылка на канал</label><input class="field-input" id="ch-link" value="rm.sn..me" disabled></div>
      <div class="option-row"><span>Тип канала</span></div>
      <div class="radio-row" onclick="selectChannelType('public', this)"><div class="radio-dot sel"></div><div><div style="font-size:14px; font-weight:600;">Публичный</div><small style="color:var(--txt-faint);">Любой может найти и зайти по ссылке</small></div></div>
      <div class="radio-row" onclick="selectChannelType('private', this)"><div class="radio-dot"></div><div><div style="font-size:14px; font-weight:600;">Приватный</div><small style="color:var(--txt-faint);">Только по приглашению и одобрению администратора</small></div></div>
      <div style="padding:18px;"><button class="auth-btn" onclick="createChannelConfirm()">Создать канал</button></div>
    `;
  } else if(kind==='addcontact'){
    title.textContent='Добавить контакт';
    body.innerHTML = `
      <div class="field-block"><label>По юзернейму</label><input class="field-input" id="add-username" placeholder="@username"></div>
      <div class="field-block"><label>По номеру телефона</label><input class="field-input" id="add-phone" placeholder="+7 ___ ___ ____"></div>
      <div style="padding:18px;"><button class="auth-btn" onclick="addContactConfirm()">Отправить заявку</button></div>
    `;
  }
  goScreen('screen-create');
}
function updateChannelLink(v){
  const slug = v.toLowerCase().replace(/[^a-z0-9]+/g,'').slice(0,20) || '...';
  document.getElementById('ch-link').value = 'rm.sn.'+slug+'.me';
}
function selectChannelType(type, el){
  document.querySelectorAll('#create-body .radio-row .radio-dot').forEach(d=>d.classList.remove('sel'));
  el.querySelector('.radio-dot').classList.add('sel');
}
function createGroupConfirm(){
  const name = document.getElementById('grp-name').value.trim();
  if(!name){ showToast('Введите название группы'); return; }
  state.chats.push({id:'grp_'+Date.now(), name, sub:'Группа · до 125 участников', type:'group', unread:0, time:'сейчас', messages:[]});
  renderChats();
  showToast('Группа «'+name+'» создана');
  goScreen('screen-main'); switchTab('chats');
}
function createChannelConfirm(){
  const name = document.getElementById('ch-name').value.trim();
  if(!name){ showToast('Введите название канала'); return; }
  const link = document.getElementById('ch-link').value;
  state.chats.push({id:'ch_'+Date.now(), name, sub:link, type:'channel', unread:0, time:'сейчас', messages:[]});
  renderChats();
  showToast('Канал «'+name+'» создан');
  goScreen('screen-main'); switchTab('chats');
}
function addContactConfirm(){
  const u = document.getElementById('add-username').value.trim();
  const p = document.getElementById('add-phone').value.trim();
  if(!u && !p){ showToast('Укажите юзернейм или номер'); return; }
  showToast('Заявка отправлена');
  goScreen('screen-main'); switchTab('friends');
}

/* ================= CALLS ================= */
function callIconSvg(type){
  if(type==='in') return '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polyline points="17 11 12 16 7 11"/><line x1="12" y1="4" x2="12" y2="16"/></svg>';
  if(type==='out') return '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polyline points="7 13 12 8 17 13"/><line x1="12" y1="16" x2="12" y2="4"/></svg>';
  return '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';
}
function renderCalls(){
  const list = document.getElementById('calls-list');
  document.getElementById('stat-total-calls').textContent = state.calls.length;
  const totalSec = state.calls.reduce((a,c)=>a+c.seconds,0);
  document.getElementById('stat-total-time').textContent = Math.round(totalSec/60)+'м';
  const uniq = new Set(state.calls.map(c=>c.name));
  document.getElementById('stat-contacts').textContent = uniq.size;
  if(state.calls.length===0){
    list.innerHTML = emptyStateHtml('calls');
    return;
  }
  list.innerHTML = state.calls.map(c=>`
    <div class="call-row">
      <div class="avatar sm">${c.name[0]}</div>
      <div class="call-info">
        <div class="call-name">${c.name}</div>
        <div class="call-detail"><span class="call-icon-wrap ${c.dir}" style="width:16px;height:16px;">${callIconSvg(c.dir)}</span>${c.dir==='missed'?'пропущенный':(c.video?'видеозвонок':'аудиозвонок')} · ${formatDur(c.seconds)}</div>
      </div>
      <div class="call-time">${c.time}</div>
      <button class="call-action" onclick="startCall('${c.name}', ${c.video})"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92Z"/></svg></button>
    </div>`).join('');
}
function formatDur(s){
  if(s===0) return '—';
  const m = Math.floor(s/60), sec = s%60;
  return m+'м '+sec+'с';
}

/* ---- Outgoing call (UI only) ---- */
function startCall(name, video){
  state.currentCallType = video ? 'video' : 'audio';
  document.getElementById('cs-name').textContent = name;
  document.getElementById('cs-avatar').textContent = name[0].toUpperCase();
  document.getElementById('cs-status').textContent = 'Вызов...';
  document.getElementById('cs-timer').textContent = '00:00';
  document.getElementById('cs-video-bg').classList.toggle('hidden', !video);
  document.getElementById('cs-self-pip').classList.toggle('hidden', !video);
  document.getElementById('cs-cam').style.display = video ? 'flex' : 'none';
  document.getElementById('callscreen').classList.remove('hidden');
  state.callTimer = 0;
  clearInterval(state.callTimerInterval);
  // simulate connecting -> connected
  setTimeout(()=>{
    document.getElementById('cs-status').textContent = video ? 'Видеозвонок' : 'Аудиозвонок';
    state.callTimerInterval = setInterval(()=>{
      state.callTimer++;
      const m = String(Math.floor(state.callTimer/60)).padStart(2,'0');
      const s = String(state.callTimer%60).padStart(2,'0');
      document.getElementById('cs-timer').textContent = m+':'+s;
    }, 1000);
  }, 1800);
}
function endCallScreen(){
  clearInterval(state.callTimerInterval);
  const name = document.getElementById('cs-name').textContent;
  const seconds = state.callTimer;
  state.calls.unshift({name, dir:'out', video: state.currentCallType==='video', seconds, time:'сейчас'});
  document.getElementById('callscreen').classList.add('hidden');
  renderCalls();
}
function toggleCallBtn(which){
  const map = {mute:'cs-mute', cam:'cs-cam', speaker:'cs-speaker'};
  document.getElementById(map[which]).classList.toggle('on');
}
/* ---- Incoming call simulation (for demo of UI only) ---- */
function simulateIncoming(name, video){
  document.getElementById('ic-name').textContent = name;
  document.getElementById('ic-avatar').textContent = name[0].toUpperCase();
  document.getElementById('ic-type').textContent = video? 'видеозвонок':'аудиозвонок';
  document.getElementById('incoming-call').dataset.video = video;
  document.getElementById('incoming-call').classList.remove('hidden');
}
function acceptIncoming(){
  const name = document.getElementById('ic-name').textContent;
  const video = document.getElementById('incoming-call').dataset.video === 'true';
  document.getElementById('incoming-call').classList.add('hidden');
  startCall(name, video);
}
function declineIncoming(){
  const name = document.getElementById('ic-name').textContent;
  document.getElementById('incoming-call').classList.add('hidden');
  state.calls.unshift({name, dir:'missed', video:false, seconds:0, time:'сейчас'});
  renderCalls();
}


/* ================= DIALOG SCREEN ================= */
function openDialog(chatId){
  let chat = state.chats.find(c=>c.id===chatId) || state.friends.find(f=>f.id===chatId);
  if(!chat) return;
  state.currentDialog = chatId;
  document.getElementById('dlg-name').textContent = chat.name;
  document.getElementById('dlg-avatar').textContent = chat.name[0].toUpperCase();
  let statusText = 'был(а) недавно';
  if(chat.id==='fav') statusText = 'только вы видите эти сообщения';
  else if(chat.id==='todo') statusText = 'ваш личный список задач';
  else if(chat.id==='rumesen') statusText = 'официальный канал';
  else if(chat.online) statusText = 'в сети';
  document.getElementById('dlg-status').textContent = statusText;
  renderDialogMessages();
  goScreen('screen-dialog');
}
function renderDialogMessages(){
  const chat = getCurrentChat();
  const body = document.getElementById('dlg-body');
  if(!chat || chat.messages.length===0){
    body.innerHTML = `<div class="empty-state" style="margin-top:60px;"><b>Сообщений пока нет</b><p>Напишите первое сообщение, чтобы начать переписку</p></div>`;
    return;
  }
  body.innerHTML = chat.messages.map(m=>{
    if(m.media){
      return `<div class="msg-row ${m.from==='me'?'me':''}">
        <div class="bubble media">
          <div class="media-box">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>
            <span>${m.mediaLabel||'Загрузка...'}</span>
            <div class="dl-progress" style="width:${m.progress||0}%"></div>
          </div>
          <span class="b-time">${m.time}</span>
        </div>
      </div>`;
    }
    return `<div class="msg-row ${m.from==='me'?'me':''}"><div class="bubble">${escapeHtml(m.text)}<span class="b-time">${m.time}</span></div></div>`;
  }).join('');
  body.scrollTop = body.scrollHeight;
}
function getCurrentChat(){
  return state.chats.find(c=>c.id===state.currentDialog) || state.friends.find(f=>f.id===state.currentDialog);
}
function escapeHtml(s){
  const d=document.createElement('div'); d.textContent=s; return d.innerHTML;
}
function nowTime(){
  const d = new Date();
  return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');
}
function onDlgInput(v){
  const micIcon = document.getElementById('send-icon-mic');
  const rIcon = document.getElementById('send-icon-r');
  const btn = document.getElementById('dlg-send-btn');
  const hasText = v.trim().length>0;
  micIcon.classList.toggle('hidden', hasText);
  rIcon.classList.toggle('hidden', !hasText);
  btn.classList.toggle('active', hasText);
}
function onSendBtn(){
  const input = document.getElementById('dlg-input');
  if(input.value.trim().length>0){ sendDlgMessage(); }
  else { showToast('Удерживайте для записи голосового сообщения'); }
}
function sendDlgMessage(){
  const input = document.getElementById('dlg-input');
  const text = input.value.trim();
  if(!text) return;
  const chat = getCurrentChat();
  if(!chat) return;
  chat.messages.push({from:'me', text, time:nowTime()});
  chat.time = 'сейчас';
  input.value='';
  onDlgInput('');
  renderDialogMessages();
  renderChats();
}
function attachMedia(){
  const chat = getCurrentChat();
  if(!chat) return;
  const id = Date.now();
  chat.messages.push({from:'me', media:true, mediaLabel:'видео · 0%', progress:0, time:nowTime(), _id:id});
  renderDialogMessages();
  // simulate slow media loading as requested in spec ("медленная загрузка медиа")
  let p = 0;
  const iv = setInterval(()=>{
    p += Math.random()*18;
    if(p>=100){ p=100; clearInterval(iv); }
    const msg = chat.messages.find(m=>m._id===id);
    if(msg){ msg.progress = p; msg.mediaLabel = (p<100? 'видео · '+Math.floor(p)+'%' : 'видео · готово'); renderDialogMessages(); }
  }, 450);
}
function toggleDlgMenu(){
  document.getElementById('dlg-menu').classList.toggle('hidden');
}
function closeDlgMenuIfOpen(){
  const m = document.getElementById('dlg-menu');
  if(m) m.classList.add('hidden');
}
function dlgAction(action){
  const chat = getCurrentChat();
  toggleDlgMenu();
  if(action==='clear'){
    if(chat){ chat.messages=[]; renderDialogMessages(); renderChats(); showToast('История очищена'); }
  } else if(action==='wallpaper'){
    showToast('Выберите изображение из галереи');
  } else if(action==='block'){
    const btn = document.getElementById('dlg-block-btn');
    const blocked = btn.textContent.includes('Разблокировать');
    btn.textContent = blocked ? 'Заблокировать' : 'Разблокировать';
    showToast(blocked ? 'Пользователь разблокирован' : 'Пользователь заблокирован');
  } else if(action==='delete'){
    if(chat){
      state.chats = state.chats.filter(c=>c.id!==chat.id);
      renderChats();
      goScreen('screen-main');
      showToast('Чат удалён');
    }
  }
}
function searchInDialog(){ showToast('Поиск по сообщениям этого чата'); }
function openDialogInfo(){
  const chat = getCurrentChat();
  if(!chat) return;
  document.getElementById('di-avatar').textContent = chat.name[0].toUpperCase();
  document.getElementById('di-name').textContent = chat.name;
  document.getElementById('di-handle').textContent = chat.sub || '';
  goScreen('screen-dialog-info');
}


/* ================= SETTINGS DETAIL ROUTER ================= */
function openSettingsDetail(section){
  const titles = {
    privacy:'Конфиденциальность', customization:'Кастомизация интерфейса',
    account:'Свой аккаунт', sounds:'Звуки и эффекты', storage:'Устройство и память', language:'Язык'
  };
  document.getElementById('detail-title').textContent = titles[section];
  const renderers = {
    privacy: renderPrivacySettings, customization: renderCustomizationSettings,
    account: renderAccountSettings, sounds: renderSoundsSettings,
    storage: renderStorageSettings, language: renderLanguageSettings
  };
  document.getElementById('detail-body').innerHTML = renderers[section]();
  goScreen('screen-detail');
}

/* ---------- 1. PRIVACY ---------- */
function renderPrivacySettings(){
  return `
    <div class="section-label">Безопасность</div>
    <div class="toggle-row"><span>Пароль при входе в приложение</span><div class="switch" onclick="toggleSwitch(this)"></div></div>
    <div class="toggle-row"><span>Пароль при входе в аккаунт</span><div class="switch on" onclick="toggleSwitch(this)"></div></div>
    <div class="option-row" onclick="showToast('Откройте почту для подтверждения')"><span>Дополнительная почта</span><span class="val">не указана</span></div>
    <div class="option-row" onclick="showToast('Потребуется подтверждение текущего пароля')"><span>Изменить пароль</span><svg class="chev" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 18 15 12 9 6"/></svg></div>

    <div class="section-label">Видимость</div>
    <div class="option-row" onclick="cyclePrivacyOption(this,['Все','Друзья','Никто'])"><span>Время последнего захода</span><span class="val">Друзья</span></div>
    <div class="option-row" onclick="cyclePrivacyOption(this,['Все','Друзья','Никто'])"><span>Кто видит номер телефона</span><span class="val">Никто</span></div>
    <div class="option-row" onclick="cyclePrivacyOption(this,['Все','Друзья','Никто'])"><span>Кто видит аватар и описание</span><span class="val">Все</span></div>
    <div class="option-row" onclick="cyclePrivacyOption(this,['Все','Друзья','Никто'])"><span>Кто может писать первым</span><span class="val">После добавления в друзья</span></div>
    <div class="option-row" onclick="cyclePrivacyOption(this,['Все','Друзья','Никто'])"><span>Кто может звонить</span><span class="val">Друзья</span></div>

    <div class="section-label">Автоудаление аккаунта</div>
    <div class="field-block">
      <label>Удалить аккаунт, если не заходить</label>
      <div class="slider-track" id="autodelete-slider" onclick="setAutodelete(event,this)">
        <div class="slider-fill" style="width:20%"></div>
        <div class="slider-thumb" style="left:20%"></div>
      </div>
      <div style="display:flex; justify-content:space-between; font-size:11px; color:var(--txt-faint); margin-top:-6px;"><span>1 мес.</span><span id="autodelete-val" style="color:var(--accent); font-family:var(--font-mono);">5 мес.</span><span>24 мес.</span></div>
    </div>
  `;
}
function toggleSwitch(el){ el.classList.toggle('on'); }
function cyclePrivacyOption(el, options){
  const valEl = el.querySelector('.val');
  let idx = options.indexOf(valEl.textContent);
  idx = (idx+1) % options.length;
  valEl.textContent = options[idx];
}
function setAutodelete(e, track){
  const rect = track.getBoundingClientRect();
  let pct = Math.min(100, Math.max(0, ((e.clientX-rect.left)/rect.width)*100));
  const months = Math.round(1 + (pct/100)*(24-1));
  track.querySelector('.slider-fill').style.width = pct+'%';
  track.querySelector('.slider-thumb').style.left = pct+'%';
  document.getElementById('autodelete-val').textContent = months+' мес.';
}

/* ---------- 2. CUSTOMIZATION ---------- */
function renderCustomizationSettings(){
  return `
    <div class="section-label">Шрифт</div>
    <div class="chip-row" id="font-chip-row">
      ${['Rubik (по умолчанию)','Inter','Manrope','PT Serif','JetBrains Mono'].map((f,i)=>`<button class="chip ${i===0?'sel':''}" onclick="selectChip(this,'font-chip-row')">${f}</button>`).join('')}
    </div>
    <div class="field-block">
      <label>Размер шрифта</label>
      <div class="slider-track" onclick="setFontSize(event,this)">
        <div class="slider-fill" style="width:40%"></div>
        <div class="slider-thumb" style="left:40%"></div>
      </div>
      <div class="font-sample" id="font-preview" style="padding:6px 0 0; font-size:15px;">Пример текста сообщения</div>
    </div>

    <div class="section-label">Цвет кнопок и линий</div>
    <div class="color-grid">
      <div class="color-dot sel" style="background:#4fd1ff" onclick="selectColor(this,'#4fd1ff')"></div>
      <div class="color-dot" style="background:#ffffff" onclick="selectColor(this,'#ffffff')"></div>
      <div class="color-dot" style="background:#5be38a" onclick="selectColor(this,'#5be38a')"></div>
      <div class="color-dot" style="background:#ff4fa3" onclick="selectColor(this,'#ff4fa3')"></div>
      <div class="color-dot" style="background:#ffb84f" onclick="selectColor(this,'#ffb84f')"></div>
      <div class="color-dot" style="background:conic-gradient(red,yellow,lime,cyan,blue,magenta,red)" onclick="selectRgbMode(this)"></div>
    </div>
    <div class="toggle-row" style="border-top:1px solid var(--line-soft);"><span>Циклический RGB-режим</span><small>Аватары и акценты будут переливаться</small><div class="switch" id="rgb-switch" onclick="toggleRgbMode(this)"></div></div>

    <div class="section-label">Обои чатов</div>
    <div class="option-row" onclick="showToast('Выберите изображение из галереи')"><span>Установить свои обои</span><svg class="chev" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 18 15 12 9 6"/></svg></div>
    <div class="option-row" onclick="showToast('Обои сброшены')"><span>Сбросить на стандартные</span><svg class="chev" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 18 15 12 9 6"/></svg></div>

    <div class="section-label">Анимации интерфейса</div>
    <div class="radio-row" onclick="selectAnim('snap', this)"><div class="radio-dot" id="anim-snap"></div><div><div style="font-size:14px; font-weight:600;">Рывок</div><small style="color:var(--txt-faint);">Резкое появление, как выскользнувшее мыло</small></div></div>
    <div class="radio-row" onclick="selectAnim('cloud', this)"><div class="radio-dot" id="anim-cloud"></div><div><div style="font-size:14px; font-weight:600;">Облако</div><small style="color:var(--txt-faint);">Спокойное появление без резких движений</small></div></div>
    <div class="radio-row" onclick="selectAnim('float', this)"><div class="radio-dot" id="anim-float"></div><div><div style="font-size:14px; font-weight:600;">Парящие</div><small style="color:var(--txt-faint);">Сообщения слегка покачиваются на экране</small></div></div>
    <div class="radio-row" onclick="selectAnim('default', this)"><div class="radio-dot sel" id="anim-default"></div><div><div style="font-size:14px; font-weight:600;">По умолчанию</div><small style="color:var(--txt-faint);">Простые и быстрые переходы</small></div></div>

    <div class="section-label">Дополнительно</div>
    <div class="toggle-row"><span>Компактный режим списков</span><div class="switch" onclick="toggleSwitch(this)"></div></div>
    <div class="toggle-row"><span>Скрывать превью в уведомлениях</span><div class="switch" onclick="toggleSwitch(this)"></div></div>
    <div class="toggle-row"><span>Тёмные иконки в строке статуса</span><div class="switch" onclick="toggleSwitch(this)"></div></div>
  `;
}
function selectChip(el, rowId){
  document.querySelectorAll('#'+rowId+' .chip').forEach(c=>c.classList.remove('sel'));
  el.classList.add('sel');
}
function setFontSize(e, track){
  const rect = track.getBoundingClientRect();
  let pct = Math.min(100, Math.max(0, ((e.clientX-rect.left)/rect.width)*100));
  track.querySelector('.slider-fill').style.width = pct+'%';
  track.querySelector('.slider-thumb').style.left = pct+'%';
  const size = 12 + (pct/100)*10;
  document.getElementById('font-preview').style.fontSize = size+'px';
}
function selectColor(el, color){
  document.querySelectorAll('.color-grid .color-dot').forEach(d=>d.classList.remove('sel'));
  el.classList.add('sel');
  document.documentElement.style.setProperty('--accent', color);
  document.body.classList.remove('rgb-active');
  const sw = document.getElementById('rgb-switch'); if(sw) sw.classList.remove('on');
}
function selectRgbMode(el){
  document.querySelectorAll('.color-grid .color-dot').forEach(d=>d.classList.remove('sel'));
  el.classList.add('sel');
  document.body.classList.add('rgb-active');
  const sw = document.getElementById('rgb-switch'); if(sw) sw.classList.add('on');
}
function toggleRgbMode(el){
  el.classList.toggle('on');
  document.body.classList.toggle('rgb-active', el.classList.contains('on'));
}
function selectAnim(type, el){
  document.querySelectorAll('.radio-row .radio-dot').forEach(d=>{ if(d.id && d.id.startsWith('anim-')) d.classList.remove('sel'); });
  el.querySelector('.radio-dot').classList.add('sel');
  document.getElementById('app').setAttribute('data-anim', type);
  showToast('Анимация изменена');
}

/* ---------- 3. ACCOUNT ---------- */
function renderAccountSettings(){
  return `
    <div class="section-label">Данные аккаунта</div>
    <div class="option-row"><span>Юзернейм</span><span class="val">@${state.user.username}</span></div>
    <div class="option-row"><span>Дата регистрации</span><span class="val">17.06.2026</span></div>
    <div class="option-row"><span>ID аккаунта</span><span class="val">RM-${Math.floor(100000+Math.random()*900000)}</span></div>
    <div class="option-row"><span>Привязанные устройства</span><span class="val">1</span></div>
    <div class="option-row"><span>Тариф хранения</span><span class="val">${state.settings.saveMediaGb} ГБ локально</span></div>
    <div class="section-label">Действия</div>
    <div class="option-row" onclick="showToast('Архив будет подготовлен и отправлен в избранное')"><span>Скачать копию своих данных</span><svg class="chev" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 18 15 12 9 6"/></svg></div>
    <div class="option-row danger-row" onclick="confirmDeactivate()"><span>Деактивировать аккаунт</span><svg class="chev" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 18 15 12 9 6"/></svg></div>
    <div class="option-row danger-row" onclick="confirmDeleteAccount()"><span>Удалить аккаунт навсегда</span><svg class="chev" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 18 15 12 9 6"/></svg></div>
  `;
}
function confirmDeactivate(){ showToast('Аккаунт будет деактивирован после подтверждения по почте'); }
function confirmDeleteAccount(){ showToast('Требуется подтверждение пароля для удаления'); }

/* ---------- 4. SOUNDS ---------- */
function renderSoundsSettings(){
  return `
    <div class="section-label">Рингтоны</div>
    <div class="chip-row" id="ringtone-row">
      ${['Стандартный','Импульс','Волна','Минимал','Тишина'].map((r,i)=>`<button class="chip ${i===0?'sel':''}" onclick="selectChip(this,'ringtone-row')">${r}</button>`).join('')}
    </div>
    <div class="section-label">Звуки эффектов интерфейса</div>
    <div class="toggle-row"><span>Звук нажатия на меню</span><div class="switch on" onclick="toggleSwitch(this)"></div></div>
    <div class="toggle-row"><span>Звук открытия настроек</span><div class="switch on" onclick="toggleSwitch(this)"></div></div>
    <div class="toggle-row"><span>Звук отправки сообщения</span><div class="switch on" onclick="toggleSwitch(this)"></div></div>
    <div class="toggle-row"><span>Звук получения сообщения</span><div class="switch on" onclick="toggleSwitch(this)"></div></div>
    <div class="section-label">Звуки чатов</div>
    <div style="padding:4px 18px 10px; font-size:12px; color:var(--txt-faint);">По умолчанию звуки приходят со всех чатов. Заглушить уведомления:</div>
    <div class="chip-row" id="mute-row">
      ${['1 час','4 часа','8 часов','Навсегда','Не глушить'].map((m,i)=>`<button class="chip ${i===4?'sel':''}" onclick="selectMute(this,'${m}')">${m}</button>`).join('')}
    </div>
  `;
}
function selectMute(el, label){
  document.querySelectorAll('#mute-row .chip').forEach(c=>c.classList.remove('sel'));
  el.classList.add('sel');
  showToast(label==='Не глушить' ? 'Уведомления включены' : 'Уведомления отключены: '+label);
}

/* ---------- 5. STORAGE ---------- */
function renderStorageSettings(){
  const pct = Math.round(((state.settings.saveMediaGb-5)/(30-5))*100);
  return `
    <div class="section-label">Локальное хранилище</div>
    <div class="field-block">
      <label>Лимит загрузки медиа</label>
      <div class="slider-track" onclick="setStorageLimit(event,this)">
        <div class="slider-fill" style="width:${pct}%"></div>
        <div class="slider-thumb" style="left:${pct}%"></div>
      </div>
      <div style="display:flex; justify-content:space-between; font-size:11px; color:var(--txt-faint); margin-top:-6px;"><span>5 ГБ</span><span id="storage-val" style="color:var(--accent); font-family:var(--font-mono);">${state.settings.saveMediaGb} ГБ</span><span>30 ГБ</span></div>
    </div>
    <div class="option-row" onclick="clearCache()"><span>Очистить кэш</span><span class="val">142 МБ</span></div>

    <div class="section-label">Экономия</div>
    <div class="toggle-row"><span>Экономия заряда</span><small>Медиа в низком качестве, анимации отключены</small><div class="switch" onclick="toggleSwitch(this)"></div></div>
    <div class="toggle-row"><span>Экономия трафика</span><small>Медиа в низком качестве при мобильной сети</small><div class="switch" onclick="toggleSwitch(this)"></div></div>

    <div class="section-label">Активные сессии</div>
    <div class="option-row"><span>Этот телефон</span><span class="val" style="color:var(--ok);">сейчас активна</span></div>
    <div class="option-row" onclick="showToast('Сессия завершена')"><span>Планшет · Москва</span><span class="val">3 дня назад</span></div>
    <div class="option-row" onclick="showToast('Сессия завершена')"><span>Браузер · Санкт-Петербург</span><span class="val">неделю назад</span></div>
    <div class="option-row danger-row" onclick="banSession()"><span>Забанить устройство</span><svg class="chev" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 18 15 12 9 6"/></svg></div>
    <div class="option-row danger-row" onclick="terminateSession()"><span>Рассеять — выйти везде и удалить загруженные медиа</span><svg class="chev" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 18 15 12 9 6"/></svg></div>
  `;
}
function setStorageLimit(e, track){
  const rect = track.getBoundingClientRect();
  let pct = Math.min(100, Math.max(0, ((e.clientX-rect.left)/rect.width)*100));
  const gb = Math.round(5 + (pct/100)*(30-5));
  state.settings.saveMediaGb = gb;
  track.querySelector('.slider-fill').style.width = pct+'%';
  track.querySelector('.slider-thumb').style.left = pct+'%';
  document.getElementById('storage-val').textContent = gb+' ГБ';
}
function clearCache(){ showToast('Кэш очищен'); openSettingsDetail('storage'); }
function banSession(){ showToast('Устройство забанено — повторный вход с него невозможен'); }
function terminateSession(){ showToast('Вы вышли со всех устройств, медиа удалены'); }

/* ---------- 6. LANGUAGE ---------- */
function renderLanguageSettings(){
  return `
    <div class="section-label">Язык интерфейса</div>
    <div class="radio-row" onclick="selectLang('ru', this)"><div class="radio-dot sel" id="lang-ru"></div><div style="font-size:14px; font-weight:600;">Русский</div></div>
    <div class="radio-row" onclick="selectLang('en', this)"><div class="radio-dot" id="lang-en"></div><div style="font-size:14px; font-weight:600;">English</div></div>
  `;
}
function selectLang(code, el){
  document.querySelectorAll('#lang-ru,#lang-en').forEach(d=>d.classList.remove('sel'));
  el.querySelector('.radio-dot').classList.add('sel');
  document.getElementById('lang-current-label').textContent = code==='ru' ? 'Русский' : 'English';
  showToast(code==='ru' ? 'Язык: Русский' : 'Language: English');
}

/* ================= PROFILE EDIT ================= */
function openProfileEdit(){
  document.getElementById('pe-username').value = state.user.username;
  document.getElementById('pe-bio').value = state.user.bio;
  updateBioCount(state.user.bio);
  renderUsernameChangeHint();
  goScreen('screen-profile-edit');
}
function renderUsernameChangeHint(){
  const hintEl = document.querySelector('#screen-profile-edit .field-block label small');
  if(!hintEl) return;
  const left = Math.max(0, (state.user.usernameChangesLeft===undefined ? 2 : state.user.usernameChangesLeft));
  hintEl.textContent = left>0
    ? '(осталось смен на этой неделе: '+left+')'
    : '(лимит смен на этой неделе исчерпан, попробуйте позже)';
}
function updateBioCount(v){
  document.getElementById('pe-bio-count').textContent = (190-v.length)+' символов осталось';
}
function pullAvatar(){
  const wrap = document.getElementById('pe-avatar-wrap');
  const av = document.getElementById('pe-avatar');
  const big = !av.style.width || av.style.width==='110px';
  if(big){
    av.style.width='220px'; av.style.height='220px'; av.style.fontSize='76px';
    wrap.style.padding='30px 0 40px';
  } else {
    av.style.width='110px'; av.style.height='110px'; av.style.fontSize='38px';
    wrap.style.padding='6px 0 22px';
  }
}
function saveProfile(){
  const username = document.getElementById('pe-username').value.trim();
  const bio = document.getElementById('pe-bio').value;
  const usernameChanged = username && username !== state.user.username;
  if(usernameChanged){
    const left = state.user.usernameChangesLeft===undefined ? 2 : state.user.usernameChangesLeft;
    if(left<=0){
      showToast('Лимит смен юзернейма на этой неделе исчерпан');
      return;
    }
    state.user.username = username;
    state.user.usernameChangesLeft = left-1;
    document.getElementById('my-handle').textContent='@'+username;
  }
  state.user.bio = bio;
  document.getElementById('my-bio').textContent = bio;
  showToast('Профиль обновлён');
  goScreen('screen-main');
}

/* ================= INIT ================= */
window.addEventListener('DOMContentLoaded', ()=>{
  document.getElementById('app').setAttribute('data-anim','default');
  checkPasswordStrength();
  loadBotSettings();
});

/* ================= AI BOT (OpenRouter) ================= */
const botState = {
  apiKey: '',
  model: 'openrouter/auto',
  history: [], // {role:'user'|'assistant', content:string}
};

function loadBotSettings(){
  try{
    const saved = JSON.parse(window.localStorage ? (localStorage.getItem('rumesen_bot_settings')||'{}') : '{}');
    if(saved.apiKey) botState.apiKey = saved.apiKey;
    if(saved.model) botState.model = saved.model;
  }catch(e){}
}
function persistBotSettings(){
  try{
    localStorage.setItem('rumesen_bot_settings', JSON.stringify({apiKey:botState.apiKey, model:botState.model}));
  }catch(e){}
}

function openAiBot(){
  document.getElementById('bot-api-key') && (document.getElementById('bot-api-key').value = botState.apiKey);
  renderBotKeyWarning();
  renderBotMessages();
  goScreen('screen-aibot');
}
function openAiBotSettings(){
  document.getElementById('bot-api-key').value = botState.apiKey;
  document.getElementById('bot-model-select').value = botState.model;
  goScreen('screen-aibot-settings');
}
function saveBotSettings(){
  const key = document.getElementById('bot-api-key').value.trim();
  const model = document.getElementById('bot-model-select').value;
  botState.apiKey = key;
  botState.model = model;
  persistBotSettings();
  showToast('Настройки ИИ-чата сохранены');
  renderBotKeyWarning();
  goScreen('screen-aibot');
}
function clearBotHistory(){
  botState.history = [];
  renderBotMessages();
  showToast('История переписки с ботом очищена');
}
function renderBotKeyWarning(){
  const el = document.getElementById('bot-key-warning');
  if(!el) return;
  if(!botState.apiKey){
    el.innerHTML = `<div class="api-key-warning"><b>Нужен API-ключ</b>Чтобы бот отвечал, добавьте ключ OpenRouter в настройках (значок шестерёнки сверху).</div>`;
  } else {
    el.innerHTML = '';
  }
}
function renderBotMessages(){
  const body = document.getElementById('bot-body');
  if(!body) return;
  if(botState.history.length===0){
    body.innerHTML = `<div class="empty-state" style="margin-top:30px;">
      <div class="bot-empty-icon"><svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#0a0a0c" stroke-width="2"><rect x="3" y="11" width="18" height="10" rx="2"/><circle cx="12" cy="5" r="2"/><line x1="12" y1="7" x2="12" y2="11"/></svg></div>
      <b>ИИ-ассистент Rumesen</b>
      <p>Задайте любой вопрос — ответ придёт через выбранную модель OpenRouter</p>
    </div>`;
    return;
  }
  body.innerHTML = botState.history.map(m=>{
    if(m.role==='typing'){
      return `<div class="bot-msg-row"><div class="bot-typing"><span></span><span></span><span></span></div></div>`;
    }
    return `<div class="bot-msg-row ${m.role==='user'?'me':''}"><div class="bot-bubble">${escapeHtml(m.content)}</div></div>`;
  }).join('');
  body.scrollTop = body.scrollHeight;
}
async function sendBotMessage(){
  const input = document.getElementById('bot-input');
  const text = input.value.trim();
  if(!text) return;
  if(!botState.apiKey){
    showToast('Добавьте API-ключ OpenRouter в настройках бота');
    openAiBotSettings();
    return;
  }
  botState.history.push({role:'user', content:text});
  input.value='';
  renderBotMessages();
  botState.history.push({role:'typing'});
  renderBotMessages();

  try{
    const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method:'POST',
      headers:{
        'Content-Type':'application/json',
        'Authorization':'Bearer '+botState.apiKey,
      },
      body: JSON.stringify({
        model: botState.model,
        messages: botState.history.filter(m=>m.role!=='typing').map(m=>({role:m.role, content:m.content})),
      }),
    });
    botState.history = botState.history.filter(m=>m.role!=='typing');
    if(!res.ok){
      const errText = await res.text().catch(()=> '');
      botState.history.push({role:'assistant', content:'Ошибка запроса к OpenRouter ('+res.status+'). Проверьте ключ и баланс. '+errText.slice(0,150)});
      renderBotMessages();
      return;
    }
    const data = await res.json();
    const reply = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content
      ? data.choices[0].message.content
      : 'Не удалось получить ответ от модели.';
    botState.history.push({role:'assistant', content:reply});
    renderBotMessages();
  }catch(err){
    botState.history = botState.history.filter(m=>m.role!=='typing');
    botState.history.push({role:'assistant', content:'Не удалось связаться с OpenRouter. Проверьте интернет-соединение.'});
    renderBotMessages();
  }
}
