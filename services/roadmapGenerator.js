import { supabase } from '../supabase_client.js';

/**
 * Generate personalized learning roadmap from weak topics
 * Input: userId and optional weakTopics
 * Output: Week-wise roadmap with topics and resources
 */
export async function generateRoadmap(userId, weakTopics = null) {
  try {
    // If weakTopics not provided, fetch from latest assessment
    let topicsToLearn = weakTopics;

    if (!topicsToLearn) {
      const { data: assessment, error } = await supabase
        .from('assessment_results')
        .select('gaps')
        .eq('student_id', userId)
        .order('created_at', { ascending: false })
        .limit(1)
        .single();

      if (error || !assessment) {
        return { roadmap: [], message: 'No assessment found' };
      }

      topicsToLearn = assessment.gaps || [];
    }

    if (topicsToLearn.length === 0) {
      return { roadmap: [], message: 'No weak topics identified' };
    }

    // Map weak topics to syllabus entries
    const roadmapByWeek = {};

    for (const topic of topicsToLearn) {
      const { data: resource, error } = await supabase
        .from('topic_resources')
        .select('topic, week, domain, videos, articles, problems')
        .ilike('topic', `%${topic}%`)
        .limit(1)
        .single();

      if (!error && resource) {
        const week = resource.week || 1;

        if (!roadmapByWeek[week]) {
          roadmapByWeek[week] = {
            week,
            domain: resource.domain,
            topics: []
          };
        }

        roadmapByWeek[week].topics.push({
          topic: resource.topic,
          videos: resource.videos,
          articles: resource.articles,
          problems: resource.problems
        });
      }
    }

    // Sort by week
    const roadmap = Object.values(roadmapByWeek).sort((a, b) => a.week - b.week);

    return {
      roadmap,
      totalWeeks: roadmap.length,
      totalTopics: topicsToLearn.length,
      generatedAt: new Date().toISOString()
    };
  } catch (error) {
    console.error('Error generating roadmap:', error);
    throw error;
  }
}

/**
 * GET /api/roadmap/:userId
 * Returns personalized learning roadmap
 */
export async function getRoadmapRoute(req, res) {
  try {
    const { userId } = req.params;

    const roadmap = await generateRoadmap(userId);
    res.json(roadmap);
  } catch (error) {
    console.error('Error fetching roadmap:', error);
    res.status(500).json({ error: 'Failed to generate roadmap' });
  }
}

/**
 * POST /api/roadmap
 * Generate roadmap from custom weak topics
 * Body: { userId, weakTopics: ["topic1", "topic2"] }
 */
export async function createRoadmapRoute(req, res) {
  try {
    const { userId, weakTopics } = req.body;

    if (!userId) {
      return res.status(400).json({ error: 'userId required' });
    }

    const roadmap = await generateRoadmap(userId, weakTopics);
    res.json(roadmap);
  } catch (error) {
    console.error('Error creating roadmap:', error);
    res.status(500).json({ error: 'Failed to create roadmap' });
  }
}

/**
 * Get roadmap with detailed resources for each topic
 */
export async function getRoadmapWithResources(userId) {
  try {
    const { roadmap, ...meta } = await generateRoadmap(userId);

    // Fetch full resources for each topic
    const enhancedRoadmap = await Promise.all(
      roadmap.map(async (weekData) => ({
        ...weekData,
        topics: await Promise.all(
          weekData.topics.map(async (topic) => {
            const { data: resource } = await supabase
              .from('topic_resources')
              .select('*')
              .eq('topic', topic.topic)
              .single();

            return resource || topic;
          })
        )
      }))
    );

    return { roadmap: enhancedRoadmap, ...meta };
  } catch (error) {
    console.error('Error fetching roadmap with resources:', error);
    throw error;
  }
}

/**
 * Save user's learning progress
 */
export async function updateRoadmapProgress(userId, topicId, completed) {
  try {
    const { data, error } = await supabase
      .from('learning_paths')
      .update({ is_completed: completed, completed_at: completed ? new Date() : null })
      .eq('student_id', userId)
      .match({ topic: topicId })
      .select();

    if (error) throw error;
    return data;
  } catch (error) {
    console.error('Error updating progress:', error);
    throw error;
  }
}
