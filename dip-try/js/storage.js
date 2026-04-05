/**
 * storage.js — Centralised localStorage abstraction & mock data seed
 * DIP TRY Application
 */

const Storage = (() => {

  const KEYS = {
    USERS:          'diptry_users',
    CURRENT_USER:   'diptry_current_user',
    BODY_REPAIRS:   'diptry_body_repairs',
    MECH_REPAIRS:   'diptry_mech_repairs',
    INSPECTIONS:    'diptry_inspections',
    ESTIMATES:      'diptry_estimates',
    NOTIFICATIONS:  'diptry_notifications',
  };

  /* ---- Helpers ---- */
  function get(key) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch { return null; }
  }

  function set(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (e) {
      console.error('Storage write failed:', e);
      return false;
    }
  }

  function uid() {
    return 'dt_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function now() { return new Date().toISOString(); }

  /* ---- Seed mock data (runs once) ---- */
  function seed() {
    if (get('diptry_seeded')) return;

    // ---- Mock users ----
    const users = [
      // Customers
      { id: 'u_cust_01', role: 'customer', firstName: 'Alex',    lastName: 'Morgan',   email: 'alex@demo.com',    password: 'demo1234', phone: '+1 (555) 100-0001', joinedAt: now() },
      { id: 'u_cust_02', role: 'customer', firstName: 'Priya',   lastName: 'Sharma',   email: 'priya@demo.com',   password: 'demo1234', phone: '+1 (555) 100-0002', joinedAt: now() },
      // Mechanics
      { id: 'u_mech_01', role: 'mechanic', firstName: 'Carlos',  lastName: 'Rivera',   email: 'carlos@demo.com',  password: 'demo1234', phone: '+1 (555) 200-0001', cert: 'ASE-884231', speciality: 'General Mechanic',       rating: 4.8, jobsCompleted: 142, joinedAt: now() },
      { id: 'u_mech_02', role: 'mechanic', firstName: 'Sarah',   lastName: 'Johnson',  email: 'sarah@demo.com',   password: 'demo1234', phone: '+1 (555) 200-0002', cert: 'ASE-993147', speciality: 'Body Repair Specialist',  rating: 4.9, jobsCompleted: 89,  joinedAt: now() },
      { id: 'u_mech_03', role: 'mechanic', firstName: 'David',   lastName: 'Kim',      email: 'david@demo.com',   password: 'demo1234', phone: '+1 (555) 200-0003', cert: 'ASE-771852', speciality: 'Used Car Inspector',      rating: 4.7, jobsCompleted: 211, joinedAt: now() },
    ];
    set(KEYS.USERS, users);

    // ---- Mock Body Repair Requests ----
    const bodyRepairs = [
      {
        id: uid(), type: 'body_repair', customerId: 'u_cust_01',
        customerName: 'Alex Morgan', status: 'pending',
        vehicleMake: 'Toyota', vehicleModel: 'Camry', vehicleYear: '2019',
        description: 'Rear bumper damage from a parking lot incident. Paint is scraped and there is a minor dent.',
        photos: [], createdAt: new Date(Date.now() - 86400000 * 2).toISOString(),
        estimates: [
          { mechanicId: 'u_mech_02', mechanicName: 'Sarah Johnson', parts: 450, labor: 300, timeline: '3-4 days', notes: 'Requires bumper replacement and full repaint.', submittedAt: new Date(Date.now() - 86400000).toISOString(), status: 'pending' }
        ]
      },
      {
        id: uid(), type: 'body_repair', customerId: 'u_cust_02',
        customerName: 'Priya Sharma', status: 'in_progress',
        vehicleMake: 'Honda', vehicleModel: 'Civic', vehicleYear: '2021',
        description: 'Side door has deep scratches from a road incident. Need full panel respray.',
        photos: [], createdAt: new Date(Date.now() - 86400000 * 5).toISOString(),
        estimates: [
          { mechanicId: 'u_mech_02', mechanicName: 'Sarah Johnson', parts: 120, labor: 580, timeline: '2 days', notes: 'Panel can be repaired without replacement.', submittedAt: new Date(Date.now() - 86400000 * 3).toISOString(), status: 'approved' }
        ]
      }
    ];
    set(KEYS.BODY_REPAIRS, bodyRepairs);

    // ---- Mock Mechanical Repair Requests ----
    const mechRepairs = [
      {
        id: uid(), type: 'mech_repair', customerId: 'u_cust_01',
        customerName: 'Alex Morgan', status: 'diagnosed',
        vehicleMake: 'Toyota', vehicleModel: 'Camry', vehicleYear: '2019',
        symptoms: 'Engine warning light on, rough idle, decreased fuel economy.',
        createdAt: new Date(Date.now() - 86400000 * 3).toISOString(),
        report: {
          mechanicId: 'u_mech_01', mechanicName: 'Carlos Rivera',
          faultFindings: 'Faulty oxygen sensor (Bank 1, Sensor 2) causing rich fuel mixture. Spark plugs showing significant wear.',
          obdCodes: [
            { code: 'P0138', description: 'O2 Sensor Circuit High Voltage (Bank 1, Sensor 2)', severity: 'moderate' },
            { code: 'P0300', description: 'Random/Multiple Cylinder Misfire Detected', severity: 'high' },
          ],
          requiredRepairs: 'Replace rear oxygen sensor, replace all 4 spark plugs, clear ECU fault codes.',
          partsEstimate: 285,
          laborEstimate: 320,
          totalEstimate: 605,
          submittedAt: new Date(Date.now() - 86400000).toISOString(),
          estimateStatus: 'pending',
        }
      }
    ];
    set(KEYS.MECH_REPAIRS, mechRepairs);

    // ---- Mock Used Car Inspections ----
    const inspections = [
      {
        id: uid(), type: 'inspection', customerId: 'u_cust_02',
        customerName: 'Priya Sharma', status: 'pending_payment',
        registration: 'ABC-1234', location: '456 Oak Avenue, Dallas, TX',
        contactName: 'Priya Sharma', contactPhone: '+1 (555) 100-0002',
        price: 149, paymentStatus: 'pending',
        createdAt: new Date(Date.now() - 3600000).toISOString(),
        report: null
      },
      {
        id: uid(), type: 'inspection', customerId: 'u_cust_01',
        customerName: 'Alex Morgan', status: 'completed',
        registration: 'XYZ-5678', location: '789 Pine St, Austin, TX',
        contactName: 'Alex Morgan', contactPhone: '+1 (555) 100-0001',
        price: 149, paymentStatus: 'paid',
        createdAt: new Date(Date.now() - 86400000 * 7).toISOString(),
        report: {
          mechanicId: 'u_mech_03', mechanicName: 'David Kim',
          generalOpinion: 'Overall the vehicle is in good condition for its age and mileage. Some wear on the brake pads and minor cosmetic issues. Recommend getting brake pads replaced within 3-6 months.',
          overallRating: 4,
          conditions: {
            headlights:    { rating: 5, notes: 'Both headlights fully functional, no condensation.' },
            taillights:    { rating: 5, notes: 'All lights operational including reverse and brake lights.' },
            engine:        { rating: 4, notes: 'Starts well, no unusual noises. Minor oil seep at valve cover gasket.' },
            braking:       { rating: 3, notes: 'Front pads at 30%, rear at 45%. Recommend replacing front pads soon.' },
            acceleration:  { rating: 4, notes: 'Smooth and responsive. No hesitation or misfires noted.' },
            bodywork:      { rating: 4, notes: 'Minor surface scratches on rear bumper. No major dents or rust.' },
            interior:      { rating: 5, notes: 'Very clean interior. AC cold, all controls functional.' },
            tyres:         { rating: 3, notes: 'Front tyres showing uneven wear — alignment recommended.' },
            suspension:    { rating: 4, notes: 'No knocking sounds. Struts appear serviceable.' },
            electricals:   { rating: 5, notes: 'All windows, locks, mirrors functioning correctly.' },
          },
          photos: [],
          completedAt: new Date(Date.now() - 86400000 * 6).toISOString(),
        }
      }
    ];
    set(KEYS.INSPECTIONS, inspections);

    // ---- Notifications ----
    const notifications = [
      { id: uid(), userId: 'u_cust_01', title: 'New Estimate Received', body: 'Sarah Johnson submitted an estimate for your Toyota Camry body repair.', read: false, createdAt: new Date(Date.now() - 86400000).toISOString() },
      { id: uid(), userId: 'u_cust_01', title: 'Diagnostic Complete', body: 'Carlos Rivera has submitted a diagnostic report for your Camry.', read: false, createdAt: new Date(Date.now() - 86400000).toISOString() },
      { id: uid(), userId: 'u_mech_02', title: 'New Body Repair Job', body: 'A new body repair request is available from Priya Sharma.', read: false, createdAt: new Date(Date.now() - 86400000 * 5).toISOString() },
    ];
    set(KEYS.NOTIFICATIONS, notifications);

    set('diptry_seeded', true);
  }

  /* ---- User CRUD ---- */
  function getUsers() { return get(KEYS.USERS) || []; }
  function getUserByEmail(email) { return getUsers().find(u => u.email.toLowerCase() === email.toLowerCase()) || null; }
  function getUserById(id) { return getUsers().find(u => u.id === id) || null; }

  function createUser(data) {
    const users = getUsers();
    if (getUserByEmail(data.email)) return { error: 'Email already registered.' };
    const user = { id: uid(), joinedAt: now(), ...data };
    users.push(user);
    set(KEYS.USERS, users);
    return { user };
  }

  function updateUser(id, updates) {
    const users = getUsers();
    const idx = users.findIndex(u => u.id === id);
    if (idx === -1) return false;
    users[idx] = { ...users[idx], ...updates };
    set(KEYS.USERS, users);
    if (getCurrentUser()?.id === id) set(KEYS.CURRENT_USER, users[idx]);
    return true;
  }

  /* ---- Session ---- */
  function setCurrentUser(user) { set(KEYS.CURRENT_USER, user); }
  function getCurrentUser()     { return get(KEYS.CURRENT_USER); }
  function clearCurrentUser()   { localStorage.removeItem(KEYS.CURRENT_USER); }

  /* ---- Generic job list helpers ---- */
  function getList(key)       { return get(key) || []; }
  function saveList(key, arr) { set(key, arr); }

  function addToList(key, item) {
    const list = getList(key);
    const newItem = { id: uid(), createdAt: now(), ...item };
    list.unshift(newItem);
    saveList(key, list);
    return newItem;
  }

  function updateInList(key, id, updates) {
    const list = getList(key);
    const idx  = list.findIndex(x => x.id === id);
    if (idx === -1) return false;
    list[idx] = { ...list[idx], ...updates, updatedAt: now() };
    saveList(key, list);
    return list[idx];
  }

  function deleteFromList(key, id) {
    const list = getList(key).filter(x => x.id !== id);
    saveList(key, list);
  }

  /* ---- Domain helpers ---- */
  const BodyRepairs = {
    getAll:     ()     => getList(KEYS.BODY_REPAIRS),
    getById:    (id)   => getList(KEYS.BODY_REPAIRS).find(x => x.id === id),
    getForUser: (uid)  => getList(KEYS.BODY_REPAIRS).filter(x => x.customerId === uid),
    getPending: ()     => getList(KEYS.BODY_REPAIRS).filter(x => x.status === 'pending'),
    add:        (data) => addToList(KEYS.BODY_REPAIRS, { type: 'body_repair', estimates: [], photos: [], ...data }),
    update:     (id, data) => updateInList(KEYS.BODY_REPAIRS, id, data),
    addEstimate(jobId, estimate) {
      const job = this.getById(jobId);
      if (!job) return false;
      job.estimates.push({ id: uid(), submittedAt: now(), status: 'pending', ...estimate });
      updateInList(KEYS.BODY_REPAIRS, jobId, { estimates: job.estimates, status: 'estimated' });
      return true;
    }
  };

  const MechRepairs = {
    getAll:     ()     => getList(KEYS.MECH_REPAIRS),
    getById:    (id)   => getList(KEYS.MECH_REPAIRS).find(x => x.id === id),
    getForUser: (uid)  => getList(KEYS.MECH_REPAIRS).filter(x => x.customerId === uid),
    getPending: ()     => getList(KEYS.MECH_REPAIRS).filter(x => x.status === 'pending'),
    add:        (data) => addToList(KEYS.MECH_REPAIRS, { type: 'mech_repair', report: null, ...data }),
    update:     (id, data) => updateInList(KEYS.MECH_REPAIRS, id, data),
    submitReport(jobId, report) {
      return updateInList(KEYS.MECH_REPAIRS, jobId, { report, status: 'diagnosed' });
    }
  };

  const Inspections = {
    getAll:     ()     => getList(KEYS.INSPECTIONS),
    getById:    (id)   => getList(KEYS.INSPECTIONS).find(x => x.id === id),
    getForUser: (uid)  => getList(KEYS.INSPECTIONS).filter(x => x.customerId === uid),
    getAssigned: ()    => getList(KEYS.INSPECTIONS).filter(x => ['confirmed','in_progress'].includes(x.status)),
    add:        (data) => addToList(KEYS.INSPECTIONS, { type: 'inspection', report: null, photos: [], ...data }),
    update:     (id, data) => updateInList(KEYS.INSPECTIONS, id, data),
    submitReport(jobId, report) {
      return updateInList(KEYS.INSPECTIONS, jobId, { report, status: 'completed' });
    }
  };

  const Notifications = {
    getForUser: (uid) => getList(KEYS.NOTIFICATIONS).filter(n => n.userId === uid),
    getUnread:  (uid) => getList(KEYS.NOTIFICATIONS).filter(n => n.userId === uid && !n.read),
    markRead:   (id)  => updateInList(KEYS.NOTIFICATIONS, id, { read: true }),
    markAllRead(uid) {
      const list = getList(KEYS.NOTIFICATIONS).map(n => n.userId === uid ? { ...n, read: true } : n);
      saveList(KEYS.NOTIFICATIONS, list);
    },
    add: (data) => addToList(KEYS.NOTIFICATIONS, data),
  };

  /* ---- Init ---- */
  seed();

  return { getUsers, getUserByEmail, getUserById, createUser, updateUser,
           setCurrentUser, getCurrentUser, clearCurrentUser,
           BodyRepairs, MechRepairs, Inspections, Notifications, uid };

})();
