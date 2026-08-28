require('dotenv').config();

const { Pool } = require('pg');
const { createApp } = require('./app');

const port = Number(process.env.PORT) || 3000;
const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgresql://localhost:5432/postgres'
});

const app = createApp(pool);

app.listen(port, () => {
  console.log(`Employees API listening on http://localhost:${port}`);
});