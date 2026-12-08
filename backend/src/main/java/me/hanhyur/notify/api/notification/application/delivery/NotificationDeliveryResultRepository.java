package me.hanhyur.notify.api.notification.application.delivery;

import me.hanhyur.notify.api.notification.domain.NotificationOutboxEvent;
import me.hanhyur.notify.api.notification.domain.ProviderResult;

import java.time.Instant;

public interface NotificationDeliveryResultRepository {

    void finish(NotificationOutboxEvent event, ProviderResult result, Instant now);
}
