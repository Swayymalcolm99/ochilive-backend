const mongoose = require('mongoose');
const RoomPost = require('../models/RoomPost');

const memoryPosts = [];
const ads = [
  { id: 'ochi-ad-1', name: 'Bazaart', title: 'Create better moments', description: 'Discover tools made for creators.', logoText: 'B', accent: '#c5e84c' },
  { id: 'ochi-ad-2', name: 'Ochi Community', title: 'Back the funniest voice', description: 'Join this week’s room challenge.', logoText: 'O', accent: '#c5e84c' },
];

const isMongoReady = () => mongoose.connection.readyState === 1;
const normalize = (post) => ({
  id: post._id?.toString?.() || post.id,
  roomKey: post.roomKey,
  creatorId: post.creatorId,
  creatorName: post.creatorName,
  creatorUsername: post.creatorUsername,
  creatorProfilePictureUrl: post.creatorProfilePictureUrl,
  text: post.text || '',
  mediaUrl: post.mediaUrl || '',
  thumbnailUrl: post.thumbnailUrl || '',
  mediaType: post.mediaType || 'text',
  likes: Number(post.likes || 0),
  likedBy: Array.isArray(post.likedBy) ? post.likedBy.map(String) : [],
  comments: Array.isArray(post.comments) ? post.comments : [],
  createdAt: post.createdAt ? new Date(post.createdAt).toISOString() : new Date().toISOString(),
});

const listRoomPosts = async (roomKey) => {
  if (isMongoReady()) {
    const posts = await RoomPost.find({ roomKey }).sort({ createdAt: -1 }).lean().limit(100);
    return posts.map(normalize);
  }
  return memoryPosts.filter((post) => post.roomKey === roomKey).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).map(normalize);
};

const createRoomPost = async (payload) => {
  if (isMongoReady()) {
    const post = await RoomPost.create(payload);
    return normalize(post.toObject());
  }
  const post = { ...payload, id: `room_post_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`, likes: 0, likedBy: [], comments: [], createdAt: new Date() };
  memoryPosts.push(post);
  return normalize(post);
};

const findRoomPost = async (id) => {
  if (isMongoReady()) {
    const post = await RoomPost.findById(id).lean();
    return post ? normalize(post) : null;
  }
  const post = memoryPosts.find((item) => item.id === id);
  return post ? normalize(post) : null;
};

const toggleRoomLike = async (id, userId) => {
  if (isMongoReady()) {
    const post = await RoomPost.findById(id);
    if (!post) return null;
    const liked = post.likedBy.map(String).includes(String(userId));
    if (liked) {
      post.likedBy = post.likedBy.filter((value) => String(value) !== String(userId));
      post.likes = Math.max(0, post.likes - 1);
    } else {
      post.likedBy.push(String(userId));
      post.likes += 1;
    }
    await post.save();
    return normalize(post.toObject());
  }
  const post = memoryPosts.find((item) => item.id === id);
  if (!post) return null;
  const liked = post.likedBy.map(String).includes(String(userId));
  post.likedBy = liked ? post.likedBy.filter((value) => String(value) !== String(userId)) : [...post.likedBy, String(userId)];
  post.likes = Math.max(0, Number(post.likes || 0) + (liked ? -1 : 1));
  return normalize(post);
};

const addRoomComment = async (id, comment) => {
  if (isMongoReady()) {
    const post = await RoomPost.findById(id);
    if (!post) return null;
    post.comments.push(comment);
    await post.save();
    return normalize(post.toObject());
  }
  const post = memoryPosts.find((item) => item.id === id);
  if (!post) return null;
  post.comments.push({ ...comment, id: `comment_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, createdAt: new Date() });
  return normalize(post);
};

const getTopRoomPosts = async (roomKey) => (await listRoomPosts(roomKey)).sort((a, b) => b.likes - a.likes).slice(0, 20);
const getRoomAds = () => ads;
const clearRoomStore = () => memoryPosts.splice(0, memoryPosts.length);

module.exports = { listRoomPosts, createRoomPost, findRoomPost, toggleRoomLike, addRoomComment, getTopRoomPosts, getRoomAds, clearRoomStore };
