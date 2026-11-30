package me.hanhyur.notify.api.notification.application.outbox;

import me.hanhyur.notify.api.notification.domain.NotificationOutboxEvent;

public interface NotificationOutboxRepository {

    void insert(NotificationOutboxEvent event);

}
