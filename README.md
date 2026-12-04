📊 PeopleIQ – AI-Powered Employee Intelligence Platform

🚀 Overview
PeopleIQ is a smart, AI-powered employee intelligence system designed to bridge the gap between HR decision-making and employee career growth.

It provides a dual-dashboard system:

👨‍💻 Employee Portal (Self-growth & insights)
👔 HR Portal (Organizational intelligence & analytics)

The platform goes beyond tracking — it analyzes, predicts, and guides employee potential.

✨ Key Features

👨‍💻 Employee Dashboard

📌 1. Personal Dashboard (/employee/dashboard)

* Profile completion progress tracker
* Top skills overview
* Recent achievements
* Smart action suggestions to improve profile score

🧩 2. Profile Builder (/employee/profile)
Step-by-step profile creation system:

* Personal Information

* Education

* Skills

* Experience

* Certifications

* Projects

* Behavioral Patterns

* Career Goals

* Incremental saving to SQLite database

* Structured data for AI analysis

📈 3. Career Hub (/employee/career)

* Tracks career trajectory
* Suggests internal promotion opportunities
* Identifies skill gaps for target roles

📊 4. My Insights (/employee/insights)
Personalized analytics dashboard:

* Strength analysis
* Role-fit scoring
* Peer comparison metrics
* Visual representation of growth

🛠️ 5. Support Center (/employee/support)

* Raise support tickets
* Access FAQs
* Direct communication with HR

🤖 6. AI Coach (Global Assistant)

* Persistent AI chat assistant
* Helps with:

  * Profile completion
  * Career guidance
  * Skill improvement suggestions
* Real-time interactive support

👔 HR Portal Features

📊 1. Master Dashboard (/hr/dashboard)
Organization-wide KPIs:

Total employees
Average profile completion
Burnout risk indicators
High-potential talent identification
Department-wise analytics

📂 2. Employee Directory (/hr/directory)

Centralized employee database
Advanced search & filters:
Department
Location
Risk level
Quick access to employee profiles

🔍 3. Deep-Dive Employee Profile (/hr/employee/)

Complete employee lifecycle view
Displays:
Skill badges
Education & experience timeline
AI insights:
Flight risk prediction
Promotion readiness

## Local setup (React + Express + SQLite)

### Requirements
- Node.js 20.19+ or 22.12+ and npm
- No separate database server is required; SQLite is stored in `server/database.sqlite`.

### Install dependencies
```bash
npm install
```

### Configure environment
Copy `.env.example` to `.env` in the project root. Set a unique, long `JWT_SECRET` before using real accounts or deploying. `GEMINI_API_KEY` is optional for AI-powered profile scoring, resume analysis, and live AI Coach responses. Firebase push notifications require a Firebase Admin service account at `server/config/serviceAccount.json`; without it, push delivery is intentionally reported as unavailable.

### Start the application
Open two terminals in the project root.

Terminal 1 — backend:
```bash
npm run server
```

Terminal 2 — frontend:
```bash
npm run dev
```

Open the Vite URL shown in the terminal (normally `http://localhost:5173`). Vite proxies `/api` requests to `http://127.0.0.1:3001`. To use a separately hosted API, set `VITE_API_BASE_URL` to its API base URL (including `/api`) and set `CORS_ORIGIN` on the backend to the frontend origin.

### Verify the backend
```bash
curl http://localhost:3001/api/health
```
Expected response: `{"status":"ok","service":"SkillTica API"}`.

### Demo HR account
In non-production mode, the backend seeds `admin@peopleiq.io` with the password from `DEFAULT_ADMIN_PASSWORD` (default `admin123`) if that account does not already exist. Change this password and set a strong `JWT_SECRET` before deployment. The demo admin seed is disabled in production unless `SEED_DEMO_ADMIN=true`.

### Support tickets
Support tickets are stored in SQLite. Employees can list and create their own tickets, delete their own open tickets through the API, and HR can list tickets and update their status. Anonymous submissions do not expose the submitting user ID in ticket responses. The chat assistant still uses guided keyword-based responses; it is not a live AI support agent.

### Quality checks
```bash
npm run build
npm run lint
```
