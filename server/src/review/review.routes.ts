import { Router } from 'express';
import { z } from 'zod';
import { currentUserId, requireAuth } from '../auth/require-auth.js';
import { prisma } from '../db.js';
import { previewIntervals, schedule } from '../lib/sm2.js';
import { dailyBudget } from './daily-set.js';

const rateBody = z.object({ rating: z.enum(['again', 'hard', 'good', 'easy']) });

const queueQuery = z.object({
  // Start of the user's day, from their browser; defaults to midnight UTC
  dayStart: z.coerce.date().optional(),
  more: z.literal('1').optional(),
});

const cardSelect = {
  id: true,
  front: true,
  back: true,
  ease: true,
  intervalDays: true,
  repetitions: true,
  topic: { select: { name: true } },
} as const;

export const reviewRouter = Router();

reviewRouter.use(requireAuth);

reviewRouter.get('/queue', async (req, res) => {
  const userId = currentUserId(res);
  const query = queueQuery.parse(req.query);
  const now = new Date();
  const dayStart = query.dayStart ?? new Date(now.toISOString().slice(0, 10));

  const reviewedToday = await prisma.review.groupBy({
    by: ['cardId'],
    where: { userId, reviewedAt: { gte: dayStart } },
  });
  const doneIds = reviewedToday.map((review) => review.cardId);

  const firstReviews = await prisma.review.groupBy({
    by: ['cardId'],
    where: { userId, cardId: { in: doneIds } },
    _min: { reviewedAt: true },
  });
  const newToday = firstReviews.filter((r) => r._min.reviewedAt! >= dayStart).length;

  const budget = dailyBudget({ doneToday: doneIds.length, newToday, extraRound: !!query.more });
  const due = { userId, dueAt: { lte: now } };

  // Cards answered "again" earlier today are part of today's set already
  const [again, seen] = await Promise.all([
    prisma.card.findMany({
      where: { ...due, id: { in: doneIds } },
      orderBy: { dueAt: 'asc' },
      select: cardSelect,
    }),
    prisma.card.findMany({
      where: { ...due, id: { notIn: doneIds }, reviews: { some: {} } },
      orderBy: { dueAt: 'asc' },
      take: budget.cards,
      select: cardSelect,
    }),
  ]);

  const fresh = await prisma.card.findMany({
    where: { ...due, reviews: { none: {} } },
    orderBy: { createdAt: 'asc' },
    take: Math.max(0, Math.min(budget.newCards, budget.cards - seen.length)),
    select: cardSelect,
  });

  const cards = [...seen, ...fresh, ...again];
  const totalDue = await prisma.card.count({ where: due });

  res.json({
    dueCount: cards.length,
    doneToday: doneIds.length,
    moreAvailable: totalDue > cards.length,
    cards: cards.map((card) => ({
      id: card.id,
      front: card.front,
      back: card.back,
      topicName: card.topic.name,
      nextIntervals: previewIntervals(card),
    })),
  });
});

reviewRouter.post('/:cardId', async (req, res) => {
  const userId = currentUserId(res);
  const { rating } = rateBody.parse(req.body);

  const card = await prisma.card.findFirst({ where: { id: req.params.cardId, userId } });
  if (!card) {
    res.status(404).json({ error: 'Card not found' });
    return;
  }

  const next = schedule(card, rating);

  await prisma.$transaction([
    prisma.card.update({ where: { id: card.id }, data: next }),
    prisma.review.create({
      data: {
        cardId: card.id,
        userId,
        rating,
        intervalBefore: card.intervalDays,
        intervalAfter: next.intervalDays,
      },
    }),
  ]);

  res.json({ dueAt: next.dueAt });
});
