<div align="center">

# 🎓 SRM PrepTrack

**Track your Prep. Crack your Placement.**

An AI-powered academic and placement-readiness platform for students, faculty, and leadership at SRM University.

![Next.js](https://img.shields.io/badge/Next.js_15-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-47A248?style=for-the-badge&logo=mongodb&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)
![Genkit](https://img.shields.io/badge/Genkit_AI-4285F4?style=for-the-badge&logo=google&logoColor=white)

</div>

---

## 📑 Table of Contents

- [Overview](#-overview)
- [Features](#-features)
- [User Roles](#-user-roles)
- [Tech Stack](#️-tech-stack)
- [Getting Started](#-getting-started)
- [Available Scripts](#-available-scripts)
- [Project Structure](#-project-structure)

---

## 🔍 Overview

SRM PrepTrack brings study tracking, AI-generated practice, scheduled assessments, mentoring, and institution-wide analytics into one platform. Students practise and get assessed. Faculty schedule tests and track progress. Leadership sees placement readiness across departments.

---

## ✨ Features

### 👩‍🎓 Students

| Module | Description |
|---|---|
| **Study Hub** | Create and manage study logs from personal notes. |
| **Smart Quizzes** | AI-generated quizzes personalised to your study logs. |
| **Coding Lab** | Practise programming with generated challenges and AI-evaluated submissions. |
| **Speech Practice** | Improve communication with real-time transcription and AI feedback. |
| **Aptitude Arena** | Placement-level aptitude tests (single topic or mixed) with step-by-step solutions and topic-wise breakdowns. |
| **Exam Arena** | Timed technical exams with a question navigator and detailed answer explanations. |
| **Coding Tests** | Faculty-scheduled coding tests within a fixed time window. |
| **Classroom** | Join batches, view posts, and take part in class discussions. |
| **Mentor Support** | Book and attend one-on-one video mentoring sessions. |
| **Results & History** | View all past results and study activity in one place. |
| **Placement Updates** | Stay informed about upcoming placement drives. |

### 👨‍🏫 Teachers

| Module | Description |
|---|---|
| **Teacher Insights** | Analytics on student performance across all modules, with personalised feedback. |
| **Schedule Technical Test** | Create courses, add subjects and syllabi, and schedule AI-generated exams. |
| **Schedule Coding Test** | Set up time-bound coding tests for batches. |
| **Self Assessment Forms** | Review student self-assessments and employability scores. |
| **Classroom** | Create batches, post announcements, and manage class content. |
| **Mentor Sessions** | Approve and run video mentoring sessions. |
| **Student Management** | View and manage student accounts. |

### 🏛️ HOD, Dean, Deputy Dean & Pro Vice Chancellor

| Module | Description |
|---|---|
| **Strategic Dashboard** | Institution-wide performance and readiness analytics. |
| **Reports** | Generate and export academic reports. |
| **Technical & Coding Test Results** | Aggregate results across departments. |
| **Placement Updates** | Publish and manage placement announcements. |

### 🛡️ Admin

| Module | Description |
|---|---|
| **Admin Panel** | Platform-wide administration. |
| **Staff & Roles** | Manage faculty and leadership accounts and their roles. |
| **Audit Logs** | Track important actions across the platform. |

---

## 👥 User Roles

| Role | Main access |
|---|---|
| **Student** | Study Hub, Quizzes, Coding Lab, Speech Practice, Aptitude, Exams, Coding Tests, Classroom, Mentor, Results |
| **Teacher** | Insights, Test Scheduling, Self Assessments, Classroom, Mentor Sessions, Student Management, Placements |
| **HOD / Dean / Deputy Dean / Pro VC** | Strategic Dashboard, Reports, Test Results, Placements, Student Management |
| **Admin** | Admin Panel, Staff & Roles, Audit Logs, Student Management, Reports |

---

## 🛠️ Tech Stack

| Layer | Technology |
|---|---|
| **Framework** | Next.js 15 (App Router, Turbopack) |
| **Language** | TypeScript |
| **AI** | Genkit, using free models through OpenRouter |
| **Database** | MongoDB Atlas via Mongoose |
| **Styling** | Tailwind CSS + shadcn/ui (Radix UI) |
| **Video** | Daily.co (mentor sessions) |
| **Email** | Nodemailer (SMTP) |
| **Charts** | Recharts |
| **Forms** | React Hook Form + Zod |
| **Icons** | Lucide React |

---

## 🚀 Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) v18 or newer, and npm
- A [MongoDB Atlas](https://www.mongodb.com/atlas) cluster (the free tier works) or a local MongoDB
- An [OpenRouter](https://openrouter.ai/) API key
- *(Optional)* A [Daily.co](https://www.daily.co/) API key for video mentoring
- *(Optional)* SMTP credentials for password-reset emails

### 1. Clone and install

```bash
git clone https://github.com/Sahanain24/SRM-PrepTrack.git
cd SRM-PrepTrack
npm install
```

### 2. Configure environment variables

Create a `.env.local` file in the project root:

```env
# Database
MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>.mongodb.net/srm-preptrack?retryWrites=true&w=majority

# AI (OpenRouter, free models only)
OPENROUTER_API_KEY=your_openrouter_api_key
OPENROUTER_MODEL=openrouter/free        # or any model slug ending in ":free"

# App URLs
NEXT_PUBLIC_API_URL=http://localhost:9002
NEXT_PUBLIC_APP_URL=http://localhost:9002

# Video mentoring (optional)
DAILY_API_KEY=
DAILY_DOMAIN=

# Email (optional)
SMTP_HOST=
SMTP_PORT=
SMTP_USER=
SMTP_PASS=
SMTP_FROM=
```

> 📘 See [MONGODB_SETUP.md](./MONGODB_SETUP.md) for detailed database setup and the full schema reference.

### 3. Seed the database

```bash
npm run seed-db
```

### 4. Run the app

```bash
npm run dev
```

Then open **[http://localhost:9002](http://localhost:9002)** in your browser.

---

## 📜 Available Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start the dev server on port 9002 (Turbopack) |
| `npm run build` | Create a production build |
| `npm run start` | Serve the production build |
| `npm run lint` | Run ESLint |
| `npm run typecheck` | Type-check with `tsc` |
| `npm run seed-db` | Seed the database with sample data |
| `npm run clear-db` | Clear all data from the database |
| `npm run genkit:dev` | Open the Genkit developer UI to test AI flows |

---

## 📁 Project Structure

```
├── docs/                # Design blueprint
├── public/              # Static assets and uploads
├── scripts/             # Database seed and clear scripts
└── src/
    ├── ai/              # Genkit config and AI flows
    ├── app/
    │   ├── api/         # REST API route handlers
    │   ├── auth/        # Login and registration
    │   ├── dashboard/   # Role-based dashboard pages
    │   └── onboarding/  # New-user onboarding
    ├── components/      # UI and dashboard components
    ├── hooks/           # Custom React hooks
    └── lib/             # Database models and utilities
```

---



