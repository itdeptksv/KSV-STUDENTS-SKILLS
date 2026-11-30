const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/skillController');
const { authenticate, authorize } = require('../middleware/auth');

// Skill areas — public read
router.get('/areas', ctrl.listAreas);
router.post('/areas', authenticate, authorize('admin'), ctrl.createArea);
router.put('/areas/:id', authenticate, authorize('admin'), ctrl.updateArea);
router.delete('/areas/:id', authenticate, authorize('admin'), ctrl.deleteArea);

// Sub-skills
router.get('/sub-skills', ctrl.listSubSkills);
router.post('/sub-skills', authenticate, authorize('admin'), ctrl.createSubSkill);
router.put('/sub-skills/:id', authenticate, authorize('admin'), ctrl.updateSubSkill);
router.delete('/sub-skills/:id', authenticate, authorize('admin'), ctrl.deleteSubSkill);

module.exports = router;
