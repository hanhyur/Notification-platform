package me.hanhyur.notify.api.notification.infrastructure.persistence;

import me.hanhyur.notify.api.notification.application.delivery.DeliveryResultRecorded;
import me.hanhyur.notify.api.notification.application.delivery.NotificationDeliveryResultRepository;
import me.hanhyur.notify.api.notification.application.outbox.NotificationOutboxRepository;
import me.hanhyur.notify.api.notification.domain.AttemptStatus;
import me.hanhyur.notify.api.notification.domain.DeliveryDecision;
import me.hanhyur.notify.api.notification.domain.NotificationOutboxEvent;
import me.hanhyur.notify.api.notification.domain.NotificationTransition;
import me.hanhyur.notify.api.notification.domain.ProviderResult;

import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;

@Repository
public class JpaNotificationDeliveryResultRepository implements NotificationDeliveryResultRepository {

    private final EntityManager entityManager;
    private final DeliveryAttemptQueries attempts;
    private final NotificationOutboxRepository outbox;
    private final ApplicationEventPublisher events;

    public JpaNotificationDeliveryResultRepository(
            EntityManager entityManager, DeliveryAttemptQueries attempts,
            NotificationOutboxRepository outbox, ApplicationEventPublisher events
    ) {
        this.entityManager = entityManager;
        this.attempts = attempts;
        this.outbox = outbox;
        this.events = events;
    }

    @Override
    @Transactional
    public void finish(NotificationOutboxEvent event, ProviderResult result, Instant now) {
        var notification = entityManager.find(NotificationJpaEntity.class, event.notificationId(),
                LockModeType.PESSIMISTIC_WRITE);
        if (notification == null) {
            return;
        }

        var current = notification.toDomain();
        if (!current.isSending(event) || !matchesStoredEvent(event)) {
            return;
        }

        var attempt = attempts.findByNotificationIdAndDispatchIdAndStatus(
                event.notificationId(), event.dispatchId(), AttemptStatus.STARTED);
        if (attempt.isEmpty()) {
            return;
        }

        var decision = DeliveryDecision.decide(result.outcome(), current.retryCount());

        var startedAttempt = attempt.get();
        var change = NotificationTransition.finish(current, decision, startedAttempt.startedAt(), now);
        startedAttempt.finish(decision, result.reference(), change.updatedAt());

        notification.apply(change);

        change.nextDispatch().ifPresent(outbox::insert);

        events.publishEvent(new DeliveryResultRecorded(
                event.notificationId(), event.dispatchId(), event.eventId(), decision.status()));
    }

    private boolean matchesStoredEvent(NotificationOutboxEvent event) {
        var entry = entityManager.find(NotificationOutboxJpaEntity.class, event.eventId());
        if (entry == null) {
            return false;
        }

        var stored = entry.toDomain();

        return stored.notificationId().equals(event.notificationId()) && stored.dispatchId().equals(event.dispatchId())
                && stored.generation() == event.generation();
    }
}
