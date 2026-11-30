package me.hanhyur.notify.api.notification.application.query;

import java.time.Instant;
import java.util.UUID;

public interface QueryCursors {

    record Scope(String resource, Object filters) {}

    record Position(Instant time, Integer attemptNo, UUID id, Instant reference) {

        static Position forNotification(Instant createdAt, UUID notificationId, Instant reference) {
            return new Position(createdAt, null, notificationId, reference);
        }

        static Position forAttempt(int attemptNo, UUID attemptId) {
            return new Position(null, attemptNo, attemptId, null);
        }

        static Position forAction(Instant createdAt, UUID actionId) {
            return new Position(createdAt, null, actionId, null);
        }
    }

    String encode(Scope scope, Position position);

    Position decode(Scope scope, String token);
}
