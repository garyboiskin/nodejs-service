const assert = require('node:assert/strict');
const http = require('node:http');
const test = require('node:test');
const { createApp } = require('../src/app');

const employee = {
  id: '1',
  name: 'Ada Lovelace',
  email: 'ada@example.com',
  department: 'Engineering',
  position: 'Software Engineer',
  salary: '125000.00'
};

async function request(app, method, path, body) {
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  try {
    const response = await fetch(`http://127.0.0.1:${address.port}${path}`, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined
    });
    const text = await response.text();
    return { status: response.status, body: text ? JSON.parse(text) : null };
  } finally {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
}

function mockPool(query) {
  return { query };
}

test('This health returns OK when the database is reachable', async () => {
  const response = await request(createApp(mockPool(async () => ({ rows: [] }))), 'GET', '/health');
  assert.deepEqual(response, { status: 200, body: { status: 'ok' } });
});

test('lists employees', async () => {
  const response = await request(createApp(mockPool(async () => ({ rows: [employee] }))), 'GET', '/employees');
  assert.deepEqual(response, { status: 200, body: [employee] });
});

test('gets an employee and returns 404 when absent', async () => {
  const found = await request(createApp(mockPool(async () => ({ rowCount: 1, rows: [employee] }))), 'GET', '/employees/1');
  const missing = await request(createApp(mockPool(async () => ({ rowCount: 0, rows: [] }))), 'GET', '/employees/2');
  assert.deepEqual(found, { status: 200, body: employee });
  assert.deepEqual(missing, { status: 404, body: { error: 'Employee not found' } });
});

test('creates an employee and rejects invalid input', async () => {
  const payload = { ...employee };
  delete payload.id;
  const created = await request(createApp(mockPool(async () => ({ rows: [employee] }))), 'POST', '/employees', payload);
  const invalid = await request(createApp(mockPool(async () => ({ rows: [] }))), 'POST', '/employees', { name: 'Ada' });
  assert.deepEqual(created, { status: 201, body: employee });
  assert.deepEqual(invalid, { status: 400, body: { error: 'Missing required fields: email, department, position' } });
});

test('updates an employee and returns 404 when absent', async () => {
  const payload = { ...employee };
  delete payload.id;
  const updated = await request(createApp(mockPool(async () => ({ rowCount: 1, rows: [employee] }))), 'PUT', '/employees/1', payload);
  const missing = await request(createApp(mockPool(async () => ({ rowCount: 0, rows: [] }))), 'PUT', '/employees/2', payload);
  assert.deepEqual(updated, { status: 200, body: employee });
  assert.deepEqual(missing, { status: 404, body: { error: 'Employee not found' } });
});

test('deletes an employee and returns 404 when absent', async () => {
  const deleted = await request(createApp(mockPool(async () => ({ rowCount: 1, rows: [{ id: '1' }] }))), 'DELETE', '/employees/1');
  const missing = await request(createApp(mockPool(async () => ({ rowCount: 0, rows: [] }))), 'DELETE', '/employees/2');
  assert.deepEqual(deleted, { status: 204, body: null });
  assert.deepEqual(missing, { status: 404, body: { error: 'Employee not found' } });
});

test('returns a conflict for a duplicate employee email', async () => {
  const duplicateError = Object.assign(new Error('duplicate email'), { code: '23505' });
  const payload = { ...employee };
  delete payload.id;
  const response = await request(createApp(mockPool(async () => { throw duplicateError; })), 'POST', '/employees', payload);
  assert.deepEqual(response, { status: 409, body: { error: 'An employee with this email already exists' } });
});