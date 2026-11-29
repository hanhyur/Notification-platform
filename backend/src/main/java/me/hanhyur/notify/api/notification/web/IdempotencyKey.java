package me.hanhyur.notify.api.notification.web;

import jakarta.servlet.http.HttpServletRequest;
import me.hanhyur.notify.api.common.exception.BusinessException;
import me.hanhyur.notify.api.common.exception.ErrorCode;
import me.hanhyur.notify.api.common.web.UuidInput;

import java.util.UUID;

final class IdempotencyKey {

    private IdempotencyKey() {}

    static UUID from(HttpServletRequest request) {
        String value = IntegrationClientAccess.singleHeader(request, "Idempotency-Key");
        return UuidInput.parse(value).orElseThrow(() ->
                new BusinessException(ErrorCode.INVALID_REQUEST, "올바른 Idempotency-Key가 필요합니다."));
    }
}
