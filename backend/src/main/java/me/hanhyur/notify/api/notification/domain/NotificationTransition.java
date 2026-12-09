package me.hanhyur.notify.api.notification.domain;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

public record NotificationTransition(
        NotificationStatus status, UUID dispatchId, int generation, int retryCount, long version,
        Instant updatedAt, DeliveryDecision.Failure failure, Optional<NotificationOutboxEvent> nextDispatch
) {
    public static NotificationTransition retryManually(Notification current, Instant requestedAt) {
        Instant at = noEarlierThan(requestedAt, current.updatedAt());

        return schedule(current, NotificationStatus.QUEUED, current.generation() + 1, 0, at, at, null);
    }

    public static NotificationTransition resolveUnknown(Notification current, OperatorResolution resolution, Instant requestedAt) {
        return withoutDispatch(current, resolution.resultingStatus(), noEarlierThan(requestedAt, current.updatedAt()), null);
    }

    public static NotificationTransition finish(Notification current, DeliveryDecision decision,
                                                Instant startedAt, Instant receivedAt) {
        Instant at = noEarlierThan(receivedAt, startedAt);

        if (decision.retryDelay() == null) {
            return withoutDispatch(current, decision.status(), at, decision.failure());
        }

        return schedule(current, decision.status(), current.generation(), current.retryCount() + 1,
                at, at.plus(decision.retryDelay()), decision.failure());
    }

    private static NotificationTransition schedule(Notification current, NotificationStatus status, int generation,
                                                   int retryCount, Instant at, Instant due, DeliveryDecision.Failure failure) {
        var event = new NotificationOutboxEvent(UUID.randomUUID(), current.notificationId(), UUID.randomUUID(),
                generation, at, due);

        return new NotificationTransition(status, event.dispatchId(), generation, retryCount, current.version() + 1,
                at, failure, Optional.of(event));
    }

    private static NotificationTransition withoutDispatch(Notification current, NotificationStatus status,
                                                          Instant at, DeliveryDecision.Failure failure) {
        return new NotificationTransition(status, current.currentDispatchId(), current.generation(),
                current.retryCount(), current.version() + 1, at, failure, Optional.empty());
    }

    private static Instant noEarlierThan(Instant time, Instant lowerBound) {
        return time.isBefore(lowerBound) ? lowerBound : time;
    }

    public Instant acceptedAt() {
        return status == NotificationStatus.ACCEPTED ? updatedAt : null;
    }

    public Instant completedAt() {
        return status == NotificationStatus.ACCEPTED || status == NotificationStatus.FAILED ? updatedAt : null;
    }

    public String errorCode() {
        return failure == null ? null : failure.name();
    }

    public String errorSummary() {
        return failure == null ? null : failure.summary();
    }
}
