import { serve } from "https://deno.land/std@0.208.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// TF-IDF Vectorization and Cosine Similarity Implementation
class ContentBasedRecommender {
  private documents: string[] = [];
  private vocabulary: Set<string> = new Set();
  private tfidfMatrix: number[][] = [];

  constructor(documents: string[]) {
    this.documents = documents;
    this.buildVocabulary();
    this.calculateTFIDF();
  }

  private buildVocabulary(): void {
    this.documents.forEach(doc => {
      const terms = this.tokenize(doc);
      terms.forEach(term => this.vocabulary.add(term));
    });
  }

  private tokenize(text: string): string[] {
    return text.toLowerCase()
      .replace(/[^\w\s]/g, '')
      .split(/\s+/)
      .filter(term => term.length > 2);
  }

  private calculateTFIDF(): void {
    const docCount = this.documents.length;
    const vocabularyArray = Array.from(this.vocabulary);
    
    // Calculate TF-IDF for each document
    this.tfidfMatrix = this.documents.map(doc => {
      const terms = this.tokenize(doc);
      const termFreqs: { [key: string]: number } = {};
      
      // Calculate term frequency
      terms.forEach(term => {
        termFreqs[term] = (termFreqs[term] || 0) + 1;
      });

      // Calculate TF-IDF vector
      return vocabularyArray.map(term => {
        const tf = termFreqs[term] || 0;
        const df = this.documents.filter(d => this.tokenize(d).includes(term)).length;
        const idf = Math.log(docCount / df);
        return tf * idf;
      });
    });
  }

  public getSimilarities(query: string): number[] {
    const queryTerms = this.tokenize(query);
    const vocabularyArray = Array.from(this.vocabulary);
    
    // Calculate TF-IDF for query
    const queryTFIDF = vocabularyArray.map(term => {
      const tf = queryTerms.filter(t => t === term).length;
      const df = this.documents.filter(d => this.tokenize(d).includes(term)).length;
      const idf = Math.log(this.documents.length / df);
      return tf * idf;
    });

    // Calculate cosine similarity with each document
    return this.tfidfMatrix.map(docVector => {
      return this.cosineSimilarity(queryTFIDF, docVector);
    });
  }

  private cosineSimilarity(vecA: number[], vecB: number[]): number {
    if (vecA.length === 0 || vecB.length === 0) return 0;
    
    const dotProduct = vecA.reduce((sum, val, i) => sum + val * vecB[i], 0);
    const magnitudeA = Math.sqrt(vecA.reduce((sum, val) => sum + val * val, 0));
    const magnitudeB = Math.sqrt(vecB.reduce((sum, val) => sum + val * val, 0));
    
    if (magnitudeA === 0 || magnitudeB === 0) return 0;
    return dotProduct / (magnitudeA * magnitudeB);
  }

  public getTopKDocuments(query: string, k: number): { index: number; similarity: number }[] {
    const similarities = this.getSimilarities(query);
    return similarities
      .map((similarity, index) => ({ index, similarity }))
      .sort((a, b) => b.similarity - a.similarity)
      .slice(0, k);
  }
}

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { skillGaps, track, courses } = await req.json();

    if (!skillGaps || !Array.isArray(skillGaps) || !courses || !Array.isArray(courses)) {
      return new Response(
        JSON.stringify({ success: false, error: "Missing skillGaps or courses" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // If no courses, return empty result
    if (courses.length === 0) {
      return new Response(
        JSON.stringify({ 
          success: true, 
          recommendations: [],
          studyTips: ["No courses available for recommendations. Please contact administrator."]
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Content-Based Recommendation using TF-IDF and Cosine Similarity
    const gapSkills = skillGaps.map((gap: any) => gap.skill).join(' ');
    const courseDocuments = courses.map((course: any) => 
      `${course.title} ${course.skill_covered} ${course.description || ''} ${course.track}`
    );

    // Initialize recommender
    const recommender = new ContentBasedRecommender(courseDocuments);
    
    // Get top 4 most relevant courses
    const topCourses = recommender.getTopKDocuments(gapSkills, 4);
    
    // Generate recommendations with proper course data
    const recommendations = topCourses
      .filter(item => item.similarity > 0.01) // Lower threshold to include more recommendations
      .map((item, index) => {
        const course = courses[item.index];
        return {
          course,
          addressesGap: skillGaps[0]?.skill || 'General',
          reason: `Content-based recommendation: ${(item.similarity * 100).toFixed(1)}% similarity to your skill gaps`,
          priority: index + 1,
        };
      });

    // If we have very few recommendations, add more based on skill matching
    if (recommendations.length < 3) {
      const additionalCourses = courses
        .filter((course: any, index: number) => 
          !topCourses.some(tc => tc.index === index) &&
          skillGaps.some((gap: any) => 
            course.skill_covered.toLowerCase().includes(gap.skill.toLowerCase()) ||
            course.title.toLowerCase().includes(gap.skill.toLowerCase())
          )
        )
        .slice(0, 4 - recommendations.length)
        .map((course: any, index: number) => ({
          course,
          addressesGap: skillGaps.find((gap: any) => 
            course.skill_covered.toLowerCase().includes(gap.skill.toLowerCase()) ||
            course.title.toLowerCase().includes(gap.skill.toLowerCase())
          )?.skill || 'General',
          reason: `Skill-based recommendation: matches your learning needs`,
          priority: recommendations.length + index + 1,
        }));
      
      recommendations.push(...additionalCourses);
    }

    // Generate study tips based on skill gaps
    const studyTips = skillGaps.slice(0, 3).map((gap: any, index: number) => {
      const tips = [
        `Focus on strengthening ${gap.skill} fundamentals through practice problems`,
        `Join study groups or forums for ${gap.skill} discussions`,
        `Work on real-world projects involving ${gap.skill}`,
        `Review ${gap.skill} concepts regularly and test your understanding`
      ];
      return tips[index % tips.length];
    });

    // Always return recommendations - use fallback if needed
    if (recommendations.length > 0) {
      return new Response(
        JSON.stringify({ 
          success: true, 
          recommendations,
          studyTips,
          method: "content-based-tfidf"
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Enhanced fallback if content-based fails
    const fallbackPath = skillGaps.map((gap: any, index: number) => ({
      order: index + 1,
      skill: gap.skill,
      gapType: gap.gapType || "Conceptual",
      priority: gap.priority || "Medium",
      recommendedCourses: courses
        .filter((c: any) => 
          c.skill_covered.toLowerCase().includes(gap.skill.toLowerCase()) ||
          c.title.toLowerCase().includes(gap.skill.toLowerCase())
        )
        .slice(0, 3)
        .map((c: any) => ({
          title: c.title,
          platform: c.platform,
          difficulty: c.difficulty_level,
          duration: c.duration_hours || "N/A",
          isFree: c.is_free,
          rating: c.rating || "N/A",
          url: c.url || "#"
        }))
    }));

    return new Response(
      JSON.stringify({ 
        success: true, 
        learningPath: fallbackPath,
        studyTips: studyTips,
        totalEstimatedHours: fallbackPath.reduce((sum, step) => 
          sum + step.recommendedCourses.reduce((courseSum: number, course: any) => 
            courseSum + (typeof course.duration === 'number' ? course.duration : 0), 0)
        , 0),
        method: "skill-based-fallback"
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error: any) {
    console.error("Learning path generation error:", error);
    return new Response(
      JSON.stringify({ success: false, error: error?.message || "Unknown error occurred" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
