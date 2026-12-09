package me.hanhyur.notify.api.common.exception.web;

import jakarta.servlet.http.HttpServletRequest;
import me.hanhyur.notify.api.common.exception.ErrorCode;
import me.hanhyur.notify.api.common.web.RequestIdFilter;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;

import java.net.URI;
import java.util.List;
import java.util.Map;

public final class ProblemResponse {

    private ProblemResponse() {}

    public static ProblemDetail of(ErrorCode code, String detail, HttpServletRequest request) {
        return of(code, detail, Map.of(), request);
    }

    static ProblemDetail of(ErrorCode code, String detail, Map<String, List<String>> fieldErrors,
                            HttpServletRequest request) {
        ProblemDetail problem = switch (code) {
            case INVALID_REQUEST -> body(HttpStatus.BAD_REQUEST, "BadRequest", detail);
            case UNAUTHENTICATED -> body(HttpStatus.UNAUTHORIZED, "Unauthorized", detail);
            case FORBIDDEN -> body(HttpStatus.FORBIDDEN, "Forbidden", detail);
            case NOT_FOUND -> body(HttpStatus.NOT_FOUND, "NotFound", detail);
            case STATE_OR_VERSION_CONFLICT -> body(HttpStatus.CONFLICT, "Conflict", detail);
            case UNSUPPORTED_MEDIA_TYPE -> body(HttpStatus.UNSUPPORTED_MEDIA_TYPE, "UnsupportedMediaType", detail);
            case VALIDATION_FAILED -> body(HttpStatus.UNPROCESSABLE_CONTENT, "UnprocessableEntity", detail);
            case RATE_LIMITED -> body(HttpStatus.TOO_MANY_REQUESTS, "TooManyRequests", detail);
            case PERSISTENCE_UNAVAILABLE -> body(HttpStatus.SERVICE_UNAVAILABLE, "ServiceUnavailable", detail);
        };
        problem.setType(URI.create("about:blank"));
        problem.setInstance(URI.create(request.getRequestURI()));
        problem.setProperty("code", code.name());
        problem.setProperty("fieldErrors", fieldErrors);
        problem.setProperty("requestId", request.getAttribute(RequestIdFilter.ATTRIBUTE_NAME));

        return problem;
    }

    private static ProblemDetail body(HttpStatus status, String title, String detail) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(status, detail);
        problem.setTitle(title);

        return problem;
    }
}
