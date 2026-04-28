import { serve } from "https://deno.land/std@0.208.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Action verbs that indicate impact
const actionVerbs = [
  'developed', 'implemented', 'designed', 'created', 'built', 'led',
  'managed', 'optimized', 'improved', 'achieved', 'delivered', 'launched',
  'automated', 'integrated', 'analyzed', 'reduced', 'increased', 'enhanced'
];

const GROQ_API_KEY = Deno.env.get("GROQ_API_KEY");
const GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions";

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { resumeText, domain } = await req.json();

    if (!resumeText) {
      return new Response(JSON.stringify({ error: "No resume text provided" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const isOverall = !domain || domain === "Overall";
    const effectiveDomain = isOverall ? "Overall" : domain;

    // Fetch domain skills from database
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    let domainRequired: string[] = [];
    let domainBonus: string[] = [];

    if (!isOverall) {
      const { data: skillRows } = await supabase
        .from("domain_skills")
        .select("skill, skill_type")
        .eq("domain", domain);

      if (skillRows) {
        domainRequired = skillRows.filter((r: any) => r.skill_type === "required").map((r: any) => r.skill);
        domainBonus = skillRows.filter((r: any) => r.skill_type === "bonus").map((r: any) => r.skill);
      }
    }

    let nlpAnalysis: any = null;

    // 1. LLM-BASED NLP EXTRACTION (The "Real NLP" Upgrade)
    if (GROQ_API_KEY) {
      try {
        const systemPrompt = `You are an expert technical resume analyzer. 
        Extract structured data from the following resume text for the domain: "${effectiveDomain}".
        
        REQUIRED JSON SCHEMA:
        {
          "candidateName": "string",
          "yearsExperience": number,
          "techStack": ["skill1", "skill2"],
          "projects": [
            { "name": "string", "techUsed": ["skill1"], "complexity": "Low|Medium|High", "impact": "description" }
          ],
          "experience": [
            { "role": "string", "company": "string", "duration": "string", "impactScore": 0-100 }
          ],
          "strengths": ["string"],
          "improvements": ["string"]
        }`;

        const response = await fetch(GROQ_API_URL, {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${GROQ_API_KEY}`,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            model: "llama-3.3-70b-versatile",
            messages: [
              { role: "system", content: systemPrompt },
              { role: "user", content: `Resume Text:\n${resumeText}` }
            ],
            response_format: { type: "json_object" },
            temperature: 0.1
          })
        });

        if (response.ok) {
          const data = await response.json();
          nlpAnalysis = JSON.parse(data.choices[0].message.content);
          console.log("✅ LLM Analysis Successful");
        }
      } catch (err) {
        console.error("❌ LLM Analysis Failed:", err.message);
      }
    }

    // 2. HYBRID SCORING LOGIC
    const normalizedText = resumeText.toLowerCase();

    // Skill extraction (Using both LLM results and heuristic match)
    const extractedSkills = [...new Set([
      ...(nlpAnalysis?.techStack || []),
      ...(isOverall ? [] : [...domainRequired, ...domainBonus].filter(s => normalizedText.includes(s.toLowerCase())))
    ])];

    const matchedRequired = isOverall ? [] : domainRequired.filter(s => extractedSkills.some(es => es.toLowerCase().includes(s.toLowerCase())));
    const matchedBonus = isOverall ? [] : domainBonus.filter(s => extractedSkills.some(es => es.toLowerCase().includes(s.toLowerCase())));
    const missingRequired = isOverall ? [] : domainRequired.filter(s => !matchedRequired.includes(s));

    // Calculate Scores using actual signals
    const skillMatchScore = isOverall 
      ? Math.min((extractedSkills.length / 15) * 100, 100)
      : (matchedRequired.length / (domainRequired.length || 1)) * 70 + (matchedBonus.length / (domainBonus.length || 1)) * 30;

    const projectScore = nlpAnalysis 
      ? Math.min(nlpAnalysis.projects?.length * 20 + nlpAnalysis.projects?.filter((p: any) => p.complexity === 'High').length * 15, 100)
      : Math.min((resumeText.match(/project/gi) || []).length * 20, 100);

    const experienceScore = nlpAnalysis
      ? Math.min(nlpAnalysis.yearsExperience * 15 + (nlpAnalysis.experience?.length || 0) * 10, 100)
      : Math.min(((resumeText.match(/(\d+)\+?\s*(?:years?|yrs?)/gi) || [])[0]?.match(/\d+/) || [0])[0] * 20, 100);

    const structureScore = (['skills', 'experience', 'education', 'projects'].filter(s => normalizedText.includes(s)).length / 4) * 100;
    
    // Impact score based on action verbs AND LLM impact analysis
    const verbCount = (resumeText.match(new RegExp(actionVerbs.join('|'), 'gi')) || []).length;
    const actionVerbsScore = Math.min(verbCount * 5 + (nlpAnalysis?.experience?.reduce((acc: number, e: any) => acc + (e.impactScore || 0), 0) / (nlpAnalysis?.experience?.length || 5)), 100);

    const overallScore = Math.round(
      0.35 * skillMatchScore +
      0.25 * projectScore +
      0.20 * experienceScore +
      0.10 * structureScore +
      0.10 * actionVerbsScore
    );

    const analysis = {
      domain: effectiveDomain,
      candidateName: nlpAnalysis?.candidateName || null,
      extractedSkills,
      matchedRequired,
      matchedBonus,
      missingRequired,
      skillMatchScore: Math.round(skillMatchScore),
      projectQualityScore: Math.round(projectScore),
      experienceScore: Math.round(experienceScore),
      resumeStructureScore: Math.round(structureScore),
      actionVerbsScore: Math.round(actionVerbsScore),
      overallScore,
      projectCount: nlpAnalysis?.projects?.length || (resumeText.match(/project/gi) || []).length,
      projects: nlpAnalysis?.projects || [],
      yearsExperience: nlpAnalysis?.yearsExperience || 0,
      experience: nlpAnalysis?.experience || [],
      suggestions: nlpAnalysis?.improvements || ["Highlight more specific technical achievements."],
      strengths: nlpAnalysis?.strengths || ["Strong foundational structure."],
      summary: nlpAnalysis ? `Candidate has ${nlpAnalysis.yearsExperience} years of experience with depth in ${nlpAnalysis.projects?.length || 0} major projects.` : "Analysis completed using heuristic engine.",
      domainRequiredSkills: domainRequired,
      domainBonusSkills: domainBonus
    };


    return new Response(JSON.stringify({ success: true, analysis }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("resume-analyze error:", error);
    return new Response(JSON.stringify({ error: error.message }), { 
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } 
    });
  }
});
