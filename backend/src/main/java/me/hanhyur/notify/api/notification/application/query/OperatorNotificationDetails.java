package me.hanhyur.notify.api.notification.application.query;

import java.util.Optional;
import java.util.UUID;

public interface OperatorNotificationDetails {

    Optional<NotificationDetail> detail(UUID notificationId, UUID operatorId);
}
