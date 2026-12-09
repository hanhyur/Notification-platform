package me.hanhyur.notify.api.auth;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import me.hanhyur.notify.api.common.exception.ErrorCode;
import me.hanhyur.notify.api.common.exception.web.ProblemResponse;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ProblemDetail;
import tools.jackson.databind.json.JsonMapper;

import java.io.IOException;

final class OperatorProblemWriter {

    enum Reason {
        UNAUTHENTICATED(ErrorCode.UNAUTHENTICATED, "세션 또는 인증 정보가 유효하지 않습니다."),
        FORBIDDEN(ErrorCode.FORBIDDEN, "권한이 없거나 CSRF 토큰이 유효하지 않습니다."),
        RATE_LIMITED(ErrorCode.RATE_LIMITED, "요청 제한을 초과했습니다.");

        private final ErrorCode code;
        private final String detail;

        Reason(ErrorCode code, String detail) {
            this.code = code;
            this.detail = detail;
        }

        ProblemDetail body(HttpServletRequest request) {
            return ProblemResponse.of(code, detail, request);
        }
    }

    private final JsonMapper json;

    OperatorProblemWriter(JsonMapper json) {
        this.json = json;
    }

    void write(HttpServletRequest request, HttpServletResponse response, Reason reason) throws IOException {
        var problem = reason.body(request);
        response.setStatus(problem.getStatus());
        response.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
        response.setHeader(HttpHeaders.CACHE_CONTROL, "no-store");

        json.writeValue(response.getOutputStream(), problem);
    }
}
