package me.hanhyur.notify.api.notification.application.outbox;

import me.hanhyur.notify.api.notification.domain.NotificationOutboxEvent;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public interface NotificationOutboxPublicationRepository {

    List<NotificationOutboxEvent> findPending(Instant now, int limit);

    boolean markPublished(UUID eventId, Instant publishedAt);
}
