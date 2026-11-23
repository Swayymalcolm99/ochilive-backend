const { listRoomPosts, createRoomPost, toggleRoomLike, addRoomComment, getTopRoomPosts, getRoomAds, findRoomPost } = require('../services/roomStore');

const validRooms = ['dark-humor', 'jokes'];
const contestStart = () => {
  const now = new Date();
  const day = now.getUTCDay();
  const start = new Date(now);
  start.setUTCDate(now.getUTCDate() - day);
  start.setUTCHours(0, 0, 0, 0);
  return start;
};

const contestStatus = () => {
  const now = new Date();
  const start = contestStart();
  const end = new Date(start);
  end.setUTCDate(start.getUTCDate() + 7);
  return { start: start.toISOString(), end: end.toISOString(), remainingSeconds: Math.max(0, Math.floor((end.getTime() - now.getTime()) / 1000)), prize: 7, timezone: 'UTC' };
};

const getRooms = async (req, res) => {
  const top = await getTopRoomPosts('dark-humor');
  res.json({ rooms: [
    { key: 'dark-humor', label: 'Dark Humor', active: true, mediaTypes: ['text', 'photo', 'video'], avatar: '/room-assets/dark-humor.jpeg' },
    { key: 'jokes', label: 'Jokes', active: true, mediaTypes: ['text', 'photo'], avatar: '/room-assets/jokes.jpeg' },
    { key: 'open-mic', label: 'Open Mic', active: false },
    { key: 'story-battle', label: 'Story Battle', active: false },
  ], contest: contestStatus(), top: top.slice(0, 20), ads: getRoomAds() });
};

const getRoomPosts = async (req, res) => {
  const roomKey = String(req.params.roomKey);
  if (!validRooms.includes(roomKey)) return res.status(404).json({ message: 'Room not found.' });
  const posts = await listRoomPosts(roomKey);
  res.json({ roomKey, posts, ads: getRoomAds(), top: (await getTopRoomPosts(roomKey)).slice(0, 20), contest: contestStatus() });
};

const createPost = async (req, res) => {
  const roomKey = String(req.params.roomKey);
  if (!validRooms.includes(roomKey)) return res.status(404).json({ message: 'Room not found.' });
  const text = String(req.body.text || '').trim();
  const mediaType = String(req.body.mediaType || 'text');
  if (roomKey === 'jokes' && mediaType === 'video') return res.status(400).json({ message: 'Jokes rooms do not allow video posts.' });
  if (!text && !req.body.mediaUrl) return res.status(400).json({ message: 'Add text or media before posting.' });
  const post = await createRoomPost({
    roomKey, creatorId: req.user.id, creatorName: req.user.name,
    creatorUsername: req.user.username, creatorProfilePictureUrl: req.user.profilePictureUrl || '',
    text, mediaUrl: String(req.body.mediaUrl || ''), thumbnailUrl: String(req.body.thumbnailUrl || ''),
    mediaType: mediaType === 'photo' || mediaType === 'video' ? mediaType : 'text',
  });
  res.status(201).json({ post });
};

const likePost = async (req, res) => {
  const post = await toggleRoomLike(req.params.postId, req.user.id);
  if (!post) return res.status(404).json({ message: 'Post not found.' });
  res.json({ post, liked: post.likedBy.includes(req.user.id) });
};

const commentPost = async (req, res) => {
  const text = String(req.body.text || '').trim();
  if (!text) return res.status(400).json({ message: 'Enter a comment.' });
  const post = await addRoomComment(req.params.postId, {
    creatorId: req.user.id, creatorName: req.user.name, text,
  });
  if (!post) return res.status(404).json({ message: 'Post not found.' });
  res.json({ post });
};

module.exports = { getRooms, getRoomPosts, createPost, likePost, commentPost };
