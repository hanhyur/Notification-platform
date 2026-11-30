package me.hanhyur.notify.api.notification.infrastructure.kafka;

import me.hanhyur.notify.api.notification.domain.NotificationOutboxEvent;

import java.time.Instant;
import java.util.UUID;

record DispatchRequestedV1(UUID eventId, UUID notificationId, UUID dispatchId, int generation,
                           Instant occurredAt, Instant availableAt) {

    static DispatchRequestedV1 from(NotificationOutboxEvent event) {
        return new DispatchRequestedV1(event.eventId(), event.notificationId(), event.dispatchId(),
                event.generation(), event.occurredAt(), event.availableAt());
    }

    NotificationOutboxEvent toEvent() {
        return new NotificationOutboxEvent(eventId, notificationId, dispatchId, generation, occurredAt, availableAt);
    }
}
