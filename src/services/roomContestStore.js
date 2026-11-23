const mongoose = require('mongoose');
const RoomContestRound = require('../models/RoomContestRound');
const { listRoomPosts } = require('./roomStore');
const { getPayoutProfile, requestPrizeTransfer, refreshPrizeTransfer } = require('./roomPayoutStore');

const memoryRounds = new Map();
const isMongoReady = () => mongoose.connection.readyState === 1;

const getWeekStart = (value) => {
  const start = new Date(value);
  start.setUTCDate(start.getUTCDate() - start.getUTCDay());
  start.setUTCHours(0, 0, 0, 0);
  return start;
};

const comparePosts = (left, right) => (
  Number(right.likes || 0) - Number(left.likes || 0)
  || new Date(left.createdAt).getTime() - new Date(right.createdAt).getTime()
  || String(left.id).localeCompare(String(right.id))
);

const normalizeRound = (round, now) => {
  const startAt = new Date(round.startAt);
  const endAt = new Date(round.endAt);
  const isActive = round.status === 'active' && endAt > now;
  return {
    id: round._id?.toString?.() || round.id,
    startAt: startAt.toISOString(),
    endAt: endAt.toISOString(),
    status: isActive ? 'active' : 'complete',
    remainingSeconds: isActive ? Math.max(0, Math.floor((endAt.getTime() - now.getTime()) / 1000)) : 0,
    prizeAmount: Number(round.prizeAmount || 7),
    prizeCurrency: round.prizeCurrency || 'USD',
    winner: round.winnerPostId ? {
      postId: round.winnerPostId,
      creatorId: round.winnerCreatorId,
      name: round.winnerName,
      roomKey: round.winnerRoomKey,
      likes: Number(round.winnerLikes || 0),
    } : null,
    payoutStatus: round.payoutStatus || (round.winnerPostId ? 'pending' : 'not-awarded'),
    completedAt: round.completedAt ? new Date(round.completedAt).toISOString() : null,
  };
};

const ensureRound = async (startAt, endAt) => {
  if (isMongoReady()) {
    return RoomContestRound.findOneAndUpdate(
      { startAt },
      { $setOnInsert: { startAt, endAt, status: 'active', prizeAmount: 7, prizeCurrency: 'USD' } },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    ).lean();
  }
  const key = startAt.toISOString();
  if (!memoryRounds.has(key)) {
    memoryRounds.set(key, {
      id: `round_${startAt.getTime()}`,
      startAt,
      endAt,
      status: 'active',
      prizeAmount: 7,
      prizeCurrency: 'USD',
      winnerPostId: '',
      winnerCreatorId: '',
      winnerName: '',
      winnerRoomKey: '',
      winnerLikes: 0,
      payoutStatus: 'pending',
      completedAt: null,
    });
  }
  return memoryRounds.get(key);
};

const completeRound = async (round, posts, endAt, now) => {
  if (round.status !== 'active' || endAt > now) return round;
  const winner = posts
    .filter((post) => {
      const createdAt = new Date(post.createdAt);
      return createdAt >= new Date(round.startAt) && createdAt < endAt;
    })
    .sort(comparePosts)[0];
  const update = {
    status: 'complete',
    winnerPostId: winner?.id || '',
    winnerCreatorId: winner?.creatorId || '',
    winnerName: winner?.creatorName || '',
    winnerRoomKey: winner?.roomKey || '',
    winnerLikes: Number(winner?.likes || 0),
    payoutStatus: winner ? 'pending' : 'not-awarded',
    completedAt: now,
  };
  if (isMongoReady()) {
    await RoomContestRound.updateOne({ _id: round._id, status: 'active' }, { $set: update });
    return RoomContestRound.findById(round._id).lean();
  }
  Object.assign(round, update);
  return round;
};

const getRoomContestData = async (now = new Date()) => {
  const currentStart = getWeekStart(now);
  const currentEnd = new Date(currentStart);
  currentEnd.setUTCDate(currentEnd.getUTCDate() + 7);
  const [darkHumorPosts, jokePosts] = await Promise.all([
    listRoomPosts('dark-humor'),
    listRoomPosts('jokes'),
  ]);
  const posts = [...darkHumorPosts, ...jokePosts];
  const startsByTime = new Map([[currentStart.getTime(), currentStart]]);
  posts.forEach((post) => {
    const createdAt = new Date(post.createdAt);
    if (Number.isNaN(createdAt.getTime()) || createdAt > now) return;
    const start = getWeekStart(createdAt);
    startsByTime.set(start.getTime(), start);
  });

  const rounds = [];
  const roundStarts = [...startsByTime.values()].sort((left, right) => left - right);
  for (const startAt of roundStarts) {
    const endAt = new Date(startAt);
    endAt.setUTCDate(endAt.getUTCDate() + 7);
    let round = await ensureRound(new Date(startAt), endAt);
    if (endAt <= now) {
      round = await completeRound(round, posts, endAt, now);
      if (round.winnerCreatorId && round.payoutStatus === 'pending' && !round.payoutReference && process.env.PAYSTACK_SECRET_KEY) {
        const payoutProfile = await getPayoutProfile(round.winnerCreatorId);
        if (payoutProfile?.configured && (payoutProfile.currency !== 'NGN' || Number(process.env.USD_TO_NGN_RATE) > 0)) {
          await requestPrizeTransfer(round, payoutProfile);
        }
      }
      round = await refreshPrizeTransfer(round);
    }
    rounds.push(normalizeRound(round, now));
  }

  const current = rounds.find((round) => round.startAt === currentStart.toISOString());
  return {
    contest: current,
    history: rounds.filter((round) => round.status === 'complete').reverse().slice(0, 12),
    top: posts
      .filter((post) => {
        const createdAt = new Date(post.createdAt);
        return createdAt >= currentStart && createdAt < currentEnd;
      })
      .sort(comparePosts)
      .slice(0, 20),
  };
};

const clearRoomContestStore = () => memoryRounds.clear();

module.exports = { getRoomContestData, clearRoomContestStore };
