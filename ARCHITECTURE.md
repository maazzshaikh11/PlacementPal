# RESOURCE SYSTEM ARCHITECTURE

```
┌─────────────────────────────────────────────────────────────────────────┐
│                          ARCHITECTURE DIAGRAM                            │
└─────────────────────────────────────────────────────────────────────────┘

┌──────────────────────┐
│   STUDENT JOURNEY    │
└──────────────────────┘

1. ASSESSMENT PHASE
   ┌─────────────────────────────┐
   │  Assessment Questions       │ ← assessment_questions table
   │  (MCQ/Coding)               │
   └──────────────┬──────────────┘
                  │
                  ▼
   ┌─────────────────────────────┐
   │  Student Answers            │
   └──────────────┬──────────────┘
                  │
                  ▼
   ┌─────────────────────────────┐
   │  assessment_results         │ ← Save: score, level, GAPS
   │  (gaps: ['Arrays', ...])    │
   └─────────────────────────────┘


2. ROADMAP GENERATION
   ┌─────────────────────────────┐
   │  Get weak topics from       │
   │  assessment_results.gaps    │
   └──────────────┬──────────────┘
                  │
                  ▼
   ┌─────────────────────────────┐
   │  generateRoadmap()          │ ← services/roadmapGenerator.js
   │  Maps topics → topic_id     │
   └──────────────┬──────────────┘
                  │
                  ▼
   ┌─────────────────────────────┐
   │  Query topic_resources      │
   │  (by topic name)            │
   └──────────────┬──────────────┘
                  │
                  ▼
   ┌─────────────────────────────┐
   │  Organize by week/domain    │
   │  Return roadmap structure   │
   └─────────────────────────────┘


3. RESOURCE RETRIEVAL
   ┌─────────────────────────────┐
   │  GET /api/resources/:topic  │ ← routes/resources.js
   │  (e.g., "Arrays")           │
   └──────────────┬──────────────┘
                  │
                  ▼
   ┌─────────────────────────────┐
   │  Check in-memory cache      │
   │  (1-hour TTL)               │
   └────────┬────────────────────┘
            │
            ├─── HIT ──────┐
            │              │
            └─── MISS      ▼
                 ┌──────────────────────┐
                 │ Query topic_resources│
                 │ (indexed on topic)   │
                 └──────────┬───────────┘
                            │
                            ├─── FOUND ──┐
                            │            │
                            └─── NOT     ▼
                                FOUND    ┌──────────────────────┐
                                         │ LLM Fallback (TODO)  │
                                         │ Generate + Store DB  │
                                         └──────────┬───────────┘
                                                    │
                                                    ▼
   ┌────────────────────────────────────────────────────┐
   │ Response: { topic, videos, articles, problems }   │
   │ Cached in memory for future requests              │
   └────────────────────────────────────────────────────┘


4. FRONTEND RENDERING
   ┌─────────────────────────────┐
   │  LearningRoadmap Component  │ ← src/lib/resourceClient.js
   │  Shows week-wise layout     │
   └──────────────┬──────────────┘
                  │
                  ├─── Week 1 ────────────────┐
                  │   Topic: Arrays           │
                  │   Topic: Strings          │
                  │                           │
                  ├─── Week 2 ────────────────┤
                  │   Topic: Linked Lists     │
                  │                           │
                  └─────────────────────────────┘
                        │ User clicks topic
                        ▼
   ┌─────────────────────────────┐
   │  ResourceDetailModal        │
   │  Shows 3 tabs:              │
   │  - 📹 Videos               │
   │  - 📄 Articles              │
   │  - 💻 Problems              │
   └─────────────────────────────┘


┌──────────────────────────────────────────────────────────────────────────┐
│                         DATABASE SCHEMA                                   │
└──────────────────────────────────────────────────────────────────────────┘

assessment_tracks
├─ id (UUID)
├─ name (text) ← "Programming & DSA", "Backend", etc.
└─ description

        │
        │ FK
        ▼

topic_resources
├─ id (UUID)
├─ track_id (FK) ─────────────► assessment_tracks
├─ domain (text)
├─ week (int)
├─ topic (text) ◄─── PRIMARY LOOKUP KEY
├─ videos (JSONB) ─────► [{ title, url, duration }]
├─ articles (JSONB) ───► [{ title, url }]
├─ problems (JSONB) ───► [{ title, url }] (LeetCode links)
├─ created_at
└─ updated_at

Indexes:
  • topic_resources(topic) ─────────── Primary lookup
  • topic_resources(track_id) ─────── Join lookups
  • topic_resources(domain, week) ──── Week-wise queries
  • topic_resources(domain) ───────── Domain queries


assessment_results (EXISTING - EXTENDED)
├─ id (UUID)
├─ student_id (FK)
├─ student_username
├─ track_id (FK) ◄─── NEW: Maps to assessment_tracks
├─ track (text) ◄───── LEGACY: Can be deprecated
├─ correct_answers
├─ total_questions
├─ level
├─ gaps (JSONB) ◄───── CRITICAL: ["topic1", "topic2"]
│   └─► Used to generate roadmap
├─ question_responses
├─ ai_prediction
├─ confidence_score
└─ created_at


┌──────────────────────────────────────────────────────────────────────────┐
│                         API FLOW DIAGRAM                                  │
└──────────────────────────────────────────────────────────────────────────┘

CLIENT (React)
│
├─ GET /api/resources/:topic
│  └─► routes/resources.js
│      ├─ Check cache
│      ├─ Query DB: topic_resources WHERE topic = ?
│      ├─ Return: { topic, videos, articles, problems }
│      └─► RESPONSE (< 1 sec)
│
├─ GET /api/roadmap/:userId
│  └─► services/roadmapGenerator.js
│      ├─ Get assessment_results for user
│      ├─ Extract gaps
│      ├─ Map to topic_resources
│      ├─ Group by week/domain
│      └─► RESPONSE
│
├─ POST /api/roadmap
│  │  Body: { userId, weakTopics }
│  └─► services/roadmapGenerator.js
│      └─► RESPONSE: Roadmap
│
└─ POST /api/resources (ADMIN)
   │  Body: { track_id, domain, week, topic, videos, articles, problems }
   └─► routes/resources.js
       ├─ Upsert into topic_resources
       ├─ Invalidate cache
       └─► RESPONSE: Saved resource


┌──────────────────────────────────────────────────────────────────────────┐
│                       IMPORT FLOW DIAGRAM                                 │
└──────────────────────────────────────────────────────────────────────────┘

resources.json
(Contains: domain, topic, articles[], problems[], videos[])
│
▼
scripts/importResources.js
├─ Read resources.json
├─ Load assessment_tracks
├─ For each topic:
│  ├─ Get track_id by domain name
│  ├─ Get syllabus week
│  ├─ Check for duplicates
│  └─ Add to batch
├─ Batch insert to Supabase
└─ Log results (inserted/skipped)


┌──────────────────────────────────────────────────────────────────────────┐
│                      CACHING STRATEGY                                     │
└──────────────────────────────────────────────────────────────────────────┘

Request for topic "Arrays"
│
▼
Check in-memory cache
│
├─ HIT (Key exists + < 1 hour old)
│  └─► Return cached data (0ms)
│
├─ MISS (Not in cache)
│  └─► Query PostgreSQL (50-200ms)
│      └─► Store in cache
│          └─► Return data
│
└─ EXPIRED (> 1 hour)
   └─► Evict from cache
       └─► Query fresh data
           └─► Cache & return


┌──────────────────────────────────────────────────────────────────────────┐
│                    ERROR HANDLING FLOW                                    │
└──────────────────────────────────────────────────────────────────────────┘

GET /api/resources/:topic
│
├─ Topic found in DB
│  └─► Return 200 + resources
│
├─ Topic NOT found
│  ├─► LLM Fallback (TODO)
│  │   ├─ Call Ollama/OpenAI
│  │   ├─ Generate resources
│  │   ├─ Store in DB
│  │   └─ Return 200 + generated resources
│  │
│  └─► If LLM fails / disabled
│      └─► Return 404 + { error: "Topic not found" }
│
└─ Database error
   └─► Return 500 + { error: "Database error" }


┌──────────────────────────────────────────────────────────────────────────┐
│                    PERFORMANCE OPTIMIZATION                               │
└──────────────────────────────────────────────────────────────────────────┘

Response Time Targets:
├─ Cached request (90%): < 50ms
├─ Database hit (10%): < 200ms
├─ Average: < 100ms
└─ P95: < 1 second

Optimization Techniques:
├─ In-memory cache (1-hour TTL)
├─ PostgreSQL indexes
│  ├─ Composite index: (domain, week)
│  ├─ Single index: (topic)
│  ├─ Foreign key index: (track_id)
│  └─ Domain index: (domain)
├─ Batch imports (avoid N+1)
├─ Lazy loading in frontend
└─ No external API calls at runtime


┌──────────────────────────────────────────────────────────────────────────┐
│                         SCALABILITY                                       │
└──────────────────────────────────────────────────────────────────────────┘

For 1,000 topics:
├─ DB size: ~5-10 MB (JSON arrays)
├─ Query time: 5-20 ms (indexed)
├─ Cache memory: ~50-100 MB (in-memory)
└─ Can handle: 1000 concurrent requests/sec

For 10,000 topics:
├─ DB size: ~50-100 MB
├─ Query time: 10-50 ms
├─ Cache memory: ~500 MB - 1 GB
└─ Consider: Redis cache layer


┌──────────────────────────────────────────────────────────────────────────┐
│                      DEPLOYMENT CHECKLIST                                 │
└──────────────────────────────────────────────────────────────────────────┘

✅ Database
  ├─ Apply migration: supabase db push
  ├─ Verify tables created
  └─ Verify indexes created

✅ Data Import
  ├─ Prepare resources.json
  ├─ Run import script
  └─ Verify records in DB

✅ Backend
  ├─ Import routes in server.js
  ├─ Test API endpoints
  └─ Verify caching works

✅ Frontend
  ├─ Import utilities from resourceClient.js
  ├─ Add components to pages
  ├─ Test resource fetching
  └─ Test roadmap rendering

✅ Testing
  ├─ Load test (1000 concurrent requests)
  ├─ Cache invalidation test
  ├─ Error handling test
  └─ UI/UX test


                            Created: April 27, 2026
                         Resource System v1.0 ✅
```
