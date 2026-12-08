import { Router } from 'express';
import { requireAdmin, requireAuth } from '../auth/auth.middleware.js';
import * as feedbackController from './feedback.controller.js';

export const feedbackRouter = Router();

feedbackRouter.post('/', requireAuth, feedbackController.submit);
feedbackRouter.get('/mine', requireAuth, feedbackController.myFeedbackList);
feedbackRouter.get('/pending', requireAuth, requireAdmin, feedbackController.pendingComments);
feedbackRouter.post('/:id/approve', requireAuth, requireAdmin, feedbackController.approveComment);
feedbackRouter.post('/:id/reject', requireAuth, requireAdmin, feedbackController.rejectComment);
feedbackRouter.get('/offering/:offeringId/stats', feedbackController.offeringStats);
feedbackRouter.get('/offering/:offeringId/comments', feedbackController.offeringComments);
feedbackRouter.get('/discipline/:disciplineId', feedbackController.disciplineStats);
feedbackRouter.get('/discipline-stats', feedbackController.disciplineStatsBulk);
feedbackRouter.get('/offering/:offeringId/mine', requireAuth, feedbackController.myFeedback);
feedbackRouter.delete('/offering/:offeringId/mine', requireAuth, feedbackController.deleteFeedback);
