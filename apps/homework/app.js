/* Homework Canvas — teacher posts homework, student submits a photo.
 * Frontend-only demo: data lives in localStorage (zero cost, no backend).
 * Swap the load()/save() functions for Supabase calls when you go live.
 */

const STORE_KEY = 'apHomework.assignments';
let assignments = load(); // [{id,title,subject,cls,due,desc,submission:{photo,at}}]

/* ---------- i18n (English / Telugu) ---------- */
const I18N = {
  en: {
    teacher: 'Teacher', student: 'Student', newAssignment: 'New homework',
    title: 'Title', subject: 'Subject', className: 'Class', due: 'Due date',
    instructions: 'Instructions', post: 'Post homework', posted: 'Posted homework',
    yourHw: 'Your homework', submit: 'Submit photo', submitted: 'Submitted',
    notSubmitted: 'Not submitted', none: 'Nothing here yet.', remove: 'Remove',
    dueOn: 'Due', view: 'View work'
  },
  te: {
    teacher: 'ఉపాధ్యాయుడు', student: 'విద్యార్థి', newAssignment: 'కొత్త హోంవర్క్',
    title: 'శీర్షిక', subject: 'విషయం', className: 'తరగతి', due: 'గడువు తేదీ',
    instructions: 'సూచనలు', post: 'హోంవర్క్ పోస్ట్ చేయండి', posted: 'పోస్ట్ చేసిన హోంవర్క్',
    yourHw: 'మీ హోంవర్క్', submit: 'ఫోటో సమర్పించండి', submitted: 'సమర్పించబడింది',
    notSubmitted: 'సమర్పించలేదు', none: 'ఇంకా ఏమీ లేదు.', remove: 'తొలగించు',
    dueOn: 'గడువు', view: 'పని చూడండి'
  }
};
let lang = localStorage.getItem('apHomework.lang') || 'en';
function t(k) { return (I18N[lang] && I18N[lang][k]) || I18N.en[k] || k; }
function applyLang() {
  document.documentElement.lang = lang;
  document.querySelectorAll('[data-i18n]').forEach(el => el.textContent = t(el.dataset.i18n));
  document.getElementById('langSelect').value = lang;
  render();
}
document.getElementById('langSelect').onchange = e => {
  lang = e.target.value; localStorage.setItem('apHomework.lang', lang); applyLang();
};

/* ---------- storage ---------- */
function load() {
  try { return JSON.parse(localStorage.getItem(STORE_KEY)) || []; } catch { return []; }
}
function save() { localStorage.setItem(STORE_KEY, JSON.stringify(assignments)); }

/* ---------- role tabs ---------- */
document.querySelectorAll('.tabs button').forEach(btn => {
  btn.onclick = () => {
    document.querySelectorAll('.tabs button').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById('role-teacher').hidden = btn.dataset.role !== 'teacher';
    document.getElementById('role-student').hidden = btn.dataset.role !== 'student';
  };
});

/* ---------- teacher: create ---------- */
document.getElementById('hwCreate').onclick = () => {
  const title = document.getElementById('hwTitle').value.trim();
  if (!title) return;
  assignments.unshift({
    id: Date.now(),
    title,
    subject: document.getElementById('hwSubject').value.trim(),
    cls: document.getElementById('hwClass').value.trim(),
    due: document.getElementById('hwDue').value,
    desc: document.getElementById('hwDesc').value.trim(),
    submission: null
  });
  save();
  ['hwTitle', 'hwSubject', 'hwClass', 'hwDue', 'hwDesc'].forEach(id => document.getElementById(id).value = '');
  render();
};

/* ---------- render ---------- */
function render() {
  renderTeacher();
  renderStudent();
}

function meta(a) {
  const bits = [];
  if (a.subject) bits.push(a.subject);
  if (a.cls) bits.push(a.cls);
  if (a.due) bits.push(`${t('dueOn')}: ${a.due}`);
  return bits.join(' · ');
}

function renderTeacher() {
  const el = document.getElementById('teacherList');
  if (!assignments.length) { el.innerHTML = `<div class="empty">${t('none')}</div>`; return; }
  el.innerHTML = assignments.map(a => `
    <div class="student-row">
      <div style="flex:1;">
        <div class="name">${esc(a.title)}</div>
        <div class="muted">${esc(meta(a))}</div>
        <div>${a.submission
          ? `<span class="pill present">${t('submitted')}</span>`
          : `<span class="pill absent">${t('notSubmitted')}</span>`}</div>
      </div>
      ${a.submission ? `<a class="ghost" target="_blank" href="${a.submission.photo}">${t('view')}</a>` : ''}
      <button class="ghost danger" data-del="${a.id}">${t('remove')}</button>
    </div>`).join('');
  el.querySelectorAll('[data-del]').forEach(b => b.onclick = () => {
    assignments = assignments.filter(a => a.id != b.dataset.del); save(); render();
  });
}

function renderStudent() {
  const el = document.getElementById('studentList');
  if (!assignments.length) { el.innerHTML = `<div class="empty">${t('none')}</div>`; return; }
  el.innerHTML = assignments.map(a => `
    <div class="student-row">
      <div style="flex:1;">
        <div class="name">${esc(a.title)}</div>
        <div class="muted">${esc(meta(a))}</div>
        ${a.desc ? `<div class="muted">${esc(a.desc)}</div>` : ''}
      </div>
      ${a.submission
        ? `<span class="pill present">${t('submitted')}</span>`
        : `<label class="wa-link" style="background:var(--brand); cursor:pointer;">
             ${t('submit')}
             <input type="file" accept="image/*" capture="environment" data-sub="${a.id}" hidden />
           </label>`}
    </div>`).join('');
  el.querySelectorAll('[data-sub]').forEach(inp => inp.onchange = () => {
    const file = inp.files[0]; if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const a = assignments.find(x => x.id == inp.dataset.sub);
      a.submission = { photo: reader.result, at: new Date().toLocaleString() };
      save(); render();
    };
    reader.readAsDataURL(file);
  });
}

function esc(s) {
  return String(s).replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/* ---------- init ---------- */
applyLang();
