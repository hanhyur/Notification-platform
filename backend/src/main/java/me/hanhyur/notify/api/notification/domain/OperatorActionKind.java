package me.hanhyur.notify.api.notification.domain;

public enum OperatorActionKind {
    RETRY(NotificationStatus.FAILED),
    RESOLVE_UNKNOWN(NotificationStatus.UNKNOWN);

    private final NotificationStatus requiredStatus;

    OperatorActionKind(NotificationStatus requiredStatus) {
        this.requiredStatus = requiredStatus;
    }

    public boolean supports(NotificationStatus status) {
        return requiredStatus == status;
    }
}
