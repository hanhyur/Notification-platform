package me.hanhyur.notify.api.notification.application.registration;

import java.util.UUID;

public record NotificationRegistered(UUID notificationId, UUID dispatchId, UUID eventId) {
}
