# Teamspace — Employee Management System

A small full-stack employee directory built to demonstrate a complete CRUD workflow: a React interface, a Spring Boot REST API, and MySQL persistence. It supports employee search, form validation, duplicate-email handling, and consistent API errors.

## Run the full app

Requirements: Docker Desktop with Docker Compose.

1. Copy `.env.example` to `.env` and replace both sample passwords with local values.
2. From the repository root, run:

   ```powershell
   docker compose up --build
   ```

3. Open [http://localhost:5173](http://localhost:5173).

The web app, API, and MySQL database start together. Employee records persist in a Docker volume. Stop the services with `Ctrl+C`; run `docker compose down` to remove the containers while keeping the database volume. `docker compose down -v` also deletes the local database volume and all records.

## Run locally without Docker

For a full local setup and VPS deployment walkthrough, see [DEPLOYMENT.md](DEPLOYMENT.md).

Requirements: Java 21, Maven, Node.js 22.12 or newer, and MySQL 8.

Create a database and a local application user in MySQL:

```sql
CREATE DATABASE employee_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'employee_app'@'localhost' IDENTIFIED BY 'choose-a-local-password';
GRANT ALL PRIVILEGES ON employee_db.* TO 'employee_app'@'localhost';
```

In PowerShell, set the backend connection settings and start the API:

```powershell
$env:DB_URL = 'jdbc:mysql://localhost:3306/employee_db?useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=UTC'
$env:DB_USERNAME = 'employee_app'
$env:DB_PASSWORD = 'choose-a-local-password'
cd EmployeeManagementSystem
.\mvnw.cmd spring-boot:run
```

In a second terminal, start the React development server:

```powershell
cd frontend
npm ci
npm run dev
```

Open [http://localhost:5173](http://localhost:5173). Vite forwards `/api` requests to the Spring Boot service on port 8080. Flyway applies versioned database migrations at startup, then Hibernate validates the resulting schema.

## Features

- Create, view, edit, and delete employee records.
- Search by first name, last name, or email.
- Validate required fields and email format in the browser and API.
- Generate employee IDs in the database and prevent duplicate email addresses.
- Return clear `400`, `404`, and `409` API error responses.
- Track record creation and update timestamps.
- Use a responsive React UI with loading, empty, success, and error states.
- Configure database credentials through environment variables.
- Start the web app, API, and database together with Docker Compose.

## API

Base URL: `http://localhost:8080/api` (the browser UI uses `/api` through its dev proxy or Nginx).

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/health` | Check API availability |
| `GET` | `/employees` | List employees |
| `GET` | `/employees?q=asha` | Search employees by name or email |
| `GET` | `/employees/{id}` | Get one employee |
| `POST` | `/employees` | Create an employee; returns `201 Created` and a `Location` header |
| `PUT` | `/employees/{id}` | Replace an employee's name and email |
| `DELETE` | `/employees/{id}` | Delete an employee; returns `204 No Content` |

Example request body:

```json
{
  "firstName": "Asha",
  "lastName": "Rao",
  "email": "asha.rao@example.com"
}
```

Invalid input returns `400 Bad Request` with field errors. Missing employees return `404 Not Found`; duplicate email addresses return `409 Conflict`.

## Project structure

```text
Employee-Management-Sys-main/
├── EmployeeManagementSystem/   # Spring Boot API and Flyway migrations
├── frontend/                   # React + Vite client
├── docker-compose.yml          # Local web, API, and database services
└── .env.example                # Local configuration template
```

Backend layers: `controller` → `service` → `repository`, with request/response DTOs, entity mapping, centralized API error handling, configurable CORS, and Flyway-managed schema migrations. If you point the app at the original database, back it up first; the included migrations add generated IDs and timestamps, make last names non-null (empty for prior null values), and add a unique email constraint. Resolve any duplicate emails before starting the upgraded API.

## Configuration

| Variable | Purpose |
| --- | --- |
| `DB_URL` | JDBC URL; defaults to local MySQL at `employee_db` |
| `DB_USERNAME` | MySQL application user (required) |
| `DB_PASSWORD` | MySQL application password (required) |
| `CORS_ALLOWED_ORIGINS` | Comma-separated allowed browser origins; defaults to `http://localhost:5173` |
| `SERVER_PORT` | API port; defaults to `8080` |

Do not commit `.env` files or production credentials. This is a portfolio/demo app and does not include authentication or authorization; add those before using it for real employee data.

## Resume description

**Employee Management System** | Java 21, Spring Boot 4.2, React, MySQL, Docker Compose

- Built a full-stack employee directory with a responsive React UI and Spring Boot REST API for employee CRUD operations and search.
- Added server-side validation, duplicate-email checks, generated IDs, timestamps, and consistent client error responses using Spring Data JPA and MySQL.
- Containerized the frontend, API, and database with Docker Compose and moved database credentials to environment-based configuration.
