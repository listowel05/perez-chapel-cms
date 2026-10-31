// frontend/src/mocks/fakeData.js
// Deterministic fake data for the demo. Uses a seeded RNG so the
// demo looks identical on every reload and every employer sees the same thing.

function mulberry32(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rng = mulberry32(2026);

const pick = (arr) => arr[Math.floor(rng() * arr.length)];
const randInt = (min, max) => Math.floor(rng() * (max - min + 1)) + min;
const formatDate = (d) => d.toISOString().split('T')[0];

const MALE_NAMES = ['Kwame','Kofi','Yaw','Kwesi','Kojo','Kwabena','Nana','Emmanuel','Michael','Daniel','Samuel','Joseph','Isaac','Eric','Prince','Solomon','Stephen','Charles','Benjamin','Joshua','Ebenezer','Gideon','Elijah','Josiah','Caleb','Nii','Tetteh','Fiifi','Ato','Kwadwo'];
const FEMALE_NAMES = ['Akosua','Adwoa','Abena','Akua','Yaa','Afia','Esi','Ama','Nana Ama','Grace','Mercy','Mary','Esther','Rebecca','Sarah','Hannah','Naomi','Rachel','Ruth','Priscilla','Comfort','Gifty','Mavis','Patience','Elizabeth','Joyce','Gloria','Doris','Vida','Sandra'];
const LAST_NAMES = ['Owusu','Asante','Mensah','Boateng','Addo','Agyemang','Osei','Appiah','Frimpong','Amoah','Acheampong','Amponsah','Danso','Nkrumah','Antwi','Baffour','Gyasi','Ofori','Anane','Duah','Yeboah','Asamoah','Bediako','Sarpong','Adu','Opoku','Fosu','Aidoo','Quaye','Tetteh'];
const TITLES = ['Mr.','Mrs.','Miss','Dr.','Rev.','Pastor',''];
const DEPARTMENTS = ['Media','Usher','Instrumentalist','KHT Choir','Prayer Warrior','Youths'];
const MEMBER_ROLES = ['Member','Member','Member','Member','Worker','Deacon','Deaconess','Elder'];
const EMPLOYMENT = ['Employed','Self-Employed','Student','Unemployed','Retired'];
const TIMEZONES = ['GMT','EST','PST','WAT','CAT'];
const LOCATIONS = ['Obuasi','Kumasi','Accra','Takoradi','Cape Coast','Tamale','London, UK','New York, USA','Toronto, Canada','Berlin, Germany'];
const EVENTS = [
  'Sunday Service (9AM-12PM)',
  "Women's Fellowship (Tue 7PM)",
  'Evening Prayer (Wed 7PM)',
  'Holy Spirit Encounter (Fri 7PM)',
  'Rehearsal Service (Sat 4PM)',
  'Special Event',
];
const PIPELINE_STAGES = ['First-Time Visitor','New Soul','Integration Class','Ready for Integration'];
const GUEST_TITLES = ['Pastor','Prophet','Prophetess','Apostle','Evangelist','Bishop','Rev.','Dr.','Minister','Elder','Mr.','Mrs.','Miss'];
const GUEST_ROLES = ['Guest Preacher','Prophetic Ministration','Worship / Music Ministration','Guest Speaker','Special Guest (Visiting)','Other'];

const ghanaPhone = () => `+233${randInt(20, 27)}${randInt(1000000, 9999999)}`;
const pickGender = () => (rng() < 0.48 ? 'Female' : 'Male');
const pickName = (gender) => (gender === 'Male' ? pick(MALE_NAMES) : pick(FEMALE_NAMES));
const monthsAgo = (n) => new Date(Date.now() - rng() * n * 30 * 24 * 60 * 60 * 1000);

// ---------- MEMBERS (physical congregation) ----------
export function generateMembers(count = 180) {
  const out = [];
  for (let i = 0; i < count; i++) {
    const gender = pickGender();
    const first = pickName(gender);
    const last = pick(LAST_NAMES);
    const departments = [];
    if (rng() < 0.4) departments.push(pick(DEPARTMENTS));
    if (rng() < 0.15) departments.push(pick(DEPARTMENTS));
    const join = monthsAgo(48);
    out.push({
      id: 1000 + i,
      tenant_id: 1,
      avatar: null,
      title: pick(TITLES) || null,
      first_name: first,
      last_name: last,
      gender,
      phone: ghanaPhone(),
      whatsapp: rng() < 0.7 ? ghanaPhone() : null,
      email: `${first.toLowerCase()}.${last.toLowerCase()}${i}@example.com`,
      employment_status: pick(EMPLOYMENT),
      work_school_location: rng() < 0.5 ? 'KNUST' : null,
      role: pick(MEMBER_ROLES),
      cohort: 'PCI-KHT Obuasi',
      departments: departments.length ? departments.join(',') : null,
      status: 'Active',
      location: pick(LOCATIONS),
      work: null,
      join_date: join.toISOString(),
    });
  }
  return out;
}

// ---------- EAGLES (online network) ----------
export function generateEagles(count = 120) {
  const out = [];
  for (let i = 0; i < count; i++) {
    const gender = pickGender();
    const first = pickName(gender);
    const last = pick(LAST_NAMES);
    const join = monthsAgo(24);
    out.push({
      id: 2000 + i,
      tenant_id: 1,
      avatar: null,
      title: pick(TITLES) || null,
      first_name: first,
      last_name: last,
      gender,
      phone: ghanaPhone(),
      whatsapp: rng() < 0.7 ? ghanaPhone() : null,
      email: `${first.toLowerCase()}.${last.toLowerCase()}.e${i}@example.com`,
      employment_status: pick(EMPLOYMENT),
      work_school_location: null,
      location: pick(LOCATIONS),
      timezone: pick(TIMEZONES),
      role: rng() < 0.9 ? 'Online Member' : 'First-Time Visitor',
      cohort: "Eagle's Arena",
      departments: null,
      status: 'Active',
      join_date: formatDate(join),
    });
  }
  return out;
}

// ---------- SOULS (evangelism pipeline) ----------
export function generateSouls(members, count = 35) {
  const out = [];
  for (let i = 0; i < count; i++) {
    const gender = pickGender();
    const first = pickName(gender);
    const last = pick(LAST_NAMES);
    const stage = pick(PIPELINE_STAGES);
    const sponsor = pick(members);
    out.push({
      id: 3000 + i,
      tenant_id: 1,
      avatar: null,
      title: pick(TITLES) || null,
      first_name: first,
      last_name: last,
      gender,
      phone: ghanaPhone(),
      whatsapp: null,
      email: null,
      employment_status: pick(EMPLOYMENT),
      work_school_location: null,
      location: pick(LOCATIONS),
      work: null,
      sponsor: `${sponsor.first_name} ${sponsor.last_name}`,
      date: formatDate(monthsAgo(6)),
      status: stage,
      attendance_count: PIPELINE_STAGES.indexOf(stage) + 1,
    });
  }
  return out;
}

// ---------- ATTENDANCE (12 months of Sundays + Wednesdays) ----------
export function generateAttendance(members, months = 12) {
  const logs = [];
  let id = 4000;
  const habits = {};
  members.forEach((m) => {
    const r = rng();
    habits[m.id] = r < 0.20 ? 'core' : r < 0.55 ? 'regular' : r < 0.85 ? 'occasional' : 'lapsing';
  });
  const now = new Date();

  for (let mo = 0; mo < months; mo++) {
    const month = new Date(now.getFullYear(), now.getMonth() - mo, 1);
    for (let d = 1; d <= 28; d++) {
      const day = new Date(month.getFullYear(), month.getMonth(), d);
      const dow = day.getDay();
      const event = dow === 0 ? EVENTS[0] : dow === 3 ? EVENTS[2] : dow === 5 ? EVENTS[3] : null;
      if (!event) continue;
      const baseProb = { core: 0.85, regular: 0.55, occasional: 0.3, lapsing: 0.1 };
      members.forEach((m) => {
        const factor = dow === 0 ? 1 : 0.6;
        if (rng() < baseProb[habits[m.id]] * factor) {
          logs.push({
            id: id++,
            tenant_id: 1,
            member_name: `${m.first_name} ${m.last_name}`,
            member_id: `KHT-${String(m.id).slice(0, 4)}`,
            event_type: event,
            date: formatDate(day),
            time: dow === 0 ? `${9 + randInt(0, 1)}:${String(randInt(0, 59)).padStart(2, '0')} AM` : `7:${String(randInt(0, 59)).padStart(2, '0')} PM`,
            status: 'Present',
            method: rng() < 0.7 ? 'QR Self-Check' : 'Manual Entry (Admin)',
          });
        }
      });
    }
  }
  return logs;
}

// ---------- EAGLE ATTENDANCE ----------
export function generateEagleAttendance(eagles, months = 6) {
  const logs = [];
  let id = 5000;
  const now = new Date();
  for (let mo = 0; mo < months; mo++) {
    const month = new Date(now.getFullYear(), now.getMonth() - mo, 1);
    for (let d = 1; d <= 28; d++) {
      const day = new Date(month.getFullYear(), month.getMonth(), d);
      const dow = day.getDay();
      if (dow !== 1 && dow !== 4) continue; // Mon + Thu online prayer sessions
      const dayName = dow === 1 ? 'Monday' : 'Thursday';
      const event = `${dayName} Prayer Session`;
      eagles.forEach((e) => {
        if (rng() < 0.4) {
          logs.push({
            id: id++,
            tenant_id: 1,
            name: `${e.first_name} ${e.last_name}`,
            member_id: `EA-${String(e.id).slice(0, 4)}`,
            event,
            date: formatDate(day),
            time: `8:${String(randInt(0, 59)).padStart(2, '0')} PM`,
            raw_time: day.getTime(),
            status: 'Present',
            method: 'QR Self-Check',
          });
        }
      });
    }
  }
  return logs;
}

// ---------- FINANCES ----------
export function generateFinances(members, count = 180) {
  const out = [];
  const categories = ['Tithe', 'Sunday Offering', 'Mid-Week Offering', 'Project Fund', 'Welfare', 'Gift'];
  for (let i = 0; i < count; i++) {
    const date = monthsAgo(12);
    const category = pick(categories);
    const source =
      category === 'Tithe' && rng() < 0.7
        ? (() => { const m = pick(members); return `${m.first_name} ${m.last_name} (KHT-${String(m.id).slice(0, 4)})`; })()
        : 'Anonymous Congregation';
    const amount = category === 'Tithe'
      ? randInt(50, 1500)
      : category === 'Project Fund'
      ? randInt(100, 3000)
      : randInt(20, 600);
    out.push({
      id: `TXN-${10000 + i}`,
      tenant_id: 1,
      date: formatDate(date),
      category,
      amount,
      member_source: source,
      notes: rng() < 0.3 ? 'Year-end tithe statement' : null,
      logged_by: pick(['Super Admin (IT)', 'Finance Dept']),
      status: 'Verified',
    });
  }
  return out;
}

// ---------- PRAYER LOGS ----------
export function generatePrayerLogs(members, count = 40) {
  const out = [];
  for (let i = 0; i < count; i++) {
    const m = pick(members);
    const mins = randInt(5, 75);
    const intensity =
      mins >= 60 ? '🌋 Furnace Level' :
      mins >= 30 ? '🔥 Blazing' :
      mins >= 15 ? '⚡ Burning' :
      '🕯️ Igniting';
    const startHour = randInt(5, 21);
    const startMin = randInt(0, 59);
    const endTotal = startHour * 60 + startMin + mins;
    const fmt = (total) => {
      const h = Math.floor(total / 60) % 24;
      const m2 = total % 60;
      const ampm = h >= 12 ? 'PM' : 'AM';
      const h12 = h % 12 === 0 ? 12 : h % 12;
      return `${String(h12).padStart(2, '0')}:${String(m2).padStart(2, '0')} ${ampm}`;
    };
    out.push({
      id: 6000 + i,
      tenant_id: 1,
      staff: `${m.first_name} ${m.last_name}`,
      role: m.role,
      date: formatDate(monthsAgo(6)),
      start_time: fmt(startHour * 60 + startMin),
      end_time: fmt(endTotal),
      duration: mins > 60 ? `${Math.floor(mins / 60)}h ${mins % 60}m` : `${mins}m 0s`,
      intensity,
    });
  }
  return out;
}

// ---------- GUESTS ----------
export function generateGuests(count = 20) {
  const out = [];
  for (let i = 0; i < count; i++) {
    const name = `${pick(MALE_NAMES.concat(FEMALE_NAMES))} ${pick(LAST_NAMES)}`;
    const visits = randInt(1, 3);
    for (let v = 0; v < visits; v++) {
      out.push({
        id: 7000 + i * 10 + v,
        tenant_id: 1,
        avatar: null,
        guest_id: `GST-${String(10000 + i).slice(0, 4)}`,
        title: pick(GUEST_TITLES),
        name,
        ministry: pick(['Grace Chapel International', 'Living Faith Church', 'Victory Temple', 'Cornerstone Assembly']),
        phone: ghanaPhone(),
        role: pick(GUEST_ROLES),
        event: EVENTS[0],
        date: formatDate(monthsAgo(6)),
        time: `10:${String(randInt(0, 59)).padStart(2, '0')} AM`,
        party_size: rng() < 0.4 ? randInt(1, 3) : 0,
        notes: rng() < 0.3 ? 'Message on Faith' : null,
        method: 'Manual Entry (Admin)',
      });
    }
  }
  return out;
}

// ---------- SYSTEM ACCOUNTS ----------
export const DEMO_ACCOUNTS = [
  { id: 1, tenant_id: 1, name: 'Demo Admin', phone: 'demo_admin', email: 'demo@delords.com', role: 'Super Admin (IT)', password: 'ENCRYPTED', status: 'Active' },
  { id: 2, tenant_id: 1, name: 'Pastor Mensah', phone: '+233201234567', email: 'pastor@demo.com', role: 'Head Pastor', password: 'ENCRYPTED', status: 'Active' },
  { id: 3, tenant_id: 1, name: 'Finance Team', phone: '+233201234568', email: 'finance@demo.com', role: 'Staff', password: 'ENCRYPTED', status: 'Active' },
  { id: 4, tenant_id: 1, name: 'Elder Boateng', phone: '+233201234569', email: 'elder@demo.com', role: 'Elder', password: 'ENCRYPTED', status: 'Active' },
];

// ---------- DEFAULT PERMISSIONS ----------
export const DEMO_PERMISSIONS = {
  'Super Admin (IT)': { canDelete: true, canShareQR: true, canAskAIFinance: true, viewDirectory: true, viewSoulWinning: true, viewEaglesArena: true, viewAttendance: true, viewFinance: true, viewPrayer: true, viewAnalytics: true, viewBible: true, manageRoles: true, viewTracker: true },
  'Head Pastor': { canDelete: false, canShareQR: true, canAskAIFinance: true, viewDirectory: true, viewSoulWinning: true, viewEaglesArena: true, viewAttendance: true, viewFinance: true, viewPrayer: true, viewAnalytics: true, viewBible: true, manageRoles: false, viewTracker: false },
  'Elder': { canDelete: false, canShareQR: true, canAskAIFinance: false, viewDirectory: true, viewSoulWinning: true, viewEaglesArena: true, viewAttendance: true, viewFinance: false, viewPrayer: true, viewAnalytics: true, viewBible: true, manageRoles: false, viewTracker: false },
  'Staff': { canDelete: false, canShareQR: true, canAskAIFinance: false, viewDirectory: true, viewSoulWinning: true, viewEaglesArena: true, viewAttendance: true, viewFinance: true, viewPrayer: true, viewAnalytics: true, viewBible: true, manageRoles: false, viewTracker: false },
  'Worker': { canDelete: false, canShareQR: true, canAskAIFinance: false, viewDirectory: true, viewSoulWinning: true, viewEaglesArena: true, viewAttendance: true, viewFinance: false, viewPrayer: true, viewAnalytics: false, viewBible: true, manageRoles: false, viewTracker: false },
  'Usher': { canDelete: false, canShareQR: true, canAskAIFinance: false, viewDirectory: true, viewSoulWinning: false, viewEaglesArena: false, viewAttendance: true, viewFinance: false, viewPrayer: false, viewAnalytics: false, viewBible: true, manageRoles: false, viewTracker: false },
  'Member': { canDelete: false, canShareQR: false, canAskAIFinance: false, viewDirectory: false, viewSoulWinning: false, viewEaglesArena: false, viewAttendance: false, viewFinance: false, viewPrayer: false, viewAnalytics: false, viewBible: true, manageRoles: false, viewTracker: false },
};

// ---------- BUILD EVERYTHING ONCE ----------
export function buildDemoDatabase() {
  const members = generateMembers();
  const eagles = generateEagles();
  const souls = generateSouls(members);
  const attendance = generateAttendance(members);
  const eagleAttendance = generateEagleAttendance(eagles);
  const finances = generateFinances(members);
  const prayer = generatePrayerLogs(members);
  const guests = generateGuests();
  return { members, eagles, souls, attendance, eagleAttendance, finances, prayer, guests };
}

// ---------- LIVE MUTABLE STATE ----------
export const demoState = buildDemoDatabase();
