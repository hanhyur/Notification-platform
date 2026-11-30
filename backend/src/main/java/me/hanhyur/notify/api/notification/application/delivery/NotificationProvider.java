package me.hanhyur.notify.api.notification.application.delivery;

import me.hanhyur.notify.api.notification.domain.Notification;
import me.hanhyur.notify.api.notification.domain.ProviderResult;

public interface NotificationProvider {

    ProviderResult send(Notification notification);
}
