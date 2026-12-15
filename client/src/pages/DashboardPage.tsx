import { Link } from 'react-router';
import { useMe } from '../auth/useAuth';
import { useTodaySummary } from '../review/useReview';
import Loader from '../components/Loader';
import { usePageTitle } from '../lib/usePageTitle';

export default function DashboardPage() {
  const { data: user } = useMe();
  const { data: today } = useTodaySummary();
  const dueCount = today?.dueCount;
  usePageTitle('Dashboard');

  return (
    <section className="max-w-2xl">
      <h1 className="text-3xl sm:text-4xl">Hi, {user?.name}</h1>

      {dueCount === undefined ? (
        <Loader compact label="Checking what's due" />
      ) : dueCount > 0 ? (
        <p className="mt-3 text-lg text-ink-muted">
          {dueCount} {dueCount === 1 ? 'card is' : 'cards are'} ready for practice today. Cards you
          know well come back less often.
        </p>
      ) : today?.doneToday ? (
        <p className="mt-3 text-lg text-ink-muted">You're done with today's practice. Nice work.</p>
      ) : (
        <p className="mt-3 text-lg text-ink-muted">
          Nothing due today. Write a note and turn the key points into cards.
        </p>
      )}

      <div className="mt-8 flex flex-wrap gap-3">
        {!!dueCount && (
          <Link
            to="/practice"
            className="rounded-lg bg-moss px-5 py-3 font-medium text-white hover:bg-moss-dark"
          >
            Start practice
          </Link>
        )}
        <Link
          to="/topics"
          className={
            dueCount
              ? 'rounded-lg border border-edge px-5 py-3 font-medium hover:bg-moss-50'
              : 'rounded-lg bg-moss px-5 py-3 font-medium text-white hover:bg-moss-dark'
          }
        >
          Go to topics
        </Link>
      </div>
    </section>
  );
}
