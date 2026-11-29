package me.hanhyur.notify.api.notification.outbox;

import me.hanhyur.notify.api.notification.domain.NotificationOutboxEvent;

public interface NotificationOutboxRepository {

    void insert(NotificationOutboxEvent event);

}
