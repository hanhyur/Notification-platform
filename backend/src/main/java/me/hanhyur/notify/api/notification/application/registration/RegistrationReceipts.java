package me.hanhyur.notify.api.notification.application.registration;

import me.hanhyur.notify.api.notification.domain.RegistrationOwner;

import java.util.Optional;
import java.util.UUID;

public interface RegistrationReceipts {

    Optional<Receipt> reserveOrGetExisting(RegistrationOwner owner, UUID key, String requestHash);

    void complete(RegistrationOwner owner, UUID key, UUID notificationId);

    record Receipt(String requestHash, UUID notificationId) {
    }
}
