// ── Init Supabase ────────────────────────────────────────────────────────────
const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON);

let problems = [];
let authMode = 'login';

const TOPICS = ['Array','String','Linked List','Tree','Graph','DP','Sorting','Binary Search','Stack/Queue','Recursion','Hashing','Greedy'];

// ── Auth ─────────────────────────────────────────────────────────────────────
function switchTab(mode) {
  authMode = mode;
  document.querySelectorAll('.tab').forEach((t,i) => t.classList.toggle('active', (i===0&&mode==='login')||(i===1&&mode==='signup')));
  document.getElementById('auth-btn').textContent = mode==='login' ? 'Login' : 'Create account';
  document.getElementById('auth-note').textContent = mode==='login'
    ? 'Data saved to Supabase — accessible from any device.'
    : 'A confirmation email will be sent to verify your address.';
  showMsg('','');
}

function showMsg(err, ok) {
  const e = document.getElementById('auth-err');
  const o = document.getElementById('auth-ok');
  e.textContent = err||''; e.style.display = err ? 'block' : 'none';
  o.textContent = ok||'';  o.style.display = ok  ? 'block' : 'none';
}

async function handleAuth() {
  const email = document.getElementById('auth-email').value.trim();
  const pass  = document.getElementById('auth-pass').value;
  if (!email || !pass) { showMsg('Please fill in all fields.'); return; }

  const btn = document.getElementById('auth-btn');
  btn.disabled = true;
  btn.innerHTML = '<span class="spinner"></span>' + (authMode==='login' ? 'Logging in…' : 'Creating account…');
  showMsg('','');

  let result;
  if (authMode === 'signup') {
    result = await sb.auth.signUp({ email, password: pass });
    if (!result.error) {
      showMsg('', 'Account created! Check your email to confirm, then log in.');
      switchTab('login');
      btn.disabled = false; btn.textContent = 'Login';
      return;
    }
  } else {
    result = await sb.auth.signInWithPassword({ email, password: pass });
  }

  if (result.error) {
    showMsg(result.error.message);
    btn.disabled = false;
    btn.textContent = authMode === 'login' ? 'Login' : 'Create account';
    return;
  }

  enterApp(result.data.user);
}

async function logout() {
  await sb.auth.signOut();
  problems = [];
  document.getElementById('app-screen').style.display = 'none';
  document.getElementById('auth-screen').style.display = 'flex';
  document.getElementById('auth-email').value = '';
  document.getElementById('auth-pass').value = '';
  document.getElementById('auth-btn').textContent = 'Login';
  showMsg('','');
}

async function enterApp(user) {
  document.getElementById('auth-screen').style.display = 'none';
  document.getElementById('app-screen').style.display = 'block';
  document.getElementById('user-chip').textContent = '👤 ' + user.email.split('@')[0];
  await loadProblems();
}

// ── Check for existing session on load ───────────────────────────────────────
(async () => {
  const { data } = await sb.auth.getSession();
  if (data.session) enterApp(data.session.user);
})();

// ── Data ─────────────────────────────────────────────────────────────────────
async function loadProblems() {
  document.getElementById('topic-bars').innerHTML = '<div class="loading-state"><span class="spinner"></span>Loading…</div>';
  document.getElementById('tbody').innerHTML = '<tr><td colspan="9" class="loading-state"><span class="spinner"></span>Loading your problems…</td></tr>';

  const { data, error } = await sb
    .from('problems')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) { alert('Error loading data: ' + error.message); return; }
  problems = data || [];
  refresh();
}

async function addProblem() {
  const name = document.getElementById('inp-name').value.trim();
  if (!name) { alert('Please enter a problem name.'); return; }

  const btn = document.getElementById('save-btn');
  btn.disabled = true; btn.textContent = 'Saving…';

  const { data: { user } } = await sb.auth.getUser();

  const { data, error } = await sb.from('problems').insert([{
    user_id:    user.id,
    name,
    topic:      document.getElementById('inp-topic').value,
    difficulty: document.getElementById('inp-diff').value,
    status:     document.getElementById('inp-status').value,
    platform:   document.getElementById('inp-platform').value,
    time_mins:  parseInt(document.getElementById('inp-time').value) || null,
  }]).select().single();

  btn.disabled = false; btn.textContent = 'Save';

  if (error) { alert('Error saving: ' + error.message); return; }

  problems.unshift(data);
  document.getElementById('inp-name').value = '';
  document.getElementById('inp-time').value = '';
  toggleAddForm();
  refresh();
}

async function deleteProblem(id) {
  if (!confirm('Remove this problem?')) return;
  const { error } = await sb.from('problems').delete().eq('id', id);
  if (error) { alert('Error deleting: ' + error.message); return; }
  problems = problems.filter(p => p.id !== id);
  refresh();
}

// ── Render ───────────────────────────────────────────────────────────────────
function renderStats() {
  const solved = problems.filter(p=>p.status==='solved').length;
  const rev    = problems.filter(p=>p.status==='revision').length;
  const pct    = problems.length ? Math.round(solved/problems.length*100) : 0;
  document.getElementById('stats-row').innerHTML = [
    ['Total', problems.length, ''],
    ['Solved', solved, 'color:#0F6E56'],
    ['Revision', rev, 'color:#534AB7'],
    ['Easy',   problems.filter(p=>p.difficulty==='easy').length,   'color:#3B6D11'],
    ['Medium', problems.filter(p=>p.difficulty==='medium').length, 'color:#854F0B'],
    ['Hard',   problems.filter(p=>p.difficulty==='hard').length,   'color:#A32D2D'],
    ['Done %', pct+'%', 'color:#1D9E75'],
  ].map(([l,v,s]) => `<div class="stat-box"><div class="stat-num" style="${s}">${v}</div><div class="stat-lbl">${l}</div></div>`).join('');
}

function renderTopicBars() {
  const counts = {}; TOPICS.forEach(t=>counts[t]=0);
  problems.forEach(p=>{if(counts[p.topic]!==undefined)counts[p.topic]++;});
  const active = TOPICS.filter(t=>counts[t]>0).sort((a,b)=>counts[b]-counts[a]);
  const max = Math.max(...active.map(t=>counts[t]),1);
  const el = document.getElementById('topic-bars');
  if (!active.length) { el.innerHTML='<div style="font-size:13px;color:#9e9d97">No problems yet.</div>'; return; }
  el.innerHTML = active.map(t=>`
    <div class="topic-row">
      <div class="topic-meta"><span>${t}</span><span>${counts[t]}</span></div>
      <div class="pbar"><div class="pbar-fill" style="width:${Math.round(counts[t]/max*100)}%"></div></div>
    </div>`).join('');
}

function renderTopicFilter() {
  const sel = document.getElementById('ft'), v = sel.value;
  sel.innerHTML = '<option value="">All topics</option>';
  [...new Set(problems.map(p=>p.topic))].sort()
    .forEach(t => sel.innerHTML += `<option value="${t}"${v===t?' selected':''}>${t}</option>`);
}

function renderTable() {
  const q  = document.getElementById('search').value.toLowerCase();
  const fd = document.getElementById('fd').value;
  const fs = document.getElementById('fs').value;
  const ft = document.getElementById('ft').value;
  const list = problems.filter(p => {
    if (fd && p.difficulty !== fd) return false;
    if (fs && p.status !== fs) return false;
    if (ft && p.topic !== ft) return false;
    if (q && !p.name.toLowerCase().includes(q) && !p.topic.toLowerCase().includes(q)) return false;
    return true;
  });
  const tbody = document.getElementById('tbody');
  const empty = document.getElementById('empty-msg');
  if (!list.length) { tbody.innerHTML=''; empty.style.display='block'; return; }
  empty.style.display='none';
  const sl = {solved:'Solved',unsolved:'Unsolved',revision:'Needs revision'};
  tbody.innerHTML = list.map((p,i)=>`
    <tr>
      <td style="color:#9e9d97;font-family:var(--mono);font-size:11px">${i+1}</td>
      <td style="font-weight:500">${p.name}</td>
      <td><span class="topic-pill">${p.topic}</span></td>
      <td><span class="tag ${p.difficulty}">${p.difficulty[0].toUpperCase()+p.difficulty.slice(1)}</span></td>
      <td><span class="tag ${p.status}">${sl[p.status]}</span></td>
      <td style="color:#6b6a64;font-size:12px">${p.platform}</td>
      <td style="color:#6b6a64;font-family:var(--mono);font-size:12px">${p.time_mins ? p.time_mins+'m' : '—'}</td>
      <td style="color:#9e9d97;font-size:11px">${p.created_at ? p.created_at.slice(0,10) : ''}</td>
      <td><button class="btn sm" onclick="deleteProblem('${p.id}')" style="color:#9e9d97">✕</button></td>
    </tr>`).join('');
}

function exportCSV() {
  const rows = [['#','Problem','Topic','Difficulty','Status','Platform','Time (min)','Date']];
  problems.forEach((p,i) => rows.push([i+1,p.name,p.topic,p.difficulty,p.status,p.platform,p.time_mins||'',p.created_at?.slice(0,10)||'']));
  const csv = rows.map(r=>r.map(c=>'"'+String(c).replace(/"/g,'""')+'"').join(',')).join('\n');
  const a = document.createElement('a');
  a.href = 'data:text/csv;charset=utf-8,' + encodeURIComponent(csv);
  a.download = 'dsa_tracker.csv';
  a.click();
}

function toggleAddForm() {
  const el = document.getElementById('add-toggle');
  el.style.display = el.style.display==='none'||!el.style.display ? 'block' : 'none';
}

function refresh() { renderStats(); renderTopicBars(); renderTopicFilter(); renderTable(); }

document.addEventListener('keydown', e => {
  if (e.key==='Enter' && document.getElementById('auth-screen').style.display!=='none') handleAuth();
});