package me.hanhyur.notify.api.common.exception;

public class IntegrationRegistrationConflictException extends BusinessException {

    public IntegrationRegistrationConflictException() {
        super(ErrorCode.STATE_OR_VERSION_CONFLICT, "같은 키가 다른 알림 등록 내용에 사용되었습니다.");
    }
}
