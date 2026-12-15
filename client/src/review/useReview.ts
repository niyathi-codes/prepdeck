import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';

export type Rating = 'again' | 'hard' | 'good' | 'easy';

export type QueueCard = {
  id: string;
  front: string;
  back: string;
  topicName: string;
  // null once a card has been answered "again" in this session
  nextIntervals: Record<Rating, number> | null;
};

type Queue = { dueCount: number; doneToday: number; moreAvailable: boolean; cards: QueueCard[] };

const COUNT_KEY = ['review', 'count'];

// "Today" is the user's local day, so the daily set resets at their midnight
function fetchQueue(extraRound = false) {
  const dayStart = new Date();
  dayStart.setHours(0, 0, 0, 0);
  const params = new URLSearchParams({ dayStart: dayStart.toISOString() });
  if (extraRound) params.set('more', '1');
  return api<Queue>(`/review/queue?${params}`);
}

function useToday<T>(select: (queue: Queue) => T) {
  return useQuery({
    queryKey: COUNT_KEY,
    queryFn: () => fetchQueue(),
    select,
    staleTime: 60 * 1000,
  });
}

export const useDueCount = () => useToday((queue) => queue.dueCount);

export const useTodaySummary = () =>
  useToday(({ dueCount, doneToday, moreAvailable }) => ({ dueCount, doneToday, moreAvailable }));

// round 0 is today's set; each later round is an optional extra 10
export function useReviewSession(round: number) {
  return useQuery({
    queryKey: ['review', 'session', round],
    queryFn: () => fetchQueue(round > 0),
    staleTime: 0,
    gcTime: 0,
    refetchOnWindowFocus: false,
  });
}

export function useRateCard() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ cardId, rating }: { cardId: string; rating: Rating }) =>
      api(`/review/${cardId}`, { method: 'POST', body: JSON.stringify({ rating }) }),
    // Every rating moves the card out of today's pile (even "again", for 10 minutes),
    // so the nav count can drop right away instead of waiting for a refetch
    onMutate: () => {
      queryClient.setQueryData<Queue>(COUNT_KEY, (queue) =>
        queue ? { ...queue, dueCount: Math.max(0, queue.dueCount - 1) } : queue,
      );
    },
    onError: () => queryClient.invalidateQueries({ queryKey: COUNT_KEY }),
  });
}

export function formatInterval(days: number) {
  if (days === 0) return '10 min';
  if (days === 1) return '1 day';
  if (days < 30) return `${days} days`;
  if (days < 365) return `${Math.round(days / 30)} mo`;
  return `${(days / 365).toFixed(1)} yr`;
}
