package me.hanhyur.notify.api.notification.domain;

public enum OperatorResolution {
    ACCEPTED(NotificationStatus.ACCEPTED),
    NOT_SENT(NotificationStatus.FAILED);

    private final NotificationStatus resultingStatus;

    OperatorResolution(NotificationStatus resultingStatus) {
        this.resultingStatus = resultingStatus;
    }

    public NotificationStatus resultingStatus() {
        return resultingStatus;
    }
}
