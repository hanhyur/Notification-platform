package me.hanhyur.notify.api.notification.application.registration;

import me.hanhyur.notify.api.notification.application.query.NotificationDetail;

public record RegistrationResult(NotificationDetail detail, boolean replayed) {
}
