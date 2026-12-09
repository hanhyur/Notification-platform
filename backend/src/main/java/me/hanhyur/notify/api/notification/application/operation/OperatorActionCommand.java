package me.hanhyur.notify.api.notification.application.operation;

import me.hanhyur.notify.api.common.exception.OperatorActionException;
import me.hanhyur.notify.api.notification.application.RequestFingerprint;
import me.hanhyur.notify.api.notification.domain.Notification;
import me.hanhyur.notify.api.notification.domain.OperatorActionKind;
import me.hanhyur.notify.api.notification.domain.OperatorResolution;

import java.util.Objects;
import java.util.UUID;
import java.util.regex.Pattern;

public record OperatorActionCommand(
        OperatorActionKind kind,
        long expectedVersion,
        OperatorResolution resolution,
        String note
) {
    public OperatorActionCommand {
        Objects.requireNonNull(kind);
        Objects.requireNonNull(note);

        if ((kind == OperatorActionKind.RESOLVE_UNKNOWN) != (resolution != null)) {
            throw new IllegalArgumentException("결과 정리 명령에만 확인 결과가 필요합니다.");
        }
    }

    public static OperatorActionCommand retry(long expectedVersion, String reason) {
        return new OperatorActionCommand(OperatorActionKind.RETRY, expectedVersion, null, reason);
    }

    public static OperatorActionCommand resolve(long expectedVersion, OperatorResolution resolution, String evidence) {
        return new OperatorActionCommand(OperatorActionKind.RESOLVE_UNKNOWN, expectedVersion, resolution, evidence);
    }

    String fingerprintFor(UUID notificationId) {
        return RequestFingerprint.hash(notificationId.toString(), kind.name(), Long.toString(expectedVersion),
                resolution == null ? "" : resolution.name(), note);
    }

    void requireApplicable(Notification notification) {
        if (expectedVersion != notification.version() || !kind.supports(notification.status())) {
            throw OperatorActionException.conflict();
        }
    }

    void validateAuditText(Notification notification) {
        if (mentions(notification.recipient()) || mentions(notification.content())) {
            throw OperatorActionException.invalid(kind == OperatorActionKind.RETRY ? "reason" : "evidence",
                    "조치 기록에서 수신 주소와 알림 본문을 빼 주세요.");
        }
    }

    private boolean mentions(String value) {
        if (value.codePointCount(0, value.length()) >= 4) {
            return note.contains(value);
        }

        return Pattern.compile("(?<![\\p{L}\\p{N}])" + Pattern.quote(value) + "(?![\\p{L}\\p{N}])")
                .matcher(note).find();
    }

    @Override
    public String toString() {
        return "OperatorActionCommand[kind=" + kind + ", expectedVersion=" + expectedVersion + "]";
    }
}
