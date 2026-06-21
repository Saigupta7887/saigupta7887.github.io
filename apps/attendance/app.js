/* Photo Attendance — in-browser face recognition + WhatsApp links.
 * No backend, no cost. Data (face fingerprints) lives in localStorage.
 *
 * How it works:
 *  1. Enroll: webcam -> face-api detects 1 face -> 128-number descriptor saved.
 *  2. Take: a class photo -> detect all faces -> match each to nearest enrolled
 *     student (Euclidean distance). Matched = present, the rest = absent.
 *  3. Results: absent students get a one-tap wa.me message to their parent.
 */

const MODELS_URL = 'https://cdn.jsdelivr.net/gh/justadudewhohacks/face-api.js@master/weights';
const MATCH_THRESHOLD = 0.55; // lower = stricter. 0.5–0.6 works well for ArcFace-style nets.
const STORE_KEY = 'apAttendance.students';

let modelsReady = false;
let students = load();   // [{ name, phone, descriptor:[128] }]
let lastResult = null;   // { date, present:[name], absent:[{name,phone}] }

/* ---------- storage ---------- */
function load() {
  try { return JSON.parse(localStorage.getItem(STORE_KEY)) || []; }
  catch { return []; }
}
function save() { localStorage.setItem(STORE_KEY, JSON.stringify(students)); }

/* ---------- tabs ---------- */
document.querySelectorAll('.tabs button').forEach(btn => {
  btn.onclick = () => {
    document.querySelectorAll('.tabs button').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    ['enroll', 'take', 'results'].forEach(t => {
      document.getElementById('tab-' + t).hidden = (t !== btn.dataset.tab);
    });
    if (btn.dataset.tab === 'results') renderResults();
  };
});

/* ---------- model loading ---------- */
async function loadModels() {
  const status = document.getElementById('modelStatus');
  try {
    await faceapi.nets.ssdMobilenetv1.loadFromUri(MODELS_URL);
    await faceapi.nets.faceLandmark68Net.loadFromUri(MODELS_URL);
    await faceapi.nets.faceRecognitionNet.loadFromUri(MODELS_URL);
    modelsReady = true;
    status.className = 'status info';
    status.textContent = '✅ Face recognition ready. You can enroll and take attendance offline now.';
    setTimeout(() => status.remove(), 3000);
  } catch (e) {
    status.className = 'status warn';
    status.textContent = '⚠️ Could not load face models (need internet the first time). ' + e.message;
  }
}

/* ---------- camera ---------- */
let enrollStream = null;
async function startCamera() {
  const video = document.getElementById('enrollVideo');
  try {
    enrollStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' } });
    video.srcObject = enrollStream;
  } catch (e) {
    msg('enrollMsg', 'warn', 'Camera blocked: ' + e.message);
  }
}
document.getElementById('enrollStartCam').onclick = startCamera;

/* ---------- enroll ---------- */
document.getElementById('enrollCapture').onclick = async () => {
  if (!modelsReady) return msg('enrollMsg', 'warn', 'Models still loading, please wait.');
  const name = document.getElementById('enrollName').value.trim();
  const phone = document.getElementById('enrollPhone').value.replace(/\D/g, '');
  const video = document.getElementById('enrollVideo');
  if (!name) return msg('enrollMsg', 'warn', 'Enter the student name.');
  if (!video.srcObject) return msg('enrollMsg', 'warn', 'Tap "Start camera" first.');

  msg('enrollMsg', 'info', 'Detecting face…');
  const det = await faceapi
    .detectSingleFace(video)
    .withFaceLandmarks()
    .withFaceDescriptor();
  if (!det) return msg('enrollMsg', 'warn', 'No clear face found. Face the camera in good light and retry.');

  const existing = students.find(s => s.name.toLowerCase() === name.toLowerCase());
  if (existing) {
    existing.phone = phone;
    existing.descriptor = Array.from(det.descriptor);
  } else {
    students.push({ name, phone, descriptor: Array.from(det.descriptor) });
  }
  save();
  document.getElementById('enrollName').value = '';
  document.getElementById('enrollPhone').value = '';
  msg('enrollMsg', 'info', `✅ Saved ${name}.`);
  renderEnrollList();
};

function renderEnrollList() {
  document.getElementById('enrollCount').textContent = students.length;
  const list = document.getElementById('enrollList');
  if (!students.length) { list.innerHTML = '<div class="empty">No students yet.</div>'; return; }
  list.innerHTML = students.map((s, i) => `
    <div class="student-row">
      <span class="name">${escapeHtml(s.name)}</span>
      <span class="muted">${s.phone ? '📱 ' + escapeHtml(s.phone) : 'no phone'}</span>
      <button class="ghost danger" data-del="${i}">Remove</button>
    </div>`).join('');
  list.querySelectorAll('[data-del]').forEach(b => {
    b.onclick = () => { students.splice(+b.dataset.del, 1); save(); renderEnrollList(); };
  });
}

/* ---------- take attendance ---------- */
const classPhotoInput = document.getElementById('classPhotoInput');
const classPreview = document.getElementById('classPreview');
let loadedImg = null;

classPhotoInput.onchange = () => {
  const file = classPhotoInput.files[0];
  if (!file) return;
  const url = URL.createObjectURL(file);
  classPreview.src = url;
  classPreview.hidden = false;
  loadedImg = new Image();
  loadedImg.onload = () => { document.getElementById('runMatch').disabled = false; };
  loadedImg.src = url;
};

document.getElementById('runMatch').onclick = async () => {
  if (!modelsReady) return msg('takeMsg', 'warn', 'Models still loading.');
  if (!students.length) return msg('takeMsg', 'warn', 'Enroll students first.');
  if (!loadedImg) return msg('takeMsg', 'warn', 'Choose a class photo.');

  msg('takeMsg', 'info', 'Detecting and matching faces… this can take a few seconds.');
  const detections = await faceapi
    .detectAllFaces(loadedImg)
    .withFaceLandmarks()
    .withFaceDescriptors();

  const labeled = students.map(s =>
    new faceapi.LabeledFaceDescriptors(s.name, [new Float32Array(s.descriptor)]));
  const matcher = new faceapi.FaceMatcher(labeled, MATCH_THRESHOLD);

  const presentNames = new Set();
  detections.forEach(d => {
    const best = matcher.findBestMatch(d.descriptor);
    if (best.label !== 'unknown') presentNames.add(best.label);
  });

  const present = students.filter(s => presentNames.has(s.name)).map(s => s.name);
  const absent = students.filter(s => !presentNames.has(s.name))
    .map(s => ({ name: s.name, phone: s.phone }));

  lastResult = { date: new Date().toLocaleDateString(), facesDetected: detections.length, present, absent };
  localStorage.setItem('apAttendance.lastResult', JSON.stringify(lastResult));

  msg('takeMsg', 'info', `Done. ${detections.length} faces detected, ${present.length} matched present.`);
  document.querySelector('.tabs button[data-tab="results"]').click();
};

/* ---------- results ---------- */
function renderResults() {
  if (!lastResult) {
    try { lastResult = JSON.parse(localStorage.getItem('apAttendance.lastResult')); } catch {}
  }
  const summary = document.getElementById('resultSummary');
  const list = document.getElementById('resultList');
  if (!lastResult) { summary.textContent = 'No attendance taken yet.'; list.innerHTML = ''; return; }

  summary.innerHTML = `<b>${lastResult.date}</b> — ${lastResult.present.length} present,
    <b style="color:var(--danger)">${lastResult.absent.length} absent</b>
    (${lastResult.facesDetected} faces detected in photo).`;

  let html = '';
  if (lastResult.absent.length) {
    html += '<h2 style="margin-top:16px;">Absent — notify parents</h2>';
    html += lastResult.absent.map(s => {
      const text = encodeURIComponent(
        `Namaste 🙏 Your child ${s.name} was marked ABSENT today (${lastResult.date}). ` +
        `Please contact the school if this is unexpected. — School Office`);
      const link = s.phone
        ? `<a class="wa-link" target="_blank" href="https://wa.me/${s.phone}?text=${text}">💬 WhatsApp parent</a>`
        : `<span class="muted">No phone on file</span>`;
      return `<div class="student-row"><span class="name">${escapeHtml(s.name)}</span>
        <span class="pill absent">Absent</span>${link}</div>`;
    }).join('');
  }
  if (lastResult.present.length) {
    html += '<h2 style="margin-top:16px;">Present</h2>';
    html += lastResult.present.map(n =>
      `<div class="student-row"><span class="name">${escapeHtml(n)}</span>
       <span class="pill present">Present</span></div>`).join('');
  }
  list.innerHTML = html;
}

/* ---------- helpers ---------- */
function msg(id, kind, text) {
  document.getElementById(id).innerHTML = `<div class="status ${kind}">${text}</div>`;
}
function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/* ---------- init ---------- */
renderEnrollList();
loadModels();
