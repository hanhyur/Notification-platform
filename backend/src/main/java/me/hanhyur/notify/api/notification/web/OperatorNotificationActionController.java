package me.hanhyur.notify.api.notification.web;

import me.hanhyur.notify.api.auth.OperatorSession;
import me.hanhyur.notify.api.common.exception.BusinessException;
import me.hanhyur.notify.api.common.exception.ErrorCode;
import me.hanhyur.notify.api.common.exception.web.PersistenceFailureDetail;
import me.hanhyur.notify.api.common.web.IdempotencyKey;
import me.hanhyur.notify.api.common.web.UuidInput;
import me.hanhyur.notify.api.notification.application.operation.OperatorActionCommand;
import me.hanhyur.notify.api.notification.application.operation.OperatorActionService;
import me.hanhyur.notify.api.notification.application.query.NotificationDetail;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@PersistenceFailureDetail("운영 조치 접수 결과를 확인할 수 없습니다. 같은 키로 다시 요청하세요.")
@RequestMapping("/api/v1/notifications/{notificationId}")
class OperatorNotificationActionController {

    private final OperatorActionService actions;
    private final OperatorAuditInput audit;

    OperatorNotificationActionController(OperatorActionService actions, OperatorAuditInput audit) {
        this.actions = actions;
        this.audit = audit;
    }

    @PostMapping(path = "/retries", consumes = MediaType.APPLICATION_JSON_VALUE)
    ResponseEntity<NotificationDetail> retry(@PathVariable String notificationId,
            @AuthenticationPrincipal OperatorSession operator, @Valid @RequestBody OperatorActionRequests.Retry body,
            HttpServletRequest request) {
        audit.validate("reason", body.reason(), request);

        return execute(HttpStatus.ACCEPTED, notificationId, operator, request, body.command());
    }

    @PostMapping(path = "/resolutions", consumes = MediaType.APPLICATION_JSON_VALUE)
    ResponseEntity<NotificationDetail> resolve(@PathVariable String notificationId,
            @AuthenticationPrincipal OperatorSession operator, @Valid @RequestBody OperatorActionRequests.Resolve body,
            HttpServletRequest request) {
        audit.validate("evidence", body.evidence(), request);

        return execute(HttpStatus.OK, notificationId, operator, request, body.command());
    }

    private ResponseEntity<NotificationDetail> execute(HttpStatus status, String notificationId,
            OperatorSession operator, HttpServletRequest request, OperatorActionCommand command) {
        var id = UuidInput.parse(notificationId).orElseThrow(() ->
                new BusinessException(ErrorCode.INVALID_REQUEST, "알림 번호는 UUID 형식이어야 합니다."));
        var result = actions.execute(operator.operatorId(), id, IdempotencyKey.from(request), command);

        return ResponseEntity.status(status).header("Idempotent-Replayed", Boolean.toString(result.replayed()))
                .body(result.detail());
    }
}
