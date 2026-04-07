/**
 * customer.js — Customer dashboard logic
 */

/* ============================================================
   Guard: redirect if not logged in as customer
   ============================================================ */
(function () {
  const user = Storage.getCurrentUser();
  if (!user) { window.location.href = 'index.html'; return; }
  if (user.role !== 'customer') { window.location.href = 'mechanic-dashboard.html'; }
})();

/* ============================================================
   State
   ============================================================ */
let currentSection = 'overview';
let bodyRepairTab  = 'active';
let mechRepairTab  = 'active';
let inspStep       = 1;
let inspData       = {};

/* ============================================================
   Init
   ============================================================ */
document.addEventListener('DOMContentLoaded', () => {
  const user = Storage.getCurrentUser();
  // Set user info in sidebar
  document.getElementById('sidebar-avatar').textContent    = user.firstName[0].toUpperCase();
  document.getElementById('sidebar-user-name').textContent = `${user.firstName} ${user.lastName}`;

  // Greeting
  const hr = new Date().getHours();
  const greet = hr < 12 ? 'Good morning' : hr < 18 ? 'Good afternoon' : 'Good evening';
  document.getElementById('greeting-title').textContent = `${greet}, ${user.firstName}! 👋`;

  // Set min date for inspection
  const dateInput = document.getElementById('insp-date');
  if (dateInput) {
    const tomorrow = new Date(); tomorrow.setDate(tomorrow.getDate() + 1);
    dateInput.min = tomorrow.toISOString().split('T')[0];
  }

  // Init upload zone
  Uploads.init('br-upload-zone', 'br-photos', 'br-preview-grid', {
    accept: 'image/*', maxSizeMB: 10, multiple: true
  });

  renderAll();
  updateBadges();
  setInterval(updateBadges, 30000);
});

/* ============================================================
   Navigation
   ============================================================ */
function navigateTo(section, clickedEl) {
  currentSection = section;

  // Hide all sections, show target
  document.querySelectorAll('.page-section').forEach(s => s.classList.remove('active'));
  document.getElementById(`section-${section}`)?.classList.add('active');

  // Sidebar active state
  document.querySelectorAll('.sidebar-nav-item').forEach(b => b.classList.remove('active'));
  const sidebarBtn = document.querySelector(`.sidebar-nav-item[data-section="${section}"]`);
  if (sidebarBtn) sidebarBtn.classList.add('active');

  // Bottom nav active state
  document.querySelectorAll('.bottom-nav-item').forEach(b => b.classList.remove('active'));
  const bottomBtn = document.querySelector(`.bottom-nav-item[data-section="${section}"]`);
  if (bottomBtn) bottomBtn.classList.add('active');

  // Topbar title
  const titles = {
    overview: 'Overview', 'body-repair': 'Body Repair',
    'mech-repair': 'Mechanical Repair', inspection: 'Used Car Inspection',
    profile: 'My Profile', notifications: 'Notifications'
  };
  document.getElementById('topbar-title').textContent = titles[section] || section;

  // Render section content
  if (section === 'body-repair')   renderBodyRepairs();
  if (section === 'mech-repair')   renderMechRepairs();
  if (section === 'inspection')    renderInspections();
  if (section === 'profile')       renderProfile();
  if (section === 'notifications') renderNotifications();

  closeSidebar();
  window.scrollTo(0, 0);
}

/* ============================================================
   Sidebar toggle (mobile)
   ============================================================ */
function toggleSidebar() {
  const sidebar  = document.getElementById('sidebar');
  const overlay  = document.getElementById('sidebar-overlay');
  const isOpen   = sidebar.classList.contains('open');
  sidebar.classList.toggle('open', !isOpen);
  overlay.classList.toggle('visible', !isOpen);
}
function closeSidebar() {
  document.getElementById('sidebar').classList.remove('open');
  document.getElementById('sidebar-overlay').classList.remove('visible');
}

/* ============================================================
   Modal helpers
   ============================================================ */
function openModal(id) {
  document.getElementById(id)?.classList.add('open');
  document.body.style.overflow = 'hidden';
}
function closeModal(id) {
  document.getElementById(id)?.classList.remove('open');
  document.body.style.overflow = '';
}
// Close modals on backdrop click
document.querySelectorAll('.modal-backdrop').forEach(backdrop => {
  backdrop.addEventListener('click', e => {
    if (e.target === backdrop) closeModal(backdrop.id);
  });
});

/* ============================================================
   Render Overview
   ============================================================ */
function renderAll() {
  const user = Storage.getCurrentUser();
  const bodyRepairs = Storage.BodyRepairs.getForUser(user.id);
  const mechRepairs = Storage.MechRepairs.getForUser(user.id);
  const inspections = Storage.Inspections.getForUser(user.id);

  document.getElementById('stat-body-count').textContent    = bodyRepairs.length;
  document.getElementById('stat-mech-count').textContent    = mechRepairs.length;
  document.getElementById('stat-insp-count').textContent    = inspections.length;

  const pending = [
    ...bodyRepairs.filter(j => j.estimates?.length && j.status === 'estimated'),
    ...mechRepairs.filter(j => j.report?.estimateStatus === 'pending'),
    ...inspections.filter(j => j.status === 'pending_payment'),
  ].length;
  document.getElementById('stat-pending-count').textContent = pending;

  renderRecentActivity([...bodyRepairs, ...mechRepairs, ...inspections]);
}

function renderRecentActivity(jobs) {
  const container = document.getElementById('recent-activity-list');
  if (!container) return;

  const sorted = [...jobs].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 6);

  if (!sorted.length) {
    container.innerHTML = `<div class="empty-state">
      <div class="empty-state-icon">🚗</div>
      <div class="empty-state-title">No activity yet</div>
      <div class="empty-state-text">Submit your first service request to get started.</div>
    </div>`;
    return;
  }

  container.innerHTML = sorted.map(job => {
    const icon  = job.type === 'body_repair' ? '🚘' : job.type === 'mech_repair' ? '🔩' : '🔍';
    const label = job.type === 'body_repair' ? 'Body Repair' : job.type === 'mech_repair' ? 'Mechanical Repair' : 'Inspection';
    const vehicle = job.vehicleMake ? `${job.vehicleMake} ${job.vehicleModel}` : (job.registration || '—');
    return `<div class="activity-item" onclick="openJobDetail('${job.id}','${job.type}')">
      <div class="activity-icon">${icon}</div>
      <div class="activity-body">
        <div class="activity-title">${label} — ${vehicle}</div>
        <div class="activity-meta">
          <span>${statusBadge(job.status)}</span>
        </div>
      </div>
      <div class="activity-time">${timeAgo(job.createdAt)}</div>
    </div>`;
  }).join('');
}

/* ============================================================
   Body Repair
   ============================================================ */
function openBodyRepairForm() { openModal('body-repair-modal'); }

function submitBodyRepair() {
  const make  = document.getElementById('br-make');
  const model = document.getElementById('br-model');
  const year  = document.getElementById('br-year');
  const dtype = document.getElementById('br-damage-type');
  const desc  = document.getElementById('br-description');

  let valid = true;
  [make, model, year, dtype, desc].forEach(el => {
    const ok = el.value.trim().length > 0;
    el.closest('.form-group').classList.toggle('has-error', !ok);
    if (!ok) valid = false;
  });
  if (!valid) { showToast('Please fill in all required fields.', 'warning'); return; }

  const user  = Storage.getCurrentUser();
  const files = Uploads.getFiles('br-upload-zone');

  const job = Storage.BodyRepairs.add({
    customerId:   user.id,
    customerName: `${user.firstName} ${user.lastName}`,
    status:       'pending',
    vehicleMake:  make.value.trim(),
    vehicleModel: model.value.trim(),
    vehicleYear:  year.value.trim(),
    colour:       document.getElementById('br-colour').value.trim(),
    damageType:   dtype.value,
    description:  desc.value.trim(),
    location:     document.getElementById('br-location').value.trim(),
    urgency:      document.getElementById('br-urgency').value,
    photos:       Uploads.serialize(files),
  });

  Storage.Notifications.add({
    userId: user.id,
    title: 'Body Repair Request Submitted',
    body: `Your request for ${make.value} ${model.value} has been submitted. Mechanics will review and send estimates shortly.`,
  });

  closeModal('body-repair-modal');
  document.getElementById('body-repair-form').reset();
  document.getElementById('br-preview-grid').innerHTML = '';
  showToast('Body repair request submitted!', 'success');
  renderAll();
  updateBadges();
  navigateTo('body-repair');
}

function switchBodyRepairTab(tab, btn) {
  bodyRepairTab = tab;
  document.querySelectorAll('#section-body-repair .tab-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  renderBodyRepairs();
}

function renderBodyRepairs() {
  const user = Storage.getCurrentUser();
  const all  = Storage.BodyRepairs.getForUser(user.id);
  const active    = all.filter(j => !['cancelled','completed'].includes(j.status));
  const completed = all.filter(j => ['cancelled','completed'].includes(j.status));

  document.getElementById('br-active-count').textContent    = active.length;
  document.getElementById('br-completed-count').textContent = completed.length;

  const list = bodyRepairTab === 'active' ? active : completed;
  const container = document.getElementById('body-repair-list');

  if (!list.length) {
    container.innerHTML = emptyState('🚘', 'No body repair requests', bodyRepairTab === 'active' ? 'Submit a new request to get started.' : 'Completed jobs will appear here.');
    return;
  }

  container.innerHTML = `<div class="jobs-grid">${list.map(job => jobCard(job)).join('')}</div>`;
}

/* ============================================================
   Mechanical Repair
   ============================================================ */
function openMechRepairForm() { openModal('mech-repair-modal'); }

function submitMechRepair() {
  const make     = document.getElementById('mr-make');
  const model    = document.getElementById('mr-model');
  const year     = document.getElementById('mr-year');
  const symptoms = document.getElementById('mr-symptoms');

  let valid = true;
  [make, model, year, symptoms].forEach(el => {
    const ok = el.value.trim().length > 0;
    el.closest('.form-group').classList.toggle('has-error', !ok);
    if (!ok) valid = false;
  });
  if (!valid) { showToast('Please fill in all required fields.', 'warning'); return; }

  const user = Storage.getCurrentUser();

  Storage.MechRepairs.add({
    customerId:    user.id,
    customerName:  `${user.firstName} ${user.lastName}`,
    status:        'pending',
    vehicleMake:   make.value.trim(),
    vehicleModel:  model.value.trim(),
    vehicleYear:   year.value.trim(),
    mileage:       document.getElementById('mr-mileage').value.trim(),
    symptoms:      symptoms.value.trim(),
    knownCodes:    document.getElementById('mr-codes').value.trim(),
    locationType:  document.getElementById('mr-location-type').value,
    address:       document.getElementById('mr-address').value.trim(),
  });

  closeModal('mech-repair-modal');
  document.getElementById('mech-repair-form').reset();
  showToast('Diagnostic request submitted!', 'success');
  renderAll();
  updateBadges();
  navigateTo('mech-repair');
}

function switchMechRepairTab(tab, btn) {
  mechRepairTab = tab;
  document.querySelectorAll('#section-mech-repair .tab-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  renderMechRepairs();
}

function renderMechRepairs() {
  const user = Storage.getCurrentUser();
  const all  = Storage.MechRepairs.getForUser(user.id);
  const active    = all.filter(j => !['cancelled','completed'].includes(j.status));
  const completed = all.filter(j => ['cancelled','completed'].includes(j.status));

  document.getElementById('mr-active-count').textContent    = active.length;
  document.getElementById('mr-completed-count').textContent = completed.length;

  const list = mechRepairTab === 'active' ? active : completed;
  const container = document.getElementById('mech-repair-list');

  if (!list.length) {
    container.innerHTML = emptyState('🔩', 'No diagnostic requests', mechRepairTab === 'active' ? 'Book a diagnostic to get started.' : 'Completed diagnostics will appear here.');
    return;
  }

  container.innerHTML = `<div class="jobs-grid">${list.map(job => jobCard(job)).join('')}</div>`;
}

/* ============================================================
   Used Car Inspection
   ============================================================ */
function openInspectionForm() {
  inspStep = 1;
  inspData = {};
  showInspStep(1);
  document.getElementById('insp-next-btn').textContent    = 'Continue to Payment →';
  document.getElementById('insp-cancel-btn').textContent  = 'Cancel';
  openModal('inspection-modal');
}

function showInspStep(step) {
  [1, 2, 3].forEach(n => {
    document.getElementById(`insp-form-step-${n}`).classList.toggle('hidden', n !== step);
    const stepEl = document.getElementById(`insp-step-${n}`);
    stepEl.classList.toggle('active',    n === step);
    stepEl.classList.toggle('completed', n < step);
  });
}

function inspectionNextStep() {
  if (inspStep === 1) {
    const reg  = document.getElementById('insp-reg');
    const loc  = document.getElementById('insp-location');
    const date = document.getElementById('insp-date');
    let valid  = true;
    [reg, loc, date].forEach(el => {
      const ok = el.value.trim().length > 0;
      el.closest('.form-group').classList.toggle('has-error', !ok);
      if (!ok) valid = false;
    });
    if (!valid) { showToast('Please fill in all required fields.', 'warning'); return; }

    inspData = {
      registration:  reg.value.trim().toUpperCase(),
      make:          document.getElementById('insp-make').value.trim(),
      modelYear:     document.getElementById('insp-model-year').value.trim(),
      location:      loc.value.trim(),
      date:          date.value,
      time:          document.getElementById('insp-time').value,
      contactName:   document.getElementById('insp-contact').value.trim(),
      contactPhone:  document.getElementById('insp-contact-phone').value.trim(),
      notes:         document.getElementById('insp-notes').value.trim(),
    };
    inspStep = 2;
    showInspStep(2);
    document.getElementById('insp-next-btn').textContent = '🔒 Pay $149.00';
    return;
  }

  if (inspStep === 2) {
    const card   = document.getElementById('pay-card');
    const expiry = document.getElementById('pay-expiry');
    const cvc    = document.getElementById('pay-cvc');
    const name   = document.getElementById('pay-name');
    let valid    = true;

    const cardOk = card.value.replace(/\s/g,'').length === 16;
    card.closest('.form-group').classList.toggle('has-error', !cardOk);
    if (!cardOk) valid = false;

    const expiryOk = /^\d{2}\s*\/\s*\d{2}$/.test(expiry.value.trim());
    expiry.closest('.form-group').classList.toggle('has-error', !expiryOk);
    if (!expiryOk) valid = false;

    const cvcOk = cvc.value.length >= 3;
    cvc.closest('.form-group').classList.toggle('has-error', !cvcOk);
    if (!cvcOk) valid = false;

    const nameOk = name.value.trim().length > 0;
    name.closest('.form-group').classList.toggle('has-error', !nameOk);
    if (!nameOk) valid = false;

    if (!valid) { showToast('Please complete all payment fields.', 'warning'); return; }

    // Process mock payment
    const btn = document.getElementById('insp-next-btn');
    btn.textContent = 'Processing…';
    btn.disabled = true;

    setTimeout(() => {
      const user = Storage.getCurrentUser();
      const job  = Storage.Inspections.add({
        customerId:    user.id,
        customerName:  `${user.firstName} ${user.lastName}`,
        status:        'confirmed',
        registration:  inspData.registration,
        make:          inspData.make,
        modelYear:     inspData.modelYear,
        location:      inspData.location,
        scheduledDate: inspData.date,
        scheduledTime: inspData.time,
        contactName:   inspData.contactName || `${user.firstName} ${user.lastName}`,
        contactPhone:  inspData.contactPhone || user.phone,
        notes:         inspData.notes,
        price:         149,
        paymentStatus: 'paid',
      });

      // Populate confirmation details
      document.getElementById('insp-confirmed-details').innerHTML = `
        <div class="confirmed-detail-row"><span>Registration</span><span>${inspData.registration}</span></div>
        <div class="confirmed-detail-row"><span>Location</span><span>${inspData.location}</span></div>
        <div class="confirmed-detail-row"><span>Scheduled</span><span>${new Date(inspData.date).toLocaleDateString('en-US',{weekday:'long',year:'numeric',month:'long',day:'numeric'})} — ${inspData.time}</span></div>
        <div class="confirmed-detail-row"><span>Amount Paid</span><span style="color:var(--clr-success)">$149.00 ✓</span></div>
        <div class="confirmed-detail-row"><span>Booking ID</span><span style="font-family:var(--font-mono)">${job.id}</span></div>
      `;

      inspStep = 3;
      showInspStep(3);
      document.getElementById('insp-next-btn').classList.add('hidden');
      document.getElementById('insp-cancel-btn').textContent = 'Close';
      showToast('Inspection booked & payment confirmed!', 'success');
      renderAll();
      updateBadges();
    }, 1500);
    return;
  }

  if (inspStep === 3) {
    closeModal('inspection-modal');
    navigateTo('inspection');
  }
}

function renderInspections() {
  const user = Storage.getCurrentUser();
  const list = Storage.Inspections.getForUser(user.id);
  const container = document.getElementById('inspection-list');

  if (!list.length) {
    container.innerHTML = emptyState('🔍', 'No inspections booked', 'Book an inspection before purchasing a used car.');
    return;
  }

  container.innerHTML = `<div class="jobs-grid">${list.map(job => jobCard(job)).join('')}</div>`;
}

/* ============================================================
   Job Detail Modal
   ============================================================ */
function openJobDetail(id, type) {
  let job;
  if (type === 'body_repair') job = Storage.BodyRepairs.getById(id);
  else if (type === 'mech_repair') job = Storage.MechRepairs.getById(id);
  else job = Storage.Inspections.getById(id);
  if (!job) return;

  const title  = document.getElementById('job-detail-title');
  const body   = document.getElementById('job-detail-body');
  const footer = document.getElementById('job-detail-footer');

  if (type === 'body_repair') {
    title.textContent = `🚘 Body Repair — ${job.vehicleMake} ${job.vehicleModel}`;
    body.innerHTML = bodyRepairDetail(job);
    footer.innerHTML = job.status === 'cancelled' ? '' :
      `<button class="btn btn-ghost btn-sm" onclick="cancelJob('${id}','${type}')">Cancel Request</button>`;
  } else if (type === 'mech_repair') {
    title.textContent = `🔩 Mechanical Repair — ${job.vehicleMake} ${job.vehicleModel}`;
    body.innerHTML = mechRepairDetail(job);
    footer.innerHTML = job.report?.estimateStatus === 'pending'
      ? `<button class="btn btn-success btn-sm" onclick="approveEstimate('${id}')">✓ Approve Estimate</button>
         <button class="btn btn-danger btn-sm" onclick="rejectEstimate('${id}')">✗ Reject Estimate</button>`
      : '';
  } else {
    title.textContent = `🔍 Inspection — ${job.registration}`;
    body.innerHTML = inspectionDetail(job);
    footer.innerHTML = '';
  }

  openModal('job-detail-modal');
}

function bodyRepairDetail(job) {
  const estimates = job.estimates || [];
  return `
    <div class="job-detail-section">
      <div class="job-detail-section-title">Vehicle Details</div>
      <div class="job-detail-grid">
        <div class="job-detail-field"><div class="job-detail-field-label">Make</div><div class="job-detail-field-value">${job.vehicleMake}</div></div>
        <div class="job-detail-field"><div class="job-detail-field-label">Model</div><div class="job-detail-field-value">${job.vehicleModel}</div></div>
        <div class="job-detail-field"><div class="job-detail-field-label">Year</div><div class="job-detail-field-value">${job.vehicleYear}</div></div>
        <div class="job-detail-field"><div class="job-detail-field-label">Status</div><div class="job-detail-field-value">${statusBadge(job.status)}</div></div>
      </div>
    </div>
    <div class="job-detail-section">
      <div class="job-detail-section-title">Damage Description</div>
      <p class="text-sm">${job.description}</p>
    </div>
    ${job.photos?.length ? `
    <div class="job-detail-section">
      <div class="job-detail-section-title">Damage Photos (${job.photos.length})</div>
      <div class="photo-gallery" id="br-detail-gallery"></div>
    </div>` : ''}
    <div class="job-detail-section">
      <div class="job-detail-section-title">Estimates Received (${estimates.length})</div>
      ${estimates.length ? estimates.map(est => `
        <div class="estimate-card">
          <div class="estimate-header">
            <div class="estimate-mechanic">🔧 ${est.mechanicName}</div>
            ${statusBadge(est.status)}
          </div>
          <div class="estimate-price-row"><span>Parts</span><span>$${est.parts}</span></div>
          <div class="estimate-price-row"><span>Labour</span><span>$${est.labor}</span></div>
          <div class="estimate-total"><span>Total</span><span>$${(est.parts + est.labor).toFixed(2)}</span></div>
          <p class="text-sm text-muted mt-2">${est.notes}</p>
          <p class="text-xs text-muted mt-1">Timeline: ${est.timeline}</p>
          ${est.status === 'pending' ? `
          <div class="estimate-actions">
            <button class="btn btn-success btn-sm" onclick="approveBodyEstimate('${job.id}','${est.id}')">✓ Accept</button>
            <button class="btn btn-ghost btn-sm" onclick="rejectBodyEstimate('${job.id}','${est.id}')">✗ Decline</button>
          </div>` : ''}
        </div>`) .join('') : '<p class="text-sm text-muted">No estimates yet. Mechanics will submit quotes soon.</p>'}
    </div>
  `;
}

function mechRepairDetail(job) {
  const r = job.report;
  return `
    <div class="job-detail-section">
      <div class="job-detail-section-title">Vehicle</div>
      <div class="job-detail-grid">
        <div class="job-detail-field"><div class="job-detail-field-label">Make / Model</div><div class="job-detail-field-value">${job.vehicleMake} ${job.vehicleModel} ${job.vehicleYear}</div></div>
        <div class="job-detail-field"><div class="job-detail-field-label">Status</div><div class="job-detail-field-value">${statusBadge(job.status)}</div></div>
      </div>
    </div>
    <div class="job-detail-section">
      <div class="job-detail-section-title">Reported Symptoms</div>
      <p class="text-sm">${job.symptoms}</p>
    </div>
    ${r ? `
    <div class="job-detail-section">
      <div class="job-detail-section-title">Diagnostic Report — ${r.mechanicName}</div>
      <p class="text-sm"><strong>Fault Findings:</strong></p>
      <p class="text-sm mb-4">${r.faultFindings}</p>
      ${r.obdCodes?.length ? `
      <p class="text-sm font-semi mb-2">OBD2 Codes:</p>
      <div class="obd-codes mb-4">
        ${r.obdCodes.map(c => `
          <div class="obd-code-item ${c.severity}">
            <span class="obd-code-num">${c.code}</span>
            <span class="obd-code-desc">${c.description}</span>
          </div>`).join('')}
      </div>` : ''}
      <p class="text-sm"><strong>Required Repairs:</strong></p>
      <p class="text-sm mb-4">${r.requiredRepairs}</p>
      <div class="estimate-card">
        <div class="estimate-price-row"><span>Parts Estimate</span><span>$${r.partsEstimate}</span></div>
        <div class="estimate-price-row"><span>Labour Estimate</span><span>$${r.laborEstimate}</span></div>
        <div class="estimate-total"><span>Total Estimate</span><span>$${r.totalEstimate}</span></div>
      </div>
    </div>` : '<p class="text-sm text-muted">Awaiting diagnostic report from mechanic.</p>'}
  `;
}

function inspectionDetail(job) {
  const r = job.report;
  const conditionLabels = {
    headlights: '💡 Headlights', taillights: '🔴 Taillights', engine: '⚙️ Engine',
    braking: '🛑 Braking', acceleration: '🚀 Acceleration', bodywork: '🚗 Bodywork',
    interior: '🪑 Interior', tyres: '⚫ Tyres', suspension: '🔧 Suspension', electricals: '⚡ Electricals'
  };
  return `
    <div class="job-detail-section">
      <div class="job-detail-section-title">Booking Details</div>
      <div class="job-detail-grid">
        <div class="job-detail-field"><div class="job-detail-field-label">Registration</div><div class="job-detail-field-value" style="font-family:var(--font-mono)">${job.registration}</div></div>
        <div class="job-detail-field"><div class="job-detail-field-label">Status</div><div class="job-detail-field-value">${statusBadge(job.status)}</div></div>
        <div class="job-detail-field"><div class="job-detail-field-label">Location</div><div class="job-detail-field-value">${job.location}</div></div>
        <div class="job-detail-field"><div class="job-detail-field-label">Payment</div><div class="job-detail-field-value">${job.paymentStatus === 'paid' ? '<span style="color:var(--clr-success)">✓ Paid</span>' : 'Pending'}</div></div>
      </div>
    </div>
    ${r ? `
    <div class="job-detail-section">
      <div class="overall-rating-badge">
        <div>
          <div class="overall-rating-score">${r.overallRating}/5</div>
          <div class="overall-rating-stars">${'★'.repeat(r.overallRating)}${'☆'.repeat(5 - r.overallRating)}</div>
        </div>
        <div>
          <div style="font-weight:700;font-size:1.1rem;">Overall Condition</div>
          <div class="overall-rating-label">Inspector: ${r.mechanicName}</div>
        </div>
      </div>
      <div class="job-detail-section-title">Inspector's Opinion</div>
      <p class="text-sm mb-4">${r.generalOpinion}</p>
      <div class="job-detail-section-title">Condition Ratings</div>
      <div class="condition-report-grid">
        ${Object.entries(r.conditions || {}).map(([key, val]) => `
          <div class="condition-report-item">
            <div class="condition-report-label">${conditionLabels[key] || key}</div>
            <div class="condition-report-stars">${'★'.repeat(val.rating)}${'☆'.repeat(5 - val.rating)}</div>
            <div class="condition-report-note">${val.notes}</div>
          </div>`).join('')}
      </div>
    </div>` : '<p class="text-sm text-muted">Inspection report will appear here once the mechanic completes the inspection.</p>'}
  `;
}

/* ============================================================
   Estimate Actions
   ============================================================ */
function approveBodyEstimate(jobId, estimateId) {
  const job = Storage.BodyRepairs.getById(jobId);
  if (!job) return;
  job.estimates = job.estimates.map(e => ({
    ...e, status: e.id === estimateId ? 'approved' : 'declined'
  }));
  Storage.BodyRepairs.update(jobId, { estimates: job.estimates, status: 'in_progress' });
  showToast('Estimate accepted! The mechanic will be notified.', 'success');
  closeModal('job-detail-modal');
  renderBodyRepairs();
}

function rejectBodyEstimate(jobId, estimateId) {
  const job = Storage.BodyRepairs.getById(jobId);
  if (!job) return;
  job.estimates = job.estimates.map(e => ({
    ...e, status: e.id === estimateId ? 'declined' : e.status
  }));
  Storage.BodyRepairs.update(jobId, { estimates: job.estimates });
  showToast('Estimate declined.', 'info');
  closeModal('job-detail-modal');
  renderBodyRepairs();
}

function approveEstimate(jobId) {
  Storage.MechRepairs.update(jobId, { 'report.estimateStatus': 'approved', status: 'approved' });
  const job = Storage.MechRepairs.getById(jobId);
  if (job?.report) {
    job.report.estimateStatus = 'approved';
    Storage.MechRepairs.update(jobId, { report: job.report, status: 'in_progress' });
  }
  showToast('Repair estimate approved!', 'success');
  closeModal('job-detail-modal');
  renderMechRepairs();
}

function rejectEstimate(jobId) {
  const job = Storage.MechRepairs.getById(jobId);
  if (job?.report) {
    job.report.estimateStatus = 'rejected';
    Storage.MechRepairs.update(jobId, { report: job.report });
  }
  showToast('Estimate rejected.', 'info');
  closeModal('job-detail-modal');
  renderMechRepairs();
}

function cancelJob(id, type) {
  if (!confirm('Are you sure you want to cancel this request?')) return;
  if (type === 'body_repair') Storage.BodyRepairs.update(id, { status: 'cancelled' });
  else if (type === 'mech_repair') Storage.MechRepairs.update(id, { status: 'cancelled' });
  else Storage.Inspections.update(id, { status: 'cancelled' });
  showToast('Request cancelled.', 'info');
  closeModal('job-detail-modal');
  renderAll();
}

/* ============================================================
   Profile
   ============================================================ */
function renderProfile() {
  const user = Storage.getCurrentUser();
  document.getElementById('profile-info-display').innerHTML = `
    <div class="profile-info-row"><span>Full Name</span><span>${user.firstName} ${user.lastName}</span></div>
    <div class="profile-info-row"><span>Email</span><span>${user.email}</span></div>
    <div class="profile-info-row"><span>Phone</span><span>${user.phone || '—'}</span></div>
    <div class="profile-info-row"><span>Member Since</span><span>${new Date(user.joinedAt).toLocaleDateString()}</span></div>
    <div class="profile-info-row"><span>Account Type</span><span><span class="badge badge-primary">Customer</span></span></div>
  `;
}

function editProfile() { showToast('Profile editing coming soon!', 'info'); }

/* ============================================================
   Notifications
   ============================================================ */
function renderNotifications() {
  const user = Storage.getCurrentUser();
  const list = Storage.Notifications.getForUser(user.id);
  const container = document.getElementById('notifications-list');
  if (!list.length) {
    container.innerHTML = emptyState('🔔', 'No notifications', 'You\'re all caught up!');
    return;
  }
  container.innerHTML = [...list].reverse().map(n => `
    <div class="notif-item ${n.read ? '' : 'unread'}" onclick="markNotifRead('${n.id}')">
      <div class="notif-dot"></div>
      <div class="notif-body">
        <div class="notif-title">${n.title}</div>
        <div class="notif-text">${n.body}</div>
      </div>
      <div class="notif-time">${timeAgo(n.createdAt)}</div>
    </div>`).join('');
}

function markNotifRead(id) {
  Storage.Notifications.markRead(id);
  renderNotifications();
  updateBadges();
}

function markAllNotifRead() {
  const user = Storage.getCurrentUser();
  Storage.Notifications.markAllRead(user.id);
  renderNotifications();
  updateBadges();
  showToast('All notifications marked as read.', 'success');
}

/* ============================================================
   Badges & counts
   ============================================================ */
function updateBadges() {
  const user = Storage.getCurrentUser();
  if (!user) return;

  const bodyRepairs = Storage.BodyRepairs.getForUser(user.id);
  const mechRepairs = Storage.MechRepairs.getForUser(user.id);
  const inspections = Storage.Inspections.getForUser(user.id);
  const unread      = Storage.Notifications.getUnread(user.id);

  const setBadge = (id, count) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.textContent = count;
    el.classList.toggle('hidden', count === 0);
  };

  setBadge('badge-body',  bodyRepairs.filter(j => j.status === 'estimated').length);
  setBadge('badge-mech',  mechRepairs.filter(j => j.report?.estimateStatus === 'pending').length);
  setBadge('badge-insp',  inspections.filter(j => j.status === 'confirmed').length);
  setBadge('badge-notif', unread.length);
  setBadge('topbar-notif-badge', unread.length);
  setBadge('mobile-notif-badge', unread.length);
}

/* ============================================================
   Global search
   ============================================================ */
function globalSearch(query) {
  if (!query.trim()) return;
  showToast(`Search for "${query}" — feature coming soon.`, 'info');
}

/* ============================================================
   Form helpers
   ============================================================ */
function setUrgency(btn, value) {
  document.querySelectorAll('.urgency-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  document.getElementById('br-urgency').value = value;
}

function formatCardNumber(input) {
  let v = input.value.replace(/\D/g, '').substring(0, 16);
  input.value = v.replace(/(.{4})/g, '$1 ').trim();
}

function formatExpiry(input) {
  let v = input.value.replace(/\D/g, '').substring(0, 4);
  if (v.length >= 2) v = v.substring(0, 2) + ' / ' + v.substring(2);
  input.value = v;
}

function openNewRequestMenu() { openModal('new-request-modal'); }

/* ============================================================
   Logout
   ============================================================ */
function logout() {
  Storage.clearCurrentUser();
  window.location.href = 'index.html';
}

/* ============================================================
   Shared rendering helpers
   ============================================================ */
function jobCard(job) {
  const icon = job.type === 'body_repair' ? '🚘' : job.type === 'mech_repair' ? '🔩' : '🔍';
  const title = job.type === 'body_repair'
    ? `${job.vehicleMake} ${job.vehicleModel} (${job.vehicleYear})`
    : job.type === 'mech_repair'
    ? `${job.vehicleMake} ${job.vehicleModel} (${job.vehicleYear})`
    : `Reg: ${job.registration}`;
  const sub = job.type === 'body_repair' ? job.damageType || job.description?.substring(0, 60)
    : job.type === 'mech_repair' ? job.symptoms?.substring(0, 80)
    : job.location;
  return `
    <div class="job-card" onclick="openJobDetail('${job.id}','${job.type}')">
      <div class="job-card-header">
        <div>
          <div class="job-card-id">${icon} ${job.id}</div>
          <div class="job-card-title">${title}</div>
        </div>
        ${statusBadge(job.status)}
      </div>
      <p class="text-sm text-muted">${sub || ''}</p>
      <div class="job-card-meta">
        <span>📅 ${new Date(job.createdAt).toLocaleDateString()}</span>
        ${job.estimates?.length ? `<span>💬 ${job.estimates.length} estimate(s)</span>` : ''}
        ${job.location ? `<span>📍 ${job.location}</span>` : ''}
      </div>
    </div>`;
}

function statusBadge(status) {
  const map = {
    pending:         ['badge-warning',  'Pending'],
    estimated:       ['badge-info',     'Estimates In'],
    in_progress:     ['badge-primary',  'In Progress'],
    diagnosed:       ['badge-info',     'Diagnosed'],
    approved:        ['badge-success',  'Approved'],
    completed:       ['badge-success',  'Completed'],
    cancelled:       ['badge-neutral',  'Cancelled'],
    confirmed:       ['badge-info',     'Confirmed'],
    pending_payment: ['badge-warning',  'Awaiting Payment'],
    paid:            ['badge-success',  'Paid'],
  };
  const [cls, label] = map[status] || ['badge-neutral', status];
  return `<span class="badge ${cls}">${label}</span>`;
}

function emptyState(icon, title, text) {
  return `<div class="empty-state">
    <div class="empty-state-icon">${icon}</div>
    <div class="empty-state-title">${title}</div>
    <div class="empty-state-text">${text}</div>
  </div>`;
}

function timeAgo(dateStr) {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1)  return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24)  return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

// Expose for inline HTML handlers
window.navigateTo        = navigateTo;
window.toggleSidebar     = toggleSidebar;
window.closeSidebar      = closeSidebar;
window.openModal         = openModal;
window.closeModal        = closeModal;
window.openBodyRepairForm  = openBodyRepairForm;
window.submitBodyRepair    = submitBodyRepair;
window.switchBodyRepairTab = switchBodyRepairTab;
window.openMechRepairForm  = openMechRepairForm;
window.submitMechRepair    = submitMechRepair;
window.switchMechRepairTab = switchMechRepairTab;
window.openInspectionForm  = openInspectionForm;
window.inspectionNextStep  = inspectionNextStep;
window.openJobDetail       = openJobDetail;
window.approveBodyEstimate = approveBodyEstimate;
window.rejectBodyEstimate  = rejectBodyEstimate;
window.approveEstimate     = approveEstimate;
window.rejectEstimate      = rejectEstimate;
window.cancelJob           = cancelJob;
window.markNotifRead       = markNotifRead;
window.markAllNotifRead    = markAllNotifRead;
window.setUrgency          = setUrgency;
window.formatCardNumber    = formatCardNumber;
window.formatExpiry        = formatExpiry;
window.openNewRequestMenu  = openNewRequestMenu;
window.editProfile         = editProfile;
window.globalSearch        = globalSearch;
window.logout              = logout;
