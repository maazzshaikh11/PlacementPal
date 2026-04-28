import express from 'express';
import { supabase } from '../supabase_client.js';

const router = express.Router();

// In-memory cache with 1-hour TTL
const resourceCache = new Map();
const CACHE_TTL = 3600000; // 1 hour

function getCached(key) {
  const cached = resourceCache.get(key);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
    return cached.data;
  }
  resourceCache.delete(key);
  return null;
}

function setCache(key, data) {
  resourceCache.set(key, { data, timestamp: Date.now() });
}

/**
 * GET /api/resources/:topic
 * Returns videos, articles, and problems for a topic
 */
router.get('/:topic', async (req, res) => {
  try {
    const { topic } = req.params;
    const cacheKey = `topic:${topic.toLowerCase()}`;

    // Check cache
    const cached = getCached(cacheKey);
    if (cached) {
      return res.json({ cached: true, ...cached });
    }

    // Query DB
    const { data, error } = await supabase
      .from('topic_resources')
      .select('id, topic, domain, week, videos, articles, problems')
      .ilike('topic', topic)
      .single();

    if (error || !data) {
      console.log(`📌 Topic not found: ${topic}. Attempting LLM fallback...`);
      
      // Fallback: Generate via LLM (optional - implement based on your LLM service)
      const fallbackResult = await generateResourcesViaLLM(topic);
      if (fallbackResult) {
        return res.json(fallbackResult);
      }

      return res.status(404).json({ error: 'Topic not found', topic });
    }

    // Transform response
    const response = {
      topic: data.topic,
      domain: data.domain,
      week: data.week,
      videos: data.videos,
      articles: data.articles,
      problems: data.problems
    };

    // Cache result
    setCache(cacheKey, response);

    res.json(response);
  } catch (error) {
    console.error('Error fetching resources:', error);
    res.status(500).json({ error: 'Failed to fetch resources' });
  }
});

/**
 * GET /api/resources/domain/:domain/week/:week
 * Returns all topics for a domain and week
 */
router.get('/domain/:domain/week/:week', async (req, res) => {
  try {
    const { domain, week } = req.params;
    const cacheKey = `domain:${domain}:week:${week}`;

    const cached = getCached(cacheKey);
    if (cached) {
      return res.json({ cached: true, topics: cached });
    }

    const { data, error } = await supabase
      .from('topic_resources')
      .select('id, topic, domain, week, videos, articles, problems')
      .ilike('domain', domain)
      .eq('week', parseInt(week));

    if (error) {
      console.error('Database error:', error);
      return res.status(500).json({ error: 'Database error' });
    }

    const response = data || [];
    setCache(cacheKey, response);

    res.json({ domain, week: parseInt(week), topics: response });
  } catch (error) {
    console.error('Error fetching resources:', error);
    res.status(500).json({ error: 'Failed to fetch resources' });
  }
});

/**
 * GET /api/resources/domain/:domain
 * Returns all topics for a domain
 */
router.get('/domain/:domain', async (req, res) => {
  try {
    const { domain } = req.params;
    const cacheKey = `domain:${domain}`;

    const cached = getCached(cacheKey);
    if (cached) {
      return res.json({ cached: true, topics: cached });
    }

    const { data, error } = await supabase
      .from('topic_resources')
      .select('id, topic, domain, week, videos, articles, problems')
      .ilike('domain', domain)
      .order('week', { ascending: true });

    if (error) {
      console.error('Database error:', error);
      return res.status(500).json({ error: 'Database error' });
    }

    const response = data || [];
    setCache(cacheKey, response);

    res.json({ domain, topics: response });
  } catch (error) {
    console.error('Error fetching resources:', error);
    res.status(500).json({ error: 'Failed to fetch resources' });
  }
});

/**
 * POST /api/resources
 * Admin: Create/update topic resources
 */
router.post('/', async (req, res) => {
  try {
    const { track_id, domain, week, topic, videos, articles, problems } = req.body;

    if (!topic || !domain || !track_id) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    const { data, error } = await supabase
      .from('topic_resources')
      .upsert(
        {
          track_id,
          domain,
          week,
          topic,
          videos: videos || [],
          articles: articles || [],
          problems: problems || []
        },
        { onConflict: 'topic' }
      )
      .select();

    if (error) {
      return res.status(500).json({ error: error.message });
    }

    // Invalidate cache
    resourceCache.delete(`topic:${topic.toLowerCase()}`);
    resourceCache.delete(`domain:${domain}`);

    res.json(data[0]);
  } catch (error) {
    console.error('Error creating resource:', error);
    res.status(500).json({ error: 'Failed to create resource' });
  }
});

/**
 * Fallback: Generate resources via LLM
 */
async function generateResourcesViaLLM(topic) {
  try {
    // Call your LLM service here
    // Example: const response = await ollama.generate(...)
    // For now, return null (implement based on your setup)
    return null;
  } catch (error) {
    console.error('LLM fallback failed:', error);
    return null;
  }
}

export default router;
