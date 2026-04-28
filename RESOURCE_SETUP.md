# Resource System - Complete Setup Guide

## 📋 DATABASE SETUP

```bash
# Run migration
supabase migration up

# Or manually execute:
# supabase/migrations/20260427000000_topic_resources_schema.sql
```

## 🚀 QUICK START

### 1. Prepare resources.json
```bash
cp resources.json.example resources.json
# Edit with your YouTube links, articles, and problems
```

### 2. Run Import Script
```bash
# Install dependencies if needed
npm install

# Run import
node scripts/importResources.js
```

### 3. Integrate Routes into server.js
```javascript
import resourcesRouter from './routes/resources.js';
import { getRoadmapRoute, createRoadmapRoute } from './services/roadmapGenerator.js';

app.use('/api/resources', resourcesRouter);
app.get('/api/roadmap/:userId', getRoadmapRoute);
app.post('/api/roadmap', createRoadmapRoute);
```

---

## 📡 API ENDPOINTS

### Get Topic Resources
```
GET /api/resources/:topic
```
**Response:**
```json
{
  "topic": "Arrays",
  "domain": "Programming & DSA",
  "week": 1,
  "videos": [
    {
      "title": "Array Basics",
      "url": "https://youtube.com/..."
    }
  ],
  "articles": [
    {
      "title": "Array Data Structure",
      "url": "https://geeksforgeeks.org/..."
    }
  ],
  "problems": [
    {
      "title": "Two Sum",
      "url": "https://leetcode.com/problems/two-sum/"
    }
  ]
}
```

### Get Topics by Domain & Week
```
GET /api/resources/domain/:domain/week/:week
```
**Response:**
```json
{
  "domain": "Programming & DSA",
  "week": 1,
  "topics": [
    { "topic": "Arrays", "videos": [...], "articles": [...], "problems": [...] },
    { "topic": "Strings", "videos": [...], "articles": [...], "problems": [...] }
  ]
}
```

### Get All Topics in Domain
```
GET /api/resources/domain/:domain
```

### Get User Roadmap
```
GET /api/roadmap/:userId
```
**Response:**
```json
{
  "roadmap": [
    {
      "week": 1,
      "domain": "Programming & DSA",
      "topics": [
        {
          "topic": "Arrays",
          "videos": [...],
          "articles": [...],
          "problems": [...]
        }
      ]
    }
  ],
  "totalWeeks": 1,
  "totalTopics": 1,
  "generatedAt": "2026-04-27T10:30:00.000Z"
}
```

### Generate Custom Roadmap
```
POST /api/roadmap
```
**Body:**
```json
{
  "userId": "user-uuid",
  "weakTopics": ["Arrays", "Strings", "Linked Lists"]
}
```

### Create/Update Topic Resource
```
POST /api/resources
```
**Body:**
```json
{
  "track_id": "uuid",
  "domain": "Programming & DSA",
  "week": 1,
  "topic": "Arrays",
  "videos": [...],
  "articles": [...],
  "problems": [...]
}
```

---

## 🔧 DATABASE SCHEMA

### topic_resources table
```sql
CREATE TABLE topic_resources (
  id uuid PRIMARY KEY,
  track_id uuid FK(assessment_tracks),
  domain text,
  week integer,
  topic text UNIQUE,
  videos jsonb,
  articles jsonb,
  problems jsonb,
  created_at timestamptz,
  updated_at timestamptz
);

Indexes:
- idx_topic_resources_track_id (track_id)
- idx_topic_resources_domain_week (domain, week)
- idx_topic_resources_topic (topic)
- idx_topic_resources_domain (domain)
```

---

## 🚄 PERFORMANCE

- ✅ <1 sec response time (cached)
- ✅ In-memory cache with 1-hour TTL
- ✅ Indexed queries
- ✅ No external API calls at runtime
- ✅ Batch import operations

---

## 🔄 DATA FLOW

```
Assessment Complete
        ↓
Get weak topics from assessment_results.gaps
        ↓
generateRoadmap(userId, weakTopics)
        ↓
Map to topic_resources table
        ↓
Return week-wise roadmap with full resources
        ↓
Frontend renders videos + articles + problems
```

---

## 📝 EXAMPLE RESOURCES.JSON

```json
[
  {
    "domain": "Programming & DSA",
    "topic": "Arrays",
    "articles": [
      {
        "title": "Array Data Structure Explained",
        "url": "https://www.geeksforgeeks.org/array-data-structure/"
      }
    ],
    "problems": [
      {
        "title": "Two Sum",
        "url": "https://leetcode.com/problems/two-sum/"
      }
    ],
    "videos": []
  }
]
```

---

## ⚙️ FALLBACK (LLM GENERATION)

If topic NOT found in DB:
1. Call LLM to generate resources
2. Store in DB
3. Return result

*Implementation in `routes/resources.js` - `generateResourcesViaLLM()` function*

---

## 🧪 TESTING

```javascript
// Test import
node scripts/importResources.js

// Test API
curl http://localhost:3000/api/resources/Arrays
curl http://localhost:3000/api/roadmap/user-uuid

// Test roadmap generation
curl -X POST http://localhost:3000/api/roadmap \
  -H "Content-Type: application/json" \
  -d '{"userId":"uuid","weakTopics":["Arrays","Strings"]}'
```

---

## 📦 FILES CREATED

- `supabase/migrations/20260427000000_topic_resources_schema.sql` - DB schema
- `scripts/importResources.js` - Import script
- `routes/resources.js` - Resource API routes
- `services/roadmapGenerator.js` - Roadmap logic
- `src/lib/resourceClient.js` - Frontend utilities
- `resources.json` - Sample data
- `SERVER_INTEGRATION.md` - Server setup
- `RESOURCE_SETUP.md` - This file

---

## 🔐 SECURITY

- RLS enabled on topic_resources
- Public read access
- Service role for writes only
- No SQL injection (using Supabase parameterized queries)
