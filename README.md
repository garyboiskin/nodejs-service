# Employees API

Express JSON API backed by PostgreSQL. The default database URL is `postgresql://localhost:5432/postgres`.

## Run

```sh
npm install
cp .env.example .env
set -a; source .env; set +a
psql "$DATABASE_URL" -f db/schema.sql
npm start
```

## Endpoints

| Method | Path | Description |
| --- | --- | --- |
| GET | `/health` | Check database connectivity |
| GET | `/employees` | List employees |
| GET | `/employees/employeewithmaxsalary` | Fetch an employee with the highest salary |
| GET | `/employees/employeewithminsalary` | Fetch an employee with the lowest salary |
| GET | `/employees/maxsalary` | Fetch the highest salary |
| GET | `/employees/minsalary` | Fetch the lowest salary |
| GET | `/employees/:id` | Fetch an employee |
| POST | `/employees` | Create an employee |
| PUT | `/employees/:id` | Replace an employee |
| DELETE | `/employees/:id` | Delete an employee |

Create or update bodies require `name`, `email`, `department`, and `position`; `salary` is optional.

## Curl Examples

Start the API with `npm start`, then run the following commands from another terminal.

```sh
# Check the API and database connection
curl http://localhost:3003/api/health

# List all employees
curl http://localhost:3003/api/employees

# Get one employee
curl http://localhost:3003/api/employees/1

# Get an employee with the highest salary
curl http://localhost:3003/api/employees/employeewithmaxsalary

# Get an employee with the lowest salary
curl http://localhost:3003/api/employees/employeewithminsalary

# Get the highest salary
curl http://localhost:3003/api/employees/maxsalary

# Get the lowest salary
curl http://localhost:3003/api/employees/minsalary

# Create an employee
curl -X POST http://localhost:3003/api/employees \
  -H 'Content-Type: application/json' \
  -d '{
    "name": "Ada Lovelace",
    "email": "ada@example.com",
    "department": "Engineering",
    "position": "Software Engineer",
    "salary": 125000.00
  }'

# Replace employee 1
curl -X PUT http://localhost:3003/api/employees/1 \
  -H 'Content-Type: application/json' \
  -d '{
    "name": "Ada Lovelace",
    "email": "ada@example.com",
    "department": "Research",
    "position": "Principal Engineer",
    "salary": 140000.00
  }'

# Delete employee 1
curl -X DELETE http://localhost:3003/api/employees/1
```

```json
{
  "name": "Ada Lovelace",
  "email": "ada@example.com",
  "department": "Engineering",
  "position": "Software Engineer",
  "salary": 125000.00
}
```