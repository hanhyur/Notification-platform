package me.hanhyur.notify.api.common.exception;

public final class NotificationQueryException extends BusinessException {

    private NotificationQueryException(ErrorCode code, String field, String message) {
        super(code, message, field);
    }

    public static NotificationQueryException malformed() {
        return new NotificationQueryException(ErrorCode.INVALID_REQUEST, null, "조회 요청 또는 커서 형식이 올바르지 않습니다.");
    }

    public static NotificationQueryException invalid(String field, String message) {
        return new NotificationQueryException(ErrorCode.VALIDATION_FAILED, field, message);
    }

    public static NotificationQueryException notFound() {
        return new NotificationQueryException(ErrorCode.NOT_FOUND, null, "알림을 찾을 수 없습니다.");
    }
}
