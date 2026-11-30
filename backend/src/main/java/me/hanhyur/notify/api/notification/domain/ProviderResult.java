package me.hanhyur.notify.api.notification.domain;

import java.util.Objects;

public record ProviderResult(Outcome outcome, String reference) {

    private static final int MAX_REFERENCE_LENGTH = 200;

    public ProviderResult {
        Objects.requireNonNull(outcome);
        if (outcome == Outcome.ACCEPTED) {
            if (reference == null || reference.isBlank() || reference.codePoints().anyMatch(Character::isISOControl)
                    || reference.codePointCount(0, reference.length()) > MAX_REFERENCE_LENGTH) {
                throw new IllegalArgumentException("공급자의 접수 번호 형식이 올바르지 않습니다.");
            }
        } else if (reference != null) {
            throw new IllegalArgumentException("접수 확인 시에만 참조 번호를 기록할 수 있습니다.");
        }
    }

    @Override
    public String toString() {
        return "ProviderResult[outcome=" + outcome + "]";
    }

    public enum Outcome {
        ACCEPTED,
        PERMANENT_REJECTION,
        TRANSIENT_REJECTION,
        UNKNOWN
    }
}
