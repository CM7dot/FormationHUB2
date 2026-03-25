// ===== AUTH CHECK – ADMIN ONLY =====
const adminUser = JSON.parse(localStorage.getItem('fp_user') || 'null');
if (!adminUser || adminUser.role !== 'admin') {
  alert('Accès refusé. Vous devez être administrateur.');
  window.location.href = 'auth.html';
}

// ===== GLOBALS =====
let allUsers = [], allCourses = [], allEnrollments = [], allPayments = [], allAppointments = [], allDocuments = [], allCpfRequests = [];

// ===== INIT =====
function initAdmin() {
  const initials = (adminUser.first_name?.[0] || 'A') + (adminUser.last_name?.[0] || 'D');
  document.getElementById('adminAvatar').textContent = initials;
  document.getElementById('topbarAvatar').textContent = initials;
  document.getElementById('adminName').textContent = `${adminUser.first_name} ${adminUser.last_name}`;
  setupNav();
  loadAllData();
}

function setupNav() {
  document.querySelectorAll('.nav-item[data-page]').forEach(item => {
    item.addEventListener('click', e => { e.preventDefault(); showPage(item.dataset.page); });
  });
}

function toggleSidebar() {
  document.getElementById('sidebar').classList.toggle('open');
  document.getElementById('sidebar').classList.toggle('collapsed');
  document.querySelector('.dash-main').classList.toggle('expanded');
}

// ===== LOAD ALL DATA =====
async function loadAllData() {
  try {
    const [usersRes, coursesRes, enrollmentsRes, paymentsRes, appointmentsRes, documentsRes] = await Promise.all([
      fetch('tables/users?limit=100'), fetch('tables/courses?limit=100'),
      fetch('tables/enrollments?limit=100'), fetch('tables/payments?limit=100'),
      fetch('tables/appointments?limit=100'), fetch('tables/documents?limit=100')
    ]);
    const [uData, cData, eData, pData, aData, dData] = await Promise.all([
      usersRes.json(), coursesRes.json(), enrollmentsRes.json(),
      paymentsRes.json(), appointmentsRes.json(), documentsRes.json()
    ]);
    allUsers = uData.data || [];
    allCourses = cData.data || [];
    allEnrollments = eData.data || [];
    allPayments = pData.data || [];
    allAppointments = aData.data || [];
    allDocuments = dData.data || [];

    // Update badges
    document.getElementById('badgeUsers').textContent = allUsers.length;
    document.getElementById('badgeCourses').textContent = allCourses.length;
    document.getElementById('badgeEnrollments').textContent = allEnrollments.filter(e => e.status === 'pending').length;
    document.getElementById('badgeDocs').textContent = allDocuments.filter(d => d.status === 'pending').length;

    renderOverview();
  } catch(e) { console.error('Erreur chargement données:', e); }
}

// ===== OVERVIEW =====
function renderOverview() {
  const totalRevenue = allPayments.filter(p => p.status === 'paid').reduce((s, p) => s + (p.amount || 0), 0);
  document.getElementById('ovUsers').textContent = allUsers.length;
  document.getElementById('ovEnrollments').textContent = allEnrollments.length;
  document.getElementById('ovRevenue').textContent = totalRevenue.toLocaleString('fr-FR') + ' €';
  document.getElementById('ovCourses').textContent = allCourses.filter(c => c.is_published).length;
  renderCharts();
  renderRecentActivity();
}

function renderCharts() {
  // Enrollments by course
  const ctx1 = document.getElementById('enrollChart');
  if (ctx1) {
    const courseNames = allCourses.map(c => c.title?.substring(0, 20) + '...' || 'Formation');
    const enrollCounts = allCourses.map(c => allEnrollments.filter(e => e.course_id === c.id).length);
    new Chart(ctx1, {
      type: 'bar',
      data: { labels: courseNames, datasets: [{ label: 'Inscriptions', data: enrollCounts, backgroundColor: ['#6366f1','#06b6d4','#10b981','#f59e0b','#ef4444'], borderRadius: 8 }] },
      options: { plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, grid: { color: '#f1f5f9' } }, x: { grid: { display: false }, ticks: { font: { size: 11 } } } }, maintainAspectRatio: false }
    });
  }
  // Payments by method
  const ctx2 = document.getElementById('payChart');
  if (ctx2) {
    const methods = { stripe: 0, alma: 0, cpf: 0, manual: 0 };
    allPayments.forEach(p => { if (methods[p.provider] !== undefined) methods[p.provider]++; });
    new Chart(ctx2, {
      type: 'doughnut',
      data: { labels: ['Stripe', 'Alma', 'CPF', 'Manuel'], datasets: [{ data: Object.values(methods), backgroundColor: ['#6366f1','#06b6d4','#10b981','#94a3b8'], borderWidth: 0 }] },
      options: { plugins: { legend: { position: 'bottom' } }, cutout: '65%', maintainAspectRatio: false }
    });
  }
}

function renderRecentActivity() {
  const el = document.getElementById('recentActivity');
  const activities = [];
  allEnrollments.slice(-5).reverse().forEach(e => {
    const u = allUsers.find(x => x.id === e.user_id) || {};
    const c = allCourses.find(x => x.id === e.course_id) || {};
    activities.push({ icon: 'fas fa-user-graduate', color: '#6366f1', text: `<strong>${u.first_name || 'Utilisateur'} ${u.last_name || ''}</strong> s'est inscrit à <strong>${c.title || 'une formation'}</strong>`, date: e.enrolled_at || e.created_at });
  });
  allDocuments.filter(d => d.status === 'pending').slice(-3).forEach(d => {
    const u = allUsers.find(x => x.id === d.user_id) || {};
    activities.push({ icon: 'fas fa-file-upload', color: '#f59e0b', text: `<strong>${u.first_name || 'Utilisateur'}</strong> a déposé un document : <strong>${d.filename}</strong>`, date: d.created_at });
  });
  activities.sort((a, b) => new Date(b.date) - new Date(a.date));
  if (!activities.length) { el.innerHTML = '<p style="text-align:center;color:#94a3b8;padding:20px">Aucune activité récente</p>'; return; }
  el.innerHTML = activities.slice(0, 8).map(a => `
    <div style="display:flex;align-items:flex-start;gap:12px;padding:14px 0;border-bottom:1px solid #f1f5f9">
      <div style="width:36px;height:36px;border-radius:50%;background:${a.color}20;display:flex;align-items:center;justify-content:center;color:${a.color};flex-shrink:0">
        <i class="${a.icon}"></i>
      </div>
      <div style="flex:1">
        <div style="font-size:13px;color:#334155">${a.text}</div>
        <div style="font-size:11px;color:#94a3b8;margin-top:3px">${formatDate(a.date)}</div>
      </div>
    </div>`).join('');
}

// ===== PAGE ROUTING =====
function showPage(page) {
  document.querySelectorAll('.dash-page').forEach(p => p.style.display = 'none');
  document.querySelectorAll('.nav-item').forEach(i => i.classList.remove('active'));
  const el = document.getElementById(`page-${page}`);
  if (el) el.style.display = '';
  document.querySelector(`[data-page="${page}"]`)?.classList.add('active');
  const labels = { overview:'Vue d\'ensemble', users:'Utilisateurs', courses:'Formations', enrollments:'Inscriptions', payments:'Paiements', appointments:'Rendez-vous', documents:'Documents', cpf:'Dossiers CPF', retractations:'Rétractations' };
  document.getElementById('breadcrumb').textContent = labels[page] || page;
  const loaders = { users: renderUsersTable, courses: renderCoursesTable, enrollments: renderEnrollmentsTable, payments: renderPaymentsTable, appointments: renderAppointmentsTable, documents: renderDocumentsTable, cpf: renderCpfPage, retractations: renderRetractationsPage };
  if (loaders[page]) loaders[page]();
}

// ===== USERS TABLE =====
function renderUsersTable(filtered) {
  const users = filtered || allUsers;
  const tbody = document.getElementById('usersTableBody');
  if (!users.length) { tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;padding:40px;color:#94a3b8">Aucun utilisateur</td></tr>'; return; }
  tbody.innerHTML = users.map(u => {
    const initials = (u.first_name?.[0] || '') + (u.last_name?.[0] || '');
    const userEnrollments = allEnrollments.filter(e => e.user_id === u.id).length;
    const roleColors = { admin: 'badge-danger', trainer: 'badge-purple', user: 'badge-info' };
    return `<tr>
      <td><div class="user-cell"><div class="user-cell-av">${initials}</div><div><span class="user-cell-name">${u.first_name} ${u.last_name}</span><span class="user-cell-email">${u.phone || ''}</span></div></div></td>
      <td style="color:#334155">${u.email}</td>
      <td><span class="badge ${roleColors[u.role] || 'badge-gray'}">${u.role}</span></td>
      <td>${u.cpf_number ? `<span class="badge badge-success"><i class="fas fa-check"></i> ${u.cpf_number.substring(0,8)}...</span>` : '<span style="color:#94a3b8">—</span>'}</td>
      <td style="font-weight:700;color:#334155">${userEnrollments}</td>
      <td><span class="badge ${u.is_active ? 'badge-success' : 'badge-danger'}">${u.is_active ? 'Actif' : 'Inactif'}</span></td>
      <td><div class="action-btns">
        <button class="btn-action view" onclick="viewUser('${u.id}')" title="Voir"><i class="fas fa-eye"></i></button>
        <button class="btn-action edit" onclick="editUser('${u.id}')" title="Modifier"><i class="fas fa-edit"></i></button>
        <button class="btn-action delete" onclick="toggleUserActive('${u.id}','${u.is_active}')" title="${u.is_active ? 'Désactiver' : 'Activer'}"><i class="fas fa-${u.is_active ? 'ban' : 'check'}"></i></button>
      </div></td>
    </tr>`;
  }).join('');
}

function filterUsers() {
  const search = document.getElementById('userSearch')?.value.toLowerCase() || '';
  const role = document.getElementById('userRoleFilter')?.value || '';
  const filtered = allUsers.filter(u => {
    const matchSearch = !search || `${u.first_name} ${u.last_name} ${u.email}`.toLowerCase().includes(search);
    const matchRole = !role || u.role === role;
    return matchSearch && matchRole;
  });
  renderUsersTable(filtered);
}

async function toggleUserActive(userId, current) {
  if (!confirm(`${current === 'true' || current === true ? 'Désactiver' : 'Activer'} cet utilisateur ?`)) return;
  await fetch(`tables/users/${userId}`, { method: 'PATCH', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ is_active: !(current === 'true' || current === true) }) });
  await loadAllData(); renderUsersTable();
}

function viewUser(id) {
  const u = allUsers.find(x => x.id === id);
  if (!u) return;
  const userEnrollments = allEnrollments.filter(e => e.user_id === id);
  showAdminModal(`Profil – ${u.first_name} ${u.last_name}`, `
    <div style="text-align:center;padding:20px 0 24px">
      <div style="width:64px;height:64px;border-radius:50%;background:linear-gradient(135deg,#6366f1,#06b6d4);color:#fff;font-size:22px;font-weight:800;display:flex;align-items:center;justify-content:center;margin:0 auto 12px">${(u.first_name?.[0]||'')+(u.last_name?.[0]||'')}</div>
      <h3>${u.first_name} ${u.last_name}</h3><p style="color:#64748b">${u.email}</p>
    </div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
      ${[['Rôle',u.role],['Téléphone',u.phone||'N/A'],['CPF',u.cpf_number||'Non renseigné'],['Solde CPF',(u.cpf_balance||0)+'€'],['Formations',userEnrollments.length],['Statut',u.is_active?'Actif':'Inactif']].map(([k,v])=>`<div style="background:#f8fafc;border-radius:8px;padding:12px"><span style="font-size:11px;font-weight:700;color:#94a3b8;text-transform:uppercase">${k}</span><div style="font-size:14px;font-weight:600;margin-top:4px">${v}</div></div>`).join('')}
    </div>`);
}

function editUser(id) {
  const u = allUsers.find(x => x.id === id);
  if (!u) return;
  showAdminModal(`Modifier – ${u.first_name} ${u.last_name}`, `
    <form class="admin-form" onsubmit="saveUser(event,'${id}')">
      <div class="form-row-2"><div class="form-group"><label>Prénom</label><input type="text" id="euFirst" value="${u.first_name}"/></div><div class="form-group"><label>Nom</label><input type="text" id="euLast" value="${u.last_name}"/></div></div>
      <div class="form-group"><label>Email</label><input type="email" id="euEmail" value="${u.email}"/></div>
      <div class="form-group"><label>Téléphone</label><input type="text" id="euPhone" value="${u.phone||''}"/></div>
      <div class="form-group"><label>Rôle</label><select id="euRole"><option value="user" ${u.role==='user'?'selected':''}>Étudiant</option><option value="trainer" ${u.role==='trainer'?'selected':''}>Formateur</option><option value="admin" ${u.role==='admin'?'selected':''}>Admin</option></select></div>
      <div class="form-group"><label>Solde CPF (€)</label><input type="number" id="euCpf" value="${u.cpf_balance||0}"/></div>
      <button type="submit" class="btn-submit" style="margin-top:8px"><i class="fas fa-save"></i> Sauvegarder</button>
    </form>`);
}

async function saveUser(e, id) {
  e.preventDefault();
  const updates = { first_name: document.getElementById('euFirst').value, last_name: document.getElementById('euLast').value, email: document.getElementById('euEmail').value, phone: document.getElementById('euPhone').value, role: document.getElementById('euRole').value, cpf_balance: parseInt(document.getElementById('euCpf').value) || 0 };
  await fetch(`tables/users/${id}`, { method: 'PATCH', headers: {'Content-Type':'application/json'}, body: JSON.stringify(updates) });
  document.getElementById('adminModal').style.display = 'none';
  await loadAllData(); renderUsersTable();
}

function showAddUserModal() {
  showAdminModal('Ajouter un utilisateur', `
    <form class="admin-form" onsubmit="createUser(event)">
      <div class="form-row-2"><div class="form-group"><label>Prénom</label><input type="text" id="nuFirst" required/></div><div class="form-group"><label>Nom</label><input type="text" id="nuLast" required/></div></div>
      <div class="form-group"><label>Email</label><input type="email" id="nuEmail" required/></div>
      <div class="form-group"><label>Mot de passe</label><input type="password" id="nuPass" required/></div>
      <div class="form-group"><label>Téléphone</label><input type="tel" id="nuPhone"/></div>
      <div class="form-group"><label>Rôle</label><select id="nuRole"><option value="user">Étudiant</option><option value="trainer">Formateur</option><option value="admin">Admin</option></select></div>
      <div id="nuError" class="form-error" style="display:none"></div>
      <button type="submit" class="btn-submit"><i class="fas fa-user-plus"></i> Créer l'utilisateur</button>
    </form>`);
}

async function createUser(e) {
  e.preventDefault();
  const user = { first_name: document.getElementById('nuFirst').value, last_name: document.getElementById('nuLast').value, email: document.getElementById('nuEmail').value, password_hash: document.getElementById('nuPass').value, phone: document.getElementById('nuPhone').value, role: document.getElementById('nuRole').value, is_active: true, email_verified: true, cpf_balance: 0 };
  try {
    await fetch('tables/users', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(user) });
    document.getElementById('adminModal').style.display = 'none';
    await loadAllData(); renderUsersTable();
  } catch(err) { document.getElementById('nuError').innerHTML = 'Erreur de création'; document.getElementById('nuError').style.display = 'flex'; }
}

// ===== COURSES TABLE =====
function renderCoursesTable() {
  const tbody = document.getElementById('coursesTableBody');
  tbody.innerHTML = allCourses.map(c => {
    const enrollCount = allEnrollments.filter(e => e.course_id === c.id).length;
    return `<tr>
      <td><div style="display:flex;align-items:center;gap:10px"><img src="${c.thumbnail}" style="width:40px;height:40px;border-radius:8px;object-fit:cover"/><div><div style="font-weight:700;color:#0f172a;font-size:13px">${c.title}</div><div style="font-size:11px;color:#94a3b8">${c.duration_hours}h • ${c.level}</div></div></div></td>
      <td><span class="badge badge-purple">${c.category}</span></td>
      <td style="font-weight:700">${(c.price||0).toLocaleString('fr-FR')} €</td>
      <td>${c.cpf_eligible ? '<span class="badge badge-success"><i class="fas fa-check"></i> CPF</span>' : '<span style="color:#94a3b8">—</span>'}</td>
      <td style="font-weight:700;color:#334155">${enrollCount}</td>
      <td><span style="color:#f59e0b;font-size:14px">★</span> ${c.rating || 4.8}</td>
      <td><span class="badge ${c.is_published ? 'badge-success' : 'badge-warning'}">${c.is_published ? 'Publié' : 'Brouillon'}</span></td>
      <td><div class="action-btns">
        <button class="btn-action view" onclick="window.location='course.html?id=${c.id}'" title="Voir"><i class="fas fa-eye"></i></button>
        <button class="btn-action edit" onclick="editCourse('${c.id}')" title="Modifier"><i class="fas fa-edit"></i></button>
        <button class="btn-action ${c.is_published ? 'delete' : 'approve'}" onclick="toggleCoursePublished('${c.id}','${c.is_published}')" title="${c.is_published ? 'Dépublier' : 'Publier'}"><i class="fas fa-${c.is_published ? 'eye-slash' : 'eye'}"></i></button>
      </div></td>
    </tr>`;
  }).join('');
}

async function toggleCoursePublished(id, current) {
  await fetch(`tables/courses/${id}`, { method: 'PATCH', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ is_published: !(current === 'true' || current === true) }) });
  await loadAllData(); renderCoursesTable();
}

function editCourse(id) {
  const c = allCourses.find(x => x.id === id);
  if (!c) return;
  showAdminModal(`Modifier – ${c.title}`, `
    <form class="admin-form" onsubmit="saveCourse(event,'${id}')">
      <div class="form-group"><label>Titre</label><input type="text" id="ecTitle" value="${c.title}"/></div>
      <div class="form-row-2"><div class="form-group"><label>Prix (€)</label><input type="number" id="ecPrice" value="${c.price}"/></div><div class="form-group"><label>Mensualités (€)</label><input type="number" id="ecPriceInst" value="${c.price_installments}"/></div></div>
      <div class="form-row-2"><div class="form-group"><label>Durée (h)</label><input type="number" id="ecDuration" value="${c.duration_hours}"/></div><div class="form-group"><label>Niveau</label><select id="ecLevel"><option ${c.level==='Débutant'?'selected':''}>Débutant</option><option ${c.level==='Intermédiaire'?'selected':''}>Intermédiaire</option><option ${c.level==='Avancé'?'selected':''}>Avancé</option><option ${c.level==='Expert'?'selected':''}>Expert</option></select></div></div>
      <div class="form-group"><label>Éligible CPF</label><select id="ecCpf"><option value="true" ${c.cpf_eligible?'selected':''}>Oui</option><option value="false" ${!c.cpf_eligible?'selected':''}>Non</option></select></div>
      <div class="form-group"><label>Code CPF (RS/RNCP)</label><input type="text" id="ecCpfCode" value="${c.cpf_code||''}"/></div>
      <button type="submit" class="btn-submit"><i class="fas fa-save"></i> Sauvegarder</button>
    </form>`);
}

async function saveCourse(e, id) {
  e.preventDefault();
  await fetch(`tables/courses/${id}`, { method: 'PATCH', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ title: document.getElementById('ecTitle').value, price: parseInt(document.getElementById('ecPrice').value), price_installments: parseInt(document.getElementById('ecPriceInst').value), duration_hours: parseInt(document.getElementById('ecDuration').value), level: document.getElementById('ecLevel').value, cpf_eligible: document.getElementById('ecCpf').value === 'true', cpf_code: document.getElementById('ecCpfCode').value }) });
  document.getElementById('adminModal').style.display = 'none';
  await loadAllData(); renderCoursesTable();
}

function showAddCourseModal() {
  showAdminModal('Nouvelle formation', `
    <form class="admin-form" onsubmit="createCourse(event)">
      <div class="form-group"><label>Titre</label><input type="text" id="ncTitle" required/></div>
      <div class="form-group"><label>Description courte</label><textarea id="ncDesc" rows="2"></textarea></div>
      <div class="form-row-2"><div class="form-group"><label>Prix (€)</label><input type="number" id="ncPrice" required/></div><div class="form-group"><label>Catégorie</label><select id="ncCat"><option>Marketing</option><option>Management</option><option>Informatique</option><option>Finance</option><option>Communication</option></select></div></div>
      <div class="form-row-2"><div class="form-group"><label>Durée (h)</label><input type="number" id="ncDuration"/></div><div class="form-group"><label>Niveau</label><select id="ncLevel"><option>Débutant</option><option>Intermédiaire</option><option>Avancé</option><option>Expert</option></select></div></div>
      <div class="form-group"><label>CPF Éligible</label><select id="ncCpf"><option value="true">Oui</option><option value="false">Non</option></select></div>
      <div class="form-group"><label>Code CPF</label><input type="text" id="ncCpfCode" placeholder="RS1234"/></div>
      <div class="form-group"><label>URL Image</label><input type="url" id="ncThumb" placeholder="https://..."/></div>
      <button type="submit" class="btn-submit"><i class="fas fa-plus"></i> Créer la formation</button>
    </form>`);
}

async function createCourse(e) {
  e.preventDefault();
  const price = parseInt(document.getElementById('ncPrice').value) || 0;
  await fetch('tables/courses', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ title: document.getElementById('ncTitle').value, short_description: document.getElementById('ncDesc').value, price, price_installments: Math.round(price / 3), installments_count: 3, category: document.getElementById('ncCat').value, duration_hours: parseInt(document.getElementById('ncDuration').value)||0, level: document.getElementById('ncLevel').value, cpf_eligible: document.getElementById('ncCpf').value === 'true', cpf_code: document.getElementById('ncCpfCode').value, thumbnail: document.getElementById('ncThumb').value, trainer_name: adminUser.first_name + ' ' + adminUser.last_name, is_published: false, students_count: 0, rating: 0 }) });
  document.getElementById('adminModal').style.display = 'none';
  await loadAllData(); renderCoursesTable();
}

// ===== ENROLLMENTS TABLE =====
function renderEnrollmentsTable(filtered) {
  const enrollments = filtered || allEnrollments;
  const tbody = document.getElementById('enrollmentsTableBody');
  tbody.innerHTML = enrollments.map(e => {
    const u = allUsers.find(x => x.id === e.user_id) || {};
    const c = allCourses.find(x => x.id === e.course_id) || {};
    const now = new Date();
    const deadline = e.retraction_deadline ? new Date(e.retraction_deadline) : null;
    const canRetract = deadline && deadline > now && !e.retraction_requested;
    const statusColors = { active: 'badge-success', pending: 'badge-warning', completed: 'badge-info', retracted: 'badge-danger', cancelled: 'badge-gray' };
    return `<tr>
      <td><div class="user-cell"><div class="user-cell-av">${(u.first_name?.[0]||'')+(u.last_name?.[0]||'')}</div><div><span class="user-cell-name">${u.first_name||''} ${u.last_name||''}</span></div></div></td>
      <td style="font-size:12px;max-width:160px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${c.title||'—'}</td>
      <td><span class="badge ${statusColors[e.status]||'badge-gray'}">${e.status}</span></td>
      <td><span class="badge ${e.payment_status==='paid'?'badge-success':e.payment_status==='pending'?'badge-warning':'badge-danger'}">${e.payment_method?.toUpperCase()||'—'} • ${e.payment_status||''}</span></td>
      <td><div class="progress-cell"><div class="pct">${e.completion_percentage||0}%</div><div class="progress-bar"><div class="progress-fill" style="width:${e.completion_percentage||0}%"></div></div></div></td>
      <td>${canRetract ? `<span class="badge badge-warning"><i class="fas fa-clock"></i> ${Math.ceil((deadline-now)/(86400000))}j</span>` : e.retraction_requested ? '<span class="badge badge-danger">Demandée</span>' : '<span style="color:#94a3b8;font-size:12px">Expiré</span>'}</td>
      <td><div class="action-btns">
        ${e.status === 'pending' ? `<button class="btn-action approve" onclick="approveEnrollment('${e.id}')" title="Valider"><i class="fas fa-check"></i></button>` : ''}
        ${e.retraction_requested ? `<button class="btn-action approve" onclick="processRetraction('${e.id}')" title="Traiter la rétractation"><i class="fas fa-undo"></i></button>` : ''}
        <button class="btn-action delete" onclick="cancelEnrollment('${e.id}')" title="Annuler"><i class="fas fa-times"></i></button>
      </div></td>
    </tr>`;
  }).join('');
}

function filterEnrollments() {
  const status = document.getElementById('enrollStatusFilter')?.value || '';
  const filtered = !status ? allEnrollments : allEnrollments.filter(e => e.status === status);
  renderEnrollmentsTable(filtered);
}

async function approveEnrollment(id) {
  await fetch(`tables/enrollments/${id}`, { method: 'PATCH', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ status: 'active', payment_status: 'paid' }) });
  await loadAllData(); renderEnrollmentsTable();
}

async function cancelEnrollment(id) {
  if (!confirm('Annuler cette inscription ?')) return;
  await fetch(`tables/enrollments/${id}`, { method: 'PATCH', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ status: 'cancelled' }) });
  await loadAllData(); renderEnrollmentsTable();
}

async function processRetraction(id) {
  if (!confirm('Confirmer le remboursement pour cette rétractation ?')) return;
  const e = allEnrollments.find(x => x.id === id);
  await fetch(`tables/enrollments/${id}`, { method: 'PATCH', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ status: 'retracted', payment_status: 'refunded' }) });
  if (e?.user_id) {
    await fetch('tables/notifications', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ user_id: e.user_id, title: 'Rétractation confirmée', message: 'Votre remboursement a été validé. Vous serez remboursé sous 5-7 jours ouvrés.', type: 'success', is_read: false }) });
  }
  await loadAllData(); renderEnrollmentsTable();
  alert('✅ Rétractation traitée. Notification envoyée à l\'étudiant.');
}

// ===== PAYMENTS TABLE =====
function renderPaymentsTable() {
  const tbody = document.getElementById('paymentsTableBody');
  tbody.innerHTML = allPayments.map(p => {
    const u = allUsers.find(x => x.id === p.user_id) || {};
    const c = allCourses.find(x => x.id === p.course_id) || {};
    const icons = { stripe: '💳', alma: 'Alma', cpf: '💰', manual: '🏦' };
    return `<tr>
      <td><div class="user-cell"><div class="user-cell-av">${(u.first_name?.[0]||'')+(u.last_name?.[0]||'')}</div><div><span class="user-cell-name">${u.first_name||''} ${u.last_name||''}</span></div></div></td>
      <td style="font-size:12px;max-width:140px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${c.title||'—'}</td>
      <td><span style="font-weight:700">${icons[p.provider]||'💳'} ${p.provider?.toUpperCase()}</span></td>
      <td style="font-weight:800;font-size:15px">${(p.amount||0).toLocaleString('fr-FR')} €</td>
      <td>${p.installments > 1 ? `${p.installments}x de ${Math.round(p.amount/p.installments)}€` : 'Comptant'}</td>
      <td><span class="badge ${p.status==='paid'?'badge-success':p.status==='partial'?'badge-info':p.status==='refunded'?'badge-danger':'badge-warning'}">${p.status}</span></td>
      <td style="font-size:12px;color:#64748b">${formatDate(p.created_at)}</td>
    </tr>`;
  }).join('');
}

// ===== APPOINTMENTS TABLE =====
function renderAppointmentsTable() {
  const tbody = document.getElementById('appointmentsTableBody');
  tbody.innerHTML = allAppointments.map(a => {
    const u = allUsers.find(x => x.id === a.user_id) || {};
    const c = allCourses.find(x => x.id === a.course_id) || {};
    const d = new Date(a.scheduled_at);
    return `<tr>
      <td><div class="user-cell"><div class="user-cell-av">${(u.first_name?.[0]||'')+(u.last_name?.[0]||'')}</div><span class="user-cell-name">${u.first_name||''} ${u.last_name||''}</span></div></td>
      <td><span class="badge badge-purple">${a.type}</span></td>
      <td style="font-size:12px">${c.title?.substring(0,30)||'—'}</td>
      <td style="font-size:13px;font-weight:600">${d.toLocaleDateString('fr-FR')} ${d.toLocaleTimeString('fr',{hour:'2-digit',minute:'2-digit'})}</td>
      <td>${a.duration_minutes} min</td>
      <td><span class="badge ${a.status==='confirmed'?'badge-success':a.status==='pending'?'badge-warning':a.status==='completed'?'badge-info':'badge-danger'}">${a.status}</span></td>
      <td><div class="action-btns">
        ${a.status === 'pending' ? `<button class="btn-action approve" onclick="confirmApt('${a.id}')" title="Confirmer"><i class="fas fa-check"></i></button>` : ''}
        <button class="btn-action edit" onclick="editApt('${a.id}')" title="Modifier"><i class="fas fa-edit"></i></button>
      </div></td>
    </tr>`;
  }).join('');
}

async function confirmApt(id) {
  const a = allAppointments.find(x => x.id === id);
  await fetch(`tables/appointments/${id}`, { method: 'PATCH', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ status: 'confirmed' }) });
  if (a?.user_id) await fetch('tables/notifications', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ user_id: a.user_id, title: 'Rendez-vous confirmé !', message: `Votre ${a.type} du ${new Date(a.scheduled_at).toLocaleDateString('fr-FR')} a été confirmé.`, type: 'success', is_read: false }) });
  await loadAllData(); renderAppointmentsTable();
}

function editApt(id) {
  const a = allAppointments.find(x => x.id === id);
  if (!a) return;
  showAdminModal('Modifier le rendez-vous', `
    <form class="admin-form" onsubmit="saveApt(event,'${id}')">
      <div class="form-group"><label>Titre</label><input type="text" id="eaTitle" value="${a.title}"/></div>
      <div class="form-group"><label>Date et heure</label><input type="datetime-local" id="eaDate" value="${a.scheduled_at?.substring(0,16)||''}"/></div>
      <div class="form-group"><label>URL réunion</label><input type="url" id="eaUrl" value="${a.meeting_url||''}" placeholder="https://meet.google.com/..."/></div>
      <div class="form-group"><label>Statut</label><select id="eaStatus"><option value="pending" ${a.status==='pending'?'selected':''}>En attente</option><option value="confirmed" ${a.status==='confirmed'?'selected':''}>Confirmé</option><option value="completed" ${a.status==='completed'?'selected':''}>Terminé</option><option value="cancelled" ${a.status==='cancelled'?'selected':''}>Annulé</option></select></div>
      <div class="form-group"><label>Notes</label><textarea id="eaNotes" rows="3">${a.notes||''}</textarea></div>
      <button type="submit" class="btn-submit"><i class="fas fa-save"></i> Sauvegarder</button>
    </form>`);
}

async function saveApt(e, id) {
  e.preventDefault();
  await fetch(`tables/appointments/${id}`, { method: 'PATCH', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ title: document.getElementById('eaTitle').value, scheduled_at: new Date(document.getElementById('eaDate').value).toISOString(), meeting_url: document.getElementById('eaUrl').value, status: document.getElementById('eaStatus').value, notes: document.getElementById('eaNotes').value }) });
  document.getElementById('adminModal').style.display = 'none';
  await loadAllData(); renderAppointmentsTable();
}

// ===== DOCUMENTS TABLE =====
function renderDocumentsTable() {
  const tbody = document.getElementById('documentsTableBody');
  const pending = allDocuments.filter(d => d.status === 'pending' || !d.status);
  const others = allDocuments.filter(d => d.status && d.status !== 'pending');
  const docs = [...pending, ...others];
  tbody.innerHTML = docs.map(d => {
    const u = allUsers.find(x => x.id === d.user_id) || {};
    const catIcons = { identity: '🪪', diploma: '🎓', cpf: '💰', assignment: '📝', certificate: '🏆', other: '📄' };
    return `<tr ${!d.status || d.status === 'pending' ? 'style="background:#fffbeb"' : ''}>
      <td><div class="user-cell"><div class="user-cell-av">${(u.first_name?.[0]||'')+(u.last_name?.[0]||'')}</div><span class="user-cell-name">${u.first_name||''} ${u.last_name||''}</span></div></td>
      <td style="font-weight:600">${catIcons[d.category]||'📄'} ${d.filename}</td>
      <td><span class="badge badge-purple">${d.category}</span></td>
      <td style="color:#64748b">${d.file_size ? d.file_size + ' Ko' : '—'}</td>
      <td><span class="badge ${d.status==='validated'?'badge-success':d.status==='rejected'?'badge-danger':'badge-warning'}">${d.status||'pending'}</span></td>
      <td style="font-size:12px;color:#64748b">${formatDate(d.created_at)}</td>
      <td><div class="action-btns">
        ${!d.status || d.status === 'pending' ? `
          <button class="btn-action approve" onclick="validateDoc('${d.id}','validated')" title="Valider"><i class="fas fa-check"></i></button>
          <button class="btn-action reject" onclick="validateDoc('${d.id}','rejected')" title="Refuser"><i class="fas fa-times"></i></button>
        ` : ''}
      </div></td>
    </tr>`;
  }).join('');
}

async function validateDoc(id, status) {
  const d = allDocuments.find(x => x.id === id);
  await fetch(`tables/documents/${id}`, { method: 'PATCH', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ status }) });
  if (d?.user_id) await fetch('tables/notifications', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ user_id: d.user_id, title: status === 'validated' ? 'Document validé ✅' : 'Document refusé ❌', message: `Votre document "${d.filename}" a été ${status === 'validated' ? 'validé' : 'refusé'}.`, type: status === 'validated' ? 'success' : 'error', is_read: false }) });
  await loadAllData(); renderDocumentsTable();
}

// ===== CPF PAGE =====
function renderCpfPage() {
  const el = document.getElementById('cpfDashboard');
  const cpfEnrollments = allEnrollments.filter(e => e.payment_method === 'cpf');
  const pendingCpf = cpfEnrollments.filter(e => e.payment_status === 'pending');
  el.innerHTML = `
    <div class="stats-grid" style="grid-template-columns:repeat(4,1fr);margin-bottom:24px">
      <div class="stat-card"><div class="stat-icon" style="background:linear-gradient(135deg,#f59e0b,#ef4444)"><i class="fas fa-wallet"></i></div><div class="stat-info"><span class="stat-val">${cpfEnrollments.length}</span><span class="stat-lbl">Dossiers CPF</span></div></div>
      <div class="stat-card"><div class="stat-icon" style="background:linear-gradient(135deg,#f59e0b,#dc2626)"><i class="fas fa-clock"></i></div><div class="stat-info"><span class="stat-val">${pendingCpf.length}</span><span class="stat-lbl">En attente</span></div></div>
      <div class="stat-card"><div class="stat-icon" style="background:linear-gradient(135deg,#10b981,#06b6d4)"><i class="fas fa-check-circle"></i></div><div class="stat-info"><span class="stat-val">${cpfEnrollments.filter(e=>e.payment_status==='paid').length}</span><span class="stat-lbl">Validés</span></div></div>
      <div class="stat-card"><div class="stat-icon" style="background:linear-gradient(135deg,#6366f1,#8b5cf6)"><i class="fas fa-euro-sign"></i></div><div class="stat-info"><span class="stat-val">${cpfEnrollments.reduce((s,e)=>s+(e.cpf_amount||0),0).toLocaleString('fr-FR')} €</span><span class="stat-lbl">Montant CPF total</span></div></div>
    </div>
    <div class="dash-card">
      <div class="card-header"><h3>Dossiers CPF en cours</h3></div>
      ${cpfEnrollments.map(e => {
        const u = allUsers.find(x => x.id === e.user_id) || {};
        const c = allCourses.find(x => x.id === e.course_id) || {};
        return `<div class="cpf-admin-card">
          <div class="cpf-admin-header">
            <div><strong>${u.first_name||''} ${u.last_name||''}</strong><div style="font-size:12px;color:#64748b;margin-top:2px">${u.cpf_number||'N° CPF non renseigné'} • ${c.title?.substring(0,40)||'—'}</div></div>
            <span class="badge ${e.payment_status==='paid'?'badge-success':e.payment_status==='pending'?'badge-warning':'badge-danger'}">${e.payment_status}</span>
          </div>
          <div style="display:flex;gap:12px;flex-wrap:wrap">
            <div style="font-size:13px;color:#64748b"><i class="fas fa-euro-sign" style="color:#6366f1"></i> ${(e.cpf_amount||e.amount_paid||0).toLocaleString('fr-FR')} € • Code: ${c.cpf_code||'RS/RNCP'}</div>
            ${e.payment_status==='pending'?`<button class="btn-primary btn-sm" onclick="approveCpf('${e.id}')"><i class="fas fa-check"></i> Valider le dossier</button>`:''}
          </div>
        </div>`;
      }).join('') || '<p style="text-align:center;color:#94a3b8;padding:20px">Aucun dossier CPF</p>'}
    </div>`;
}

async function approveCpf(id) {
  const e = allEnrollments.find(x => x.id === id);
  await fetch(`tables/enrollments/${id}`, { method: 'PATCH', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ payment_status: 'paid', status: 'active' }) });
  if (e?.user_id) await fetch('tables/notifications', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ user_id: e.user_id, title: 'Dossier CPF validé ! 🎉', message: 'Votre financement CPF a été validé. Vous pouvez maintenant accéder à votre formation.', type: 'success', is_read: false }) });
  await loadAllData(); renderCpfPage();
}

// ===== RETRACTATIONS PAGE =====
function renderRetractationsPage() {
  const el = document.getElementById('retractationsDashboard');
  const retractRequests = allEnrollments.filter(e => e.retraction_requested);
  const expiring = allEnrollments.filter(e => {
    if (!e.retraction_deadline || e.retraction_requested) return false;
    const d = new Date(e.retraction_deadline);
    const days = Math.ceil((d - new Date()) / 86400000);
    return days >= 0 && days <= 3;
  });
  el.innerHTML = `
    <div class="dash-card" style="margin-bottom:20px;border-left:4px solid #ef4444">
      <h3 style="font-size:17px;font-weight:700;margin-bottom:16px"><i class="fas fa-exclamation-triangle" style="color:#ef4444"></i> Demandes de rétractation (${retractRequests.length})</h3>
      ${retractRequests.length ? retractRequests.map(e => {
        const u = allUsers.find(x => x.id === e.user_id) || {};
        const c = allCourses.find(x => x.id === e.course_id) || {};
        return `<div class="retract-card ${e.payment_status==='refunded'?'processed':''}">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:12px">
            <div>
              <strong>${u.first_name||''} ${u.last_name||''}</strong> – ${c.title?.substring(0,40)||'—'}
              <div style="font-size:12px;color:#64748b;margin-top:4px">${u.email||''} • ${e.payment_method?.toUpperCase()||'—'} • ${(e.amount_paid||0).toLocaleString('fr-FR')} €</div>
              ${e.retraction_date ? `<div style="font-size:12px;color:#64748b">Demandé le ${formatDate(e.retraction_date)}</div>` : ''}
            </div>
            ${e.payment_status !== 'refunded' ? `<div style="display:flex;gap:8px"><button class="btn-primary btn-sm" onclick="processRetraction('${e.id}')"><i class="fas fa-undo"></i> Rembourser</button></div>` : '<span class="badge badge-success"><i class="fas fa-check"></i> Remboursé</span>'}
          </div>
        </div>`;
      }).join('') : '<p style="color:#94a3b8;padding:20px;text-align:center">Aucune demande de rétractation</p>'}
    </div>
    <div class="dash-card" style="border-left:4px solid #f59e0b">
      <h3 style="font-size:17px;font-weight:700;margin-bottom:16px"><i class="fas fa-clock" style="color:#f59e0b"></i> Délais expirant dans 3 jours (${expiring.length})</h3>
      ${expiring.map(e => {
        const u = allUsers.find(x => x.id === e.user_id) || {};
        const c = allCourses.find(x => x.id === e.course_id) || {};
        const days = Math.ceil((new Date(e.retraction_deadline) - new Date()) / 86400000);
        return `<div style="display:flex;justify-content:space-between;align-items:center;padding:12px;border:1px solid #fde68a;border-radius:10px;margin-bottom:8px;background:#fffbeb">
          <div>
            <strong>${u.first_name||''} ${u.last_name||''}</strong> – ${c.title?.substring(0,35)||'—'}
            <div style="font-size:12px;color:#a16207;margin-top:2px"><i class="fas fa-clock"></i> ${days} jour${days>1?'s':''} restant${days>1?'s':''}</div>
          </div>
          <span class="badge badge-warning">J-${days}</span>
        </div>`;
      }).join('') || '<p style="color:#94a3b8;padding:16px;text-align:center">Aucun délai proche</p>'}
    </div>`;
}

// ===== MODAL HELPER =====
function showAdminModal(title, body) {
  document.getElementById('adminModalTitle').textContent = title;
  document.getElementById('adminModalBody').innerHTML = body;
  document.getElementById('adminModal').style.display = 'flex';
}

// ===== UTILS =====
function formatDate(ts) { if (!ts) return '—'; return new Date(ts).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' }); }
function logout() { localStorage.removeItem('fp_user'); window.location.href = 'auth.html'; }

// ===== START =====
initAdmin();
