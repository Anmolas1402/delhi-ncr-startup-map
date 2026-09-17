/**
 * Shrinks a run's spend cap to whatever the Apify account has left this month.
 *
 * Per-run caps stop one run overspending, but they cannot see each other: a
 * manual rerun, a retry and the scheduled job each get their full cap, and on
 * a free plan with a $10 monthly allowance three generous days can empty it
 * before the month is out. Asking the account what it has actually used this
 * month is the only number that accounts for every run at once.
 *
 * Returns the budget to use, or 0 when there is not enough left to be worth
 * starting — the caller should skip its Apify step rather than fail, so the
 * free sources still rebuild the board.
 *
 * If the usage lookup itself fails, the requested budget is returned unchanged:
 * a flaky limits endpoint should not stop a refresh that per-run caps already
 * bound.
 */
const RESERVE = 0.05;

export async function clampToAccount(token, requested, label = "apify") {
  try {
    const res = await fetch("https://api.apify.com/v2/users/me/limits", {
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) return requested;
    const { data } = await res.json();
    const used = data?.current?.monthlyUsageUsd;
    const cap = data?.limits?.maxMonthlyUsageUsd;
    if (used == null || cap == null) return requested;

    const left = Math.max(0, cap - used - RESERVE);
    const allowed = Math.min(requested, left);
    console.log(
      `${label}: account used $${used.toFixed(2)} of $${cap.toFixed(2)} this month, ` +
        `$${left.toFixed(2)} left → run cap $${allowed.toFixed(2)}`,
    );
    return allowed >= 0.05 ? allowed : 0;
  } catch {
    return requested;
  }
}
