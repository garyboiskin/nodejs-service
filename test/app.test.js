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

test('health returns OK when the database is reachable', async () => {
  const response = await request(createApp(mockPool(async () => ({ rows: [] }))), 'GET', '/api/health');
  assert.deepEqual(response, { status: 200, body: { status: 'ok' } });
});

test('lists employees', async () => {
  const response = await request(createApp(mockPool(async () => ({ rows: [employee] }))), 'GET', '/api/employees');
  assert.deepEqual(response, { status: 200, body: [employee] });
});

test('gets the employee with the maximum salary', async () => {
  let sql;
  const response = await request(createApp(mockPool(async (query) => {
    sql = query;
    return { rows: [employee] };
  })), 'GET', '/api/employees/employeewithmaxsalary');
  assert.match(sql, /MAX\(salary\)/);
  assert.deepEqual(response, { status: 200, body: employee });
});

test('gets the employee with the minimum salary', async () => {
  let sql;
  const response = await request(createApp(mockPool(async (query) => {
    sql = query;
    return { rows: [employee] };
  })), 'GET', '/api/employees/employeewithminsalary');
  assert.match(sql, /MIN\(salary\)/);
  assert.deepEqual(response, { status: 200, body: employee });
});

test('gets the maximum salary', async () => {
  let sql;
  const response = await request(createApp(mockPool(async (query) => {
    sql = query;
    return { rows: [{ max_salary: '125000.00' }] };
  })), 'GET', '/api/employees/maxsalary');
  assert.match(sql, /MAX\(salary\) AS max_salary/);
  assert.deepEqual(response, { status: 200, body: { max_salary: '125000.00' } });
});

test('gets the minimum salary', async () => {
  let sql;
  const response = await request(createApp(mockPool(async (query) => {
    sql = query;
    return { rows: [{ min_salary: '85000.00' }] };
  })), 'GET', '/api/employees/minsalary');
  assert.match(sql, /MIN\(salary\) AS min_salary/);
  assert.deepEqual(response, { status: 200, body: { min_salary: '85000.00' } });
});

test('gets an employee and returns 404 when absent', async () => {
  const found = await request(createApp(mockPool(async () => ({ rowCount: 1, rows: [employee] }))), 'GET', '/api/employees/1');
  const missing = await request(createApp(mockPool(async () => ({ rowCount: 0, rows: [] }))), 'GET', '/api/employees/2');
  assert.deepEqual(found, { status: 200, body: employee });
  assert.deepEqual(missing, { status: 404, body: { error: 'Employee not found' } });
});

test('creates an employee and rejects invalid input', async () => {
  const payload = { ...employee };
  delete payload.id;
  const created = await request(createApp(mockPool(async () => ({ rows: [employee] }))), 'POST', '/api/employees', payload);
  const invalid = await request(createApp(mockPool(async () => ({ rows: [] }))), 'POST', '/api/employees', { name: 'Ada' });
  assert.deepEqual(created, { status: 201, body: employee });
  assert.deepEqual(invalid, { status: 400, body: { error: 'Missing required fields: email, department, position' } });
});

test('updates an employee and returns 404 when absent', async () => {
  const payload = { ...employee };
  delete payload.id;
  const updated = await request(createApp(mockPool(async () => ({ rowCount: 1, rows: [employee] }))), 'PUT', '/api/employees/1', payload);
  const missing = await request(createApp(mockPool(async () => ({ rowCount: 0, rows: [] }))), 'PUT', '/api/employees/2', payload);
  assert.deepEqual(updated, { status: 200, body: employee });
  assert.deepEqual(missing, { status: 404, body: { error: 'Employee not found' } });
});

test('deletes an employee and returns 404 when absent', async () => {
  const deleted = await request(createApp(mockPool(async () => ({ rowCount: 1, rows: [{ id: '1' }] }))), 'DELETE', '/api/employees/1');
  const missing = await request(createApp(mockPool(async () => ({ rowCount: 0, rows: [] }))), 'DELETE', '/api/employees/2');
  assert.deepEqual(deleted, { status: 204, body: null });
  assert.deepEqual(missing, { status: 404, body: { error: 'Employee not found' } });
});

test('returns a conflict for a duplicate employee email', async () => {
  const duplicateError = Object.assign(new Error('duplicate email'), { code: '23505' });
  const payload = { ...employee };
  delete payload.id;
  const response = await request(createApp(mockPool(async () => { throw duplicateError; })), 'POST', '/api/employees', payload);
  assert.deepEqual(response, { status: 409, body: { error: 'An employee with this email already exists' } });
});

test('allows requests from the Vite frontend', async () => {
  const app = createApp(mockPool(async () => ({ rows: [employee] })));
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  try {
    const response = await fetch(`http://127.0.0.1:${address.port}/api/employees`, {
      headers: { Origin: 'http://localhost:5173' }
    });
    assert.equal(response.headers.get('access-control-allow-origin'), 'http://localhost:5173');
  } finally {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
});