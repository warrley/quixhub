import { RequestHandler } from 'express';
import { z } from 'zod';
import {
  defaultWeekStart,
  getDayMenu,
  getWeekMenu,
  isIsoDate,
  todayInFortaleza,
  weekStartOf,
  weekWindow,
} from './menu.service.js';

const weekQuerySchema = z.object({
  week: z.string().refine(isIsoDate, 'Use uma data no formato AAAA-MM-DD').optional(),
});

export const getWeek: RequestHandler = async (req, res) => {
  const safeData = weekQuerySchema.safeParse(req.query);
  if (!safeData.success) {
    res.status(400).json({ error: safeData.error.flatten().fieldErrors });
    return;
  }

  const today = todayInFortaleza();
  const weekStart = safeData.data.week ? weekStartOf(safeData.data.week) : defaultWeekStart(today);
  const { min, max } = weekWindow(today);
  if (weekStart < min || weekStart > max) {
    res.status(400).json({ error: { week: ['Semana fora do intervalo disponível'] } });
    return;
  }

  res.json({ menu: await getWeekMenu(weekStart, today) });
};

export const getToday: RequestHandler = async (_req, res) => {
  res.json({ day: await getDayMenu(todayInFortaleza()) });
};
