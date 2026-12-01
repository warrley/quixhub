import { Router } from 'express';
import * as menuController from './menu.controller.js';

export const menuRouter = Router();

// Public — the RU menu is public information on the UFC site.
menuRouter.get('/', menuController.getWeek);
menuRouter.get('/today', menuController.getToday);
