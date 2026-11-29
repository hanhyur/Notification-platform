package me.hanhyur.notify.api.notification.outbox;

import me.hanhyur.notify.api.notification.domain.NotificationOutboxEvent;

@FunctionalInterface
public interface NotificationOutboxPublisher {

    void publish(NotificationOutboxEvent event);
}
