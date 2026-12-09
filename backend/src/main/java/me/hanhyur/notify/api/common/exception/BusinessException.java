package me.hanhyur.notify.api.common.exception;

import java.util.Objects;

public class BusinessException extends RuntimeException {

    private final ErrorCode code;
    private final String field;

    public BusinessException(ErrorCode code, String detail) {
        this(code, detail, null);
    }

    protected BusinessException(ErrorCode code, String detail, String field) {
        super(detail);

        this.code = Objects.requireNonNull(code);
        this.field = field;
    }

    public ErrorCode code() {
        return code;
    }

    public String field() {
        return field;
    }
}
