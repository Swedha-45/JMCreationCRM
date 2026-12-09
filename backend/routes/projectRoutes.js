const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/authMiddleware');
const {
  createProject,
  getProjects,
  updateProject,
  updateProjectStage,
} = require('../controllers/projectController');

router.use(protect);

router
  .route('/')
  .get(getProjects)
  .post(authorize('director'), createProject);

router.put('/:id', authorize('director'), updateProject);
router.put('/:id/stage', authorize('director'), updateProjectStage);

module.exports = router;
