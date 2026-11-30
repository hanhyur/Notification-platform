package me.hanhyur.notify.api.notification.application.operation;

import me.hanhyur.notify.api.notification.domain.Notification;
import me.hanhyur.notify.api.notification.domain.NotificationTransition;

import java.util.Optional;
import java.util.UUID;

public interface OperatorActionStore {

    record Receipt(String requestHash, UUID notificationId) {}

    Optional<Receipt> reserveOrGetExisting(UUID operatorId, String commandType, UUID key, UUID notificationId,
                                          String requestHash);

    Optional<Notification> lock(UUID notificationId);

    void apply(UUID notificationId, NotificationTransition transition, OperatorActionRecord audit);
}
