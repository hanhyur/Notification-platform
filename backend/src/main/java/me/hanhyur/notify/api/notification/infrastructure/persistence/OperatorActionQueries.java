package me.hanhyur.notify.api.notification.infrastructure.persistence;

import org.springframework.data.domain.KeysetScrollPosition;
import org.springframework.data.domain.Limit;
import org.springframework.data.domain.Window;
import org.springframework.data.repository.Repository;

import java.util.UUID;

interface OperatorActionQueries extends Repository<NotificationOperatorActionJpaEntity, UUID> {

    Window<NotificationOperatorActionJpaEntity> findByNotificationIdOrderByCreatedAtDescIdDesc(
            UUID notificationId, KeysetScrollPosition after, Limit limit);
}
