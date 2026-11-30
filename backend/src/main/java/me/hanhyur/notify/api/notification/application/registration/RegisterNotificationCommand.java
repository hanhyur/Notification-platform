package me.hanhyur.notify.api.notification.application.registration;

import me.hanhyur.notify.api.notification.application.RequestFingerprint;
import me.hanhyur.notify.api.notification.domain.Channel;

import java.time.Instant;

public record RegisterNotificationCommand(
        String customerId,
        Channel channel,
        String recipient,
        String title,
        String content,
        Instant scheduledAt
) {
    String fingerprint() {
        return RequestFingerprint.hash(customerId, channel.name(), recipient, title, content,
                scheduledAt == null ? "" : scheduledAt.toString());
    }

    @Override
    public String toString() {
        return "RegisterNotificationCommand[channel=" + channel
                + ", scheduledAt=" + scheduledAt + "]";
    }
}
