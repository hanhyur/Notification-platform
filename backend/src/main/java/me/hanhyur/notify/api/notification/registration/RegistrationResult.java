package me.hanhyur.notify.api.notification.registration;

import me.hanhyur.notify.api.notification.query.NotificationDetail;

public record RegistrationResult(NotificationDetail detail, boolean replayed) {
}
