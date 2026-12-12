-- NotificationSeen.notificationId stores synthetic prefixed IDs
-- (announcement_<id>, test_<id>, quiz_<id>, assignment_<id>,
-- tutor_app_<id>, direct_<id>) matching /api/notifications output.
-- The previous FK to "Notification"(id) rejected every synthetic ID,
-- so mark-as-read always failed and unread counts reappeared on re-login.
ALTER TABLE "NotificationSeen" DROP CONSTRAINT IF EXISTS "NotificationSeen_notificationId_fkey";
