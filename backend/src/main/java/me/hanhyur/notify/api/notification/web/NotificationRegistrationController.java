package me.hanhyur.notify.api.notification.web;

import me.hanhyur.notify.api.auth.IntegrationClientAccess;
import me.hanhyur.notify.api.auth.OperatorSession;
import me.hanhyur.notify.api.common.exception.web.PersistenceFailureDetail;
import me.hanhyur.notify.api.common.web.IdempotencyKey;
import me.hanhyur.notify.api.notification.application.query.NotificationDetail;
import me.hanhyur.notify.api.notification.application.registration.IdempotentRegistrationService;
import me.hanhyur.notify.api.notification.application.registration.RegisterNotificationCommand;
import me.hanhyur.notify.api.notification.application.registration.RegistrationResult;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestAttribute;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

import java.net.URI;

@RestController
@PersistenceFailureDetail("DB에 요청을 안전하게 기록할 수 없어 접수 여부를 확인할 수 없습니다. 같은 키로 다시 요청하세요.")
class NotificationRegistrationController {

    static final String INTEGRATION_PATH = "/integration/v1/notifications";

    private final IdempotentRegistrationService registration;

    NotificationRegistrationController(IdempotentRegistrationService registration) {
        this.registration = registration;
    }

    @PostMapping(INTEGRATION_PATH)
    ResponseEntity<NotificationDetail> createIntegrationNotification(
            @RequestAttribute(IntegrationClientAccess.CLIENT_ID) String clientId,
            @Valid @RequestBody NotificationCreateRequest body,
            HttpServletRequest request
    ) {
        return accepted(registration.register(clientId, IdempotencyKey.from(request), command(body)));
    }

    @PostMapping(path = "/api/v1/notifications", consumes = MediaType.APPLICATION_JSON_VALUE)
    ResponseEntity<NotificationDetail> createOperatorNotification(
            @AuthenticationPrincipal OperatorSession operator,
            @Valid @RequestBody NotificationCreateRequest body,
            HttpServletRequest request
    ) {
        return accepted(registration.registerAsOperator(operator.operatorId(), IdempotencyKey.from(request), command(body)));
    }

    private RegisterNotificationCommand command(NotificationCreateRequest body) {
        return new RegisterNotificationCommand(
                body.customerId(), body.channel(), body.recipient(), body.title(), body.content(), body.scheduledAt());
    }

    private ResponseEntity<NotificationDetail> accepted(RegistrationResult result) {
        return ResponseEntity.accepted()
                .location(URI.create("/api/v1/notifications/" + result.detail().notificationId()))
                .header("Idempotent-Replayed", Boolean.toString(result.replayed()))
                .body(result.detail());
    }
}
