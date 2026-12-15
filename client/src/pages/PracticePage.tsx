import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import EmptyState from '../components/EmptyState';
import Loader from '../components/Loader';
import Sprout from '../components/Sprout';
import InlineMarkdown from '../notes/InlineMarkdown';
import Markdown from '../notes/Markdown';
import {
  formatInterval,
  useRateCard,
  useReviewSession,
  useTodaySummary,
  type QueueCard,
  type Rating,
} from '../review/useReview';
import { usePageTitle } from '../lib/usePageTitle';

const RATINGS: { rating: Rating; label: string; key: string }[] = [
  { rating: 'again', label: 'Again', key: '1' },
  { rating: 'hard', label: 'Hard', key: '2' },
  { rating: 'good', label: 'Good', key: '3' },
  { rating: 'easy', label: 'Easy', key: '4' },
];

export default function PracticePage() {
  // 0 is today's set; each "Practise 10 more" starts the next round
  const [round, setRound] = useState(0);
  const session = useReviewSession(round);
  usePageTitle('Practice');

  if (session.isPending) return <Loader label="Getting your cards ready" />;
  if (session.isError) return <p className="text-rust">{session.error.message}</p>;

  const practiseMore = () => setRound((r) => r + 1);
  const { cards, doneToday, moreAvailable } = session.data;

  if (cards.length === 0) {
    return doneToday > 0 || moreAvailable ? (
      <DoneForToday doneCount={0} onMore={practiseMore} />
    ) : (
      <EmptyState>
        Nothing due right now. New cards show up here as soon as you add them.
      </EmptyState>
    );
  }

  return <PracticeSession key={round} initialCards={cards} onMore={practiseMore} />;
}

function DoneForToday({ doneCount, onMore }: { doneCount: number; onMore: () => void }) {
  const summary = useTodaySummary();

  return (
    <div className="mx-auto max-w-xl text-center">
      <Sprout className="mx-auto h-20 w-20" />
      <h1 className="mt-6 text-3xl sm:text-4xl">All done for today</h1>
      <p className="mt-3 text-ink-muted">
        {doneCount > 0 && `You went through ${doneCount} ${doneCount === 1 ? 'card' : 'cards'}. `}
        {summary.data?.moreAvailable
          ? 'The rest will come in small sets over the next few days.'
          : 'See you tomorrow.'}
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link
          to="/"
          className="rounded-lg bg-moss px-5 py-3 font-medium text-white hover:bg-moss-dark"
        >
          Back to dashboard
        </Link>
        {summary.data?.moreAvailable && (
          <button
            type="button"
            onClick={onMore}
            className="rounded-lg border border-edge px-5 py-3 font-medium hover:bg-moss-50"
          >
            Practise 10 more
          </button>
        )}
      </div>
    </div>
  );
}

function PracticeSession({
  initialCards,
  onMore,
}: {
  initialCards: QueueCard[];
  onMore: () => void;
}) {
  const queryClient = useQueryClient();
  const rateCard = useRateCard();
  const [queue, setQueue] = useState(initialCards);
  const [revealed, setRevealed] = useState(false);
  const [doneCount, setDoneCount] = useState(0);
  const [showIntro, setShowIntro] = useState(() => !readIntroDismissed());

  const card = queue[0];

  function rate(rating: Rating) {
    if (!card) return;
    rateCard.mutate({ cardId: card.id, rating });

    // "Again" cards come back at the end of this session
    setQueue(([current, ...rest]) =>
      rating === 'again' && current ? [...rest, { ...current, nextIntervals: null }] : rest,
    );
    setRevealed(false);
    setDoneCount((count) => count + 1);
  }

  useEffect(() => {
    function handleKey(event: KeyboardEvent) {
      if (event.target instanceof HTMLElement && event.target.closest('input, textarea')) return;

      if (!revealed && (event.key === ' ' || event.key === 'Enter')) {
        event.preventDefault();
        setRevealed(true);
        return;
      }

      const match = RATINGS.find((r) => r.key === event.key);
      if (revealed && match) rate(match.rating);
    }

    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  });

  useEffect(() => {
    if (!card) queryClient.invalidateQueries({ queryKey: ['review', 'count'] });
  }, [card, queryClient]);

  if (!card) return <DoneForToday doneCount={doneCount} onMore={onMore} />;

  return (
    <div className="mx-auto max-w-2xl">
      {showIntro && (
        <div className="mb-6 rounded-2xl bg-blush-50 p-5">
          <h2 className="font-semibold">How practice works</h2>
          <p className="mt-2 text-ink-muted">
            Each day you get a small set of up to 20 cards. Read the question and answer it in your
            head, then show the answer and rate how well you knew it. Cards you know well come back
            after longer gaps; ones you miss come back soon.
          </p>
          <button
            type="button"
            onClick={() => {
              setShowIntro(false);
              saveIntroDismissed();
            }}
            className="mt-3 font-medium text-blush hover:underline"
          >
            Got it
          </button>
        </div>
      )}

      <div className="flex items-center justify-between gap-4 text-ink-muted">
        <span className="truncate">{card.topicName}</span>
        <span className="shrink-0">{queue.length} left</span>
      </div>

      <article
        aria-live="polite"
        className="mt-4 min-h-[14rem] rounded-2xl border border-line bg-surface p-5 break-words sm:min-h-[18rem] sm:p-8"
      >
        <h1 className="text-2xl leading-snug sm:text-3xl">
          <InlineMarkdown>{card.front}</InlineMarkdown>
        </h1>
        {revealed && (
          <div className="mt-6 border-t border-line pt-6">
            <Markdown>{card.back}</Markdown>
          </div>
        )}
      </article>

      {rateCard.isError && (
        <p role="alert" className="mt-4 text-rust">
          Your last answer didn't save. Check your connection; the next one will try again.
        </p>
      )}

      <div className="mt-6">
        {revealed ? (
          <>
            <p className="mb-3 text-center text-ink-muted">How well did you know it?</p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {RATINGS.map(({ rating, label, key }) => (
                <button
                  key={rating}
                  type="button"
                  onClick={() => rate(rating)}
                  className={`rounded-xl border px-4 py-3 text-center ${
                    rating === 'again'
                      ? 'border-line bg-surface hover:bg-blush-50'
                      : rating === 'good'
                        ? 'border-moss bg-moss text-white hover:bg-moss-dark'
                        : 'border-line bg-surface hover:bg-moss-50'
                  }`}
                >
                  <span className="block font-medium">{label}</span>
                  <span
                    className={`block text-sm ${rating === 'good' ? 'text-moss-50' : 'text-ink-muted'}`}
                  >
                    {card.nextIntervals ? formatInterval(card.nextIntervals[rating]) : `Key ${key}`}
                  </span>
                </button>
              ))}
            </div>
          </>
        ) : (
          <button
            type="button"
            onClick={() => setRevealed(true)}
            className="w-full rounded-xl bg-moss px-5 py-4 font-medium text-white hover:bg-moss-dark"
          >
            Show answer
          </button>
        )}
        <p className="mt-4 text-center text-sm text-ink-muted max-md:hidden">
          Space shows the answer. Keys 1 to 4 rate it.
        </p>
      </div>
    </div>
  );
}

const INTRO_KEY = 'prepdeck:practice-intro-dismissed';

// Storage can be unavailable (private mode, blocked cookies); the intro just shows again then
function readIntroDismissed() {
  try {
    return localStorage.getItem(INTRO_KEY) === '1';
  } catch {
    return false;
  }
}

function saveIntroDismissed() {
  try {
    localStorage.setItem(INTRO_KEY, '1');
  } catch {
    // ignore
  }
}
