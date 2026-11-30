package me.hanhyur.notify.api.notification.application.delivery;

import me.hanhyur.notify.api.notification.domain.NotificationOutboxEvent;

import java.time.Instant;

public interface NotificationDispatchClaimRepository {

    boolean tryClaim(NotificationOutboxEvent event, Instant now);
}
