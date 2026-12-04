import express from 'express';
import { 
  scoreProfile, 
  getProfile, 
  updateProfileSection, 
  getCareerCoachAdvice,
  getSkillGap,
  getPromotionReadiness,
  getRoleFit,
  getRoleFitDetails
} from '../controllers/profileController.js';

const router = express.Router();

// POST /api/profile/score (AI Scoring)
router.post('/score', scoreProfile);

// POST /api/profile/coach (AI Career Coach)
router.post('/coach', getCareerCoachAdvice);

// Employees can access and update only their own profile; HR may read employee profiles.
const requireOwnProfile = (req, res, next) => {
  if (req.user?.role === 'hr' || req.user?.id === req.params.userId) return next();
  return res.status(403).json({ error: 'You can only access your own profile.' });
};

router.get('/:userId', requireOwnProfile, getProfile);
router.post('/:userId/:section', requireOwnProfile, updateProfileSection);

// AI Analysis Routes
router.get('/ai/skill-gap/:userId', requireOwnProfile, getSkillGap);
router.get('/ai/promotion/:userId', requireOwnProfile, getPromotionReadiness);
router.get('/ai/fit/:userId', requireOwnProfile, getRoleFit);
router.get('/ai/role-fit/:userId', requireOwnProfile, getRoleFitDetails);

export default router;
