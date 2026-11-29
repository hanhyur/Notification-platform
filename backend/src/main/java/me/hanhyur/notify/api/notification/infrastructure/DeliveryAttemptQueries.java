package me.hanhyur.notify.api.notification.infrastructure;

import me.hanhyur.notify.api.notification.domain.AttemptStatus;
import org.springframework.data.repository.Repository;

import java.util.Optional;
import java.util.UUID;

interface DeliveryAttemptQueries extends Repository<NotificationDeliveryAttemptJpaEntity, UUID> {

    Optional<AttemptNumber> findFirstByNotificationIdOrderByAttemptNoDesc(UUID notificationId);

    Optional<NotificationDeliveryAttemptJpaEntity> findByNotificationIdAndDispatchIdAndStatus(
            UUID notificationId, UUID dispatchId, AttemptStatus status);

    record AttemptNumber(int attemptNo) {}
}
