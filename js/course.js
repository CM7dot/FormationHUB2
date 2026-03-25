// ===== INIT =====
const urlParams = new URLSearchParams(window.location.search);
const courseId = urlParams.get('id') || 'course-001';
const currentUser = JSON.parse(localStorage.getItem('fp_user') || 'null');
let currentCourse = null, courseModules = [], enrollmentData = null;
let selectedPayMethod = 'stripe', selectedInstallments = 1;

// Auth display
if (currentUser) {
  document.getElementById('dashLink').style.display = 'inline-flex';
  document.getElementById('authLink').style.display = 'none';
}

// Navbar scroll
window.addEventListener('scroll', () => document.getElementById('navbar').classList.toggle('scrolled', window.scrollY > 20));

async function init() {
  try {
    // Load course
    const res = await fetch(`tables/courses/${courseId}`);
    currentCourse = await res.json();
    if (!currentCourse?.id) throw new Error('Course not found');
    // Load modules
    const modRes = await fetch(`tables/modules?limit=50`);
    const modData = await modRes.json();
    courseModules = (modData.data || []).filter(m => m.course_id === courseId).sort((a, b) => a.order - b.order);
    // Check enrollment
    if (currentUser) {
      const enrRes = await fetch(`tables/enrollments?limit=50`);
      const enrData = await enrRes.json();
      enrollmentData = (enrData.data || []).find(e => e.user_id === currentUser.id && e.course_id === courseId);
    }
    renderPage();
  } catch(e) { loadDemo(); }
}

function loadDemo() {
  currentCourse = {
    id: 'course-001', title: 'Marketing Digital & Réseaux Sociaux', slug: 'marketing-digital',
    short_description: 'Maîtrisez le marketing digital, les réseaux sociaux et le SEO pour booster votre business en ligne.',
    price: 990, price_installments: 330, installments_count: 3, cpf_eligible: true, cpf_code: 'RS6543',
    duration_hours: 35, level: 'Débutant', category: 'Marketing',
    thumbnail: 'https://images.unsplash.com/photo-1611162617213-7d7a39e9b1d7?w=600',
    trainer_id: 'trainer-001', trainer_name: 'Jean-Pierre Dubois',
    is_published: true, students_count: 248, rating: 4.8,
    prerequisites: 'Aucun prérequis nécessaire', certification: 'Certificat de compétence',
    objectives: 'Créer une stratégie marketing digital|Gérer les réseaux sociaux professionnellement|Maîtriser le SEO|Créer des publicités Google et Meta|Analyser les performances|Créer des contenus engageants'
  };
  courseModules = [
    {id:'m1', order:1, title:'Introduction au Marketing Digital', type:'video', duration_minutes:45, is_free_preview:true},
    {id:'m2', order:2, title:'Les Réseaux Sociaux Essentiels', type:'video', duration_minutes:60, is_free_preview:false},
    {id:'m3', order:3, title:'Quiz : Fondamentaux', type:'quiz', duration_minutes:20, is_free_preview:false},
    {id:'m4', order:4, title:'SEO & Référencement', type:'video', duration_minutes:75, is_free_preview:false},
    {id:'m5', order:5, title:'Création de Contenus', type:'pdf', duration_minutes:50, is_free_preview:false},
    {id:'m6', order:6, title:'Publicité Payante (Google Ads)', type:'video', duration_minutes:90, is_free_preview:false},
    {id:'m7', order:7, title:'Examen Final', type:'quiz', duration_minutes:30, is_free_preview:false},
  ];
  renderPage();
}

function renderPage() {
  document.title = `${currentCourse.title} – FormaPlus`;
  // Hero
  document.getElementById('heroCategory').textContent = currentCourse.category;
  document.getElementById('heroTitle').textContent = currentCourse.title;
  document.getElementById('heroDesc').textContent = currentCourse.short_description;
  if (currentCourse.cpf_eligible) document.getElementById('cpfHeroBadge').style.display = 'inline-flex';
  document.getElementById('heroMeta').innerHTML = `
    <span><i class="fas fa-star"></i> <strong>${currentCourse.rating || 4.8}</strong> (${currentCourse.students_count} avis)</span>
    <span><i class="fas fa-users"></i> ${currentCourse.students_count} étudiants</span>
    <span><i class="fas fa-clock"></i> ${currentCourse.duration_hours}h de formation</span>
    <span><i class="fas fa-layer-group"></i> Niveau ${currentCourse.level}</span>
    <span><i class="fas fa-certificate"></i> ${currentCourse.certification || 'Certificat'}</span>`;
  document.getElementById('heroTrainer').innerHTML = `
    <div class="trainer-av-sm">JD</div>
    <div><strong>${currentCourse.trainer_name}</strong><span>Formateur expert</span></div>`;
  renderHeroCard();
  renderObjectives();
  renderProgramme();
  renderTrainer();
  renderRightCard();
}

function renderHeroCard() {
  document.getElementById('heroImg').src = currentCourse.thumbnail;
  const enrolled = !!enrollmentData;
  document.getElementById('heroCardBody').innerHTML = `
    <div class="hero-price">${currentCourse.price.toLocaleString('fr-FR')} €</div>
    <div class="hero-price-sub">ou ${currentCourse.price_installments}€ x ${currentCourse.installments_count} sans frais</div>
    ${enrolled
      ? `<a href="dashboard.html" class="hero-enroll-btn" style="text-decoration:none"><i class="fas fa-play"></i> Accéder à ma formation</a>`
      : `<button class="hero-enroll-btn" onclick="openPayment()"><i class="fas fa-graduation-cap"></i> S'inscrire maintenant</button>
         ${currentCourse.cpf_eligible ? `<button class="cpf-btn" onclick="openPayment('cpf')"><i class="fas fa-wallet"></i> Financer avec mon CPF</button>` : ''}`
    }
    <div class="hero-includes">
      <h4>Ce qui est inclus</h4>
      <ul>
        <li><i class="fas fa-infinity"></i> Accès à vie à la formation</li>
        <li><i class="fas fa-mobile-alt"></i> Compatible mobile & tablette</li>
        <li><i class="fas fa-certificate"></i> Certificat de réussite</li>
        <li><i class="fas fa-calendar-check"></i> Coaching individuel inclus</li>
        <li><i class="fas fa-headset"></i> Support formateur dédié</li>
        ${currentCourse.cpf_eligible ? `<li><i class="fas fa-wallet"></i> Éligible CPF (${currentCourse.cpf_code})</li>` : ''}
      </ul>
    </div>
    <div class="retraction-note"><i class="fas fa-shield-alt"></i> <span><strong>14 jours</strong> pour changer d'avis, remboursé intégralement</span></div>`;
}

function renderObjectives() {
  if (!currentCourse.objectives) return;
  const objectives = currentCourse.objectives.split('|');
  document.getElementById('courseObjectives').innerHTML = `<div class="objectives-list">` +
    objectives.map(o => `<div class="objective-item"><i class="fas fa-check-circle"></i> <span>${o.trim()}</span></div>`).join('') + '</div>';
}

function renderProgramme() {
  const el = document.getElementById('courseProgramme');
  el.innerHTML = courseModules.map((m, i) => {
    const icons = { video: 'fa-play-circle', quiz: 'fa-question-circle', pdf: 'fa-file-pdf', live: 'fa-video', assignment: 'fa-pencil-alt' };
    const colors = { video: 'video', quiz: 'quiz', pdf: 'pdf', live: 'live' };
    return `<div class="programme-module">
      <div class="module-header">
        <div class="module-num">${i + 1}</div>
        <div class="module-header-info">
          <div>${m.title}</div>
          <div class="module-duration-sm"><i class="fas fa-clock"></i> ${m.duration_minutes} min</div>
        </div>
        <span class="module-type-badge ${colors[m.type] || 'video'}"><i class="fas ${icons[m.type] || 'fa-circle'}"></i> ${m.type}</span>
        <i class="fas ${m.is_free_preview ? 'fa-eye' : 'fa-lock'} module-lock" title="${m.is_free_preview ? 'Aperçu gratuit' : 'Accès après inscription'}"></i>
      </div>
    </div>`;
  }).join('');
}

function renderTrainer() {
  document.getElementById('trainerInfo').innerHTML = `
    <div class="trainer-card">
      <div class="trainer-av-lg">JD</div>
      <div>
        <div class="trainer-name">${currentCourse.trainer_name || 'Jean-Pierre Dubois'}</div>
        <div class="trainer-title">Expert Marketing Digital & Chef de Projet</div>
        <div class="trainer-stats">
          <span class="trainer-stat"><i class="fas fa-users"></i> 1 200+ apprenants</span>
          <span class="trainer-stat"><i class="fas fa-star" style="color:#f59e0b"></i> 4.9</span>
          <span class="trainer-stat"><i class="fas fa-book-open"></i> 8 formations</span>
        </div>
        <p class="trainer-bio">Expert avec 15 ans d'expérience dans le marketing digital et la gestion de projet. Ancien directeur marketing chez plusieurs grandes entreprises françaises. Passionné de pédagogie, il adapte ses formations aux besoins réels du marché.</p>
      </div>
    </div>`;
}

function renderRightCard() {
  document.getElementById('courseRightCard').innerHTML = document.getElementById('heroCardBody').innerHTML.replace(/<div class="hero-price">/, '<div class="course-right-sticky"><div style="height:200px;overflow:hidden"><img src="'+currentCourse.thumbnail+'" style="width:100%;height:100%;object-fit:cover"></div><div style="padding:24px"><div class="hero-price">');
}

// ===== PAYMENT MODAL =====
function openPayment(method) {
  if (!currentUser) { window.location.href = 'auth.html'; return; }
  selectedPayMethod = method || 'stripe';
  document.getElementById('paymentModal').style.display = 'flex';
  renderPaymentModal();
}

function renderPaymentModal() {
  const c = currentCourse;
  document.getElementById('paymentModalContent').innerHTML = `
    <div class="payment-body">
      <div class="payment-summary">
        <img class="pay-sum-thumb" src="${c.thumbnail}" alt="${c.title}"/>
        <div>
          <div class="pay-sum-title">${c.title}</div>
          <div class="pay-sum-price">${c.price.toLocaleString('fr-FR')} €</div>
        </div>
      </div>
      <div class="payment-methods-title">Choisissez votre mode de paiement :</div>
      <div class="pay-methods-grid">
        <label class="pay-method-card ${selectedPayMethod === 'stripe' ? 'selected' : ''}" onclick="selectMethod('stripe')">
          <input type="radio" name="payMethod" value="stripe" ${selectedPayMethod === 'stripe' ? 'checked' : ''}/>
          <div class="pay-method-icon">💳</div>
          <div class="pay-method-info">
            <strong>Carte bancaire (Stripe)</strong>
            <span>Paiement sécurisé Visa/Mastercard – 3D Secure</span>
          </div>
        </label>
        <label class="pay-method-card ${selectedPayMethod === 'alma' ? 'selected' : ''}" onclick="selectMethod('alma')">
          <input type="radio" name="payMethod" value="alma" ${selectedPayMethod === 'alma' ? 'checked' : ''}/>
          <div class="pay-method-icon" style="font-weight:900;color:#6366f1;font-size:20px">Alma</div>
          <div class="pay-method-info">
            <strong>Paiement fractionné (Alma)</strong>
            <span>2x, 3x ou 4x sans frais – Réponse immédiate</span>
          </div>
        </label>
        ${c.cpf_eligible ? `
        <label class="pay-method-card ${selectedPayMethod === 'cpf' ? 'selected' : ''}" onclick="selectMethod('cpf')">
          <input type="radio" name="payMethod" value="cpf" ${selectedPayMethod === 'cpf' ? 'checked' : ''}/>
          <div class="pay-method-icon">💰</div>
          <div class="pay-method-info">
            <strong>CPF – Compte Personnel de Formation</strong>
            <span>Formation éligible ${c.cpf_code} – 0€ de votre poche</span>
          </div>
        </label>` : ''}
      </div>
      <!-- STRIPE INSTALLMENTS -->
      <div class="pay-installments ${selectedPayMethod === 'stripe' ? 'show' : ''}" id="stripeInstallments">
        <div class="installments-title">Choisissez votre plan de paiement :</div>
        <div class="installments-grid">
          <div class="installment-option ${selectedInstallments === 1 ? 'selected' : ''}" onclick="selectInstallments(1)">
            <strong>${c.price.toLocaleString('fr-FR')} €</strong>
            <span>En une fois</span>
          </div>
          <div class="installment-option ${selectedInstallments === 3 ? 'selected' : ''}" onclick="selectInstallments(3)">
            <strong>${c.price_installments} €</strong>
            <span>3x (${(c.price_installments * 3).toLocaleString('fr-FR')} €)</span>
          </div>
          <div class="installment-option ${selectedInstallments === 4 ? 'selected' : ''}" onclick="selectInstallments(4)">
            <strong>${Math.round(c.price / 4)} €</strong>
            <span>4x (${c.price.toLocaleString('fr-FR')} €)</span>
          </div>
        </div>
      </div>
      <!-- ALMA INSTALLMENTS -->
      <div class="pay-installments ${selectedPayMethod === 'alma' ? 'show' : ''}" id="almaInstallments">
        <div class="installments-title">Plan de paiement Alma :</div>
        <div class="installments-grid">
          <div class="installment-option ${selectedInstallments === 2 ? 'selected' : ''}" onclick="selectInstallments(2)">
            <strong>${Math.round(c.price / 2)} €</strong>
            <span>2x sans frais</span>
          </div>
          <div class="installment-option ${selectedInstallments === 3 ? 'selected' : ''}" onclick="selectInstallments(3)">
            <strong>${c.price_installments} €</strong>
            <span>3x sans frais</span>
          </div>
          <div class="installment-option ${selectedInstallments === 4 ? 'selected' : ''}" onclick="selectInstallments(4)">
            <strong>${Math.round(c.price / 4)} €</strong>
            <span>4x sans frais</span>
          </div>
        </div>
      </div>
      <!-- CPF FORM -->
      <div class="cpf-form ${selectedPayMethod === 'cpf' ? 'show' : ''}" id="cpfPayForm">
        <div style="margin-bottom:12px">
          <label style="font-size:13px;font-weight:600;color:#334155">Numéro de Sécurité Sociale (15 chiffres)</label>
          <input type="text" class="form-input" id="cpfPayNum" placeholder="1 23 45 67 890 123 45" style="margin-top:6px;width:100%;padding:10px 14px;border:2px solid #e2e8f0;border-radius:8px" value="${currentUser?.cpf_number || ''}"/>
        </div>
        <div style="background:#fef9c3;border-radius:8px;padding:12px;font-size:13px;color:#92400e">
          <i class="fas fa-info-circle"></i> Notre équipe vérifiera votre éligibilité CPF et constituera le dossier sous 24-48h.
        </div>
      </div>
      <div id="payError" style="display:none;background:#fef2f2;border:1px solid #fecaca;border-radius:8px;padding:12px;font-size:13px;color:#dc2626;margin-bottom:16px"></div>
      <button class="pay-btn" onclick="processPayment()">
        <i class="fas fa-lock"></i>
        ${selectedPayMethod === 'cpf' ? 'Déposer ma demande CPF' : `Payer ${selectedInstallments > 1 ? 'en ' + selectedInstallments + 'x – ' + getInstallmentAmount() + ' €' : c.price.toLocaleString('fr-FR') + ' €'} maintenant`}
      </button>
      <div class="pay-secure"><i class="fas fa-lock"></i> Paiement 100% sécurisé SSL • 14 jours pour changer d'avis</div>
    </div>`;
}

function selectMethod(method) {
  selectedPayMethod = method;
  selectedInstallments = method === 'alma' ? 3 : 1;
  renderPaymentModal();
}

function selectInstallments(n) {
  selectedInstallments = n;
  renderPaymentModal();
}

function getInstallmentAmount() {
  const c = currentCourse;
  if (selectedInstallments === 1) return c.price.toLocaleString('fr-FR');
  if (selectedInstallments === 3) return c.price_installments;
  return Math.round(c.price / selectedInstallments);
}

async function processPayment() {
  const errEl = document.getElementById('payError');
  errEl.style.display = 'none';
  if (selectedPayMethod === 'cpf') {
    const cpfNum = document.getElementById('cpfPayNum')?.value;
    if (!cpfNum || cpfNum.replace(/\s/g, '').length < 13) {
      errEl.innerHTML = '<i class="fas fa-exclamation-circle"></i> Veuillez renseigner votre numéro de sécurité sociale.';
      return errEl.style.display = 'block';
    }
  }
  try {
    // Simulate payment – in production: redirect to Stripe/Alma
    const retraction = new Date();
    retraction.setDate(retraction.getDate() + 14);
    const enrollment = await fetch('tables/enrollments', {
      method: 'POST', headers: {'Content-Type':'application/json'},
      body: JSON.stringify({
        user_id: currentUser.id, course_id: currentCourse.id,
        status: selectedPayMethod === 'cpf' ? 'pending' : 'active',
        payment_method: selectedPayMethod,
        payment_status: selectedPayMethod === 'cpf' ? 'pending' : 'paid',
        amount_paid: selectedPayMethod === 'cpf' ? 0 : currentCourse.price,
        cpf_amount: selectedPayMethod === 'cpf' ? currentCourse.price : 0,
        retraction_deadline: retraction.toISOString(),
        retraction_requested: false, completion_percentage: 0,
        certificate_issued: false, enrolled_at: new Date().toISOString()
      })
    });
    const enrData = await enrollment.json();
    // Save payment
    await fetch('tables/payments', {
      method: 'POST', headers: {'Content-Type':'application/json'},
      body: JSON.stringify({
        user_id: currentUser.id, enrollment_id: enrData.id, course_id: currentCourse.id,
        provider: selectedPayMethod, amount: currentCourse.price,
        amount_paid: selectedPayMethod === 'cpf' ? 0 : currentCourse.price,
        installments: selectedInstallments,
        status: selectedPayMethod === 'cpf' ? 'pending' : 'paid'
      })
    });
    // Notification
    await fetch('tables/notifications', {
      method: 'POST', headers: {'Content-Type':'application/json'},
      body: JSON.stringify({
        user_id: currentUser.id,
        title: selectedPayMethod === 'cpf' ? 'Demande CPF enregistrée !' : 'Inscription confirmée !',
        message: selectedPayMethod === 'cpf' ? `Votre dossier CPF pour "${currentCourse.title}" est en cours de traitement. Réponse sous 48h.` : `Bienvenue dans la formation "${currentCourse.title}" ! Vous pouvez commencer dès maintenant.`,
        type: 'success', is_read: false
      })
    });
    document.getElementById('paymentModal').style.display = 'none';
    alert(selectedPayMethod === 'cpf' ? '✅ Demande CPF enregistrée ! Notre équipe vous contactera sous 48h pour finaliser votre dossier.' : '🎉 Inscription réussie ! Vous allez être redirigé vers votre tableau de bord.');
    setTimeout(() => window.location.href = 'dashboard.html', 1000);
  } catch(e) {
    errEl.innerHTML = '<i class="fas fa-exclamation-circle"></i> Erreur lors du paiement. Veuillez réessayer.';
    errEl.style.display = 'block';
  }
}

init();
