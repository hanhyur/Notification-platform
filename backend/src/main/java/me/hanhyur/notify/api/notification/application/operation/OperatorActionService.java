package me.hanhyur.notify.api.notification.application.operation;

import me.hanhyur.notify.api.common.exception.OperatorActionException;
import me.hanhyur.notify.api.notification.application.query.NotificationDetail;
import me.hanhyur.notify.api.notification.application.query.OperatorNotificationDetails;
import me.hanhyur.notify.api.notification.domain.NotificationTransition;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.UUID;

@Service
public class OperatorActionService {

    public record Result(NotificationDetail detail, boolean replayed) {}

    private final OperatorActionStore actions;
    private final OperatorNotificationDetails details;
    private final Clock clock;

    OperatorActionService(OperatorActionStore actions, OperatorNotificationDetails details, Clock clock) {
        this.actions = actions;
        this.details = details;
        this.clock = clock;
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public Result execute(UUID operatorId, UUID notificationId, UUID key, OperatorActionCommand command) {
        String kind = command.kind().name();

        String hash = command.fingerprintFor(notificationId);
        var previous = actions.reserveOrGetExisting(operatorId, kind, key, notificationId, hash);
        if (previous.isPresent()) {
            return replay(operatorId, hash, previous.get());
        }

        var notification = actions.lock(notificationId).orElseThrow(OperatorActionException::notFound);
        command.requireApplicable(notification);
        command.validateAuditText(notification);

        Instant at = clock.instant().truncatedTo(ChronoUnit.MICROS);

        switch (command.kind()) {
            case RETRY -> {
                var change = NotificationTransition.retryManually(notification, at);
                var audit = OperatorActionRecord.forRetry(operatorId, notification, change, command.note());
                actions.apply(notificationId, change, audit);
            }
            case RESOLVE_UNKNOWN -> {
                var change = NotificationTransition.resolveUnknown(notification, command.resolution(), at);
                var audit = OperatorActionRecord.forResolution(operatorId, notification, change,
                        command.resolution(), command.note());
                actions.apply(notificationId, change, audit);
            }
        }

        return new Result(currentDetail(notificationId, operatorId), false);
    }

    private Result replay(UUID operatorId, String requestHash, OperatorActionStore.Receipt receipt) {
        if (receipt.requestHash().equals(requestHash)) {
            var detail = currentDetail(receipt.notificationId(), operatorId);

            return new Result(detail, true);
        }

        throw OperatorActionException.conflict();
    }

    private NotificationDetail currentDetail(UUID notificationId, UUID operatorId) {
        return details.detail(notificationId, operatorId).orElseThrow(OperatorActionException::notFound);
    }
}
