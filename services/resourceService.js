import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let resourcesCache = null;

// Normalize topic names for robust matching (case-insensitive, remove symbols)
function normalizeTopic(str) {
  return str.toLowerCase().replace(/[^a-z0-9]+/g, '');
}

export async function loadResources() {
  if (resourcesCache) return resourcesCache;
  
  try {
    const filePath = path.join(__dirname, '../resources.json');
    const data = fs.readFileSync(filePath, 'utf-8');
    resourcesCache = JSON.parse(data);
    return resourcesCache;
  } catch (error) {
    console.error('Error loading resources.json:', error);
    throw new Error('Failed to load resources');
  }
}

export function findTopic(topicName) {
  if (!resourcesCache) {
    throw new Error('Resources not loaded. Call loadResources() first.');
  }

  const normalizedSearch = normalizeTopic(topicName);
  if (!normalizedSearch) return null;

  // First pass: exact match (normalized)
  for (const course of resourcesCache.courses) {
    for (const week of course.weeks) {
      for (const topic of week.topics) {
        if (normalizeTopic(topic.name) === normalizedSearch) {
          return {
            name: topic.name,
            week: week.week,
            domain: course.domain,
            videos: topic.videos || [],
            articles: topic.articles || [],
            problems: topic.problems || [],
          };
        }
      }
    }
  }

  // Second pass: partial match (normalized) - return first match only
  for (const course of resourcesCache.courses) {
    for (const week of course.weeks) {
      for (const topic of week.topics) {
        if (normalizeTopic(topic.name).includes(normalizedSearch)) {
          return {
            name: topic.name,
            week: week.week,
            domain: course.domain,
            videos: topic.videos || [],
            articles: topic.articles || [],
            problems: topic.problems || [],
          };
        }
      }
    }
  }

  return null;
}

export function generateRoadmap(weakTopics) {
  if (!resourcesCache) {
    throw new Error('Resources not loaded. Call loadResources() first.');
  }

  const roadmap = {};

  for (const topicName of weakTopics) {
    const topic = findTopic(topicName);
    if (topic) {
      const weekKey = `Week ${topic.week}`;
      if (!roadmap[weekKey]) {
        roadmap[weekKey] = [];
      }
      roadmap[weekKey].push(topic);
    }
  }

  return roadmap;
}
