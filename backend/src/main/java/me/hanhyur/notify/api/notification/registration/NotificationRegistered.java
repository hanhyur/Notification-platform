package me.hanhyur.notify.api.notification.registration;

import java.util.UUID;

public record NotificationRegistered(UUID notificationId, UUID dispatchId, UUID eventId) {
}
