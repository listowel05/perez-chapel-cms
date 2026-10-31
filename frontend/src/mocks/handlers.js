// frontend/src/mocks/handlers.js
import { http, HttpResponse } from 'msw';
import { demoState, DEMO_ACCOUNTS, DEMO_PERMISSIONS } from './fakeData';

// The frontend calls https://kht-backend.onrender.com/api/v1/...
// A wildcard path catches it on any host.
const base = '*/api/v1';

// Small helpers
const ok = (data) => HttpResponse.json(data);
const fail = (detail, status = 400) => HttpResponse.json({ detail }, { status });
const nextId = (arr) => (arr.length ? Math.max(...arr.map((x) => x.id)) + 1 : 1);

// -------- AUTH --------
const loginHandler = http.post(`${base}/auth/login`, async ({ request }) => {
  const body = await request.json().catch(() => ({}));
  // Accept any phone/password in demo mode (with a friendly demo account)
  const role = body.phone === 'demo_pastor' ? 'Head Pastor'
             : body.phone === 'demo_finance' ? 'Staff'
             : body.phone === 'demo_usher' ? 'Usher'
             : 'Super Admin (IT)';
  const name = role === 'Super Admin (IT)' ? 'Demo Admin' : `Demo ${role}`;
  return ok({
    id: 1,
    name,
    role,
    phone: body.phone || 'demo_admin',
    access_token: 'demo-token-' + Date.now(),
    token_type: 'bearer',
  });
});

const recoveryHandler = http.post(`${base}/auth/recovery`, () =>
  ok({ status: 'Recovery simulated. In demo mode no email is sent.', email_dispatched: true })
);

// -------- MEMBERS --------
const membersListHandler = http.get(`${base}/members`, () => ok(demoState.members));
const membersCreateHandler = http.post(`${base}/members`, async ({ request }) => {
  const body = await request.json();
  const newMember = { id: nextId(demoState.members), tenant_id: 1, ...body };
  demoState.members.unshift(newMember);
  return ok(newMember);
});
const membersUpdateHandler = http.put(`${base}/members/:id`, async ({ params, request }) => {
  const body = await request.json();
  const idx = demoState.members.findIndex((m) => String(m.id) === params.id);
  if (idx === -1) return fail('Member not found', 404);
  demoState.members[idx] = { ...demoState.members[idx], ...body };
  return ok(demoState.members[idx]);
});
const membersDeleteHandler = http.delete(`${base}/members/:id`, ({ params }) => {
  demoState.members = demoState.members.filter((m) => String(m.id) !== params.id);
  return ok({ status: 'success' });
});

// -------- EAGLES --------
const eaglesListHandler = http.get(`${base}/eagles`, () => ok(demoState.eagles));
const eaglesCreateHandler = http.post(`${base}/eagles`, async ({ request }) => {
  const body = await request.json();
  const newEagle = { id: nextId(demoState.eagles), tenant_id: 1, ...body };
  demoState.eagles.unshift(newEagle);
  return ok(newEagle);
});
const eaglesUpdateHandler = http.put(`${base}/eagles/:id`, async ({ params, request }) => {
  const body = await request.json();
  const idx = demoState.eagles.findIndex((e) => String(e.id) === params.id);
  if (idx === -1) return fail('Eagle not found', 404);
  demoState.eagles[idx] = { ...demoState.eagles[idx], ...body };
  return ok(demoState.eagles[idx]);
});
const eaglesDeleteHandler = http.delete(`${base}/eagles/:id`, ({ params }) => {
  demoState.eagles = demoState.eagles.filter((e) => String(e.id) !== params.id);
  return ok({ status: 'success' });
});

// -------- EAGLE ATTENDANCE --------
const eagleAttListHandler = http.get(`${base}/eagles/attendance`, () => ok(demoState.eagleAttendance));
const eagleAttCreateHandler = http.post(`${base}/eagles/attendance`, async ({ request }) => {
  const body = await request.json();
  const newLog = { id: nextId(demoState.eagleAttendance), tenant_id: 1, ...body };
  demoState.eagleAttendance.unshift(newLog);
  return ok(newLog);
});
const eagleAttDeleteHandler = http.delete(`${base}/eagles/attendance/:id`, ({ params }) => {
  demoState.eagleAttendance = demoState.eagleAttendance.filter((l) => String(l.id) !== params.id);
  return ok({ status: 'success' });
});

// -------- SOULS --------
const soulsListHandler = http.get(`${base}/souls`, () => ok(demoState.souls));
const soulsCreateHandler = http.post(`${base}/souls`, async ({ request }) => {
  const body = await request.json();
  const newSoul = { id: nextId(demoState.souls), tenant_id: 1, ...body };
  demoState.souls.unshift(newSoul);
  return ok(newSoul);
});
const soulsUpdateHandler = http.put(`${base}/souls/:id`, async ({ params, request }) => {
  const body = await request.json();
  const idx = demoState.souls.findIndex((s) => String(s.id) === params.id);
  if (idx === -1) return fail('Soul not found', 404);
  demoState.souls[idx] = { ...demoState.souls[idx], ...body };
  return ok(demoState.souls[idx]);
});
const soulsDeleteHandler = http.delete(`${base}/souls/:id`, ({ params }) => {
  demoState.souls = demoState.souls.filter((s) => String(s.id) !== params.id);
  return ok({ status: 'success' });
});

// -------- PHYSICAL ATTENDANCE --------
const attListHandler = http.get(`${base}/attendance`, () => ok(demoState.attendance));
const attCreateHandler = http.post(`${base}/attendance`, async ({ request }) => {
  const body = await request.json();
  const newLog = { id: nextId(demoState.attendance), tenant_id: 1, ...body };
  demoState.attendance.unshift(newLog);
  return ok(newLog);
});
const attBatchHandler = http.post(`${base}/attendance/batch`, async ({ request }) => {
  const body = await request.json();
  const logs = body.map((b) => ({ id: nextId(demoState.attendance) + Math.random(), tenant_id: 1, ...b }));
  demoState.attendance.push(...logs);
  return ok({ status: 'success', count: logs.length });
});
const attDeleteHandler = http.delete(`${base}/attendance/:id`, ({ params }) => {
  demoState.attendance = demoState.attendance.filter((l) => String(l.id) !== params.id);
  return ok({ status: 'success' });
});

// -------- GUESTS --------
const guestsListHandler = http.get(`${base}/guests`, () => ok(demoState.guests));
const guestsCreateHandler = http.post(`${base}/guests`, async ({ request }) => {
  const body = await request.json();
  const newGuest = { id: nextId(demoState.guests), tenant_id: 1, ...body };
  demoState.guests.unshift(newGuest);
  return ok(newGuest);
});
const guestsDeleteHandler = http.delete(`${base}/guests/:id`, ({ params }) => {
  demoState.guests = demoState.guests.filter((g) => String(g.id) !== params.id);
  return ok({ status: 'success' });
});

// -------- SESSIONS (closed) --------
const sessionsListHandler = http.get(`${base}/sessions/closed`, () => {
  return ok([]);
});
const sessionsCreateHandler = http.post(`${base}/sessions/closed`, async ({ request }) => {
  const body = await request.json();
  return ok({ id: 1, tenant_id: 1, ...body });
});

// -------- FINANCES --------
const finListHandler = http.get(`${base}/finances`, () => ok(demoState.finances));
const finCreateHandler = http.post(`${base}/finances`, async ({ request }) => {
  const body = await request.json();
  demoState.finances.unshift({ tenant_id: 1, ...body });
  return ok(body);
});
const finVerifyHandler = http.put(`${base}/finances/:id/verify`, ({ params }) => {
  const idx = demoState.finances.findIndex((t) => String(t.id) === params.id);
  if (idx === -1) return fail('Transaction not found', 404);
  demoState.finances[idx].status = 'Verified';
  return ok(demoState.finances[idx]);
});
const finDeleteHandler = http.delete(`${base}/finances/:id`, ({ params }) => {
  demoState.finances = demoState.finances.filter((t) => String(t.id) !== params.id);
  return ok({ status: 'success' });
});

// -------- PRAYER --------
const prayerListHandler = http.get(`${base}/prayer`, () => ok(demoState.prayer));
const prayerCreateHandler = http.post(`${base}/prayer`, async ({ request }) => {
  const body = await request.json();
  const newLog = { id: nextId(demoState.prayer), tenant_id: 1, ...body };
  demoState.prayer.unshift(newLog);
  return ok(newLog);
});
const prayerDeleteHandler = http.delete(`${base}/prayer/:id`, ({ params }) => {
  demoState.prayer = demoState.prayer.filter((p) => String(p.id) !== params.id);
  return ok({ status: 'success' });
});

// -------- SYSTEM ACCOUNTS --------
const accountsListHandler = http.get(`${base}/accounts`, () => ok(DEMO_ACCOUNTS));
const accountsCreateHandler = http.post(`${base}/accounts`, async ({ request }) => {
  const body = await request.json();
  const newAcc = { id: nextId(DEMO_ACCOUNTS), tenant_id: 1, ...body, password: 'ENCRYPTED' };
  DEMO_ACCOUNTS.push(newAcc);
  return ok(newAcc);
});
const accountsUpdateHandler = http.put(`${base}/accounts/:id`, async ({ params, request }) => {
  const body = await request.json();
  const idx = DEMO_ACCOUNTS.findIndex((a) => String(a.id) === params.id);
  if (idx === -1) return fail('Account not found', 404);
  DEMO_ACCOUNTS[idx] = { ...DEMO_ACCOUNTS[idx], ...body, password: 'ENCRYPTED' };
  return ok(DEMO_ACCOUNTS[idx]);
});
const accountsStatusHandler = http.put(`${base}/accounts/:id/status`, ({ params, request }) => {
  const url = new URL(request.url);
  const status = url.searchParams.get('status') || 'Active';
  const idx = DEMO_ACCOUNTS.findIndex((a) => String(a.id) === params.id);
  if (idx !== -1) DEMO_ACCOUNTS[idx].status = status;
  return ok({ status: 'success' });
});
const accountsDeleteHandler = http.delete(`${base}/accounts/:id`, ({ params }) => {
  if (params.id === '1') return fail('Cannot delete the primary admin', 403);
  const idx = DEMO_ACCOUNTS.findIndex((a) => String(a.id) === params.id);
  if (idx !== -1) DEMO_ACCOUNTS.splice(idx, 1);
  return ok({ status: 'success' });
});

// -------- PERMISSIONS --------
let livePermissions = { ...DEMO_PERMISSIONS };
const permissionsGetHandler = http.get(`${base}/permissions`, () =>
  ok({ permissions_json: JSON.stringify(livePermissions) })
);
const permissionsSaveHandler = http.post(`${base}/permissions`, async ({ request }) => {
  const body = await request.json();
  try { livePermissions = JSON.parse(body.permissions_json); } catch (_) {}
  return ok({ status: 'success' });
});

// -------- CLOUDINARY --------
const cloudinaryHandler = http.post('https://api.cloudinary.com/*', async () => {
  return ok({
    secure_url: 'https://ui-avatars.com/api/?background=6366f1&color=fff&name=Demo&size=200',
  });
});

export const handlers = [
  loginHandler, recoveryHandler,
  membersListHandler, membersCreateHandler, membersUpdateHandler, membersDeleteHandler,
  eaglesListHandler, eaglesCreateHandler, eaglesUpdateHandler, eaglesDeleteHandler,
  eagleAttListHandler, eagleAttCreateHandler, eagleAttDeleteHandler,
  soulsListHandler, soulsCreateHandler, soulsUpdateHandler, soulsDeleteHandler,
  attListHandler, attCreateHandler, attBatchHandler, attDeleteHandler,
  guestsListHandler, guestsCreateHandler, guestsDeleteHandler,
  sessionsListHandler, sessionsCreateHandler,
  finListHandler, finCreateHandler, finVerifyHandler, finDeleteHandler,
  prayerListHandler, prayerCreateHandler, prayerDeleteHandler,
  accountsListHandler, accountsCreateHandler, accountsUpdateHandler, accountsStatusHandler, accountsDeleteHandler,
  permissionsGetHandler, permissionsSaveHandler,
  cloudinaryHandler,
];
