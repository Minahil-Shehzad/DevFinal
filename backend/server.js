// 1️⃣ Required modules
const express = require('express');
const path = require('path');
const mongoose = require('mongoose');
const session = require('express-session');
const bcrypt = require('bcrypt');
const multer = require('multer');

// Models
const User = require('./models/user');
const Post = require('./models/post');
const Comment = require('./models/comment');
const Like = require('./models/like');
const Follow = require('./models/follow');
const Portfolio = require('./models/portfolio');

// 2️⃣ Express app initialize
const app = express();
const port = 3000;

// 3️⃣ View engine setup
app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "../frontend/views"));

// 4️⃣ Middleware
app.use(express.static(path.join(__dirname, '../frontend/public')));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// 5️⃣ Database connection
mongoose.connect('mongodb://localhost:27017/social_media', {
    useNewUrlParser: true,
    useUnifiedTopology: true
});

// 6️⃣ Session setup
app.use(session({
    secret: 'your-secret-key',
    resave: false,
    saveUninitialized: false
}));

// 7️⃣ Middleware to make currentUser available in all views
app.use(async (req, res, next) => {
    if (req.session.userId) {
        try {
            const user = await User.findById(req.session.userId);
            res.locals.currentUser = user ? user._id.toString() : null;
        } catch (error) {
            console.error('Error fetching currentUser:', error);
            res.locals.currentUser = null;
        }
    } else {
        res.locals.currentUser = null;
    }
    next();
});

// 8️⃣ Middleware to protect routes
function isAuthenticated(req, res, next) {
    if (req.session.userId) {
        next();
    } else {
        res.redirect('/login');
    }
}

// 9️⃣ Multer config for uploads
const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, path.join(__dirname, '../frontend/public/uploads'));
    },
    filename: function (req, file, cb) {
        cb(null, file.fieldname + '-' + Date.now() + path.extname(file.originalname));
    }
});
const upload = multer({ storage });

// 1️⃣0️⃣ Helper to get followed users
async function getFollowedUserIds(currentUserId) {
    const followed = await Follow.find({ follower: currentUserId }).select('following');
    return followed.map(f => f.following.toString());
}

// 1️⃣1️⃣ Routes

// Home page
app.get('/', isAuthenticated, async (req, res) => {
    try {
        const posts = await Post.find().populate('userId').populate({
            path: 'comments',
            populate: { path: 'userId' }
        });

        for (let post of posts) {
            post.likes = await Like.find({ postId: post._id });
        }

        const followedUsers = await getFollowedUserIds(req.session.userId);

        res.render('index', { posts, followedUsers });
    } catch (error) {
        console.error(error);
        res.redirect('/login');
    }
});

// Register
app.get('/register', (req, res) => res.render('register'));
app.post('/register', async (req, res) => {
    const { username, email, password } = req.body;
    try {
        const hashedPassword = await bcrypt.hash(password, 10);
        const user = new User({ username, email, password: hashedPassword });
        await user.save();
        req.session.userId = user._id;
        res.redirect('/');
    } catch (error) {
        console.error(error);
        res.redirect('/register');
    }
});

// Login
app.get('/login', (req, res) => res.render('login'));
app.post('/login', async (req, res) => {
    const { email, password } = req.body;
    try {
        const user = await User.findOne({ email });
        if (user && await bcrypt.compare(password, user.password)) {
            req.session.userId = user._id;
            res.redirect('/');
        } else {
            res.redirect('/login');
        }
    } catch (error) {
        console.error(error);
        res.redirect('/login');
    }
});

// Logout
app.post('/logout', (req, res) => {
    req.session.destroy(err => {
        if (err) console.error(err);
        res.redirect('/login');
    });
});

// Create a post
app.post('/posts', isAuthenticated, upload.single('media'), async (req, res) => {
    try {
        const media = req.file ? '/uploads/' + req.file.filename : undefined;
        const post = new Post({
            content: req.body.content,
            media,
            userId: req.session.userId,
            createdAt: new Date()
        });
        await post.save();
        res.redirect('/');
    } catch (error) {
        console.error(error);
        res.redirect('/');
    }
});

// View single post
app.get('/post/:postId', isAuthenticated, async (req, res) => {
    try {
        const post = await Post.findById(req.params.postId)
            .populate('userId')
            .populate({
                path: 'comments',
                populate: { path: 'userId' }
            });

        if (!post) return res.redirect('/');

        post.likes = await Like.find({ postId: post._id });

        res.render('singlePost', { post, currentUser: req.session.userId.toString() });
    } catch (error) {
        console.error(error);
        res.redirect('/');
    }
});

// Like/Unlike post
app.post('/posts/:postId/like', isAuthenticated, async (req, res) => {
    const { postId } = req.params;
    const userId = req.session.userId;
    try {
        const existingLike = await Like.findOne({ postId, userId });
        if (existingLike) await Like.deleteOne({ _id: existingLike._id });
        else await new Like({ postId, userId }).save();
        res.redirect('back');
    } catch (error) {
        console.error(error);
        res.redirect('back');
    }
});

// Add comment
app.post('/posts/:postId/comments', isAuthenticated, async (req, res) => {
    try {
        const { postId } = req.params;
        const comment = new Comment({
            text: req.body.text,
            postId,
            userId: req.session.userId,
            createdAt: new Date()
        });
        await comment.save();
        await Post.findByIdAndUpdate(postId, { $push: { comments: comment._id } });
        res.redirect('back');
    } catch (error) {
        console.error(error);
        res.redirect('back');
    }
});

// Profile page
app.get('/profile', isAuthenticated, async (req, res) => {
    try {
        const user = await User.findById(req.session.userId)
            .populate('followers following')
            .populate('posts');

        const users = await User.find({ _id: { $ne: req.session.userId } });

        const followedUsers = await getFollowedUserIds(req.session.userId);

        res.render('profile', { 
            user,
            users,
            isOwnProfile: true,
            followedUsers
        });
    } catch (error) {
        console.error(error);
        res.redirect('/');
    }
});

// Edit profile
app.post('/profile/edit', isAuthenticated, upload.single('profilePicture'), async (req, res) => {
    try {
        const updateData = { bio: req.body.bio };
        if (req.file) updateData.profilePicture = '/uploads/' + req.file.filename;
        await User.findByIdAndUpdate(req.session.userId, updateData);
        res.redirect('/profile');
    } catch (error) {
        console.error(error);
        res.redirect('/profile');
    }
});

// Portfolio page
app.get('/portfolio', isAuthenticated, async (req, res) => {
    try {
        const portfolios = await Portfolio.find({ userId: req.session.userId });
        const user = await User.findById(req.session.userId);
        const users = await User.find({ _id: { $ne: req.session.userId } });
        const followedUsers = await getFollowedUserIds(req.session.userId);

        res.render('portfolio', { portfolios, user, users, profile: false, followedUsers });
    } catch (error) {
        console.error(error);
        res.redirect('/');
    }
});

app.post('/portfolio', isAuthenticated, upload.single('media'), async (req, res) => {
    try {
        const media = req.file ? '/uploads/' + req.file.filename : undefined;
        const portfolio = new Portfolio({
            userId: req.session.userId,
            title: req.body.title,
            description: req.body.description,
            link: req.body.link,
            media
        });
        await portfolio.save();
        res.redirect('/portfolio');
    } catch (error) {
        console.error(error);
        res.redirect('/portfolio');
    }
});

// View another user's portfolio
app.get('/portfolio/:userId', isAuthenticated, async (req, res) => {
    try {
        const userId = req.params.userId;
        const user = await User.findById(userId);
        const portfolios = await Portfolio.find({ userId });
        const users = await User.find({ _id: { $ne: userId } });
        const followedUsers = await getFollowedUserIds(req.session.userId);

        res.render('portfolio', {
            portfolios,
            user,
            users,
            profile: true,
            followedUsers
        });
    } catch (error) {
        console.error(error);
        res.redirect('/');
    }
});

// Follow/Unfollow
app.post('/follow/:userId', isAuthenticated, async (req, res) => {
    try {
        const followerId = req.session.userId;
        const followingId = req.params.userId;
        const existing = await Follow.findOne({ follower: followerId, following: followingId });
        if (!existing) {
            await Follow.create({ follower: followerId, following: followingId });
        }
        res.redirect('back');
    } catch (error) {
        console.error(error);
        res.redirect('back');
    }
});

app.post('/unfollow/:userId', isAuthenticated, async (req, res) => {
    try {
        const followerId = req.session.userId;
        const followingId = req.params.userId;
        await Follow.deleteOne({ follower: followerId, following: followingId });
        res.redirect('back');
    } catch (error) {
        console.error(error);
        res.redirect('back');
    }
});

// Start server
app.listen(port, () => {
    console.log(`Server running at http://localhost:${port}`);
});
