import fs from 'fs';
import path from 'path';
import { createClient } from '@supabase/supabase-js';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

// Batch size for inserts - prevents memory issues with 100+ topics
const BATCH_SIZE = 50;

// Map topic to (track, week) from syllabus
const syllabusTopics = {
  'Arrays': { track: 'Programming & DSA', week: 1 },
  'Strings': { track: 'Programming & DSA', week: 1 },
  'Linked Lists': { track: 'Programming & DSA', week: 2 },
  'Stacks & Queues': { track: 'Programming & DSA', week: 2 },
  'Trees': { track: 'Programming & DSA', week: 3 },
  'Graphs': { track: 'Programming & DSA', week: 4 },
  'Sorting & Searching': { track: 'Programming & DSA', week: 5 },
  'Dynamic Programming': { track: 'Programming & DSA', week: 6 },
  'Node.js Basics': { track: 'Backend / Web Dev', week: 1 },
  'Express.js': { track: 'Backend / Web Dev', week: 2 },
  'REST APIs': { track: 'Backend / Web Dev', week: 3 },
  'Authentication': { track: 'Backend / Web Dev', week: 4 },
  'Database Design': { track: 'Database Management & SQL', week: 1 },
  'SQL Queries': { track: 'Database Management & SQL', week: 2 },
  'Optimization': { track: 'Database Management & SQL', week: 3 },
  'Python Basics': { track: 'Data Science & ML', week: 1 },
  'NumPy & Pandas': { track: 'Data Science & ML', week: 2 },
  'Machine Learning': { track: 'Data Science & ML', week: 3 },
  'Deep Learning': { track: 'Data Science & ML', week: 4 }
};

/**
 * FIX #1: Preload all tracks in single query (was called inside loop - N+1 problem)
 * Returns Map for O(1) lookup: trackName → trackId
 */
async function loadTrackMap() {
  const { data: tracks, error } = await supabase
    .from('assessment_tracks')
    .select('id, name');

  if (error) {
    console.error('❌ Failed to load tracks:', error);
    throw error;
  }

  const trackMap = new Map();
  tracks.forEach(track => {
    trackMap.set(track.name, track.id);
  });

  console.log(`✓ Loaded ${trackMap.size} tracks`);
  return trackMap;
}

/**
 * FIX #2: Preload all existing topics in single query (was checked inside loop - N+1 problem)
 * Returns Set of "topic|trackId" for O(1) duplicate detection
 */
async function loadExistingTopics() {
  const { data: existing, error } = await supabase
    .from('topic_resources')
    .select('topic, track_id');

  if (error) {
    console.error('❌ Failed to load existing topics:', error);
    throw error;
  }

  const existingSet = new Set();
  existing.forEach(item => {
    // FIX #3: Use composite key (topic, track_id) instead of topic alone
    existingSet.add(`${item.topic}|${item.track_id}`);
  });

  console.log(`✓ Loaded ${existingSet.size} existing topics`);
  return existingSet;
}

/**
 * FIX #6: Validate resource structure
 */
function validateResource(resource) {
  const errors = [];

  if (!resource.topic || typeof resource.topic !== 'string') {
    errors.push('invalid topic');
  }

  if (!Array.isArray(resource.videos)) {
    errors.push('videos not array');
  }

  if (!Array.isArray(resource.articles)) {
    errors.push('articles not array');
  }

  if (!Array.isArray(resource.problems)) {
    errors.push('problems not array');
  }

  return errors;
}

/**
 * FIX #5: Batch insert in chunks (not all at once)
 * Prevents connection/memory issues with large datasets
 */
async function batchInsert(records) {
  if (records.length === 0) {
    return { upserted: 0, failed: 0 };
  }

  let upserted = 0;
  let failed = 0;

  for (let i = 0; i < records.length; i += BATCH_SIZE) {
    const chunk = records.slice(i, i + BATCH_SIZE);

    // FIX #4: Use UPSERT instead of INSERT (handles duplicates gracefully)
    const { error } = await supabase
      .from('topic_resources')
      .upsert(chunk, {
        onConflict: 'topic,track_id'  // Correct composite key
      });

    if (error) {
      console.error(`❌ Batch insert failed (records ${i}-${i + chunk.length}):`, error);
      failed += chunk.length;
    } else {
      upserted += chunk.length;
    }
  }

  return { upserted, failed };
}

async function importResources() {
  const resourcesPath = path.join(__dirname, '..', 'resources.json');

  if (!fs.existsSync(resourcesPath)) {
    console.error(`❌ resources.json not found at ${resourcesPath}`);
    process.exit(1);
  }

  console.log('🚀 Starting import...\n');

  // OPTIMIZATION: Preload all data before loop (FIX #1, #2)
  const trackMap = await loadTrackMap();
  const existingSet = await loadExistingTopics();

  const resources = JSON.parse(fs.readFileSync(resourcesPath, 'utf8'));
  const insertBatch = [];

  let skippedCount = 0;
  let validationErrors = 0;
  let missingSyllabusCount = 0;
  const missingSyllabusTopics = [];

  // OPTIMIZATION: Single loop with no DB calls (all lookups are O(1) from preloaded maps)
  for (const resource of resources) {
    const { topic, videos = [], articles = [], problems = [] } = resource;

    // Validate resource structure
    const validationIssues = validateResource(resource);
    if (validationIssues.length > 0) {
      console.warn(`⚠️  Validation failed for "${topic}": ${validationIssues.join(', ')}`);
      validationErrors++;
      continue;
    }

    // Get syllabus metadata
    const syllabusEntry = syllabusTopics[topic];
    if (!syllabusEntry) {
      console.warn(`⚠️  Topic not in syllabus: ${topic}`);
      missingSyllabusCount++;
      missingSyllabusTopics.push(topic);
      continue;
    }

    // Get track_id from preloaded map (no DB call)
    const trackId = trackMap.get(syllabusEntry.track);
    if (!trackId) {
      console.warn(`⚠️  Skipping ${topic} - track not found: ${syllabusEntry.track}`);
      skippedCount++;
      continue;
    }

    // FIX #3: Check composite key (topic, track_id) for correct duplicate detection
    const compositeKey = `${topic}|${trackId}`;
    if (existingSet.has(compositeKey)) {
      console.log(`⏭️  Duplicate: ${topic}`);
      skippedCount++;
      continue;
    }

    // FIX #5: Remove 'domain' column (redundant - derivable from track_id)
    insertBatch.push({
      topic,
      track_id: trackId,
      week: syllabusEntry.week || null,
      videos,
      articles,
      problems
    });
  }

  if (insertBatch.length === 0) {
    console.log('\n✅ No new resources to import');
    return;
  }

  // FIX #5: Batch insert in chunks (BATCH_SIZE = 50)
  console.log(`\n📦 Inserting ${insertBatch.length} records in batches of ${BATCH_SIZE}...\n`);
  const { upserted, failed } = await batchInsert(insertBatch);

  console.log(`
✅ Import Complete
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
✓ Upserted:         ${upserted} topics
✓ Skipped:          ${skippedCount} (duplicates)
✓ Validation errs:  ${validationErrors}
✓ Missing sylla.:   ${missingSyllabusCount}
✓ Total processed:  ${upserted + skippedCount + validationErrors + missingSyllabusCount}
  `);

  if (missingSyllabusTopics.length > 0 && missingSyllabusTopics.length <= 10) {
    console.log(`\n📝 Topics missing from syllabus.js:`);
    missingSyllabusTopics.forEach(t => console.log(`   - ${t}`));
  }
}

importResources().catch(console.error);
