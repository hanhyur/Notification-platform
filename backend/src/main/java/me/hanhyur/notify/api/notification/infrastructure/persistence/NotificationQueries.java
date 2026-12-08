package me.hanhyur.notify.api.notification.infrastructure.persistence;

import org.springframework.data.repository.Repository;

import java.util.UUID;

interface NotificationQueries extends Repository<NotificationJpaEntity, UUID> {

    boolean existsByNotificationId(UUID notificationId);
}
