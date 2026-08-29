const express = require('express');
const cors = require('cors');

function validateEmployee(employee) {
  const requiredFields = ['name', 'email', 'department', 'position'];
  const missingFields = requiredFields.filter((field) => !employee[field]?.trim());

  if (missingFields.length > 0) {
    return `Missing required fields: ${missingFields.join(', ')}`;
  }

  if (!/^\S+@\S+\.\S+$/.test(employee.email)) {
    return 'email must be a valid email address';
  }

  if (employee.salary !== undefined && employee.salary !== null && !Number.isFinite(Number(employee.salary))) {
    return 'salary must be a number';
  }

  return null;
}

function createApp(pool) {
  const app = express();
  app.use(cors({ origin: 'http://localhost:5173' }));
  app.use(express.json());

  app.get('/api/health', async (request, response, next) => {
    try {
      await pool.query('SELECT 1');
      response.json({ status: 'ok' });
    } catch (error) {
      next(error);
    }
  });

  app.get('/api/employees', async (request, response, next) => {
    try {
      const result = await pool.query('SELECT id, name, email, department, position, salary FROM employees ORDER BY id');
      response.json(result.rows);
    } catch (error) {
      next(error);
    }
  });

  app.get('/api/employees/employeewithmaxsalary', async (request, response, next) => {
    try {
      const result = await pool.query('SELECT * FROM employees WHERE salary = (SELECT MAX(salary) FROM employees)');
      response.json(result.rows[0]);
    } catch (error) {
      next(error);
    }
  });

  app.get('/api/employees/employeewithminsalary', async (request, response, next) => {
    try {
      const result = await pool.query('SELECT * FROM employees WHERE salary = (SELECT MIN(salary) FROM employees)');
      response.json(result.rows[0]);
    } catch (error) {
      next(error);
    }
  });
  
  app.get('/api/employees/maxsalary', async (request, response, next) => {
    try {
      const result = await pool.query('SELECT MAX(salary) AS max_salary FROM employees');
      response.json(result.rows[0]);
    } catch (error) {
      next(error);
    }
  });
  app.get('/api/employees/minsalary', async (request, response, next) => {
    try {
      const result = await pool.query('SELECT MIN(salary) AS min_salary FROM employees');
      response.json(result.rows[0]);
    } catch (error) {
      next(error);
    }
  });


  app.get('/api/employees/:id', async (request, response, next) => {
    try {
      const result = await pool.query(
        'SELECT id, name, email, department, position, salary FROM employees WHERE id = $1',
        [request.params.id]
      );
      if (result.rowCount === 0) {
        return response.status(404).json({ error: 'Employee not found' });
      }
      response.json(result.rows[0]);
    } catch (error) {
      next(error);
    }
  });

  app.post('/api/employees', async (request, response, next) => {
    const validationError = validateEmployee(request.body);
    if (validationError) {
      return response.status(400).json({ error: validationError });
    }

    const { name, email, department, position, salary = null } = request.body;
    try {
      const result = await pool.query(
        `INSERT INTO employees (name, email, department, position, salary)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id, name, email, department, position, salary`,
        [name, email, department, position, salary]
      );
      response.status(201).json(result.rows[0]);
    } catch (error) {
      next(error);
    }
  });

  app.put('/api/employees/:id', async (request, response, next) => {
    const validationError = validateEmployee(request.body);
    if (validationError) {
      return response.status(400).json({ error: validationError });
    }

    const { name, email, department, position, salary = null } = request.body;
    try {
      const result = await pool.query(
        `UPDATE employees
         SET name = $1, email = $2, department = $3, position = $4, salary = $5
         WHERE id = $6
         RETURNING id, name, email, department, position, salary`,
        [name, email, department, position, salary, request.params.id]
      );
      if (result.rowCount === 0) {
        return response.status(404).json({ error: 'Employee not found' });
      }
      response.json(result.rows[0]);
    } catch (error) {
      next(error);
    }
  });

  app.delete('/api/employees/:id', async (request, response, next) => {
    try {
      const result = await pool.query('DELETE FROM employees WHERE id = $1 RETURNING id', [request.params.id]);
      if (result.rowCount === 0) {
        return response.status(404).json({ error: 'Employee not found' });
      }
      response.status(204).send();
    } catch (error) {
      next(error);
    }
  });

  app.use((error, request, response, next) => {
    if (error.code === '23505') {
      return response.status(409).json({ error: 'An employee with this email already exists' });
    }
    if (error.code === '22P02') {
      return response.status(400).json({ error: 'id must be a number' });
    }
    console.error(error);
    response.status(500).json({ error: 'Internal server error' });
  });

  return app;
}

module.exports = { createApp };
