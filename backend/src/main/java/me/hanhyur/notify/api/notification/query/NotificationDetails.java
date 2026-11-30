package me.hanhyur.notify.api.notification.query;

import me.hanhyur.notify.api.notification.domain.RegistrationOwner;

import java.util.UUID;

public interface NotificationDetails {

    NotificationDetail find(UUID notificationId, RegistrationOwner owner);
}
