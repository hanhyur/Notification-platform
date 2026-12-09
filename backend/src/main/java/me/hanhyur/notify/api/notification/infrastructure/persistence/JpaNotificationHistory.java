package me.hanhyur.notify.api.notification.infrastructure.persistence;

import me.hanhyur.notify.api.notification.application.query.NotificationDetail;
import me.hanhyur.notify.api.notification.application.query.NotificationDetails;
import me.hanhyur.notify.api.notification.application.query.OperatorNotificationHistory;
import me.hanhyur.notify.api.notification.domain.NotificationStatus;
import me.hanhyur.notify.api.notification.domain.RegistrationOwner;

import jakarta.persistence.EntityManager;
import org.springframework.data.domain.Limit;
import org.springframework.data.domain.ScrollPosition;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

@Repository
class JpaNotificationHistory implements NotificationDetails, OperatorNotificationHistory {

    private final EntityManager entityManager;
    private final OutboxEventQueries outbox;
    private final NotificationQueries notifications;
    private final DeliveryAttemptQueries attempts;
    private final OperatorActionQueries actions;

    JpaNotificationHistory(EntityManager entityManager, OutboxEventQueries outbox, NotificationQueries notifications,
                           DeliveryAttemptQueries attempts, OperatorActionQueries actions) {
        this.entityManager = entityManager;
        this.outbox = outbox;
        this.notifications = notifications;
        this.attempts = attempts;
        this.actions = actions;
    }

    @Override
    public NotificationDetail find(UUID notificationId, RegistrationOwner owner) {
        var entity = entityManager.getReference(NotificationJpaEntity.class, notificationId);
        entityManager.refresh(entity);

        return toDetail(entity, owner);
    }

    @Override
    public Optional<NotificationDetail> detail(UUID notificationId, UUID operatorId) {
        return Optional.ofNullable(entityManager.find(NotificationJpaEntity.class, notificationId))
                .map(entity -> toDetail(entity, RegistrationOwner.operator(operatorId)));
    }

    private NotificationDetail toDetail(NotificationJpaEntity entity, RegistrationOwner owner) {
        var notification = entity.toDomain();
        Instant nextAttemptAt = null;

        if (notification.status() == NotificationStatus.RETRY_WAIT) {
            nextAttemptAt = outbox.findByDispatchId(notification.currentDispatchId())
                    .orElseThrow().toDomain().availableAt();
        }

        return NotificationDetail.from(notification, nextAttemptAt, entity.acceptedAt(),
                entity.completedAt(), entity.lastErrorCode(), entity.errorSummary(), owner.allowedActions(notification.status()));
    }

    @Override
    public boolean notificationExists(UUID notificationId) {
        return notifications.existsByNotificationId(notificationId);
    }

    @Override
    public List<Attempt> attempts(UUID notificationId, Integer beforeAttemptNo, int limit) {
        Limit pageSize = Limit.of(limit);
        var rows = beforeAttemptNo == null
                ? attempts.findByNotificationIdOrderByAttemptNoDesc(notificationId, pageSize)
                : attempts.findByNotificationIdAndAttemptNoLessThanOrderByAttemptNoDesc(notificationId, beforeAttemptNo, pageSize);

        return rows.stream().map(NotificationDeliveryAttemptJpaEntity::toAttempt).toList();
    }

    @Override
    public List<Action> actions(UUID notificationId, Instant beforeCreatedAt, UUID beforeId, int limit) {
        var after = beforeCreatedAt == null ? ScrollPosition.keyset()
                : ScrollPosition.forward(Map.of("createdAt", beforeCreatedAt, "id", beforeId));

        return actions.findByNotificationIdOrderByCreatedAtDescIdDesc(notificationId, after, Limit.of(limit))
                .map(NotificationOperatorActionJpaEntity::toAction).getContent();
    }
}
