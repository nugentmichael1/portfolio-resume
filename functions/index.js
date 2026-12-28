'use strict';

const {https, pubsub} = require('firebase-functions/v1');
const {getApps, initializeApp} = require('firebase-admin/app');
const {getFirestore} = require('firebase-admin/firestore');
const {readPortfolio, notify} = require('./handlers');

// Preserve the callable protocol and the existing four collections and sort orders.
exports.dataCallable = https.onCall(async () => {
  if (!getApps().length) initializeApp();
  return readPortfolio(getFirestore());
});

exports.receiveBillingNotice = pubsub.topic('billing-pubsub').onPublish(
  message => notify(message.json, new Date(), process.env.SLACK_WEBHOOK_URL, fetch)
);
