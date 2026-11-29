package me.hanhyur.notify.api.notification.application;

import me.hanhyur.notify.api.notification.domain.NotificationStatus;
import me.hanhyur.notify.api.notification.domain.OperatorActionKind;

import java.util.Arrays;
import java.util.List;
import java.util.Objects;
import java.util.UUID;

public record RegistrationOwner(Kind kind, String id) {

    public enum Kind { INTEGRATION, OPERATOR }

    public RegistrationOwner {
        Objects.requireNonNull(kind);
        Objects.requireNonNull(id);
    }

    public static RegistrationOwner integration(String clientId) {
        return new RegistrationOwner(Kind.INTEGRATION, clientId);
    }

    public static RegistrationOwner operator(UUID operatorId) {
        return new RegistrationOwner(Kind.OPERATOR, operatorId.toString());
    }

    public List<String> allowedActions(NotificationStatus status) {
        if (kind == Kind.INTEGRATION) {
            return List.of();
        }
        return operatorActions(status);
    }

    public static List<String> operatorActions(NotificationStatus status) {
        return Arrays.stream(OperatorActionKind.values())
                .filter(action -> action.supports(status))
                .map(OperatorActionKind::name)
                .toList();
    }
}
