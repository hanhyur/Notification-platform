package me.hanhyur.notify.api.notification.infrastructure.persistence;

import me.hanhyur.notify.api.notification.domain.AttemptStatus;

import org.springframework.data.domain.Limit;
import org.springframework.data.repository.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

interface DeliveryAttemptQueries extends Repository<NotificationDeliveryAttemptJpaEntity, UUID> {

    Optional<AttemptNumber> findFirstByNotificationIdOrderByAttemptNoDesc(UUID notificationId);

    Optional<NotificationDeliveryAttemptJpaEntity> findByNotificationIdAndDispatchIdAndStatus(
            UUID notificationId, UUID dispatchId, AttemptStatus status);

    List<NotificationDeliveryAttemptJpaEntity> findByNotificationIdOrderByAttemptNoDesc(UUID notificationId, Limit limit);

    List<NotificationDeliveryAttemptJpaEntity> findByNotificationIdAndAttemptNoLessThanOrderByAttemptNoDesc(
            UUID notificationId, int beforeAttemptNo, Limit limit);

    record AttemptNumber(int attemptNo) {}
}
