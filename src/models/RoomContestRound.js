const mongoose = require('mongoose');

const roomContestRoundSchema = new mongoose.Schema({
  startAt: { type: Date, required: true, unique: true, index: true },
  endAt: { type: Date, required: true, index: true },
  status: { type: String, enum: ['active', 'complete'], default: 'active', index: true },
  prizeAmount: { type: Number, default: 7 },
  prizeCurrency: { type: String, default: 'USD' },
  winnerPostId: { type: String, default: '' },
  winnerCreatorId: { type: String, default: '' },
  winnerName: { type: String, default: '' },
  winnerRoomKey: { type: String, default: '' },
  winnerLikes: { type: Number, default: 0 },
  payoutStatus: { type: String, enum: ['pending', 'processing', 'paid', 'failed', 'not-awarded'], default: 'pending' },
  payoutReference: { type: String, default: '' },
  payoutCurrency: { type: String, default: '' },
  payoutAmount: { type: Number, default: 0 },
  payoutMessage: { type: String, default: '' },
  completedAt: { type: Date, default: null },
}, { timestamps: true });

module.exports = mongoose.model('RoomContestRound', roomContestRoundSchema);
