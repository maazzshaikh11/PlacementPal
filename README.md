<div align="center">

# 🎯 PathfinderPal

### AI-Powered Placement Readiness Platform

**Built for the Razorpay Buildathon 2026**

[![React](https://img.shields.io/badge/React-18-61DAFB?logo=react)](https://reactjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript)](https://www.typescriptlang.org/)
[![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL-3ECF8E?logo=supabase)](https://supabase.com/)
[![Express](https://img.shields.io/badge/Express.js-5-000000?logo=express)](https://expressjs.com/)
[![TailwindCSS](https://img.shields.io/badge/Tailwind-CSS-38B2AC?logo=tailwind-css)](https://tailwindcss.com/)

> PathfinderPal helps engineering students identify skill gaps, follow AI-generated adaptive learning roadmaps, and get placement-ready — while giving TPO coordinators a full placement-drive management panel with automated email workflows.

</div>

---

## 📖 Table of Contents

- [Problem Statement](#-problem-statement)
- [What It Does](#-what-it-does)
- [System Architecture](#-system-architecture)
- [Database Schema](#-database-schema)
- [User Flow](#-user-flow)
- [Tech Stack](#-tech-stack)
- [Key Features](#-key-features)
- [API Reference](#-api-reference)
- [Project Structure](#-project-structure)
- [Getting Started](#-getting-started)
- [Environment Variables](#-environment-variables)
- [Supabase Edge Functions](#-supabase-edge-functions)
- [ML Model](#-ml-model)
- [Team](#-team)

---

## 🚨 Problem Statement

Engineering students preparing for campus placements face three painful challenges:

1. **No self-assessment baseline** — they don't know where they stand across technical domains (DSA, ML, SQL, Backend).
2. **Unstructured, overwhelming learning** — identifying gaps is one thing; finding quality, topic-specific, curated resources is another.
3. **Manual TPO workflows** — Training & Placement Offices manage hundreds of student registrations, shortlisting decisions, and email notifications through spreadsheets and manual processes.

PathfinderPal solves all three.

---

## ✨ What It Does

| User Role | Journey |
|-----------|---------|
| **Student** | Register → Upload Resume (AI analysis + chatbot) → Select Track → Take Proctored Assessment → Get Placement Readiness Level → Follow Personalised Weekly Roadmap with curated videos, articles & coding problems |
| **TPO Admin** | Login → Dashboard with student readiness analytics → Bulk upload registrations via Excel → Manage drive status → Send automated shortlist/registration emails |

---

## 🏗️ System Architecture

```mermaid
graph TB
    subgraph Browser["🌐 Browser — React SPA"]
        direction TB
        SH["Student Home\n+ Resume Analysis"]
        AS["Assessment\n+ TF.js Proctor"]
        LP["Learning Path\n+ Roadmap"]
        TP["TPO Admin Panel\nDashboard + Placement"]
    end

    subgraph Backend["⚙️ Express.js AI Backend :3005"]
        direction TB
        CE["Chat Endpoint\n/chat"]
        AG["Assessment Generator\n/assessment/generate"]
        AV["Assessment Verifier\n/assessment/verify"]
        PR["Skill Predictor\n/assessment/predict"]
        EM["Email Sender\n/api/admin/..."]
        RM["Roadmap API\n/api/roadmap"]
        PG["Progress API\n/api/progress"]

        subgraph Services["services/"]
            LLM["llm.js\n(Groq + Ollama fallback)"]
            GEN["generator.js\n(Question Generation)"]
            EVAL["evaluator.js\n(Answer Verification)"]
            ANA["analyzer.js\n(Readiness Prediction)"]
            REC["recommender.js\n(Weekly Roadmap LLM)"]
            RF["resource_finder.js\n(YouTube + Google CSE)"]
        end
    end

    subgraph Supabase["🟢 Supabase Cloud (BaaS)"]
        AUTH["Auth\n(Email + Password)"]
        DB["PostgreSQL\n(PostgREST)"]
        STORE["Storage\n(Avatars)"]
        EDGE["Edge Functions\n(Deno)"]
        RLS["Row-Level Security"]
    end

    subgraph External["🌍 External APIs"]
        GROQ["Groq Cloud\n(Llama 3.3 70B)"]
        OLLAMA["Ollama Local\n(llama3.2:1b fallback)"]
        YT["YouTube Data API v3"]
        GSE["Google Custom Search"]
        GMAIL["Gmail SMTP\n(Nodemailer)"]
        XGB["XGBoost ML\n(Python subprocess)"]
    end

    Browser -->|"HTTP fetch/axios"| Backend
    Browser -->|"Supabase JS SDK"| Supabase
    Backend -->|"Groq API"| GROQ
    Backend -->|"Fallback"| OLLAMA
    Backend -->|"Resource Discovery"| YT
    Backend -->|"Resource Discovery"| GSE
    Backend -->|"SMTP"| GMAIL
    Backend -->|"child_process"| XGB
    Backend -->|"supabase-admin"| DB
    GROQ -.->|"Rate-limit fallback"| OLLAMA
```

---

## 🗄️ Database Schema

```mermaid
erDiagram
    PROFILES {
        uuid id PK
        text username
        text full_name
        text avatar_url
        text role
        timestamp created_at
    }

    ASSESSMENT_TRACKS {
        uuid id PK
        text name
        text description
    }

    ASSESSMENT_RESULTS {
        uuid id PK
        uuid student_id FK
        text student_username
        uuid track_id FK
        text track
        int correct_answers
        int total_questions
        text level
        jsonb gaps
        jsonb question_responses
        jsonb ai_prediction
        float confidence_score
        timestamp created_at
    }

    TOPIC_RESOURCES {
        uuid id PK
        uuid track_id FK
        text domain
        int week
        text topic
        jsonb videos
        jsonb articles
        jsonb problems
        timestamp created_at
        timestamp updated_at
    }

    USER_TOPIC_PROGRESS {
        uuid id PK
        uuid user_id FK
        text topic
        bool completed
        timestamp completed_at
    }

    LEARNING_PATHS {
        uuid id PK
        text student_username
        uuid course_id FK
        text skill_gap
        int priority
        bool is_completed
        timestamp completed_at
        timestamp created_at
    }

    PLACEMENT_REGISTRATIONS {
        uuid id PK
        text name
        text email
        text phone
        text status
        text drive_id
        bool registration_email_sent
        bool shortlist_email_sent
        timestamp created_at
    }

    PREDICTION_LOGS {
        uuid id PK
        uuid student_id FK
        text track
        text predicted_level
        float confidence
        timestamp created_at
    }

    PROFILES ||--o{ ASSESSMENT_RESULTS : "has"
    PROFILES ||--o{ USER_TOPIC_PROGRESS : "tracks"
    PROFILES ||--o{ LEARNING_PATHS : "follows"
    ASSESSMENT_TRACKS ||--o{ ASSESSMENT_RESULTS : "categorises"
    ASSESSMENT_TRACKS ||--o{ TOPIC_RESOURCES : "contains"
    PROFILES ||--o{ PREDICTION_LOGS : "generates"
```

---

## 🔄 User Flow

```mermaid
flowchart TD
    A([🚀 Student Visits App]) --> B{Registered?}
    B -- No --> C[Register with Email]
    B -- Yes --> D[Login]
    C --> D

    D --> E[Student Home Dashboard]
    E --> F[📄 Upload Resume]
    F --> G{Edge Function:\nresume-analyze}
    G --> H[AI Extracts Skills,\nExperience, Score]
    H --> I[💬 Career Chatbot\nAnswers Resume Qs]

    E --> J[🎯 Select Assessment Track\nDSA / ML / SQL / Backend]
    J --> K[⏱️ Proctored Assessment\nTensorFlow.js Pose Detection]
    K --> L[MCQ + Coding Questions\nGenerated by Groq LLM]
    L --> M[LLM Verifies Answers]
    M --> N[XGBoost Predicts\nReadiness Level]
    N --> O{Level?}
    O -- Beginner --> P1[🟡 Beginner Roadmap]
    O -- Intermediate --> P2[🟠 Intermediate Roadmap]
    O -- Advanced --> P3[🟢 Advanced Roadmap]

    P1 & P2 & P3 --> Q[📚 Weekly Learning Roadmap\nVideos + Articles + Problems]
    Q --> R[✅ Mark Topics Complete\nTrack Progress]

    subgraph TPO["TPO Admin Flow"]
        T1([🔑 TPO Login]) --> T2[Dashboard: Readiness Analytics]
        T2 --> T3[Upload Student Data\nExcel / CSV]
        T3 --> T4[Manage Placement Drive\nShortlist / Reject]
        T4 --> T5[📧 Send Automated Emails\nRegistration + Shortlist]
    end
```

---

## 🛠️ Tech Stack

| Layer | Technology | Purpose |
|-------|-----------|---------|
| **Frontend** | React 18 + TypeScript + Vite | SPA framework |
| **UI** | shadcn/ui + Tailwind CSS + Framer Motion | Component library + animations |
| **State** | TanStack Query v5 | Server-state management |
| **Auth** | Supabase Auth | Email/password authentication + RLS |
| **Database** | Supabase PostgreSQL | Primary database via PostgREST |
| **Storage** | Supabase Storage | Avatar/file uploads |
| **Edge Functions** | Supabase Deno Functions | resume-analyze, generate-assessment, skill-prediction |
| **Backend** | Express.js 5 (Node.js) | AI orchestration server on port 3005 |
| **Primary LLM** | Groq Cloud — Llama 3.3 70B | Assessment generation, evaluation, roadmap |
| **Fallback LLM** | Ollama (llama3.2:1b) | Local fallback when Groq is rate-limited |
| **ML Model** | XGBoost (Python) | Readiness-level prediction classifier |
| **Proctoring** | TensorFlow.js + Pose Detection | Anti-cheating during assessments |
| **Resource Discovery** | YouTube Data API v3 + Google CSE | Curated learning resources per topic |
| **Email** | Nodemailer + Gmail SMTP | Placement drive email automation |
| **PDF Parsing** | pdfjs-dist | Client-side resume parsing |

---

## ✅ Key Features

### For Students
- 📄 **AI Resume Analysis** — Upload PDF; LLM extracts skills, gaps, and gives a placement score
- 💬 **Career Chatbot** — Context-aware AI chatbot using your resume data
- 🎯 **4 Technical Tracks** — Programming & DSA, Machine Learning, SQL & Databases, Backend Development
- 🔒 **Proctored Assessments** — TensorFlow.js pose detection flags suspicious behaviour
- 🤖 **Mixed Question Types** — AI-generated MCQ + Coding challenges per topic
- 📊 **Readiness Prediction** — XGBoost model classifies you as Beginner / Intermediate / Advanced
- 🗺️ **Personalised Roadmap** — Week-by-week plan with YouTube videos, articles, and LeetCode links
- ✅ **Progress Tracking** — Mark topics complete, resume where you left off

### For TPO Admins
- 📈 **Analytics Dashboard** — Readiness level distribution, track-wise performance
- 👥 **Student Management** — View all student profiles and assessment results
- 📋 **Placement Drive Panel** — Bulk Excel/CSV upload, per-student status management
- 📧 **Email Automation** — One-click bulk send for registration confirmation and shortlist notification via Gmail SMTP
- 🔐 **Role-Based Access** — TPO routes secured with Supabase RLS + custom role checks

---

## 📡 API Reference

All backend endpoints run on `http://localhost:3005`.

### Assessment Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/chat` | AI career assistant chat (resume-context aware) |
| `POST` | `/assessment/generate` | Generate MCQ + coding questions for a track |
| `POST` | `/assessment/verify` | Verify student answers via LLM |
| `POST` | `/assessment/predict` | XGBoost readiness prediction + roadmap |

#### `POST /assessment/generate`
```json
{
  "track": "Programming & DSA",
  "mode": "full",
  "week": null,
  "weakTopics": ["Arrays", "Trees"],
  "level": "Intermediate"
}
```

#### `POST /assessment/predict`
```json
{
  "track": "Programming & DSA",
  "correctAnswers": 7,
  "totalQuestions": 10,
  "gaps": ["Dynamic Programming", "Graphs"],
  "correctTopics": ["Arrays", "Strings"],
  "resumeScore": 72
}
```

### Learning Path Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/roadmap` | Generate roadmap from weak topics |
| `POST` | `/api/progress/complete` | Mark a topic complete / incomplete |
| `GET` | `/api/progress/:userId` | Fetch all completed topics for a user |
| `GET` | `/api/resource/topic/:topicName` | Get resources (videos, articles, problems) for a topic |

### Admin Email Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/admin/send-registration-emails` | Send registration confirmation emails |
| `POST` | `/api/admin/send-shortlist-emails` | Send shortlisting congratulation emails |

---

## 📁 Project Structure

```
pathfinder-pal/
├── src/                          # React Frontend (Vite + TypeScript)
│   ├── pages/
│   │   ├── StudentHome.tsx        # Student landing page
│   │   ├── ResumeAnalysis.tsx     # Resume upload + AI chatbot
│   │   ├── TrackSelection.tsx     # Assessment track chooser
│   │   ├── Assessment.tsx         # Proctored assessment UI
│   │   ├── LearningPath.tsx       # Adaptive roadmap + progress
│   │   ├── StudentDashboard.tsx   # Student analytics
│   │   ├── TPODashboard.tsx       # TPO analytics
│   │   ├── TPOPlacementPanel.tsx  # Placement drive management
│   │   ├── TPOUsersManagement.tsx # Student list management
│   │   └── Profile.tsx            # User profile + avatar
│   ├── components/
│   │   ├── Navbar.tsx
│   │   ├── ProtectedRoute.tsx
│   │   ├── FloatingTPOChat.tsx
│   │   └── proctoring/            # TF.js proctoring components
│   ├── hooks/                     # Custom React hooks
│   ├── integrations/supabase/     # Auto-generated Supabase types
│   └── lib/                       # Utilities, auth context, clients
│
├── services/                     # Express.js Backend Services
│   ├── llm.js                     # Groq API wrapper + Ollama fallback
│   ├── generator.js               # Assessment question generation
│   ├── evaluator.js               # Answer verification
│   ├── analyzer.js                # Readiness analysis
│   ├── recommender.js             # LLM roadmap recommender
│   ├── resource_finder.js         # YouTube + Google CSE discovery
│   ├── resourceService.js         # In-memory resource cache
│   ├── rag.js                     # Track context retrieval
│   └── syllabus.js                # Track syllabus definitions
│
├── routes/
│   └── resources.js               # Resource CRUD API routes
│
├── supabase/
│   ├── functions/                 # Deno Edge Functions
│   │   ├── resume-analyze/        # PDF → AI skill extraction
│   │   ├── generate-assessment/   # Edge assessment generation
│   │   ├── skill-prediction/      # Edge ML prediction
│   │   └── ...                    # Email, management functions
│   └── migrations/                # 36 SQL migration files
│
├── scripts/                       # Utility scripts
├── public/                        # Static assets
├── docs/                          # Planning + Architecture docs
│   ├── README.md                  # Docs index
│   ├── ARCHITECTURE.md            # Resource system architecture
│   ├── PROJECT_IMPLEMENTATION.md  # Full implementation guide
│   ├── RESOURCE_SETUP.md          # Resource import guide
│   ├── SERVER_INTEGRATION.md      # Server integration notes
│   └── logs/                      # Dev server logs (archived)
│
├── server.js                      # Main Express.js server
├── supabase_client.js             # Supabase admin client
├── predict_with_xgboost.py        # XGBoost prediction subprocess
├── model.json                     # Trained XGBoost model weights
├── resources.json                 # Curated resource data
└── .env.example                   # Environment variable template
```

---

## 🚀 Getting Started

### Prerequisites

- **Node.js** 22.13 or later and **npm**
- **Python** ≥ 3.9 (for XGBoost ML model)
- A **Supabase** project (free tier works)
- A **Groq** API key (free tier — [console.groq.com](https://console.groq.com))
- Optionally: **Ollama** installed locally for LLM fallback

### 1. Clone & Install

```bash
git clone https://github.com/your-org/pathfinder-pal.git
cd pathfinder-pal
npm install
```

### 2. Set Up Environment

```bash
cp .env.example .env
# Edit .env with your keys (see Environment Variables section below)
```

### 3. Set Up Supabase

```bash
# Install Supabase CLI
npm install -g supabase

# Link your project
supabase link --project-ref YOUR_PROJECT_REF

# Push all 36 migrations
supabase db push
```

### 4. Python Dependencies (XGBoost)

```bash
pip install xgboost pandas numpy scikit-learn
```

### 5. Run the Application

Open **two terminals**:

```bash
# Terminal 1 — Frontend (Vite dev server)
npm run dev

# Terminal 2 — AI Backend (Express.js)
npm run server
```

- **Frontend**: [http://localhost:5173](http://localhost:5173)
- **Backend**: [http://localhost:3005](http://localhost:3005)

---

## 🔐 Environment Variables

Create a `.env` file based on `.env.example`:

| Variable | Required | Description |
|----------|----------|-------------|
| `VITE_SUPABASE_URL` | ✅ | Supabase project URL |
| `VITE_SUPABASE_ANON_KEY` | ✅ | Supabase public anon key |
| `SUPABASE_URL` | ✅ | Supabase URL (for backend) |
| `SUPABASE_SERVICE_ROLE_KEY` | ✅ | Supabase service role key (admin ops) |
| `GROQ_API_KEY` | ✅ | Primary LLM key (Groq Cloud) |
| `GROQ_RESUME_API_KEY` | ✅ | Separate Groq key for resume chat |
| `YOUTUBE_API_KEY` | ✅ | YouTube Data API v3 key |
| `GOOGLE_API_KEY` | ✅ | Google Custom Search API key |
| `GOOGLE_CX` | ✅ | Google Custom Search Engine ID |
| `EMAIL_USER` | ✅ | Gmail address for SMTP |
| `EMAIL_PASS` | ✅ | Gmail App Password |
| `PYTHON_PATH` | ⚠️ | Path to Python binary (if not in PATH) |
| `PORT` | ❌ | Backend port (default: `3005`) |

---

## 🔧 Supabase Edge Functions

The following Deno edge functions are deployed to Supabase:

| Function | Trigger | Description |
|----------|---------|-------------|
| `resume-analyze` | POST | Parse resume PDF, extract skills, generate placement score |
| `generate-assessment` | POST | Generate assessment questions for a given track |
| `skill-prediction` | POST | Run ML-style skill level prediction |
| `verify-assessment` | POST | Verify student answers with LLM |
| `generate-learning-path` | POST | Generate weekly learning path |
| `manage-users` | POST | TPO admin user management |
| `assign-tpo-role` | POST | Grant TPO role to a user |
| `send-placement-emails` | POST | Fallback placement email sender |

Deploy all functions:
```bash
supabase functions deploy
```

---

## 🤖 ML Model

PathfinderPal uses a **pre-trained XGBoost classifier** (`model.json`) to predict student readiness levels.

```mermaid
flowchart LR
    A["Assessment Score\n(correct/total)"] --> D
    B["Topic Gap Count"] --> D
    C["Resume Score"] --> D
    D["XGBoost Classifier\n(Python subprocess)"] --> E{Prediction}
    E --> F["🟡 Beginner"]
    E --> G["🟠 Intermediate"]
    E --> H["🟢 Advanced"]
```

**Input Features:**
- `correctAnswers / totalQuestions` (normalised accuracy)
- Number of identified topic gaps
- Resume analysis score (0–100)
- Track category encoding

**Output:** `{ level: "Beginner" | "Intermediate" | "Advanced", confidence: float }`

The Node.js backend spawns `predict_with_xgboost.py` as a child process and communicates via JSON over stdio.

---

## 🔒 Security Highlights

- **Row-Level Security (RLS)** on all Supabase tables — students can only read their own data
- **Role-based routes** — TPO and Student routes are protected at both the React router level and the database policy level
- **Service Role Key** used server-side only — never exposed to the client
- **No SQL injection** — all queries use Supabase's parameterised query builder
- **Proctoring** — TensorFlow.js pose detection flags tab-switching and body-movement cheating

---

## 📊 Performance

| Metric | Target | Achieved |
|--------|--------|----------|
| Cached resource request | < 50ms | ✅ ~0ms (in-memory) |
| DB resource fetch | < 200ms | ✅ ~50–150ms |
| LLM assessment generation | < 30s | ✅ ~15–20s (Groq Llama 70B) |
| Resume analysis | < 15s | ✅ ~8–12s |
| XGBoost prediction | < 2s | ✅ ~0.5s |

---

## 👨‍💻 Team

> Built for the **Razorpay Buildathon 2026**

| Name | Role |
|------|------|
| Maaz Shaikh | Full-Stack Developer, AI/ML Integration |

---

## 📄 Documentation

Full planning and architecture documentation is in the [`docs/`](./docs/) folder:

- [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md) — Resource system architecture
- [`docs/PROJECT_IMPLEMENTATION.md`](./docs/PROJECT_IMPLEMENTATION.md) — Complete implementation reference
- [`docs/RESOURCE_SETUP.md`](./docs/RESOURCE_SETUP.md) — Resource import guide
- [`docs/SERVER_INTEGRATION.md`](./docs/SERVER_INTEGRATION.md) — Server integration notes
- [`docs/LOCAL_AI_SETUP.md`](./docs/LOCAL_AI_SETUP.md) — Local Ollama setup guide

---

<div align="center">

**Made with ❤️ for the Razorpay Buildathon 2026**

</div>
