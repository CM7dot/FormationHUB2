// ===== AUTH CHECK =====
const user = JSON.parse(localStorage.getItem('fp_user') || 'null');
if (!user) window.location.href = 'auth.html';

// ===== GLOBALS =====
let enrollments = [], courses = [], appointments = [], documents = [], payments = [], notifications = [], modules = [];
let currentCourse = null, currentModule = null;
let quizData = null, quizAnswers = {}, quizStartTime = null, quizTimerInterval = null;

// ===== INIT =====
async function init() {
  setupSidebar();
  setupUser();
  await Promise.all([loadEnrollments(), loadNotifications()]);
  showPage('home');
}

function setupUser() {
  const initials = (user.first_name?.[0] || '') + (user.last_name?.[0] || '');
  document.getElementById('sidebarAvatar').textContent = initials;
  document.getElementById('topbarAvatar').textContent = initials;
  document.getElementById('sidebarName').textContent = `${user.first_name} ${user.last_name}`;
  document.getElementById('sidebarRole').textContent = user.role === 'trainer' ? 'Formateur' : 'Étudiant';
  document.getElementById('welcomeMsg').textContent = `Bonjour ${user.first_name} 👋`;
  document.getElementById('statCpf').textContent = `${(user.cpf_balance || 0).toLocaleString('fr-FR')} €`;
}

// ===== SIDEBAR =====
function setupSidebar() {
  document.querySelectorAll('.nav-item[data-page]').forEach(item => {
    item.addEventListener('click', (e) => {
      e.preventDefault();
      showPage(item.dataset.page);
    });
  });
}
function toggleSidebar() {
  const sidebar = document.getElementById('sidebar');
  const main = document.querySelector('.dash-main');
  sidebar.classList.toggle('open');
  sidebar.classList.toggle('collapsed');
  main.classList.toggle('expanded');
}

// ===== NOTIFICATIONS =====
async function loadNotifications() {
  try {
    const res = await fetch(`tables/notifications?limit=20`);
    const data = await res.json();
    notifications = (data.data || []).filter(n => n.user_id === user.id);
    renderNotifications();
  } catch(e) { notifications = []; }
}
function renderNotifications() {
  const unread = notifications.filter(n => !n.is_read).length;
  const countEl = document.getElementById('notifCount');
  if (unread > 0) { countEl.textContent = unread; countEl.style.display = 'flex'; }
  const list = document.getElementById('notifList');
  if (!notifications.length) { list.innerHTML = '<p style="padding:16px;text-align:center;color:#94a3b8;font-size:13px">Aucune notification</p>'; return; }
  list.innerHTML = notifications.slice(0, 6).map(n => `
    <div class="notif-item ${n.is_read ? '' : 'unread'}" onclick="markRead('${n.id}')">
      <div class="notif-dot" style="${n.is_read ? 'opacity:0' : ''}"></div>
      <div>
        <p><strong>${n.title}</strong><br/>${n.message}</p>
        <span>${formatDate(n.created_at)}</span>
      </div>
    </div>`).join('');
}
function toggleNotifs() { document.getElementById('notifDropdown').classList.toggle('open'); }
async function markRead(id) {
  await fetch(`tables/notifications/${id}`, { method: 'PATCH', headers: {'Content-Type':'application/json'}, body: JSON.stringify({is_read: true}) });
  const n = notifications.find(x => x.id === id);
  if (n) n.is_read = true;
  renderNotifications();
}
async function markAllRead() {
  for (const n of notifications.filter(x => !x.is_read)) {
    await fetch(`tables/notifications/${n.id}`, { method: 'PATCH', headers: {'Content-Type':'application/json'}, body: JSON.stringify({is_read: true}) });
    n.is_read = true;
  }
  renderNotifications();
}
document.addEventListener('click', (e) => {
  if (!e.target.closest('.notif-btn') && !e.target.closest('.notif-dropdown')) {
    document.getElementById('notifDropdown').classList.remove('open');
  }
});

// ===== PAGE ROUTING =====
function showPage(page) {
  document.querySelectorAll('.dash-page').forEach(p => p.style.display = 'none');
  document.querySelectorAll('.nav-item').forEach(i => i.classList.remove('active'));
  const pageEl = document.getElementById(`page-${page}`);
  if (pageEl) pageEl.style.display = '';
  document.querySelector(`[data-page="${page}"]`)?.classList.add('active');
  const labels = { home:'Tableau de bord', courses:'Mes formations', quiz:'Quiz', appointments:'Rendez-vous', documents:'Documents', payments:'Paiements', cpf:'Mon CPF', profile:'Profil', retractation:'Rétractation' };
  document.getElementById('breadcrumb').textContent = labels[page] || page;
  const loaders = { courses: loadCoursesPage, quiz: loadQuizPage, appointments: loadAppointmentsPage, documents: loadDocumentsPage, payments: loadPaymentsPage, cpf: loadCpfPage, profile: loadProfilePage, retractation: loadRetractationPage };
  if (loaders[page]) loaders[page]();
}

// ===== LOAD ENROLLMENTS =====
async function loadEnrollments() {
  try {
    const [enrollRes, courseRes] = await Promise.all([
      fetch(`tables/enrollments?limit=50`),
      fetch(`tables/courses?limit=50`)
    ]);
    const enrollData = await enrollRes.json();
    const courseData = await courseRes.json();
    enrollments = (enrollData.data || []).filter(e => e.user_id === user.id);
    courses = courseData.data || [];
    document.getElementById('coursesBadge').textContent = enrollments.length;
    document.getElementById('statFormations').textContent = enrollments.filter(e => e.status === 'active').length;
    const avgProgress = enrollments.reduce((a, e) => a + (e.completion_percentage || 0), 0) / (enrollments.length || 1);
    document.getElementById('statProgress').textContent = Math.round(avgProgress) + '%';
    document.getElementById('statCertificates').textContent = enrollments.filter(e => e.certificate_issued).length;
    renderHomeEnrollments();
    renderRetractionWidget();
    renderProgressChart();
    await loadAppointments();
  } catch(e) { console.error(e); }
}

function getCourse(id) { return courses.find(c => c.id === id) || {}; }

function renderHomeEnrollments() {
  const el = document.getElementById('enrollmentsList');
  const active = enrollments.filter(e => e.status === 'active').slice(0, 3);
  if (!active.length) { el.innerHTML = '<div class="empty-state"><i class="fas fa-book-open"></i><h3>Aucune formation</h3><p>Inscrivez-vous à une formation pour commencer.</p><a href="index.html" class="btn-primary">Découvrir</a></div>'; return; }
  el.innerHTML = active.map(e => {
    const c = getCourse(e.course_id);
    return `<div class="enrollment-item" onclick="openCourseModal('${e.course_id}')">
      <img class="enrollment-thumb" src="${c.thumbnail || ''}" alt="${c.title}" onerror="this.style.background='#ede9fe';this.style.display='flex';this.style.alignItems='center';this.style.justifyContent='center';this.innerHTML='<i class=\\'fas fa-book-open\\' style=\\'color:#6366f1;font-size:24px\\'></i>'"/>
      <div class="enrollment-info">
        <div class="enrollment-title">${c.title || 'Formation'}</div>
        <div class="enrollment-meta"><span><i class="fas fa-layer-group"></i> ${c.category || ''}</span><span><i class="fas fa-clock"></i> ${c.duration_hours || 0}h</span></div>
        <div class="progress-bar"><div class="progress-fill" style="width:${e.completion_percentage || 0}%"></div></div>
      </div>
      <div class="enrollment-pct">${e.completion_percentage || 0}%</div>
    </div>`;
  }).join('');
}

function renderProgressChart() {
  const canvas = document.getElementById('progressChart');
  if (!canvas) return;
  const labels = enrollments.slice(0, 5).map(e => { const c = getCourse(e.course_id); return c.title ? c.title.substring(0, 20) + '...' : 'Formation'; });
  const data = enrollments.slice(0, 5).map(e => e.completion_percentage || 0);
  new Chart(canvas, {
    type: 'doughnut',
    data: {
      labels: labels.length ? labels : ['Aucune formation'],
      datasets: [{ data: data.length ? data : [0], backgroundColor: ['#6366f1','#06b6d4','#10b981','#f59e0b','#ef4444'], borderWidth: 0, hoverOffset: 4 }]
    },
    options: { plugins: { legend: { position: 'bottom', labels: { font: { size: 12 }, padding: 12 } } }, cutout: '65%', maintainAspectRatio: false }
  });
}

// ===== RETRACTION =====
function renderRetractionWidget() {
  const el = document.getElementById('retractionWidget');
  const now = new Date();
  const activeWithRetraction = enrollments.filter(e => {
    if (!e.retraction_deadline) return false;
    const deadline = new Date(e.retraction_deadline);
    return deadline > now && !e.retraction_requested && e.status === 'active';
  });
  if (!activeWithRetraction.length) { el.innerHTML = '<p style="color:#64748b;font-size:13px;text-align:center;padding:20px"><i class="fas fa-check-circle" style="color:#10b981;font-size:24px;display:block;margin-bottom:8px"></i>Toutes les périodes de rétractation ont expiré.</p>'; return; }
  el.innerHTML = activeWithRetraction.map(e => {
    const c = getCourse(e.course_id);
    const deadline = new Date(e.retraction_deadline);
    const daysLeft = Math.ceil((deadline - now) / (1000 * 60 * 60 * 24));
    return `<div class="retraction-item ${daysLeft <= 3 ? 'active' : ''}">
      <div class="retraction-title">${c.title || 'Formation'}</div>
      <div class="retraction-deadline">Expire le ${deadline.toLocaleDateString('fr-FR')}</div>
      <div class="retraction-countdown ${daysLeft <= 3 ? 'urgent' : 'ok'}">
        <i class="fas fa-${daysLeft <= 3 ? 'exclamation-triangle' : 'clock'}"></i>
        ${daysLeft} jour${daysLeft > 1 ? 's' : ''} restant${daysLeft > 1 ? 's' : ''}
      </div>
      <button class="btn-retract" onclick="requestRetraction('${e.id}')">Demander rétractation</button>
    </div>`;
  }).join('');
}

async function requestRetraction(enrollId) {
  if (!confirm('Êtes-vous sûr de vouloir exercer votre droit de rétractation ? Cette action entraînera l\'annulation de votre inscription et un remboursement complet.')) return;
  try {
    await fetch(`tables/enrollments/${enrollId}`, { method: 'PATCH', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ retraction_requested: true, retraction_date: new Date().toISOString(), status: 'retracted' }) });
    await fetch('tables/notifications', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ user_id: user.id, title: 'Rétractation enregistrée', message: 'Votre demande de rétractation a été enregistrée. Le remboursement sera traité sous 5-7 jours ouvrés.', type: 'warning', is_read: false }) });
    alert('✅ Demande de rétractation enregistrée. Remboursement sous 5-7 jours ouvrés.');
    await loadEnrollments();
  } catch(e) { alert('Erreur lors de la demande. Veuillez contacter le support.'); }
}

// ===== APPOINTMENTS =====
async function loadAppointments() {
  try {
    const res = await fetch(`tables/appointments?limit=50`);
    const data = await res.json();
    appointments = (data.data || []).filter(a => a.user_id === user.id);
    const pending = appointments.filter(a => a.status === 'pending' || a.status === 'confirmed').length;
    document.getElementById('aptBadge').textContent = pending;
    renderUpcomingApts();
  } catch(e) {}
}

function renderUpcomingApts() {
  const el = document.getElementById('upcomingApts');
  if (!el) return;
  const upcoming = appointments.filter(a => a.status !== 'cancelled' && a.status !== 'completed').slice(0, 3);
  if (!upcoming.length) { el.innerHTML = '<div class="empty-state" style="padding:20px"><i class="fas fa-calendar" style="font-size:32px"></i><p style="margin:8px 0 12px">Aucun rendez-vous planifié</p><button class="btn-primary" onclick="showPage(\'appointments\')">Prendre rendez-vous</button></div>'; return; }
  el.innerHTML = upcoming.map(a => {
    const d = new Date(a.scheduled_at);
    return `<div class="apt-item">
      <div class="apt-date-box"><span class="apt-day">${d.getDate()}</span><span class="apt-mon">${d.toLocaleString('fr',{month:'short'})}</span></div>
      <div class="apt-info">
        <div class="apt-title">${a.title}</div>
        <div class="apt-sub"><i class="fas fa-clock"></i>${d.toLocaleTimeString('fr',{hour:'2-digit',minute:'2-digit'})} – ${a.duration_minutes} min</div>
        ${a.meeting_url ? `<a href="${a.meeting_url}" target="_blank" style="font-size:12px;color:#6366f1;margin-top:6px;display:inline-block"><i class="fas fa-video"></i> Rejoindre</a>` : ''}
      </div>
      <span class="apt-status ${a.status}">${translateStatus(a.status)}</span>
    </div>`;
  }).join('');
}

// ===== COURSES PAGE =====
function loadCoursesPage() {
  const el = document.getElementById('coursesList');
  if (!enrollments.length) { el.innerHTML = '<div class="empty-state"><i class="fas fa-book-open"></i><h3>Aucune formation</h3><p>Inscrivez-vous à une formation pour commencer.</p><a href="index.html" class="btn-primary">Découvrir nos formations</a></div>'; return; }
  el.innerHTML = enrollments.map(e => {
    const c = getCourse(e.course_id);
    return `<div class="enroll-card" onclick="openCourseModal('${e.course_id}')">
      <div class="enroll-thumb"><img src="${c.thumbnail || ''}" alt="${c.title}"/></div>
      <div class="enroll-body">
        <div class="enroll-title">${c.title || 'Formation'}</div>
        <div class="enroll-progress">
          <div class="enroll-pct"><span>${c.category || ''}</span><strong>${e.completion_percentage || 0}%</strong></div>
          <div class="progress-bar"><div class="progress-fill" style="width:${e.completion_percentage || 0}%"></div></div>
        </div>
        <div class="enroll-actions">
          <button class="btn-continue"><i class="fas fa-play"></i> Continuer</button>
          ${e.status === 'active' && !e.retraction_requested ? `<button class="btn-outline-sm" onclick="event.stopPropagation();requestRetraction('${e.id}')"><i class="fas fa-undo"></i></button>` : ''}
        </div>
      </div>
    </div>`;
  }).join('');
}

// ===== COURSE MODAL =====
async function openCourseModal(courseId) {
  currentCourse = courses.find(c => c.id === courseId);
  if (!currentCourse) return;
  document.getElementById('modalCourseTitle').textContent = currentCourse.title;
  document.getElementById('courseModal').style.display = 'flex';
  // Load modules
  try {
    const res = await fetch(`tables/modules?limit=50`);
    const data = await res.json();
    modules = (data.data || []).filter(m => m.course_id === courseId).sort((a, b) => a.order - b.order);
  } catch(e) { modules = []; }
  renderModulesSidebar();
  if (modules.length) loadModule(modules[0]);
}

function closeCourseModal() { document.getElementById('courseModal').style.display = 'none'; }

function renderModulesSidebar() {
  const el = document.getElementById('modulesList');
  el.innerHTML = `<div style="font-size:12px;font-weight:700;color:#94a3b8;text-transform:uppercase;padding:8px 14px;margin-bottom:8px">Modules (${modules.length})</div>` +
    modules.map((m, i) => {
      const icons = { video: 'fa-play-circle', pdf: 'fa-file-pdf', quiz: 'fa-question-circle', assignment: 'fa-pencil-alt', live: 'fa-video' };
      return `<div class="module-item ${i === 0 ? 'active' : ''}" onclick="loadModule(modules[${i}],this)" data-idx="${i}">
        <i class="fas ${icons[m.type] || 'fa-circle'} module-icon"></i>
        <div style="flex:1">
          <div class="module-title-txt">${m.title}</div>
          <div class="module-duration"><i class="fas fa-clock"></i> ${m.duration_minutes} min</div>
        </div>
      </div>`;
    }).join('');
}

function loadModule(m, el) {
  currentModule = m;
  document.querySelectorAll('.module-item').forEach(i => i.classList.remove('active'));
  el?.classList.add('active');
  const content = document.getElementById('moduleContent');
  let html = `<div class="module-content-header">
    <h3>${m.title}</h3>
    <div class="module-badges">
      <span class="module-badge"><i class="fas fa-clock"></i> ${m.duration_minutes} min</span>
      <span class="module-badge"><i class="fas fa-${m.type === 'video' ? 'play' : m.type === 'quiz' ? 'question' : 'file'}"></i> ${m.type.charAt(0).toUpperCase() + m.type.slice(1)}</span>
    </div>
    <p style="color:#64748b;font-size:14px;margin-bottom:24px">${m.description || ''}</p>
  </div>`;
  if (m.type === 'video' && m.content_url) {
    html += `<div class="module-video-container"><iframe src="${m.content_url}" allowfullscreen allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"></iframe></div>`;
  } else if (m.type === 'quiz') {
    html += `<div style="text-align:center;padding:40px 20px">
      <i class="fas fa-question-circle" style="font-size:64px;color:#6366f1;margin-bottom:20px;display:block"></i>
      <h3 style="margin-bottom:8px">Quiz : ${m.title}</h3>
      <p style="color:#64748b;margin-bottom:24px">Testez vos connaissances avec ce quiz. Répondez à toutes les questions pour valider le module.</p>
      <button class="complete-btn" onclick="startQuiz('${m.id}','${m.course_id}')"><i class="fas fa-play"></i> Commencer le quiz</button>
    </div>`;
  } else if (m.type === 'pdf') {
    html += `<div style="text-align:center;padding:40px 20px">
      <i class="fas fa-file-pdf" style="font-size:64px;color:#ef4444;margin-bottom:20px;display:block"></i>
      <h3 style="margin-bottom:8px">Support de cours</h3>
      <p style="color:#64748b;margin-bottom:24px">Téléchargez le support de cours PDF pour ce module.</p>
      <button class="complete-btn" style="background:linear-gradient(135deg,#ef4444,#dc2626)"><i class="fas fa-download"></i> Télécharger le PDF</button>
    </div>`;
  } else {
    html += `<div style="padding:40px;text-align:center;color:#94a3b8"><i class="fas fa-lock" style="font-size:48px;margin-bottom:16px;display:block"></i><p>Contenu disponible après inscription complète</p></div>`;
  }
  if (m.type !== 'quiz') {
    html += `<div style="margin-top:24px"><button class="complete-btn" onclick="markModuleComplete('${m.id}')"><i class="fas fa-check"></i> Marquer comme terminé</button></div>`;
  }
  content.innerHTML = html;
}

async function markModuleComplete(moduleId) {
  try {
    const enrollment = enrollments.find(e => e.course_id === currentCourse?.id);
    if (!enrollment) return;
    const completedModules = modules.filter(m => m.id === moduleId || m.completed).length;
    const pct = Math.round((completedModules / modules.length) * 100);
    await fetch(`tables/enrollments/${enrollment.id}`, { method: 'PATCH', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ completion_percentage: Math.max(enrollment.completion_percentage || 0, pct) }) });
    alert('✅ Module marqué comme terminé !');
  } catch(e) {}
}

// ===== QUIZ =====
async function loadQuizPage() {
  const el = document.getElementById('quizList');
  el.innerHTML = '<div style="text-align:center;padding:40px;color:#94a3b8"><i class="fas fa-spinner fa-spin" style="font-size:32px"></i></div>';
  try {
    const res = await fetch(`tables/quiz?limit=50`);
    const data = await res.json();
    const quizzes = data.data || [];
    if (!quizzes.length) { el.innerHTML = '<div class="empty-state"><i class="fas fa-question-circle"></i><h3>Aucun quiz disponible</h3><p>Les quiz apparaîtront ici une fois dans une formation.</p></div>'; return; }
    el.innerHTML = `<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:20px">` +
      quizzes.map(q => {
        const course = getCourse(q.course_id);
        return `<div class="dash-card" style="cursor:pointer" onclick="startQuiz('${q.module_id}','${q.course_id}')">
          <div style="font-size:12px;color:#6366f1;font-weight:700;text-transform:uppercase;margin-bottom:8px">${course.title || 'Formation'}</div>
          <h3 style="font-size:17px;font-weight:700;color:#0f172a;margin-bottom:12px">${q.title}</h3>
          <div style="display:flex;gap:16px;font-size:13px;color:#64748b;margin-bottom:20px">
            <span><i class="fas fa-question-circle" style="color:#6366f1"></i> ${JSON.parse(q.questions || '[]').length} questions</span>
            <span><i class="fas fa-clock" style="color:#6366f1"></i> ${q.time_limit} min</span>
            <span><i class="fas fa-trophy" style="color:#f59e0b"></i> ${q.passing_score}% requis</span>
          </div>
          <button class="complete-btn" style="width:100%"><i class="fas fa-play"></i> Commencer le quiz</button>
        </div>`;
      }).join('') + '</div>';
    window._quizzes = quizzes;
  } catch(e) { el.innerHTML = '<div class="empty-state"><i class="fas fa-exclamation"></i><p>Erreur de chargement</p></div>'; }
}

async function startQuiz(moduleId, courseId) {
  try {
    const res = await fetch(`tables/quiz?limit=50`);
    const data = await res.json();
    const quizzes = data.data || [];
    quizData = quizzes.find(q => q.module_id === moduleId && q.course_id === courseId) || quizzes[0];
    if (!quizData) { alert('Aucun quiz trouvé pour ce module.'); return; }
    const questions = JSON.parse(quizData.questions || '[]');
    if (!questions.length) { alert('Ce quiz ne contient pas encore de questions.'); return; }
    quizAnswers = {};
    quizStartTime = Date.now();
    document.getElementById('quizModalTitle').textContent = quizData.title;
    renderQuiz(questions, 0);
    document.getElementById('quizModal').style.display = 'flex';
  } catch(e) { alert('Erreur lors du chargement du quiz.'); }
}

function renderQuiz(questions, idx) {
  const q = questions[idx];
  const total = questions.length;
  const body = document.getElementById('quizModalBody');
  const answered = Object.keys(quizAnswers).length;
  const timeLimit = (quizData?.time_limit || 20) * 60;
  body.innerHTML = `
    <div class="quiz-container">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px">
        <span style="font-size:14px;font-weight:600;color:#64748b">Question ${idx + 1} / ${total}</span>
        <div class="quiz-timer" id="quizTimerDisp"><i class="fas fa-clock"></i> <span id="timerVal">${Math.floor(timeLimit / 60)}:00</span></div>
      </div>
      <div class="quiz-progress-bar"><div class="quiz-progress-fill" style="width:${((idx + 1) / total) * 100}%"></div></div>
      <div class="quiz-question">${q.question}</div>
      <div class="quiz-question-num">Sélectionnez la bonne réponse</div>
      <div class="quiz-options" id="quizOptions">
        ${q.options.map((opt, i) => `
          <div class="quiz-option ${quizAnswers[q.id] === i ? 'selected' : ''}" onclick="selectAnswer(${q.id},${i},this)" data-idx="${i}">
            <span style="width:24px;height:24px;border-radius:50%;border:2px solid currentColor;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;flex-shrink:0">${String.fromCharCode(65 + i)}</span>
            ${opt}
          </div>`).join('')}
      </div>
      <div id="quizExplanation" style="display:none"></div>
      <div class="quiz-nav">
        ${idx > 0 ? `<button class="quiz-btn secondary" onclick="renderQuiz(window._currentQuestions,${idx - 1})"><i class="fas fa-arrow-left"></i> Précédent</button>` : '<div></div>'}
        ${idx < total - 1
          ? `<button class="quiz-btn primary" onclick="renderQuiz(window._currentQuestions,${idx + 1})" id="nextBtn">Suivant <i class="fas fa-arrow-right"></i></button>`
          : `<button class="quiz-btn primary" onclick="submitQuiz()" id="submitBtn" ${answered < total ? 'style="opacity:0.6"' : ''}>Terminer <i class="fas fa-check"></i></button>`
        }
      </div>
    </div>`;
  window._currentQuestions = questions;
  window._currentQuizIdx = idx;
  startTimer(timeLimit);
}

let timerInterval = null;
function startTimer(seconds) {
  clearInterval(timerInterval);
  let remaining = seconds;
  timerInterval = setInterval(() => {
    remaining--;
    const m = Math.floor(remaining / 60);
    const s = remaining % 60;
    const el = document.getElementById('timerVal');
    if (el) el.textContent = `${m}:${s.toString().padStart(2, '0')}`;
    if (remaining <= 60) document.getElementById('quizTimerDisp')?.style && (document.getElementById('quizTimerDisp').style.color = '#ef4444');
    if (remaining <= 0) { clearInterval(timerInterval); submitQuiz(); }
  }, 1000);
}

function selectAnswer(qId, answerIdx, el) {
  document.querySelectorAll('.quiz-option').forEach(o => o.classList.remove('selected'));
  el.classList.add('selected');
  quizAnswers[qId] = answerIdx;
}

async function submitQuiz() {
  clearInterval(timerInterval);
  const questions = window._currentQuestions;
  let correct = 0;
  questions.forEach(q => { if (quizAnswers[q.id] === q.correct) correct++; });
  const score = Math.round((correct / questions.length) * 100);
  const passed = score >= (quizData.passing_score || 70);
  const timeSpent = Math.round((Date.now() - quizStartTime) / 1000);
  try {
    await fetch('tables/quiz_attempts', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ quiz_id: quizData.id, user_id: user.id, answers: JSON.stringify(quizAnswers), score, passed, time_spent: timeSpent, completed_at: new Date().toISOString() }) });
  } catch(e) {}
  const body = document.getElementById('quizModalBody');
  body.innerHTML = `
    <div class="quiz-result">
      <div style="font-size:64px">${passed ? '🎉' : '😔'}</div>
      <div class="quiz-score ${passed ? 'pass' : 'fail'}">${score}%</div>
      <h3 style="font-size:24px;font-weight:800;margin-bottom:8px">${passed ? 'Félicitations !' : 'Essayez encore'}</h3>
      <p style="color:#64748b;margin-bottom:32px">${passed ? `Vous avez réussi avec ${correct}/${questions.length} bonnes réponses.` : `Vous avez obtenu ${correct}/${questions.length}. Score requis : ${quizData.passing_score}%.`}</p>
      <div style="display:flex;gap:16px;justify-content:center;flex-wrap:wrap">
        <button class="quiz-btn primary" onclick="reviewQuiz()">${passed ? 'Voir les résultats' : 'Revoir les réponses'}</button>
        ${!passed ? `<button class="quiz-btn secondary" onclick="startQuiz('${quizData.module_id}','${quizData.course_id}')">Réessayer</button>` : ''}
        <button class="quiz-btn secondary" onclick="document.getElementById('quizModal').style.display='none'">Fermer</button>
      </div>
    </div>`;
}

function reviewQuiz() {
  const questions = window._currentQuestions;
  const body = document.getElementById('quizModalBody');
  body.innerHTML = `<div class="quiz-container">
    <h3 style="margin-bottom:24px">Résultats détaillés</h3>
    ${questions.map((q, i) => {
      const userAns = quizAnswers[q.id];
      const correct = userAns === q.correct;
      return `<div style="margin-bottom:24px;padding:20px;border-radius:12px;background:${correct ? '#f0fdf4' : '#fff1f2'};border:1px solid ${correct ? '#bbf7d0' : '#fecaca'}">
        <div style="font-weight:700;margin-bottom:12px;color:${correct ? '#15803d' : '#dc2626'}"><i class="fas fa-${correct ? 'check' : 'times'}"></i> Q${i+1}: ${q.question}</div>
        ${q.options.map((opt, oi) => `<div style="padding:8px 12px;border-radius:8px;margin-bottom:6px;background:${oi === q.correct ? '#dcfce7' : oi === userAns && !correct ? '#fee2e2' : '#fff'};font-size:13px;font-weight:${oi === q.correct || oi === userAns ? '600' : '400'}">
          ${String.fromCharCode(65+oi)}. ${opt} ${oi === q.correct ? '✓' : oi === userAns && !correct ? '✗' : ''}
        </div>`).join('')}
        <div style="margin-top:10px;font-size:13px;color:#64748b;font-style:italic">${q.explanation}</div>
      </div>`;
    }).join('')}
    <button class="quiz-btn secondary" onclick="document.getElementById('quizModal').style.display='none'" style="width:100%;margin-top:16px">Fermer</button>
  </div>`;
}

// ===== APPOINTMENTS PAGE =====
function loadAppointmentsPage() {
  const el = document.getElementById('appointmentsList');
  if (!appointments.length) { el.innerHTML = '<div class="empty-state"><i class="fas fa-calendar"></i><h3>Aucun rendez-vous</h3><p>Planifiez votre premier rendez-vous avec un formateur.</p><button class="btn-primary" onclick="showNewAptModal()"><i class="fas fa-plus"></i> Prendre rendez-vous</button></div>'; return; }
  el.innerHTML = `<div style="display:flex;flex-direction:column;gap:12px">` +
    appointments.map(a => {
      const d = new Date(a.scheduled_at);
      const c = getCourse(a.course_id);
      return `<div class="dash-card" style="cursor:default">
        <div style="display:flex;align-items:flex-start;gap:16px">
          <div class="apt-date-box">
            <span class="apt-day">${d.getDate()}</span>
            <span class="apt-mon">${d.toLocaleString('fr',{month:'short'})}</span>
          </div>
          <div style="flex:1">
            <div style="font-size:16px;font-weight:700;color:#0f172a;margin-bottom:6px">${a.title}</div>
            <div style="display:flex;gap:16px;font-size:13px;color:#64748b;flex-wrap:wrap">
              <span><i class="fas fa-clock"></i> ${d.toLocaleTimeString('fr',{hour:'2-digit',minute:'2-digit'})} – ${a.duration_minutes} min</span>
              <span><i class="fas fa-book-open"></i> ${c.title || 'Formation'}</span>
              <span><i class="fas fa-tag"></i> ${a.type}</span>
            </div>
            ${a.notes ? `<p style="font-size:13px;color:#64748b;margin-top:8px;font-style:italic">"${a.notes}"</p>` : ''}
            ${a.meeting_url ? `<a href="${a.meeting_url}" target="_blank" class="btn-primary" style="margin-top:12px;display:inline-flex;padding:8px 16px;font-size:13px"><i class="fas fa-video"></i> Rejoindre la réunion</a>` : ''}
          </div>
          <span class="apt-status ${a.status}">${translateStatus(a.status)}</span>
        </div>
      </div>`;
    }).join('') + '</div>';
}

function showNewAptModal() {
  const select = document.getElementById('aptCourse');
  select.innerHTML = enrollments.map(e => { const c = getCourse(e.course_id); return `<option value="${e.course_id}">${c.title || 'Formation'}</option>`; }).join('');
  document.getElementById('aptError').style.display = 'none';
  document.getElementById('aptSuccess').style.display = 'none';
  document.getElementById('aptModal').style.display = 'flex';
}

async function handleNewApt(e) {
  e.preventDefault();
  const type = document.getElementById('aptType').value;
  const courseId = document.getElementById('aptCourse').value;
  const date = document.getElementById('aptDate').value;
  const duration = document.getElementById('aptDuration').value;
  const note = document.getElementById('aptNote').value;
  const errEl = document.getElementById('aptError');
  const okEl = document.getElementById('aptSuccess');
  errEl.style.display = 'none'; okEl.style.display = 'none';
  try {
    const typeLabels = { coaching: 'Session de coaching', evaluation: 'Évaluation', support: 'Support', presentation: 'Présentation' };
    const c = getCourse(courseId);
    await fetch('tables/appointments', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ user_id: user.id, trainer_id: 'trainer-001', course_id: courseId, title: `${typeLabels[type]} – ${c.title || 'Formation'}`, type, scheduled_at: new Date(date).toISOString(), duration_minutes: parseInt(duration), status: 'pending', notes: note }) });
    okEl.innerHTML = '<i class="fas fa-check-circle"></i> Rendez-vous demandé ! Vous recevrez une confirmation.';
    okEl.style.display = 'flex';
    setTimeout(() => { document.getElementById('aptModal').style.display = 'none'; loadAppointments(); }, 2000);
  } catch(e) { errEl.innerHTML = '<i class="fas fa-exclamation-circle"></i> Erreur lors de la création.'; errEl.style.display = 'flex'; }
}

// ===== DOCUMENTS =====
async function loadDocumentsPage() {
  const el = document.getElementById('documentsList');
  try {
    const res = await fetch(`tables/documents?limit=50`);
    const data = await res.json();
    documents = (data.data || []).filter(d => d.user_id === user.id);
    if (!documents.length) { el.innerHTML = '<div class="empty-state"><i class="fas fa-folder-open"></i><h3>Aucun document</h3><p>Déposez vos documents justificatifs.</p><button class="btn-primary" onclick="showUploadModal()"><i class="fas fa-upload"></i> Déposer</button></div>'; return; }
    el.innerHTML = `<div style="display:flex;flex-direction:column;gap:10px">` +
      documents.map(d => {
        const icons = { identity: '🪪', diploma: '🎓', cpf: '💰', assignment: '📝', certificate: '🏆', other: '📄' };
        return `<div class="doc-item">
          <div class="doc-icon">${icons[d.category] || '📄'}</div>
          <div class="doc-info">
            <div class="doc-name">${d.filename}</div>
            <div class="doc-meta">${d.category} • ${d.file_size ? d.file_size + ' Ko' : ''} • ${formatDate(d.created_at)}</div>
            ${d.notes ? `<div style="font-size:12px;color:#64748b;margin-top:4px">${d.notes}</div>` : ''}
          </div>
          <span class="doc-status ${d.status || 'pending'}">${d.status === 'validated' ? 'Validé' : d.status === 'rejected' ? 'Refusé' : 'En attente'}</span>
        </div>`;
      }).join('') + '</div>';
  } catch(e) { el.innerHTML = '<div class="empty-state"><i class="fas fa-exclamation"></i><p>Erreur de chargement</p></div>'; }
}

function showUploadModal() {
  document.getElementById('uploadError').style.display = 'none';
  document.getElementById('uploadSuccess').style.display = 'none';
  document.getElementById('filePreview').style.display = 'none';
  document.getElementById('uploadModal').style.display = 'flex';
}

function previewFile(input) {
  const file = input.files[0];
  if (!file) return;
  const prev = document.getElementById('filePreview');
  prev.innerHTML = `<i class="fas fa-file" style="color:#6366f1;font-size:20px"></i> <strong>${file.name}</strong> (${Math.round(file.size / 1024)} Ko)`;
  prev.style.display = 'flex';
}

async function handleUpload(e) {
  e.preventDefault();
  const category = document.getElementById('docCategory').value;
  const file = document.getElementById('fileInput').files[0];
  const note = document.getElementById('docNote').value;
  const errEl = document.getElementById('uploadError');
  const okEl = document.getElementById('uploadSuccess');
  errEl.style.display = 'none'; okEl.style.display = 'none';
  if (!file) { errEl.innerHTML = '<i class="fas fa-exclamation-circle"></i> Veuillez sélectionner un fichier.'; return errEl.style.display = 'flex'; }
  try {
    await fetch('tables/documents', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ user_id: user.id, filename: file.name, file_type: file.type, file_size: Math.round(file.size / 1024), category, status: 'pending', notes: note, uploaded_by: 'user' }) });
    okEl.innerHTML = '<i class="fas fa-check-circle"></i> Document déposé ! En attente de validation.';
    okEl.style.display = 'flex';
    setTimeout(() => { document.getElementById('uploadModal').style.display = 'none'; loadDocumentsPage(); }, 2000);
  } catch(e) { errEl.innerHTML = '<i class="fas fa-exclamation-circle"></i> Erreur lors de l\'envoi.'; errEl.style.display = 'flex'; }
}

// ===== PAYMENTS =====
async function loadPaymentsPage() {
  const el = document.getElementById('paymentsList');
  try {
    const res = await fetch(`tables/payments?limit=50`);
    const data = await res.json();
    payments = (data.data || []).filter(p => p.user_id === user.id);
    if (!payments.length) { el.innerHTML = '<div class="empty-state"><i class="fas fa-credit-card"></i><h3>Aucun paiement</h3><p>Vos transactions apparaîtront ici.</p></div>'; return; }
    el.innerHTML = payments.map(p => { const c = getCourse(p.course_id); return `<div class="payment-item"><div class="payment-provider">${p.provider === 'stripe' ? '💳' : p.provider === 'alma' ? 'Alma' : p.provider === 'cpf' ? '💰' : '💳'}</div><div class="payment-info"><div class="payment-name">${c.title || 'Formation'}</div><div class="payment-meta">${p.provider.toUpperCase()} • ${p.installments > 1 ? p.installments + 'x' : 'Comptant'} • ${formatDate(p.created_at)}</div></div><div style="text-align:right"><div class="payment-amount">${(p.amount || 0).toLocaleString('fr-FR')} €</div><span class="payment-status ${p.status || 'paid'}">${p.status === 'paid' ? 'Payé' : p.status === 'partial' ? 'Partiel' : 'En cours'}</span></div></div>`; }).join('');
  } catch(e) { el.innerHTML = '<div class="empty-state"><i class="fas fa-exclamation"></i><p>Erreur de chargement</p></div>'; }
}

// ===== CPF PAGE =====
function loadCpfPage() {
  const el = document.getElementById('cpfContent');
  const cpfEligible = courses.filter(c => c.cpf_eligible);
  el.innerHTML = `
    <div class="cpf-content-grid">
      <div class="cpf-main-card dash-card">
        <div style="font-size:13px;opacity:0.8;margin-bottom:8px"><i class="fas fa-id-card"></i> Compte Personnel de Formation</div>
        <h3 style="font-size:18px;color:#fff;margin-bottom:4px">${user.first_name} ${user.last_name}</h3>
        ${user.cpf_number ? `<div style="font-size:13px;opacity:0.7;margin-bottom:16px">N° SS : ${user.cpf_number}</div>` : ''}
        <div class="balance" style="font-size:48px;font-weight:800;color:#fff;margin:16px 0">${(user.cpf_balance || 0).toLocaleString('fr-FR')} €</div>
        <div style="font-size:13px;opacity:0.8">Solde disponible</div>
        <a href="https://www.moncompteformation.gouv.fr" target="_blank" style="display:inline-flex;align-items:center;gap:8px;background:rgba(255,255,255,0.2);color:#fff;padding:10px 20px;border-radius:10px;font-size:13px;font-weight:600;margin-top:24px;backdrop-filter:blur(10px);border:1px solid rgba(255,255,255,0.3)">
          <i class="fas fa-external-link-alt"></i> Mon Compte Formation
        </a>
      </div>
      <div class="cpf-info-card dash-card">
        <h3 style="font-size:17px;font-weight:700;margin-bottom:16px">Formations éligibles CPF</h3>
        ${cpfEligible.map(c => `
          <div style="display:flex;align-items:center;gap:12px;padding:12px;border:1px solid #e2e8f0;border-radius:10px;margin-bottom:10px">
            <img src="${c.thumbnail}" style="width:48px;height:48px;border-radius:8px;object-fit:cover" alt="${c.title}"/>
            <div style="flex:1">
              <div style="font-size:13px;font-weight:700;color:#0f172a">${c.title}</div>
              <div style="font-size:12px;color:#64748b">${c.cpf_code || 'RS/RNCP'} • ${c.price} €</div>
            </div>
            <span style="background:#dcfce7;color:#16a34a;font-size:11px;font-weight:700;padding:4px 10px;border-radius:50px">CPF</span>
          </div>`).join('')}
      </div>
    </div>
    <div class="dash-card" style="margin-top:20px">
      <h3 style="font-size:17px;font-weight:700;margin-bottom:16px"><i class="fas fa-info-circle" style="color:#6366f1"></i> Comment utiliser votre CPF ?</h3>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:16px">
        ${[['1','Vérifiez votre solde','Sur moncompteformation.gouv.fr'],['2','Choisissez une formation','Parmi nos formations éligibles CPF'],['3','Constituez votre dossier','Notre équipe vous accompagne'],['4','Validez et démarrez','Financement assuré, zéro avance']].map(([n,t,d]) => `
          <div style="text-align:center;padding:20px">
            <div style="width:40px;height:40px;border-radius:50%;background:linear-gradient(135deg,#6366f1,#06b6d4);color:#fff;font-weight:800;font-size:18px;display:flex;align-items:center;justify-content:center;margin:0 auto 12px">${n}</div>
            <strong style="display:block;font-size:14px;color:#0f172a;margin-bottom:4px">${t}</strong>
            <span style="font-size:12px;color:#64748b">${d}</span>
          </div>`).join('')}
      </div>
    </div>`;
}

// ===== PROFILE PAGE =====
function loadProfilePage() {
  const el = document.getElementById('profileContent');
  const initials = (user.first_name?.[0] || '') + (user.last_name?.[0] || '');
  el.innerHTML = `
    <div class="profile-grid">
      <div class="profile-card" style="text-align:center">
        <div class="profile-avatar-big">${initials}</div>
        <h3 style="font-size:18px;font-weight:700">${user.first_name} ${user.last_name}</h3>
        <p style="color:#64748b;font-size:14px;margin-bottom:4px">${user.email}</p>
        <p style="color:#64748b;font-size:13px">${user.role === 'user' ? 'Étudiant' : user.role}</p>
        <div style="margin-top:20px;padding:16px;background:#f8fafc;border-radius:12px;text-align:left">
          <div style="font-size:12px;color:#94a3b8;font-weight:700;text-transform:uppercase;margin-bottom:12px">Statistiques</div>
          <div style="display:flex;justify-content:space-between;font-size:13px;margin-bottom:8px"><span>Formations</span><strong>${enrollments.length}</strong></div>
          <div style="display:flex;justify-content:space-between;font-size:13px;margin-bottom:8px"><span>Certificats</span><strong>${enrollments.filter(e=>e.certificate_issued).length}</strong></div>
          <div style="display:flex;justify-content:space-between;font-size:13px"><span>Solde CPF</span><strong style="color:#6366f1">${(user.cpf_balance||0)}€</strong></div>
        </div>
      </div>
      <div class="profile-card">
        <h3 style="font-size:17px;font-weight:700;margin-bottom:24px">Informations personnelles</h3>
        <form onsubmit="saveProfile(event)">
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:16px">
            <div class="form-group"><label>Prénom</label><input type="text" class="form-input" value="${user.first_name}" id="pFirstName"/></div>
            <div class="form-group"><label>Nom</label><input type="text" class="form-input" value="${user.last_name}" id="pLastName"/></div>
          </div>
          <div class="form-group" style="margin-bottom:16px"><label>Email</label><input type="email" class="form-input" value="${user.email}" id="pEmail"/></div>
          <div class="form-group" style="margin-bottom:16px"><label>Téléphone</label><input type="tel" class="form-input" value="${user.phone || ''}" id="pPhone"/></div>
          <div class="form-group" style="margin-bottom:16px"><label>Adresse</label><input type="text" class="form-input" value="${user.address || ''}" id="pAddress"/></div>
          <div class="form-group" style="margin-bottom:24px"><label>Numéro CPF (Sécurité Sociale)</label><input type="text" class="form-input" value="${user.cpf_number || ''}" id="pCpfNumber" placeholder="1 23 45 67 890 123 45"/></div>
          <div id="profileMsg" style="display:none" class="form-success"></div>
          <button type="submit" class="btn-submit"><i class="fas fa-save"></i> Sauvegarder</button>
        </form>
      </div>
    </div>`;
}

async function saveProfile(e) {
  e.preventDefault();
  const updates = { first_name: document.getElementById('pFirstName').value, last_name: document.getElementById('pLastName').value, email: document.getElementById('pEmail').value, phone: document.getElementById('pPhone').value, address: document.getElementById('pAddress').value, cpf_number: document.getElementById('pCpfNumber').value };
  try {
    await fetch(`tables/users/${user.id}`, { method: 'PATCH', headers: {'Content-Type':'application/json'}, body: JSON.stringify(updates) });
    Object.assign(user, updates);
    localStorage.setItem('fp_user', JSON.stringify(user));
    const msg = document.getElementById('profileMsg');
    msg.innerHTML = '<i class="fas fa-check-circle"></i> Profil mis à jour !';
    msg.style.display = 'flex';
    setTimeout(() => msg.style.display = 'none', 3000);
  } catch(e) { alert('Erreur de sauvegarde.'); }
}

// ===== RETRACTATION PAGE =====
function loadRetractationPage() {
  const el = document.getElementById('retractationContent');
  const now = new Date();
  const retractionEnrollments = enrollments.filter(e => e.retraction_deadline);
  el.innerHTML = `
    <div class="dash-card" style="margin-bottom:20px;border-left:4px solid #6366f1">
      <h3 style="font-size:17px;font-weight:700;margin-bottom:12px"><i class="fas fa-info-circle" style="color:#6366f1"></i> Droit de rétractation – 14 jours</h3>
      <p style="font-size:14px;color:#64748b;line-height:1.8">Conformément à l'article L221-18 du Code de la consommation, vous disposez d'un délai de <strong>14 jours calendaires</strong> à compter de la date de souscription pour exercer votre droit de rétractation, sans avoir à justifier de motifs ni payer de pénalités. Le remboursement sera effectué dans les <strong>14 jours</strong> suivant la réception de votre demande.</p>
    </div>
    ${retractionEnrollments.length ? retractionEnrollments.map(e => {
      const c = getCourse(e.course_id);
      const deadline = new Date(e.retraction_deadline);
      const active = deadline > now && !e.retraction_requested;
      const daysLeft = Math.ceil((deadline - now) / (1000 * 60 * 60 * 24));
      return `<div class="dash-card" style="margin-bottom:12px;border-left:4px solid ${e.retraction_requested ? '#10b981' : active ? '#f59e0b' : '#e2e8f0'}">
        <div style="display:flex;align-items:flex-start;justify-content:space-between;flex-wrap:wrap;gap:12px">
          <div>
            <h3 style="font-size:16px;font-weight:700;margin-bottom:6px">${c.title || 'Formation'}</h3>
            <p style="font-size:13px;color:#64748b">Inscrit le ${new Date(e.enrolled_at).toLocaleDateString('fr-FR')} • ${e.payment_method?.toUpperCase()}</p>
            <p style="font-size:13px;margin-top:6px">Délai expire le : <strong>${deadline.toLocaleDateString('fr-FR')}</strong></p>
            ${active ? `<p style="font-size:13px;font-weight:700;color:${daysLeft <= 3 ? '#ef4444' : '#f59e0b'};margin-top:4px"><i class="fas fa-clock"></i> ${daysLeft} jour${daysLeft > 1 ? 's' : ''} restant${daysLeft > 1 ? 's' : ''}</p>` : ''}
          </div>
          <div>
            ${e.retraction_requested ? '<span style="background:#dcfce7;color:#16a34a;padding:8px 16px;border-radius:50px;font-size:13px;font-weight:700"><i class="fas fa-check"></i> Rétractation demandée</span>' :
              active ? `<button class="btn-retract" style="padding:10px 20px;font-size:14px" onclick="requestRetraction('${e.id}')"><i class="fas fa-undo"></i> Exercer mon droit</button>` :
              '<span style="background:#f1f5f9;color:#94a3b8;padding:8px 16px;border-radius:50px;font-size:13px;font-weight:700"><i class="fas fa-lock"></i> Délai expiré</span>'}
          </div>
        </div>
      </div>`;
    }).join('') : '<div class="empty-state"><i class="fas fa-shield-alt"></i><h3>Aucune formation</h3><p>Vos formations et leurs délais de rétractation apparaîtront ici.</p></div>'}`;
}

// ===== UTILS =====
function formatDate(ts) { if (!ts) return ''; return new Date(ts).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' }); }
function translateStatus(s) { const map = { pending: 'En attente', confirmed: 'Confirmé', completed: 'Terminé', cancelled: 'Annulé', active: 'Actif' }; return map[s] || s; }
function logout() { localStorage.removeItem('fp_user'); window.location.href = 'auth.html'; }

// ===== INIT =====
init();
