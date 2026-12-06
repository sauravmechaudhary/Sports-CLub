const express = require("express");
const { rateLimit } = require("express-rate-limit");

const requireUser = require("../middleware/requireUser");

const {
    listNotifications,
    unreadCount,
    markRead,
    markUnread,
    markAllRead
} = require("../controllers/notificationsController");

const router = express.Router();

// Notification responses must never be publicly cached.
router.use((req, res, next) => {
    res.setHeader("Cache-Control", "private, no-store");
    next();
});

// All notification endpoints require an active,
// authenticated account.
router.use(requireUser);

function rateLimitHandler(req, res) {
    res.setHeader("Cache-Control", "private, no-store");

    return res.status(429).json({
        error: "rateLimited"
    });
}

// Shared limit for notification retrieval.
const notificationReadLimiter = rateLimit({
    windowMs: 60 * 1000,
    limit: 180,
    keyGenerator: (req) => req.user.id,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    handler: rateLimitHandler
});

// Shared limit for read-status mutations.
const notificationMutationLimiter = rateLimit({
    windowMs: 60 * 1000,
    limit: 60,
    keyGenerator: (req) => req.user.id,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    handler: rateLimitHandler
});

// Retrieve paginated personal notifications.
router.get(
    "/",
    notificationReadLimiter,
    listNotifications
);

// Retrieve the personal unread notification count.
router.get(
    "/unread-count",
    notificationReadLimiter,
    unreadCount
);

// Mark all personal notifications as read.
router.patch(
    "/read-all",
    notificationMutationLimiter,
    markAllRead
);

// Mark an individual personal notification as read.
router.patch(
    "/:id/read",
    notificationMutationLimiter,
    markRead
);

// Mark an individual personal notification as unread.
router.patch(
    "/:id/unread",
    notificationMutationLimiter,
    markUnread
);

module.exports = router;
