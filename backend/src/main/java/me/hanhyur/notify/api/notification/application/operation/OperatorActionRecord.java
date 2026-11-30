package me.hanhyur.notify.api.notification.application.operation;

import me.hanhyur.notify.api.notification.domain.Notification;
import me.hanhyur.notify.api.notification.domain.NotificationStatus;
import me.hanhyur.notify.api.notification.domain.NotificationTransition;
import me.hanhyur.notify.api.notification.domain.OperatorActionKind;
import me.hanhyur.notify.api.notification.domain.OperatorResolution;

import java.time.Instant;
import java.util.UUID;

public record OperatorActionRecord(
        UUID id, UUID operatorId, OperatorActionKind kind, String reason, String evidence,
        OperatorResolution resolution, NotificationStatus previousStatus, NotificationStatus resultingStatus,
        int generation, Instant createdAt
) {
    static OperatorActionRecord forRetry(UUID operator, Notification before, NotificationTransition after, String reason) {
        return new OperatorActionRecord(UUID.randomUUID(), operator, OperatorActionKind.RETRY, reason, null, null,
                before.status(), after.status(), after.generation(), after.updatedAt());
    }

    static OperatorActionRecord forResolution(UUID operator, Notification before, NotificationTransition after,
                                             OperatorResolution resolution, String evidence) {
        return new OperatorActionRecord(UUID.randomUUID(), operator, OperatorActionKind.RESOLVE_UNKNOWN,
                null, evidence, resolution, before.status(), after.status(), after.generation(), after.updatedAt());
    }

    @Override
    public String toString() {
        return "OperatorActionRecord[id=" + id + ", kind=" + kind + "]";
    }
}
