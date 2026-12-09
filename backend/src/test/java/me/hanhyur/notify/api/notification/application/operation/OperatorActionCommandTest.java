package me.hanhyur.notify.api.notification.application.operation;

import me.hanhyur.notify.api.common.exception.ErrorCode;
import me.hanhyur.notify.api.common.exception.OperatorActionException;
import me.hanhyur.notify.api.notification.domain.Channel;
import me.hanhyur.notify.api.notification.domain.Notification;
import me.hanhyur.notify.api.notification.domain.NotificationStatus;
import me.hanhyur.notify.api.notification.domain.NotificationTransition;
import me.hanhyur.notify.api.notification.domain.OperatorResolution;

import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class OperatorActionCommandTest {

    private static final Instant AT = Instant.parse("2026-11-01T00:00:00Z");

    @Test
    void evidenceDistinguishesProviderAcceptanceFromConfirmedNonDelivery() {
        var notification = notification(NotificationStatus.UNKNOWN, 9);
        String evidence = "공급자 조회에서 해당 요청의 접수 기록을 확인했습니다.";
        var accepted = OperatorActionCommand.resolve(9, OperatorResolution.ACCEPTED, evidence);

        var notSent = OperatorActionCommand.resolve(9, OperatorResolution.NOT_SENT, evidence);

        accepted.requireApplicable(notification);

        notSent.requireApplicable(notification);

        var acceptedChange = NotificationTransition.resolveUnknown(notification, accepted.resolution(), AT.minusSeconds(1));

        var failedChange = NotificationTransition.resolveUnknown(notification, notSent.resolution(), AT);

        assertThat(acceptedChange.status()).isEqualTo(NotificationStatus.ACCEPTED);
        assertThat(acceptedChange.acceptedAt()).isEqualTo(AT);
        assertThat(failedChange.status()).isEqualTo(NotificationStatus.FAILED);

        assertThat(failedChange.acceptedAt()).isNull();

        assertThat(failedChange.completedAt()).isEqualTo(AT);

        assertThat(failedChange.nextDispatch()).isEmpty();
    }

    @Test
    void retryRequiresBothTheFailedStatusAndTheVersionSeenByTheOperator() {
        var command = OperatorActionCommand.retry(8, "공급자 설정을 확인하고 다시 요청합니다.");
        assertConflict(command, notification(NotificationStatus.UNKNOWN, 8));
        assertConflict(command, notification(NotificationStatus.FAILED, 9));
        var notification = notification(NotificationStatus.FAILED, 8);
        command.requireApplicable(notification);

        var change = NotificationTransition.retryManually(notification, AT);
        assertThat(change.status()).isEqualTo(NotificationStatus.QUEUED);
    }

    private Notification notification(NotificationStatus status, long version) {
        return new Notification(UUID.randomUUID(), UUID.randomUUID(), "orders", Channel.EMAIL, "user@example.com",
                "주문 안내", "결제가 완료되었습니다.", status, null, AT, AT, 1, 0, version);
    }

    private void assertConflict(OperatorActionCommand command, Notification notification) {
        assertThatThrownBy(() -> command.requireApplicable(notification))
                .isInstanceOfSatisfying(OperatorActionException.class, e -> assertThat(e.code())
                        .isEqualTo(ErrorCode.STATE_OR_VERSION_CONFLICT));
    }
}
