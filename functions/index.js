import { initializeApp } from 'firebase-admin/app';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { HttpsError, onCall } from 'firebase-functions/v2/https';

initializeApp();

const db = getFirestore();
const REFERRAL_BONUS = 500;

export const applyReferral = onCall(async (request) => {
  const uid = request.auth?.uid;
  if (!uid) {
    throw new HttpsError('unauthenticated', 'Sign in before applying a referral code.');
  }

  const code = typeof request.data?.code === 'string' ? request.data.code.trim().toUpperCase() : '';
  if (!code) return { applied: false, reason: 'missing-code' };

  const userRef = db.collection('users').doc(uid);
  const claimRef = db.collection('referrals').doc(uid);
  const referredTxRef = db.collection('transactions').doc();
  const referrerTxRef = db.collection('transactions').doc();

  return db.runTransaction(async (transaction) => {
    const [userSnapshot, claimSnapshot] = await Promise.all([
      transaction.get(userRef),
      transaction.get(claimRef),
    ]);

    if (!userSnapshot.exists) {
      throw new HttpsError('failed-precondition', 'Your player profile is missing.');
    }

    const user = userSnapshot.data();
    if (user.referredByCode !== code) {
      throw new HttpsError('failed-precondition', 'This referral code was not used to create your account.');
    }
    if (claimSnapshot.exists) return { applied: false, reason: 'already-applied' };

    const matches = await transaction.get(
      db.collection('users').where('referralCode', '==', code).limit(2)
    );
    if (matches.empty) return { applied: false, reason: 'invalid-code' };
    if (matches.size > 1) {
      throw new HttpsError('failed-precondition', 'This referral code is ambiguous. Contact support.');
    }

    const referrerSnapshot = matches.docs[0];
    if (referrerSnapshot.id === uid) return { applied: false, reason: 'self-referral' };

    const referrer = referrerSnapshot.data();
    const userBalance = Number(user.coinBalance) || 0;
    const referrerBalance = Number(referrer.coinBalance) || 0;
    const userEarned = Number(user.stats?.totalCoinsEarned) || 0;
    const referrerEarned = Number(referrer.stats?.totalCoinsEarned) || 0;
    const createdAt = new Date().toISOString();

    transaction.update(userRef, {
      coinBalance: userBalance + REFERRAL_BONUS,
      'stats.totalCoinsEarned': userEarned + REFERRAL_BONUS,
    });
    transaction.update(referrerSnapshot.ref, {
      coinBalance: referrerBalance + REFERRAL_BONUS,
      'stats.totalCoinsEarned': referrerEarned + REFERRAL_BONUS,
    });
    transaction.create(claimRef, {
      referrerUid: referrerSnapshot.id,
      referredUid: uid,
      referralCode: code,
      bonus: REFERRAL_BONUS,
      createdAt: FieldValue.serverTimestamp(),
    });
    transaction.create(referredTxRef, {
      userId: uid,
      type: 'REFERRAL_BONUS',
      direction: 'credit',
      amount: REFERRAL_BONUS,
      balanceAfter: userBalance + REFERRAL_BONUS,
      description: `Referral bonus for joining with ${referrer.username}'s code`,
      createdAt,
    });
    transaction.create(referrerTxRef, {
      userId: referrerSnapshot.id,
      type: 'REFERRAL_BONUS',
      direction: 'credit',
      amount: REFERRAL_BONUS,
      balanceAfter: referrerBalance + REFERRAL_BONUS,
      description: `Referral bonus for inviting ${user.username}`,
      createdAt,
    });

    return { applied: true, bonus: REFERRAL_BONUS };
  });
});
