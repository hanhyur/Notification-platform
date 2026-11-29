package me.hanhyur.notify.api.common.exception;

public final class OperatorActionException extends BusinessException {

    private OperatorActionException(ErrorCode code, String field, String message) {
        super(code, message, field);
    }

    public static OperatorActionException notFound() {
        return new OperatorActionException(ErrorCode.NOT_FOUND, null, "알림을 찾을 수 없습니다.");
    }

    public static OperatorActionException conflict() {
        return new OperatorActionException(ErrorCode.STATE_OR_VERSION_CONFLICT, null,
                "알림 상태나 버전이 바뀌었거나 같은 요청 키에 다른 명령이 기록되어 있습니다.");
    }

    public static OperatorActionException invalid(String field, String message) {
        return new OperatorActionException(ErrorCode.VALIDATION_FAILED, field, message);
    }
}
