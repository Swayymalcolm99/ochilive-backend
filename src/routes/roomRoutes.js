const express = require('express');
const authenticate = require('../middleware/authGuard');
const optionalAuth = require('../middleware/optionalAuthGuard');
const { getRooms, getRoomPosts, createPost, likePost, commentPost } = require('../controllers/roomController');

const router = express.Router();
router.get('/', optionalAuth, getRooms);
router.get('/:roomKey/posts', optionalAuth, getRoomPosts);
router.post('/:roomKey/posts', authenticate, createPost);
router.post('/posts/:postId/like', authenticate, likePost);
router.post('/posts/:postId/comments', authenticate, commentPost);

module.exports = router;
