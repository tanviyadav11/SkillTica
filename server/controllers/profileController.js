import { GoogleGenerativeAI } from '@google/generative-ai';
import db from '../db.js';

const calculateCompletion = (profile) => {
  const sections = ['personal', 'education', 'skills', 'experience', 'certs', 'projects', 'behavioral', 'career'];
  let filled = 0;
  sections.forEach(s => {
    if (profile[s] && profile[s] !== 'null' && profile[s] !== '[]' && profile[s] !== '{}') filled++;
  });
  return Math.round((filled / 8) * 100);
};

export const getProfile = (req, res) => {
  db.get('SELECT * FROM profiles WHERE userId = ?', [req.params.userId], (err, row) => {
    if (err) return res.status(500).json({ error: 'Database error.' });
    if (!row) return res.status(404).json({ error: 'Profile not found.' });
    
    const profile = {};
    for (let key in row) {
      if (key !== 'userId' && key !== 'completionPct' && key !== 'score') {
        try { profile[key] = JSON.parse(row[key]); } catch { profile[key] = row[key]; }
      } else {
        profile[key] = row[key];
      }
    }
    res.json(profile);
  });
};

export const updateProfileSection = (req, res) => {
  const { userId, section } = req.params;
  const data = JSON.stringify(req.body);
  
  const valid = ['personal', 'education', 'skills', 'experience', 'certs', 'projects', 'behavioral', 'career'];
  if (!valid.includes(section)) return res.status(400).json({ error: 'Invalid section' });
  
  db.run(`UPDATE profiles SET ${section} = ? WHERE userId = ?`, [data, userId], (err) => {
    if (err) return res.status(500).json({ error: err.message });
    
    db.get('SELECT * FROM profiles WHERE userId = ?', [userId], (readError, row) => {
      if (readError) return res.status(500).json({ error: 'Unable to refresh profile completion.' });
      if (!row) return res.status(404).json({ error: 'Profile not found.' });
      const pct = calculateCompletion(row);
      db.run('UPDATE profiles SET completionPct = ? WHERE userId = ?', [pct, userId], updateError => {
        if (updateError) return res.status(500).json({ error: 'Unable to save profile completion.' });
        return res.json({ success: true, completionPct: pct });
      });
    });
  });
};

export const scoreProfile = async (req, res) => {
  try {
    const { userId, skills, projects, experience } = req.body;

    if (!process.env.GEMINI_API_KEY) {
      return res.status(500).json({ error: 'GEMINI_API_KEY is not configured.' });
    }

    const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
    const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });

    const prompt = `
      You are an expert technical recruiter and career coach.
      Analyze the following candidate profile:
      Skills: ${JSON.stringify(skills || [])}
      Projects: ${JSON.stringify(projects || [])}
      Experience: ${experience || 'None'}

      Provide a JSON output ONLY with the following structure:
      {
        "score": <number from 0 to 100>,
        "suggestions": ["string", "string"],
        "missing_fields": ["string", "string"]
      }
      
      Return NOTHING BUT valid JSON.
    `;

    const result = await model.generateContent(prompt);
    const response = await result.response;
    let text = response.text().replace(/```json/gi, '').replace(/```/g, '').trim();

    const parsed = JSON.parse(text);
    const score = typeof parsed.score === 'number' ? parsed.score : 0;

    // Save score to database if userId provided
    if (userId) {
      if (req.user?.role !== 'hr' && req.user?.id !== userId) return res.status(403).json({ error: 'You can only score your own profile.' });
      await new Promise((resolve, reject) => db.run('UPDATE profiles SET score = ? WHERE userId = ?', [Math.max(0, Math.min(100, score)), userId], error => error ? reject(error) : resolve()));
    }

    return res.json({
      score: score,
      suggestions: Array.isArray(parsed.suggestions) ? parsed.suggestions : [],
      missing_fields: Array.isArray(parsed.missing_fields) ? parsed.missing_fields : []
    });

  } catch (error) {
    console.error('Error in scoreProfile:', error);
    return res.status(500).json({ error: 'Failed to analyze profile.', details: error.message });
  }
};

export const getCareerCoachAdvice = async (req, res) => {
  try {
    const { message, profile } = req.body;

    if (!message || typeof message !== 'string' || !message.trim()) {
      return res.status(400).json({ error: 'A message is required.' });
    }
    if (!process.env.GEMINI_API_KEY || process.env.GEMINI_API_KEY === 'YOUR_GEMINI_API_KEY_HERE') {
      return res.status(503).json({ error: 'AI Career Coach is unavailable until GEMINI_API_KEY is configured.' });
    }

    const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
    const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });

    const prompt = `
      You are an expert AI Career Coach. 
      The user's current profile is: ${JSON.stringify(profile || {})}
      
      User says: "${message}"
      
      Provide a helpful, motivational, and technical career advice response. 
      Keep it conversational (2-3 sentences). 
      If they ask "what next", suggest a specific path based on their skills.
      Return ONLY the plain text response.
    `;

    const result = await model.generateContent(prompt);
    const response = await result.response;
    const text = response.text().trim();

    return res.json({ response: text });
  } catch (error) {
    console.error('Error in getCareerCoachAdvice details:', error);
    return res.status(500).json({ error: 'Failed to get career advice.', details: error.message });
  }
};

export const getSkillGap = (req, res) => {
  db.get('SELECT skills, career FROM profiles WHERE userId = ?', [req.params.userId], (err, row) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!row) return res.status(404).json({ error: 'Not found' });

    let currentSkills = [];
    try { 
      let parsedSkills = JSON.parse(row.skills) || [];
      if (Array.isArray(parsedSkills)) {
        currentSkills = parsedSkills.map(s => typeof s === 'string' ? s : s.name).filter(Boolean);
      }
    } catch { /* Ignore malformed legacy profile JSON. */ }
    
    let requiredSkills = ["React", "Node.js", "Testing", "System Design"];
    
    try {
      let career = JSON.parse(row.career);
      if (career && career.desiredRole && career.desiredRole.toLowerCase().includes('data')) {
         requiredSkills = ["Python", "SQL", "Machine Learning", "Data Visualization"];
      }
    } catch { /* Ignore malformed legacy profile JSON. */ }

    let gap = requiredSkills.filter(reqSkill => 
      !currentSkills.some(cs => cs.toLowerCase() === reqSkill.toLowerCase())
    );

    res.json({
      currentSkills,
      requiredSkills,
      gap
    });
  });
};

export const getPromotionReadiness = (req, res) => {
  db.get('SELECT * FROM profiles WHERE userId = ?', [req.params.userId], (err, row) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!row) return res.status(404).json({ error: 'Not found' });

    let score = 0;
    let completionPct = row.completionPct || 0;
    score += completionPct * 0.4;

    let expCount = 0;
    try {
      let exp = JSON.parse(row.experience);
      if (Array.isArray(exp)) expCount = exp.length;
    } catch { /* Ignore malformed legacy profile JSON. */ }
    score += Math.min(expCount * 10, 30);

    let projectCount = 0;
    try {
      let proj = JSON.parse(row.projects);
      if (Array.isArray(proj)) projectCount = proj.length;
    } catch { /* Ignore malformed legacy profile JSON. */ }
    score += Math.min(projectCount * 10, 30);

    const finalScore = Math.max(0, Math.min(100, Math.round(score))); 

    let ready = finalScore >= 75;
    let reason = ready ? "High skill score + consistent performance" : "Good progress, but needs more project experience and skill validation.";

    res.json({
      ready: ready,
      score: finalScore,
      reason: reason
    });
  });
};

export const getRoleFit = (req, res) => {
  db.get('SELECT u.name, p.* FROM profiles p JOIN users u ON u.id = p.userId WHERE p.userId = ?', [req.params.userId], (err, row) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!row) return res.status(404).json({ error: 'Employee profile not found.' });

    let skillsCount = 0;
    try { skillsCount = JSON.parse(row.skills || '[]').length; } catch { /* Ignore malformed legacy profile JSON. */ }
    let certsCount = 0;
    try { certsCount = JSON.parse(row.certs || '[]').length; } catch { /* Ignore malformed legacy profile JSON. */ }

    let baseFit = 40 + (row.completionPct * 0.3) + (skillsCount * 4) + (certsCount * 5);
    let finalFit = Math.min(Math.round(baseFit), 98);
    
    const name = row.name ? row.name.split(' ')[0] : "This employee";
    let aiInsight = `${name} has a strong foundation. `;
    if (finalFit > 75) {
      aiInsight += `Their profile shows excellent alignment with their current trajectory, heavily boosted by their specific technical skill sets mapping perfectly to active organizational needs.`;
    } else {
      aiInsight += `However, there is a moderate gap in continuous learning. We recommend enrolling in upskilling certifications to increase role readiness and impact.`;
    }

    res.json({
      employee_id: req.params.userId,
      employee_name: name,
      bestRoleFitScore: finalFit,
      aiGeneratedInsight: aiInsight
    });
  });
};

export const getRoleFitDetails = (req, res) => {
  const userId = req.params.userId;

  const fetchUser = (cb) => {
    if (userId) {
      db.get(`SELECT * FROM profiles WHERE userId = ?`, [userId], cb);
    } else {
      db.get(`SELECT * FROM profiles LIMIT 1`, [], cb);
    }
  };

  fetchUser((err, row) => {
    if (err || !row) return res.status(404).json({ success: false, error: "User not found" });

    let skills = [];
    try { skills = JSON.parse(row.skills || '[]'); } catch { /* Ignore malformed legacy profile JSON. */ }

    const skillSet = skills.map(s => (s.name || s).toLowerCase());

    let recommendedRole = "Trainee Engineer";
    let required = ["javascript", "react", "node.js"];

    if (skillSet.includes("react")) {
      recommendedRole = "Frontend Developer";
      required = ["javascript", "react", "ui/ux"];
    } else if (skillSet.includes("node")) {
      recommendedRole = "Backend Developer";
      required = ["node.js", "api design", "databases"];
    }

    const missingSkills = required.filter(r => !skillSet.includes(r.toLowerCase()));
    const readiness = row.completionPct || 0;

    return res.json({
      success: true,
      data: {
        recommendedRole,
        readiness,
        missingSkills,
        reason: "Role derived based on skill coverage and profile completion"
      }
    });
  });
};
