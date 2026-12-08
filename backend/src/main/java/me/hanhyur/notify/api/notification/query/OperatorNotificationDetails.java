package me.hanhyur.notify.api.notification.query;

import java.util.Optional;
import java.util.UUID;

public interface OperatorNotificationDetails {

    Optional<NotificationDetail> detail(UUID notificationId, UUID operatorId);
}
