const express = require('express');
const { authenticate, authorize } = require('../middleware/auth');
const createPerformanceController = require('../controllers/performanceController');

function createPerformanceRouter(collection) {
  const router = express.Router();
  const ctrl = createPerformanceController(collection);

  router.get('/', ctrl.list);
  router.get('/:id', ctrl.get);
  router.post('/', authenticate, authorize('admin', 'class_teacher', 'skill_teacher'), ctrl.create);
  router.put('/:id', authenticate, authorize('admin', 'class_teacher', 'skill_teacher'), ctrl.update);
  router.delete('/:id', authenticate, authorize('admin', 'class_teacher', 'skill_teacher'), ctrl.remove);

  return router;
}

module.exports = createPerformanceRouter;
