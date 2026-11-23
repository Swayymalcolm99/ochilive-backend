const mongoose = require('mongoose');

const roomPostSchema = new mongoose.Schema({
  roomKey: { type: String, enum: ['dark-humor', 'jokes'], required: true, index: true },
  creatorId: { type: String, required: true, index: true },
  creatorName: { type: String, required: true },
  creatorUsername: { type: String, default: '' },
  creatorProfilePictureUrl: { type: String, default: '' },
  text: { type: String, trim: true, maxlength: 500, default: '' },
  mediaUrl: { type: String, default: '' },
  thumbnailUrl: { type: String, default: '' },
  mediaType: { type: String, enum: ['text', 'photo', 'video'], default: 'text' },
  likes: { type: Number, default: 0 },
  likedBy: { type: [String], default: [] },
  comments: [{
    id: { type: String, default: () => new mongoose.Types.ObjectId().toString() },
    creatorId: { type: String, required: true },
    creatorName: { type: String, default: 'Ochi creator' },
    text: { type: String, required: true, maxlength: 300 },
    createdAt: { type: Date, default: Date.now },
  }],
}, { timestamps: true });

module.exports = mongoose.model('RoomPost', roomPostSchema);
