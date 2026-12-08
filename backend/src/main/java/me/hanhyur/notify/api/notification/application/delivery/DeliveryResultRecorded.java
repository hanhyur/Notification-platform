package me.hanhyur.notify.api.notification.application.delivery;

import me.hanhyur.notify.api.notification.domain.NotificationStatus;

import java.util.UUID;

public record DeliveryResultRecorded(UUID notificationId, UUID dispatchId, UUID eventId, NotificationStatus status) {
}
