/**
 * mechanic.js — Mechanic dashboard logic
 */

/* ============================================================
   Guard: redirect if not logged in as mechanic
   ============================================================ */
(function () {
  const user = Storage.getCurrentUser();
  if (!user) { window.location.href = 'index.html'; return; }
  if (user.role !== 'mechanic') { window.location.href = 'customer-dashboard.html'; }
})();

/* ============================================================
   State
   ============================================================ */
let bodyQueueFilter = 'all';
let mechQueueFilter = 'all';
let inspQueueFilter = 'all';
let obdCodeRows     = [];
let overallRating   = 0;

/* Condition checklist items */
const CHECKLIST_ITEMS = [
  { key: 'headlights',   label: 'Headlights',    icon: '💡', desc: 'Check brightness, alignment, condensation, cracks' },
  { key: 'taillights',   label: 'Taillights',    icon: '🔴', desc: 'Brake lights, indicators, reverse lights' },
  { key: 'engine',       label: 'Engine',         icon: '⚙️', desc: 'Start quality, idle, unusual noises, oil leaks' },
  { key: 'braking',      label: 'Braking',        icon: '🛑', desc: 'Pad thickness, disc condition, brake feel, ABS' },
  { key: 'acceleration', label: 'Acceleration',   icon: '🚀', desc: 'Throttle response, hesitation, power delivery' },
  { key: 'bodywork',     label: 'Bodywork',       icon: '🚗', desc: 'Dents, scratches, rust, panel alignment, paint' },
  { key: 'interior',     label: 'Interior',       icon: '🪑', desc: 'Seats, dash, controls, AC, infotainment, odours' },
  { key: 'tyres',        label: 'Tyres',          icon: '⚫', desc: 'Tread depth, wear pattern, sidewall condition' },
  { key: 'suspension',   label: 'Suspension',     icon: '🔧', desc: 'Knocking, strut condition, ride height' },
  { key: 'electricals',  label: 'Electricals',    icon: '⚡', desc: 'Windows, locks, mirrors, lights, battery' },
  { key: 'transmission', label: 'Transmission',   icon: '⚙️', desc: 'Gear changes, slipping, fluid condition' },
  { key: 'exhaust',      label: 'Exhaust',        icon: '💨', desc: 'Smoke colour, unusual smells, noise level' },
];

const RATING_LABELS = ['', 'Poor', 'Below Average', 'Average', 'Good', 'Excellent'];

/* ============================================================
   Init
   ============================================================ */
document.addEventListener('DOMContentLoaded', () => {
  const user = Storage.getCurrentUser();

  document.getElementById('sidebar-avatar').textContent    = user.firstName[0].toUpperCase();
  document.getElementById('sidebar-user-name').textContent = `${user.firstName} ${user.lastName}`;
  document.getElementById('sidebar-user-role').textContent = user.speciality || 'Mechanic';

  const hr = new Date().getHours();
  const greet = hr < 12 ? 'Good morning' : hr < 18 ? 'Good afternoon' : 'Good evening';
  document.getElementById('greeting-title').textContent = `${greet}, ${user.firstName}! 👋`;

  Uploads.init('ir-upload-zone', 'ir-media', 'ir-preview-grid', {
    accept: 'image/*,video/*', maxSizeMB: 50, multiple: true,
  });

  buildConditionChecklist();
  renderAll();
  updateBadges();
});

/* ============================================================
   Navigation
   ============================================================ */
function navigateTo(section, clickedEl) {
  document.querySelectorAll('.page-section').forEach(s => s.classList.remove('active'));
  document.getElementById(`section-${section}`)?.classList.add('active');

  document.querySelectorAll('.sidebar-nav-item').forEach(b => b.classList.remove('active'));
  document.querySelector(`.sidebar-nav-item[data-section="${section}"]`)?.classList.add('active');

  document.querySelectorAll('.bottom-nav-item').forEach(b => b.classList.remove('active'));
  document.querySelector(`.bottom-nav-item[data-section="${section}"]`)?.classList.add('active');

  const titles = {
    overview: 'Overview', 'body-queue': 'Body Repair Queue',
    'mech-queue': 'Diagnostic Queue', 'insp-queue': 'Inspection Jobs',
    profile: 'My Profile', notifications: 'Notifications',
  };
  document.getElementById('topbar-title').textContent = titles[section] || section;

  if (section === 'body-queue')    renderBodyQueue();
  if (section === 'mech-queue')    renderMechQueue();
  if (section === 'insp-queue')    renderInspQueue();
  if (section === 'profile')       renderProfile();
  if (section === 'notifications') renderNotifications();

  closeSidebar();
  window.scrollTo(0, 0);
}

function toggleSidebar() {
  const sidebar = document.getElementById('sidebar');
  const overlay = document.getElementById('sidebar-overlay');
  const open = sidebar.classList.toggle('open');
  overlay.classList.toggle('visible', open);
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
document.querySelectorAll('.modal-backdrop').forEach(b => {
  b.addEventListener('click', e => { if (e.target === b) closeModal(b.id); });
});

/* ============================================================
   Render Overview
   ============================================================ */
function renderAll() {
  const user        = Storage.getCurrentUser();
  const bodyJobs    = Storage.BodyRepairs.getAll();
  const mechJobs    = Storage.MechRepairs.getAll();
  const inspJobs    = Storage.Inspections.getAll().filter(j => j.status !== 'pending_payment');

  const openBody    = bodyJobs.filter(j => ['pending','estimated'].includes(j.status));
  const openMech    = mechJobs.filter(j => j.status === 'pending');
  const openInsp    = inspJobs.filter(j => j.status === 'confirmed');

  document.getElementById('stat-rating').textContent    = user.rating ? user.rating.toFixed(1) : '—';
  document.getElementById('stat-jobs-done').textContent = user.jobsCompleted || 0;
  document.getElementById('stat-open-jobs').textContent = openBody.length + openMech.length + openInsp.length;
  document.getElementById('stat-pending-est').textContent = bodyJobs.filter(j => j.estimates?.some(e => e.mechanicId === user.id && e.status === 'pending')).length;

  document.getElementById('stat-body-open').textContent = openBody.length;
  document.getElementById('stat-mech-open').textContent = openMech.length;
  document.getElementById('stat-insp-open').textContent = openInsp.length;

  renderOverviewJobs([...openBody, ...openMech, ...openInsp]);
}

function renderOverviewJobs(jobs) {
  const container = document.getElementById('overview-jobs-list');
  if (!jobs.length) {
    container.innerHTML = emptyState('✅', 'No open jobs', 'Check back later for new service requests.');
    return;
  }
  container.innerHTML = `<div class="jobs-grid">${jobs.slice(0, 8).map(j => mechanicJobCard(j)).join('')}</div>`;
}

/* ============================================================
   Body Repair Queue
   ============================================================ */
function filterBodyQueue(filter, btn) {
  bodyQueueFilter = filter;
  document.querySelectorAll('#section-body-queue .queue-filter-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  renderBodyQueue();
}

function renderBodyQueue() {
  let jobs = Storage.BodyRepairs.getAll();
  if (bodyQueueFilter !== 'all') jobs = jobs.filter(j => j.status === bodyQueueFilter);
  const container = document.getElementById('body-queue-list');
  if (!jobs.length) {
    container.innerHTML = emptyState('🚘', 'No body repair jobs', 'New requests will appear here.');
    return;
  }
  container.innerHTML = `<div class="jobs-grid">${jobs.map(j => mechanicJobCard(j)).join('')}</div>`;
}

/* ============================================================
   Mech Queue
   ============================================================ */
function filterMechQueue(filter, btn) {
  mechQueueFilter = filter;
  document.querySelectorAll('#section-mech-queue .queue-filter-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  renderMechQueue();
}

function renderMechQueue() {
  let jobs = Storage.MechRepairs.getAll();
  if (mechQueueFilter !== 'all') jobs = jobs.filter(j => j.status === mechQueueFilter);
  const container = document.getElementById('mech-queue-list');
  if (!jobs.length) {
    container.innerHTML = emptyState('🔩', 'No diagnostic jobs', 'New requests will appear here.');
    return;
  }
  container.innerHTML = `<div class="jobs-grid">${jobs.map(j => mechanicJobCard(j)).join('')}</div>`;
}

/* ============================================================
   Inspection Queue
   ============================================================ */
function filterInspQueue(filter, btn) {
  inspQueueFilter = filter;
  document.querySelectorAll('#section-insp-queue .queue-filter-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  renderInspQueue();
}

function renderInspQueue() {
  let jobs = Storage.Inspections.getAll().filter(j => j.status !== 'pending_payment');
  if (inspQueueFilter !== 'all') jobs = jobs.filter(j => j.status === inspQueueFilter);
  const container = document.getElementById('insp-queue-list');
  if (!jobs.length) {
    container.innerHTML = emptyState('🔍', 'No inspection jobs', 'Assigned inspections will appear here.');
    return;
  }
  container.innerHTML = `<div class="jobs-grid">${jobs.map(j => mechanicJobCard(j)).join('')}</div>`;
}

/* ============================================================
   Job Card (mechanic view)
   ============================================================ */
function mechanicJobCard(job) {
  const icon  = job.type === 'body_repair' ? '🚘' : job.type === 'mech_repair' ? '🔩' : '🔍';
  const title = job.type === 'inspection'
    ? `Inspection — ${job.registration}`
    : `${job.vehicleMake} ${job.vehicleModel} (${job.vehicleYear})`;
  const sub   = job.type === 'body_repair'   ? (job.damageType || job.description?.substring(0, 60))
              : job.type === 'mech_repair'   ? job.symptoms?.substring(0, 80)
              : job.location;

  const actionBtn = job.type === 'body_repair' && ['pending','estimated'].includes(job.status)
    ? `<button class="btn btn-primary btn-sm" onclick="event.stopPropagation();openBodyEstimate('${job.id}')">Submit Estimate</button>`
    : job.type === 'mech_repair' && job.status === 'pending'
    ? `<button class="btn btn-primary btn-sm" onclick="event.stopPropagation();openDiagReport('${job.id}')">Submit Report</button>`
    : job.type === 'inspection' && job.status === 'confirmed'
    ? `<button class="btn btn-primary btn-sm" onclick="event.stopPropagation();openInspReport('${job.id}')">Complete Inspection</button>`
    : `<button class="btn btn-ghost btn-sm" onclick="event.stopPropagation();viewJob('${job.id}','${job.type}')">View</button>`;

  return `
    <div class="job-card" onclick="viewJob('${job.id}','${job.type}')">
      <div class="job-card-header">
        <div>
          <div class="job-card-id">${icon} ${job.id}</div>
          <div class="job-card-title">${title}</div>
        </div>
        ${statusBadge(job.status)}
      </div>
      <p class="text-sm text-muted">${sub || ''}</p>
      <div class="job-card-meta">
        <span>👤 ${job.customerName}</span>
        <span>📅 ${new Date(job.createdAt).toLocaleDateString()}</span>
        ${job.urgency === 'urgent' ? '<span style="color:var(--clr-danger)">🚨 Urgent</span>' : ''}
      </div>
      <div class="mt-4">${actionBtn}</div>
    </div>`;
}

/* ============================================================
   View Job (read-only)
   ============================================================ */
function viewJob(id, type) {
  let job;
  if (type === 'body_repair')  job = Storage.BodyRepairs.getById(id);
  else if (type === 'mech_repair') job = Storage.MechRepairs.getById(id);
  else job = Storage.Inspections.getById(id);
  if (!job) return;

  document.getElementById('job-view-title').textContent =
    type === 'body_repair'  ? `🚘 ${job.vehicleMake} ${job.vehicleModel}`
    : type === 'mech_repair' ? `🔩 ${job.vehicleMake} ${job.vehicleModel}`
    : `🔍 Inspection — ${job.registration}`;

  let html = '';
  if (type === 'body_repair') {
    html = `
      <div class="job-detail-section">
        <div class="job-detail-section-title">Vehicle</div>
        <div class="job-detail-grid">
          <div class="job-detail-field"><div class="job-detail-field-label">Make/Model</div><div class="job-detail-field-value">${job.vehicleMake} ${job.vehicleModel} ${job.vehicleYear}</div></div>
          <div class="job-detail-field"><div class="job-detail-field-label">Status</div><div class="job-detail-field-value">${statusBadge(job.status)}</div></div>
          <div class="job-detail-field"><div class="job-detail-field-label">Damage Type</div><div class="job-detail-field-value">${job.damageType || '—'}</div></div>
          <div class="job-detail-field"><div class="job-detail-field-label">Location</div><div class="job-detail-field-value">${job.location || '—'}</div></div>
        </div>
      </div>
      <div class="job-detail-section">
        <div class="job-detail-section-title">Description</div>
        <p class="text-sm">${job.description}</p>
      </div>
      ${job.photos?.length ? `<div class="job-detail-section">
        <div class="job-detail-section-title">Photos (${job.photos.length})</div>
        <div class="photo-gallery" id="view-gallery"></div>
      </div>` : ''}`;
  } else if (type === 'mech_repair') {
    html = `
      <div class="job-detail-section">
        <div class="job-detail-section-title">Vehicle & Symptoms</div>
        <div class="job-detail-grid">
          <div class="job-detail-field"><div class="job-detail-field-label">Make/Model</div><div class="job-detail-field-value">${job.vehicleMake} ${job.vehicleModel} ${job.vehicleYear}</div></div>
          <div class="job-detail-field"><div class="job-detail-field-label">Mileage</div><div class="job-detail-field-value">${job.mileage ? job.mileage + ' km' : '—'}</div></div>
        </div>
        <p class="text-sm mt-4"><strong>Symptoms:</strong> ${job.symptoms}</p>
        ${job.knownCodes ? `<p class="text-sm mt-2"><strong>Known Codes:</strong> <span style="font-family:var(--font-mono)">${job.knownCodes}</span></p>` : ''}
      </div>
      ${job.report ? `<div class="job-detail-section">
        <div class="job-detail-section-title">Diagnostic Report Submitted</div>
        <p class="text-sm">${job.report.faultFindings}</p>
      </div>` : ''}`;
  } else {
    html = `
      <div class="job-detail-section">
        <div class="job-detail-section-title">Booking Details</div>
        <div class="job-detail-grid">
          <div class="job-detail-field"><div class="job-detail-field-label">Registration</div><div class="job-detail-field-value" style="font-family:var(--font-mono)">${job.registration}</div></div>
          <div class="job-detail-field"><div class="job-detail-field-label">Status</div><div class="job-detail-field-value">${statusBadge(job.status)}</div></div>
          <div class="job-detail-field"><div class="job-detail-field-label">Location</div><div class="job-detail-field-value">${job.location}</div></div>
          <div class="job-detail-field"><div class="job-detail-field-label">Scheduled</div><div class="job-detail-field-value">${job.scheduledDate ? new Date(job.scheduledDate).toLocaleDateString() : '—'} ${job.scheduledTime || ''}</div></div>
          <div class="job-detail-field"><div class="job-detail-field-label">Contact</div><div class="job-detail-field-value">${job.contactName || '—'}</div></div>
          <div class="job-detail-field"><div class="job-detail-field-label">Phone</div><div class="job-detail-field-value">${job.contactPhone || '—'}</div></div>
        </div>
        ${job.notes ? `<p class="text-sm mt-3"><strong>Notes:</strong> ${job.notes}</p>` : ''}
      </div>`;
  }

  document.getElementById('job-view-body').innerHTML = html;

  // Render gallery if present
  if (job.photos?.length) {
    setTimeout(() => Uploads.renderGallery('view-gallery', job.photos), 50);
  }

  // Footer action button
  const footer = document.getElementById('job-view-footer');
  if (type === 'body_repair' && ['pending','estimated'].includes(job.status)) {
    footer.innerHTML = `<button class="btn btn-primary" onclick="closeModal('job-view-modal');openBodyEstimate('${job.id}')">Submit Estimate</button>`;
  } else if (type === 'mech_repair' && job.status === 'pending') {
    footer.innerHTML = `<button class="btn btn-primary" onclick="closeModal('job-view-modal');openDiagReport('${job.id}')">Submit Diagnostic Report</button>`;
  } else if (type === 'inspection' && job.status === 'confirmed') {
    footer.innerHTML = `<button class="btn btn-primary" onclick="closeModal('job-view-modal');openInspReport('${job.id}')">Complete Inspection Report</button>`;
  } else {
    footer.innerHTML = '';
  }

  openModal('job-view-modal');
}

/* ============================================================
   Body Estimate
   ============================================================ */
function openBodyEstimate(jobId) {
  const job = Storage.BodyRepairs.getById(jobId);
  if (!job) return;

  document.getElementById('be-job-id').value = jobId;
  document.getElementById('body-estimate-job-summary').innerHTML = `
    <div class="job-detail-section-title">Job: ${job.vehicleMake} ${job.vehicleModel} ${job.vehicleYear}</div>
    <p class="text-sm text-muted mb-2">${job.damageType || ''} — ${job.description?.substring(0,100)}</p>
    ${job.photos?.length ? `<div class="photo-gallery" id="be-gallery"></div>` : ''}
  `;

  document.getElementById('be-parts').value = '';
  document.getElementById('be-labor').value = '';
  document.getElementById('be-paint').value = '';
  document.getElementById('be-total-display').textContent = '$0.00';
  document.getElementById('be-timeline').value = '';
  document.getElementById('be-notes').value = '';

  openModal('body-estimate-modal');
  if (job.photos?.length) setTimeout(() => Uploads.renderGallery('be-gallery', job.photos), 50);
}

function updateEstimateTotal() {
  const parts = parseFloat(document.getElementById('be-parts').value) || 0;
  const labor = parseFloat(document.getElementById('be-labor').value) || 0;
  const paint = parseFloat(document.getElementById('be-paint').value) || 0;
  document.getElementById('be-total-display').textContent = `$${(parts + labor + paint).toFixed(2)}`;
}

function submitBodyEstimate() {
  const jobId    = document.getElementById('be-job-id').value;
  const timeline = document.getElementById('be-timeline');
  const notes    = document.getElementById('be-notes');
  const parts    = parseFloat(document.getElementById('be-parts').value) || 0;
  const labor    = parseFloat(document.getElementById('be-labor').value) || 0;
  const paint    = parseFloat(document.getElementById('be-paint').value) || 0;

  let valid = true;
  [timeline, notes].forEach(el => {
    const ok = el.value.trim().length > 0;
    el.closest('.form-group').classList.toggle('has-error', !ok);
    if (!ok) valid = false;
  });
  if (!valid) { showToast('Please fill in all required fields.', 'warning'); return; }

  const user = Storage.getCurrentUser();
  Storage.BodyRepairs.addEstimate(jobId, {
    mechanicId:   user.id,
    mechanicName: `${user.firstName} ${user.lastName}`,
    parts, labor,
    paint,
    timeline:     timeline.value,
    notes:        notes.value.trim(),
  });

  closeModal('body-estimate-modal');
  showToast('Estimate submitted successfully!', 'success');
  renderAll();
  renderBodyQueue();
  updateBadges();
}

/* ============================================================
   Diagnostic Report
   ============================================================ */
function openDiagReport(jobId) {
  const job = Storage.MechRepairs.getById(jobId);
  if (!job) return;

  document.getElementById('dr-job-id').value = jobId;
  document.getElementById('diag-job-summary').innerHTML = `
    <div class="job-detail-section-title">Patient: ${job.vehicleMake} ${job.vehicleModel} ${job.vehicleYear}</div>
    <p class="text-sm text-muted">${job.symptoms?.substring(0,120)}</p>
    ${job.knownCodes ? `<p class="text-sm mt-1"><strong>Reported codes:</strong> <span style="font-family:var(--font-mono);color:var(--clr-warning)">${job.knownCodes}</span></p>` : ''}
  `;

  document.getElementById('dr-findings').value = '';
  document.getElementById('dr-repairs').value  = '';
  document.getElementById('dr-parts').value    = '';
  document.getElementById('dr-labor').value    = '';
  document.getElementById('dr-total-display').textContent = '$0.00';

  // Reset OBD codes
  obdCodeRows = [];
  document.getElementById('obd-codes-list').innerHTML = '';
  addObdCodeRow(); // Start with one empty row

  openModal('diag-report-modal');
}

function addObdCodeRow() {
  const rowId = 'obd_' + Date.now();
  obdCodeRows.push(rowId);
  const container = document.getElementById('obd-codes-list');
  const row = document.createElement('div');
  row.id = rowId;
  row.style.cssText = 'display:grid;grid-template-columns:1fr 2fr 1fr auto;gap:8px;margin-bottom:8px;align-items:center;';
  row.innerHTML = `
    <input class="form-control" type="text" placeholder="P0300" style="font-family:var(--font-mono);text-transform:uppercase;" oninput="this.value=this.value.toUpperCase()" />
    <input class="form-control" type="text" placeholder="Description" />
    <select class="form-control">
      <option value="high">🔴 High</option>
      <option value="moderate" selected>🟡 Moderate</option>
      <option value="low">🟢 Low</option>
    </select>
    <button type="button" class="btn btn-ghost btn-icon" onclick="removeObdRow('${rowId}')" title="Remove">✕</button>
  `;
  container.appendChild(row);
}

function removeObdRow(rowId) {
  document.getElementById(rowId)?.remove();
  obdCodeRows = obdCodeRows.filter(id => id !== rowId);
}

function updateDiagTotal() {
  const parts = parseFloat(document.getElementById('dr-parts').value) || 0;
  const labor = parseFloat(document.getElementById('dr-labor').value) || 0;
  document.getElementById('dr-total-display').textContent = `$${(parts + labor).toFixed(2)}`;
}

function submitDiagReport() {
  const jobId    = document.getElementById('dr-job-id').value;
  const findings = document.getElementById('dr-findings');
  const repairs  = document.getElementById('dr-repairs');

  let valid = true;
  [findings, repairs].forEach(el => {
    const ok = el.value.trim().length > 0;
    el.closest('.form-group').classList.toggle('has-error', !ok);
    if (!ok) valid = false;
  });
  if (!valid) { showToast('Please complete all required fields.', 'warning'); return; }

  // Collect OBD codes
  const codes = [];
  obdCodeRows.forEach(rowId => {
    const row = document.getElementById(rowId);
    if (!row) return;
    const inputs = row.querySelectorAll('input, select');
    const code = inputs[0]?.value.trim();
    const desc = inputs[1]?.value.trim();
    const sev  = inputs[2]?.value;
    if (code) codes.push({ code, description: desc, severity: sev });
  });

  const parts = parseFloat(document.getElementById('dr-parts').value) || 0;
  const labor = parseFloat(document.getElementById('dr-labor').value) || 0;
  const user  = Storage.getCurrentUser();

  Storage.MechRepairs.submitReport(jobId, {
    mechanicId:      user.id,
    mechanicName:    `${user.firstName} ${user.lastName}`,
    faultFindings:   findings.value.trim(),
    obdCodes:        codes,
    requiredRepairs: repairs.value.trim(),
    partsEstimate:   parts,
    laborEstimate:   labor,
    totalEstimate:   parts + labor,
    estimateStatus:  'pending',
  });

  closeModal('diag-report-modal');
  showToast('Diagnostic report submitted!', 'success');
  renderAll();
  renderMechQueue();
  updateBadges();
}

/* ============================================================
   Inspection Report
   ============================================================ */
function openInspReport(jobId) {
  const job = Storage.Inspections.getById(jobId);
  if (!job) return;

  document.getElementById('ir-job-id').value = jobId;
  document.getElementById('insp-job-summary').innerHTML = `
    <div class="job-detail-section-title">Vehicle: ${job.registration} ${job.make ? '— ' + job.make : ''} ${job.modelYear || ''}</div>
    <p class="text-sm text-muted">📍 ${job.location}</p>
    <p class="text-sm text-muted">📅 ${job.scheduledDate ? new Date(job.scheduledDate).toLocaleDateString('en-US',{weekday:'long',year:'numeric',month:'long',day:'numeric'}) : ''} — ${job.scheduledTime || ''}</p>
  `;

  // Reset form
  document.getElementById('ir-opinion').value    = '';
  document.getElementById('ir-immediate').value  = '';
  document.getElementById('ir-monitor').value    = '';
  document.getElementById('ir-buy-rec').value    = '';
  document.getElementById('ir-overall-rating').value = '0';
  overallRating = 0;
  document.getElementById('overall-rating-label').textContent = 'Click to rate';
  document.querySelectorAll('#overall-star-rating button').forEach(b => b.classList.remove('filled'));
  document.querySelectorAll('.condition-btn').forEach(b => b.classList.remove('active'));

  // Reset checklist inputs
  CHECKLIST_ITEMS.forEach(item => {
    const ratingInput = document.getElementById(`ir-rating-${item.key}`);
    const notesInput  = document.getElementById(`ir-notes-${item.key}`);
    if (ratingInput) ratingInput.value = '0';
    if (notesInput)  notesInput.value  = '';
    document.querySelectorAll(`#row-${item.key} .star-rating button`).forEach(b => b.classList.remove('filled'));
  });

  openModal('insp-report-modal');
}

/* Build checklist rows once on page load */
function buildConditionChecklist() {
  const container = document.getElementById('condition-checklist');
  if (!container) return;

  container.innerHTML = CHECKLIST_ITEMS.map(item => `
    <div class="insp-template-row" id="row-${item.key}">
      <div class="insp-template-item-label">
        <span class="insp-template-item-icon">${item.icon}</span>
        <div>
          <div style="font-weight:600;">${item.label}</div>
          <div style="font-size:0.7rem;color:var(--clr-text-muted)">${item.desc}</div>
        </div>
      </div>
      <div>
        <div class="star-rating" id="stars-${item.key}">
          ${[1,2,3,4,5].map(n => `<button type="button" onclick="setItemRating('${item.key}',${n})">★</button>`).join('')}
        </div>
        <div id="rating-label-${item.key}" style="font-size:0.7rem;color:var(--clr-text-muted);margin-top:2px;min-height:14px;"></div>
        <input type="hidden" id="ir-rating-${item.key}" value="0" />
      </div>
      <textarea class="form-control" id="ir-notes-${item.key}" placeholder="Inspector notes…" rows="2" style="font-size:0.8rem;"></textarea>
    </div>
  `).join('');
}

function setItemRating(key, rating) {
  document.getElementById(`ir-rating-${key}`).value = rating;
  document.getElementById(`rating-label-${key}`).textContent = RATING_LABELS[rating] || '';
  document.querySelectorAll(`#stars-${key} button`).forEach((btn, i) => {
    btn.classList.toggle('filled', i < rating);
  });
}

function setOverallRating(rating) {
  overallRating = rating;
  document.getElementById('ir-overall-rating').value = rating;
  document.getElementById('overall-rating-label').textContent = RATING_LABELS[rating] || '';
  document.querySelectorAll('#overall-star-rating button').forEach((btn, i) => {
    btn.classList.toggle('filled', i < rating);
  });
}

function setBuyRec(btn, value) {
  document.querySelectorAll('.condition-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  document.getElementById('ir-buy-rec').value = value;
}

function submitInspReport() {
  const jobId   = document.getElementById('ir-job-id').value;
  const opinion = document.getElementById('ir-opinion');
  const overall = parseInt(document.getElementById('ir-overall-rating').value) || 0;

  if (!opinion.value.trim()) {
    opinion.closest('.form-group').classList.add('has-error');
    showToast('Please provide a general opinion.', 'warning');
    return;
  }
  if (overall === 0) {
    showToast('Please set an overall rating.', 'warning');
    return;
  }

  // Check all items rated
  const unrated = CHECKLIST_ITEMS.filter(item =>
    parseInt(document.getElementById(`ir-rating-${item.key}`)?.value || 0) === 0
  );
  if (unrated.length) {
    showToast(`Please rate: ${unrated.map(i => i.label).join(', ')}`, 'warning');
    return;
  }

  // Collect conditions
  const conditions = {};
  CHECKLIST_ITEMS.forEach(item => {
    conditions[item.key] = {
      rating: parseInt(document.getElementById(`ir-rating-${item.key}`).value),
      notes:  document.getElementById(`ir-notes-${item.key}`).value.trim(),
    };
  });

  const user  = Storage.getCurrentUser();
  const files = Uploads.getFiles('ir-upload-zone');

  Storage.Inspections.submitReport(jobId, {
    mechanicId:     user.id,
    mechanicName:   `${user.firstName} ${user.lastName}`,
    generalOpinion: opinion.value.trim(),
    overallRating:  overall,
    conditions,
    photos:         Uploads.serialize(files),
    immediateItems: document.getElementById('ir-immediate').value.trim(),
    monitorItems:   document.getElementById('ir-monitor').value.trim(),
    buyRecommendation: document.getElementById('ir-buy-rec').value,
    completedAt:    new Date().toISOString(),
  });

  // Update mechanic stats
  Storage.updateUser(user.id, { jobsCompleted: (user.jobsCompleted || 0) + 1 });

  closeModal('insp-report-modal');
  showToast('Inspection report submitted!', 'success');
  renderAll();
  renderInspQueue();
  updateBadges();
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
    <div class="profile-info-row"><span>Certification</span><span style="font-family:var(--font-mono)">${user.cert || '—'}</span></div>
    <div class="profile-info-row"><span>Speciality</span><span>${user.speciality || '—'}</span></div>
    <div class="profile-info-row"><span>Member Since</span><span>${new Date(user.joinedAt).toLocaleDateString()}</span></div>
  `;
  document.getElementById('profile-stats-display').innerHTML = `
    <div class="profile-info-row"><span>Rating</span><span>${user.rating ? '★ ' + user.rating.toFixed(1) : '—'}</span></div>
    <div class="profile-info-row"><span>Jobs Completed</span><span>${user.jobsCompleted || 0}</span></div>
    <div class="profile-info-row"><span>Account Type</span><span><span class="badge badge-secondary" style="background:rgba(29,53,87,.12);color:var(--clr-secondary)">Mechanic</span></span></div>
  `;
}

/* ============================================================
   Notifications
   ============================================================ */
function renderNotifications() {
  const user = Storage.getCurrentUser();
  const list = Storage.Notifications.getForUser(user.id);
  const container = document.getElementById('notifications-list');
  if (!list.length) {
    container.innerHTML = emptyState('🔔', 'No notifications', "You're all caught up!");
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
  Storage.Notifications.markAllRead(Storage.getCurrentUser().id);
  renderNotifications();
  updateBadges();
  showToast('All notifications marked as read.', 'success');
}

/* ============================================================
   Badges
   ============================================================ */
function updateBadges() {
  const user   = Storage.getCurrentUser();
  const unread = Storage.Notifications.getUnread(user.id);
  const bodyOpen = Storage.BodyRepairs.getAll().filter(j => ['pending','estimated'].includes(j.status));
  const mechOpen = Storage.MechRepairs.getAll().filter(j => j.status === 'pending');
  const inspOpen = Storage.Inspections.getAll().filter(j => j.status === 'confirmed');

  const setBadge = (id, count) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.textContent = count;
    el.classList.toggle('hidden', count === 0);
  };

  setBadge('badge-body-q',       bodyOpen.length);
  setBadge('badge-mech-q',       mechOpen.length);
  setBadge('badge-insp-q',       inspOpen.length);
  setBadge('badge-notif',        unread.length);
  setBadge('topbar-notif-badge', unread.length);
}

/* ============================================================
   Logout
   ============================================================ */
function logout() {
  Storage.clearCurrentUser();
  window.location.href = 'index.html';
}

/* ============================================================
   Shared helpers
   ============================================================ */
function statusBadge(status) {
  const map = {
    pending:         ['badge-warning', 'Pending'],
    estimated:       ['badge-info',    'Estimates In'],
    in_progress:     ['badge-primary', 'In Progress'],
    diagnosed:       ['badge-info',    'Diagnosed'],
    approved:        ['badge-success', 'Approved'],
    completed:       ['badge-success', 'Completed'],
    cancelled:       ['badge-neutral', 'Cancelled'],
    confirmed:       ['badge-info',    'Assigned'],
    pending_payment: ['badge-warning', 'Awaiting Payment'],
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

// Expose globals for inline HTML handlers
window.navigateTo        = navigateTo;
window.toggleSidebar     = toggleSidebar;
window.closeSidebar      = closeSidebar;
window.openModal         = openModal;
window.closeModal        = closeModal;
window.filterBodyQueue   = filterBodyQueue;
window.filterMechQueue   = filterMechQueue;
window.filterInspQueue   = filterInspQueue;
window.viewJob           = viewJob;
window.openBodyEstimate  = openBodyEstimate;
window.updateEstimateTotal = updateEstimateTotal;
window.submitBodyEstimate  = submitBodyEstimate;
window.openDiagReport    = openDiagReport;
window.addObdCodeRow     = addObdCodeRow;
window.removeObdRow      = removeObdRow;
window.updateDiagTotal   = updateDiagTotal;
window.submitDiagReport  = submitDiagReport;
window.openInspReport    = openInspReport;
window.setItemRating     = setItemRating;
window.setOverallRating  = setOverallRating;
window.setBuyRec         = setBuyRec;
window.submitInspReport  = submitInspReport;
window.markNotifRead     = markNotifRead;
window.markAllNotifRead  = markAllNotifRead;
window.logout            = logout;
