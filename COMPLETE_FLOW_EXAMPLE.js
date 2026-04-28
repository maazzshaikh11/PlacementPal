/**
 * COMPLETE USER FLOW EXAMPLE
 * Assessment → Weak Topics → Learning Roadmap → Resources
 */

// ═════════════════════════════════════════════════════════════════════════
// 1. USER COMPLETES ASSESSMENT
// ═════════════════════════════════════════════════════════════════════════

async function handleAssessmentCompletion(userId, assessmentResults) {
  try {
    // Save assessment results to DB
    const { data: assessment, error } = await supabase
      .from('assessment_results')
      .insert({
        student_id: userId,
        track_id: assessmentResults.track_id,
        correct_answers: assessmentResults.correct_answers,
        total_questions: assessmentResults.total_questions,
        level: assessmentResults.level,
        gaps: assessmentResults.gaps, // ['Arrays', 'Strings', 'Linked Lists']
        question_responses: assessmentResults.responses,
        created_at: new Date().toISOString()
      })
      .select()
      .single();

    if (error) throw error;

    console.log('✓ Assessment saved');

    // Extract weak topics
    const weakTopics = assessmentResults.gaps;

    // Generate learning roadmap
    const roadmap = await generateLearningRoadmap(userId, weakTopics);

    return {
      assessment: assessment,
      roadmap: roadmap,
      weakTopics: weakTopics
    };
  } catch (error) {
    console.error('Error in assessment completion:', error);
    throw error;
  }
}

// ═════════════════════════════════════════════════════════════════════════
// 2. GENERATE LEARNING ROADMAP
// ═════════════════════════════════════════════════════════════════════════

async function generateLearningRoadmap(userId, weakTopics) {
  try {
    console.log(`🎯 Generating roadmap for ${weakTopics.length} topics...`);

    // Map weak topics to topic_resources
    const roadmapByWeek = {};

    for (const topic of weakTopics) {
      const { data: resource, error } = await supabase
        .from('topic_resources')
        .select('id, topic, domain, week, videos, articles, problems')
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
          topicId: resource.id,
          topic: resource.topic,
          videosCount: resource.videos?.length || 0,
          articlesCount: resource.articles?.length || 0,
          problemsCount: resource.problems?.length || 0
        });
      } else {
        console.warn(`⚠️  Topic not found: ${topic}`);
      }
    }

    // Sort by week
    const roadmap = Object.values(roadmapByWeek)
      .sort((a, b) => a.week - b.week);

    console.log(`✓ Roadmap generated: ${roadmap.length} weeks`);

    return roadmap;
  } catch (error) {
    console.error('Error generating roadmap:', error);
    throw error;
  }
}

// ═════════════════════════════════════════════════════════════════════════
// 3. USER VIEWS ROADMAP (React Component)
// ═════════════════════════════════════════════════════════════════════════

import React, { useState, useEffect } from 'react';

export function StudentDashboardWithRoadmap({ userId, assessmentData }) {
  const [roadmap, setRoadmap] = useState([]);
  const [selectedTopic, setSelectedTopic] = useState(null);
  const [resources, setResources] = useState(null);

  useEffect(() => {
    if (assessmentData?.roadmap) {
      setRoadmap(assessmentData.roadmap);
    }
  }, [assessmentData]);

  const handleTopicClick = async (topic) => {
    try {
      const response = await fetch(`/api/resources/${encodeURIComponent(topic)}`);
      const data = await response.json();
      setResources(data);
      setSelectedTopic(topic);
    } catch (error) {
      console.error('Error fetching resources:', error);
    }
  };

  return (
    <div className="student-dashboard">
      <h1>Your Learning Roadmap</h1>

      {/* Roadmap View */}
      <div className="roadmap-container">
        {roadmap.map((week) => (
          <div key={week.week} className="week-card">
            <div className="week-header">
              <h2>Week {week.week}</h2>
              <span className="domain-badge">{week.domain}</span>
            </div>

            <div className="topics-grid">
              {week.topics.map((topic) => (
                <div
                  key={topic.topicId}
                  className="topic-tile"
                  onClick={() => handleTopicClick(topic.topic)}
                >
                  <h3>{topic.topic}</h3>
                  <div className="resource-counts">
                    <span>📹 {topic.videosCount}</span>
                    <span>📄 {topic.articlesCount}</span>
                    <span>💻 {topic.problemsCount}</span>
                  </div>
                  <button className="view-btn">View Resources →</button>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Resource Detail Modal */}
      {resources && (
        <ResourceDetailModal
          topic={resources}
          onClose={() => setResources(null)}
        />
      )}
    </div>
  );
}

// ═════════════════════════════════════════════════════════════════════════
// 4. USER VIEWS TOPIC RESOURCES
// ═════════════════════════════════════════════════════════════════════════

function ResourceDetailModal({ topic, onClose }) {
  const [activeTab, setActiveTab] = useState('videos');

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>{topic.topic}</h2>
          <button onClick={onClose}>✕</button>
        </div>

        <div className="tabs">
          <button
            className={activeTab === 'videos' ? 'active' : ''}
            onClick={() => setActiveTab('videos')}
          >
            📹 Videos ({topic.videos?.length || 0})
          </button>
          <button
            className={activeTab === 'articles' ? 'active' : ''}
            onClick={() => setActiveTab('articles')}
          >
            📄 Articles ({topic.articles?.length || 0})
          </button>
          <button
            className={activeTab === 'problems' ? 'active' : ''}
            onClick={() => setActiveTab('problems')}
          >
            💻 Problems ({topic.problems?.length || 0})
          </button>
        </div>

        <div className="tab-content">
          {activeTab === 'videos' && (
            <VideosGrid videos={topic.videos} />
          )}
          {activeTab === 'articles' && (
            <ArticlesList articles={topic.articles} />
          )}
          {activeTab === 'problems' && (
            <ProblemsList problems={topic.problems} />
          )}
        </div>
      </div>
    </div>
  );
}

function VideosGrid({ videos }) {
  if (!videos?.length) {
    return <div className="empty-state">No videos available</div>;
  }

  return (
    <div className="videos-grid">
      {videos.map((video, idx) => (
        <a
          key={idx}
          href={video.url}
          target="_blank"
          rel="noopener noreferrer"
          className="video-card"
        >
          <img
            src={getYoutubeThumbnail(video.url)}
            alt={video.title}
            className="thumbnail"
          />
          <div className="overlay">
            <span className="play-btn">▶</span>
          </div>
          <p className="title">{video.title}</p>
        </a>
      ))}
    </div>
  );
}

function ArticlesList({ articles }) {
  if (!articles?.length) {
    return <div className="empty-state">No articles available</div>;
  }

  return (
    <ul className="articles-list">
      {articles.map((article, idx) => (
        <li key={idx} className="article-item">
          <a href={article.url} target="_blank" rel="noopener noreferrer">
            <span className="icon">📄</span>
            {article.title}
            <span className="external-link">↗</span>
          </a>
        </li>
      ))}
    </ul>
  );
}

function ProblemsList({ problems }) {
  if (!problems?.length) {
    return <div className="empty-state">No problems available</div>;
  }

  return (
    <ul className="problems-list">
      {problems.map((problem, idx) => (
        <li key={idx} className="problem-item">
          <a href={problem.url} target="_blank" rel="noopener noreferrer">
            <span className="icon">💻</span>
            {problem.title}
            <span className="badge">LeetCode</span>
            <span className="external-link">↗</span>
          </a>
        </li>
      ))}
    </ul>
  );
}

// ═════════════════════════════════════════════════════════════════════════
// 5. TRACK USER PROGRESS
// ═════════════════════════════════════════════════════════════════════════

async function markTopicComplete(userId, topic) {
  try {
    const { error } = await supabase
      .from('learning_paths')
      .update({
        is_completed: true,
        completed_at: new Date().toISOString()
      })
      .match({
        student_id: userId,
        skill_gap: topic
      });

    if (error) throw error;

    console.log(`✓ Marked ${topic} as complete`);
    return true;
  } catch (error) {
    console.error('Error updating progress:', error);
    return false;
  }
}

// ═════════════════════════════════════════════════════════════════════════
// 6. HELPER FUNCTIONS
// ═════════════════════════════════════════════════════════════════════════

function getYoutubeThumbnail(url) {
  const regex = /(?:youtube\.com\/watch\?v=|youtu\.be\/)([^&\n?#]+)/;
  const match = url.match(regex);
  const videoId = match?.[1];
  return videoId
    ? `https://img.youtube.com/vi/${videoId}/mqdefault.jpg`
    : '/default-thumbnail.png';
}

// ═════════════════════════════════════════════════════════════════════════
// 7. COMPLETE FLOW EXECUTION
// ═════════════════════════════════════════════════════════════════════════

/*
Example Usage:

// 1. Assessment completes
const assessmentResults = {
  track_id: 'uuid-programming-dsa',
  correct_answers: 3,
  total_questions: 5,
  level: 'Intermediate',
  gaps: ['Arrays', 'Strings', 'Linked Lists']
};

// 2. Generate roadmap
const { roadmap, weakTopics } = await handleAssessmentCompletion(
  userId,
  assessmentResults
);

// 3. Show in UI
<StudentDashboardWithRoadmap 
  userId={userId}
  assessmentData={{ roadmap }}
/>

// 4. User clicks a topic
// → ResourceDetailModal shows videos, articles, problems

// 5. User completes a topic
await markTopicComplete(userId, 'Arrays');

EXPECTED OUTPUT:
✓ Assessment saved
🎯 Generating roadmap for 3 topics...
✓ Roadmap generated: 2 weeks

Roadmap:
Week 1 (Programming & DSA):
  - Arrays (1 video, 2 articles, 2 problems)
  - Strings (1 video, 1 article, 2 problems)
Week 2 (Programming & DSA):
  - Linked Lists (1 video, 1 article, 2 problems)
*/

export {
  handleAssessmentCompletion,
  generateLearningRoadmap,
  StudentDashboardWithRoadmap,
  markTopicComplete
};
