import { apiFetch } from '@/lib/api';
// Frontend Integration Examples

// 1. FETCH RESOURCES FOR A TOPIC
export async function fetchTopicResources(topic) {
  try {
    const response = await apiFetch(`/api/resources/${encodeURIComponent(topic)}`);
    if (!response.ok) throw new Error('Not found');
    return await response.json();
  } catch (error) {
    console.error('Error fetching resources:', error);
    return null;
  }
}

// 2. FETCH ROADMAP FOR USER
export async function fetchUserRoadmap(userId) {
  try {
    const response = await apiFetch(`/api/roadmap/${userId}`);
    return await response.json();
  } catch (error) {
    console.error('Error fetching roadmap:', error);
    return { roadmap: [] };
  }
}

// 3. GENERATE CUSTOM ROADMAP FROM WEAK TOPICS
export async function generateCustomRoadmap(userId, weakTopics) {
  try {
    const response = await apiFetch('/api/roadmap', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, weakTopics })
    });
    return await response.json();
  } catch (error) {
    console.error('Error generating roadmap:', error);
    return { roadmap: [] };
  }
}

// 4. FETCH ALL TOPICS IN DOMAIN
export async function fetchDomainTopics(domain) {
  try {
    const response = await apiFetch(`/api/resources/domain/${encodeURIComponent(domain)}`);
    return await response.json();
  } catch (error) {
    console.error('Error fetching domain topics:', error);
    return { topics: [] };
  }
}

// 5. FETCH TOPICS FOR WEEK
export async function fetchWeekTopics(domain, week) {
  try {
    const response = await apiFetch(
      `/api/resources/domain/${encodeURIComponent(domain)}/week/${week}`
    );
    return await response.json();
  } catch (error) {
    console.error('Error fetching week topics:', error);
    return { topics: [] };
  }
}

// ═══════════════════════════════════════════════════════════════════
// REACT COMPONENT EXAMPLES
// ═══════════════════════════════════════════════════════════════════

// 1. TOPIC RESOURCES DISPLAY COMPONENT
import React, { useState, useEffect } from 'react';

export function TopicResources({ topic }) {
  const [resources, setResources] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchTopicResources(topic)
      .then(data => {
        setResources(data);
        setLoading(false);
      });
  }, [topic]);

  if (loading) return <div>Loading resources...</div>;
  if (!resources) return <div>Resources not found</div>;

  return (
    <div className="topic-resources">
      <h2>{resources.topic}</h2>
      
      {/* Videos */}
      {resources.videos?.length > 0 && (
        <section>
          <h3>📹 Videos</h3>
          <div className="videos-grid">
            {resources.videos.map((video, idx) => (
              <div key={idx} className="video-card">
                <a href={video.url} target="_blank" rel="noopener noreferrer">
                  <img src={`https://img.youtube.com/vi/${extractYoutubeId(video.url)}/mqdefault.jpg`} alt="thumbnail" />
                  <p>{video.title}</p>
                </a>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Articles */}
      {resources.articles?.length > 0 && (
        <section>
          <h3>📄 Articles</h3>
          <ul>
            {resources.articles.map((article, idx) => (
              <li key={idx}>
                <a href={article.url} target="_blank" rel="noopener noreferrer">
                  {article.title}
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Problems */}
      {resources.problems?.length > 0 && (
        <section>
          <h3>💻 Practice Problems</h3>
          <ul>
            {resources.problems.map((problem, idx) => (
              <li key={idx}>
                <a href={problem.url} target="_blank" rel="noopener noreferrer">
                  {problem.title}
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

// 2. LEARNING ROADMAP COMPONENT
export function LearningRoadmap({ userId }) {
  const [roadmap, setRoadmap] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchUserRoadmap(userId)
      .then(data => {
        setRoadmap(data.roadmap || []);
        setLoading(false);
      });
  }, [userId]);

  if (loading) return <div>Generating roadmap...</div>;

  return (
    <div className="learning-roadmap">
      <h2>Your Learning Path</h2>
      {roadmap.map((week) => (
        <div key={week.week} className="week-section">
          <h3>Week {week.week} - {week.domain}</h3>
          <div className="topics-list">
            {week.topics.map((topic, idx) => (
              <div 
                key={idx} 
                className="topic-card"
                onClick={() => showTopicDetails(topic.topic)}
              >
                <h4>{topic.topic}</h4>
                <p>📹 {topic.videos?.length || 0} videos</p>
                <p>📄 {topic.articles?.length || 0} articles</p>
                <p>💻 {topic.problems?.length || 0} problems</p>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

// 3. ASSESSMENT RESULT → ROADMAP FLOW
export async function afterAssessmentComplete(userId, assessmentGaps) {
  try {
    // Generate roadmap from weak topics
    const roadmapData = await generateCustomRoadmap(userId, assessmentGaps);
    
    // Save to user's learning path
    // Update UI to show roadmap
    
    return roadmapData;
  } catch (error) {
    console.error('Error in assessment flow:', error);
  }
}

// HELPER FUNCTIONS
function extractYoutubeId(url) {
  const regex = /(?:youtube\.com\/watch\?v=|youtu\.be\/)([^&\n?#]+)/;
  const match = url.match(regex);
  return match?.[1] || '';
}

function showTopicDetails(topic) {
  // Show modal with full topic resources
}
