'use strict';

async function readPortfolio(db) {
  async function rows(name, field) {
    const collection = db.collection(name);
    const query = field ? collection.orderBy(field, 'desc') : collection;
    const snapshot = await query.get();
    return snapshot.docs.map(doc => doc.data());
  }
  const [languages, general, industry, projects] = await Promise.all([
    rows('Languages'),
    rows('WorkExperience', 'Start'),
    rows('WorkExperienceIndustry', 'Start'),
    rows('Projects', 'Rank'),
  ]);
  return {languages, experience: {general, industry}, projects};
}

async function notify(data, now, url, post) {
  let prefix;
  if (data.costAmount > 0) {
    prefix = 'Warning:  ';
  } else if (now.getUTCDate() === 1 && now.getUTCHours() === 0) {
    prefix = 'Monthly notice that Portfolio billing notifier is still online.\n';
  } else {
    return;
  }
  if (!/^https:\/\/hooks\.slack\.com\/services\/[\w-]+\/[\w-]+\/[\w-]+$/.test(url)) {
    throw new Error('Billing webhook configuration is missing or invalid');
  }
  const text = prefix + data.budgetDisplayName + ' has incurred a total cost of $' +
    data.costAmount + ' ' + data.currencyCode;
  // Never log budget contents, webhook credentials or response bodies.
  const response = await post(url, {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(15000),
    headers: {'Content-Type': 'application/json'}, body: JSON.stringify({text}),
  }).catch(() => { throw new Error('Billing notification transport failed'); });
  if (!response.ok) throw new Error('Billing notification rejected: ' + response.status);
}
module.exports = {readPortfolio, notify};
