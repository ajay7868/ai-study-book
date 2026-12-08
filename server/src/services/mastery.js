const DAY_MS = 24 * 60 * 60 * 1000;
const PLAN_LIMIT = 12;
const STATE_ORDER = {
  needs_attention: 0,
  needs_revision: 1,
  developing: 2,
  strong: 3,
};

// Product hypothesis. Change these numbers to retune the plan.
const MASTERY_WEIGHTS = Object.freeze({
  Q: 0.3,
  R: 0.25,
  C: 0.2,
  U: 0.15,
  P: 0.1,
});

const scoreMastery = ({ Q, R, C, U, P }) => {
  const hundredths = Math.round(MASTERY_WEIGHTS.Q * 100) * Q
    + Math.round(MASTERY_WEIGHTS.R * 100) * R
    + Math.round(MASTERY_WEIGHTS.C * 100) * C
    + Math.round(MASTERY_WEIGHTS.U * 100) * U
    + Math.round(MASTERY_WEIGHTS.P * 100) * P;
  return Math.max(0, Math.min(100, Math.round(hundredths / 100)));
};

const timesOf = (values) => (values || [])
  .map((value) => new Date(value).getTime())
  .filter((time) => !Number.isNaN(time))
  .sort((a, b) => a - b);

const hasDelayedRecall = (passTimes) => (
  passTimes.length >= 2 && passTimes[passTimes.length - 1] - passTimes[0] >= 3 * DAY_MS
);

const componentsFromSignals = (signals) => {
  const passTimes = timesOf(signals.passes);
  const failTimes = timesOf(signals.failures);
  const neverQuizzed = passTimes.length === 0 && failTimes.length === 0;
  const lastPass = passTimes.length ? passTimes[passTimes.length - 1] : null;
  const lastFail = failTimes.length ? failTimes[failTimes.length - 1] : null;
  const latestFailed = !neverQuizzed && lastFail != null && (lastPass == null || lastFail >= lastPass);

  let Q = 100;
  if (neverQuizzed) Q = 50;
  else if (latestFailed || signals.openQuizMiss) Q = 0;

  let R = 40;
  if (passTimes.length === 0) R = 0;
  else if (hasDelayedRecall(passTimes)) R = 100;

  let C = 70;
  if (signals.revision === 'open') C = 0;
  else if (signals.revision === 'cleared') C = 100;

  let U = 50;
  if (signals.openDoubt) U = 0;
  else if (passTimes.length > 0) U = 100;

  let P = 60;
  if (neverQuizzed) P = 0;
  else if (passTimes.length === 0) P = 30;
  else if (passTimes.length >= 2 && passTimes[passTimes.length - 1] > passTimes[0]) P = 100;

  return { Q, R, C, U, P, passTimes, failTimes, latestFailed, lastPass };
};

const reasonFor = (state, signals, failCount) => {
  if (state === 'needs_attention') {
    if (signals.openDoubt) return 'Unresolved doubt on this page';
    if (failCount === 2) return 'Missed twice on this page';
    if (failCount > 2) return `Missed ${failCount} times on this page`;
    return 'Latest quiz attempt was incorrect';
  }
  if (state === 'needs_revision') return 'Due for a recall check';
  if (state === 'strong') return 'Passed a delayed recall check';
  return 'Still learning this page';
};

const assessConcept = (signals, now = new Date()) => {
  const parts = componentsFromSignals(signals);
  const mastery = scoreMastery(parts);
  const delayed = hasDelayedRecall(parts.passTimes);
  const hasRevision = signals.revision === 'open' || signals.revision === 'cleared';
  const include = signals.openDoubt || parts.passTimes.length > 0 || parts.failTimes.length > 0 || hasRevision;
  if (!include) return null;

  const nowMs = new Date(now).getTime();
  let state = 'developing';
  if (signals.openDoubt || parts.failTimes.length >= 2 || parts.latestFailed) state = 'needs_attention';
  else if (mastery >= 80 && delayed) state = 'strong';
  else if (parts.passTimes.length >= 1 && !delayed && nowMs - parts.lastPass >= 7 * DAY_MS) state = 'needs_revision';

  return {
    state,
    mastery,
    reason: reasonFor(state, signals, parts.failTimes.length),
    components: { Q: parts.Q, R: parts.R, C: parts.C, U: parts.U, P: parts.P },
  };
};

const chapterFor = (page) => {
  const chapters = Array.isArray(page.chapters) ? page.chapters : [];
  const sorted = chapters
    .filter((chapter) => chapter && Number(chapter.startPage) >= 1)
    .sort((left, right) => left.startPage - right.startPage);
  let found = null;
  sorted.forEach((chapter) => {
    if (chapter.startPage <= page.pageNumber) found = chapter;
  });
  if (!found) return { key: `${page.bookId}:p:${page.pageNumber}`, chapter: null };
  return { key: `${page.bookId}:c:${found.startPage}`, chapter: found };
};

const pickPage = (pages) => {
  const doubt = pages.find((page) => page.openDoubt);
  if (doubt) return doubt;
  const latest = (field) => {
    let best = null;
    let bestTime = -Infinity;
    pages.forEach((page) => {
      (page[field] || []).forEach((value) => {
        const time = new Date(value).getTime();
        if (!Number.isNaN(time) && time >= bestTime) {
          bestTime = time;
          best = page;
        }
      });
    });
    return best;
  };
  return latest('failures')
    || latest('passes')
    || [...pages].sort((left, right) => left.pageNumber - right.pageNumber)[0];
};

const mergeSignals = (pages) => {
  let revision = 'none';
  if (pages.some((page) => page.revision === 'open')) revision = 'open';
  else if (pages.some((page) => page.revision === 'cleared')) revision = 'cleared';
  return {
    openDoubt: pages.some((page) => page.openDoubt),
    openQuizMiss: pages.some((page) => page.openQuizMiss),
    revision,
    passes: pages.flatMap((page) => page.passes || []),
    failures: pages.flatMap((page) => page.failures || []),
  };
};

const readHrefFor = (page) => (
  page.canRead === false ? `/books/${page.slug}` : `/read/${page.slug}?page=${page.pageNumber}`
);

const topicsFromPages = (pages, now = new Date()) => {
  const groups = new Map();
  (pages || []).forEach((page) => {
    const { key } = chapterFor(page);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(page);
  });

  const topics = [];
  let exposureCount = 0;
  groups.forEach((group) => {
    const assessed = assessConcept(mergeSignals(group), now);
    if (!assessed) {
      exposureCount += group.length;
      return;
    }
    const link = pickPage(group);
    const { chapter } = chapterFor(link);
    topics.push({
      bookId: String(link.bookId),
      title: chapter && chapter.title ? `${link.title} — ${chapter.title}` : link.title,
      pageNumber: link.pageNumber,
      state: assessed.state,
      mastery: assessed.mastery,
      reason: assessed.reason,
      readHref: readHrefFor(link),
    });
  });

  topics.sort((left, right) => STATE_ORDER[left.state] - STATE_ORDER[right.state]
    || left.mastery - right.mastery
    || left.pageNumber - right.pageNumber
    || String(left.bookId).localeCompare(String(right.bookId)));

  return { topics: topics.slice(0, PLAN_LIMIT), exposureCount };
};

module.exports = {
  MASTERY_WEIGHTS,
  scoreMastery,
  assessConcept,
  topicsFromPages,
};
