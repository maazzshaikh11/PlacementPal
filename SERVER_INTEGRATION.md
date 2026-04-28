// Integration for main server.js
// Add this to your existing server setup

import resourcesRouter from './routes/resources.js';
import { getRoadmapRoute, createRoadmapRoute, getRoadmapWithResources } from './services/roadmapGenerator.js';

// Mount routes on your Express app
app.use('/api/resources', resourcesRouter);

// Roadmap endpoints
app.get('/api/roadmap/:userId', getRoadmapRoute);
app.post('/api/roadmap', createRoadmapRoute);

// Get roadmap with full resources
app.get('/api/roadmap/:userId/detailed', async (req, res) => {
  try {
    const { userId } = req.params;
    const roadmap = await getRoadmapWithResources(userId);
    res.json(roadmap);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// EXAMPLE API RESPONSES

// 1. GET /api/resources/Arrays
// Response:
/*
{
  "topic": "Arrays",
  "domain": "Programming & DSA",
  "week": 1,
  "videos": [
    {
      "title": "Arrays Explained",
      "url": "https://youtube.com/..."
    }
  ],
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
  ]
}
*/

// 2. GET /api/resources/domain/Programming%20%26%20DSA/week/1
// Response:
/*
{
  "domain": "Programming & DSA",
  "week": 1,
  "topics": [
    {
      "id": "uuid-1",
      "topic": "Arrays",
      "domain": "Programming & DSA",
      "week": 1,
      "videos": [...],
      "articles": [...],
      "problems": [...]
    },
    {
      "id": "uuid-2",
      "topic": "Strings",
      "domain": "Programming & DSA",
      "week": 1,
      "videos": [...],
      "articles": [...],
      "problems": [...]
    }
  ]
}
*/

// 3. GET /api/roadmap/user-uuid
// Response:
/*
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
    },
    {
      "week": 2,
      "domain": "Programming & DSA",
      "topics": [
        {
          "topic": "Linked Lists",
          "videos": [...],
          "articles": [...],
          "problems": [...]
        }
      ]
    }
  ],
  "totalWeeks": 2,
  "totalTopics": 2,
  "generatedAt": "2026-04-27T10:30:00.000Z"
}
*/

// 4. POST /api/resources (Admin create/update)
// Request:
/*
{
  "track_id": "uuid",
  "domain": "Programming & DSA",
  "week": 1,
  "topic": "Arrays",
  "videos": [
    {
      "title": "Arrays Explained",
      "url": "https://youtube.com/..."
    }
  ],
  "articles": [...],
  "problems": [...]
}
*/
// Response: Created/Updated resource object

// 5. POST /api/roadmap (Generate custom roadmap)
// Request:
/*
{
  "userId": "uuid",
  "weakTopics": ["Arrays", "Strings", "Linked Lists"]
}
*/
// Response: Roadmap object with full resources
