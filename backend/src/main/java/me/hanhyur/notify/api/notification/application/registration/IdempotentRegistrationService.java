package me.hanhyur.notify.api.notification.application.registration;

import me.hanhyur.notify.api.common.exception.IntegrationRegistrationConflictException;
import me.hanhyur.notify.api.notification.application.query.NotificationDetail;
import me.hanhyur.notify.api.notification.application.query.NotificationDetails;
import me.hanhyur.notify.api.notification.domain.RegistrationOwner;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

@Service
public class IdempotentRegistrationService {

    private final RegistrationReceipts requests;
    private final NotificationRegistrationService registration;
    private final NotificationDetails details;

    public IdempotentRegistrationService(
            RegistrationReceipts requests,
            NotificationRegistrationService registration,
            NotificationDetails details
    ) {
        this.requests = requests;
        this.registration = registration;
        this.details = details;
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public RegistrationResult register(String clientId, UUID key, RegisterNotificationCommand command) {
        return register(RegistrationOwner.integration(clientId), key, command);
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public RegistrationResult registerAsOperator(UUID operatorId, UUID key, RegisterNotificationCommand command) {
        return register(RegistrationOwner.operator(operatorId), key, command);
    }

    private RegistrationResult register(RegistrationOwner owner, UUID key, RegisterNotificationCommand command) {
        String requestHash = command.fingerprint();
        var previous = requests.reserveOrGetExisting(owner, key, requestHash);
        if (previous.isPresent()) {
            return replay(previous.get(), requestHash, owner);
        }

        UUID notificationId = registration.register(command).notificationId();
        requests.complete(owner, key, notificationId);

        NotificationDetail detail = details.find(notificationId, owner);

        return new RegistrationResult(
                detail,
                false
        );
    }

    private RegistrationResult replay(RegistrationReceipts.Receipt previous, String requestHash,
            RegistrationOwner owner) {
        if (!previous.requestHash().equals(requestHash)) {
            throw new IntegrationRegistrationConflictException();
        }

        NotificationDetail detail = details.find(previous.notificationId(), owner);

        return new RegistrationResult(
                detail,
                true
        );
    }
}
