package me.hanhyur.notify.api.common.exception.web;

import jakarta.servlet.http.HttpServletRequest;
import me.hanhyur.notify.api.common.exception.BusinessException;
import me.hanhyur.notify.api.common.exception.ErrorCode;
import me.hanhyur.notify.api.common.exception.NotificationScheduleException;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.validation.FieldError;
import org.springframework.web.HttpMediaTypeNotSupportedException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.context.request.ServletWebRequest;
import org.springframework.web.context.request.WebRequest;
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;

@RestControllerAdvice
public class GlobalExceptionHandler extends ResponseEntityExceptionHandler {

    @ExceptionHandler(BusinessException.class)
    ProblemDetail businessFailure(BusinessException failure, HttpServletRequest request) {
        Map<String, List<String>> fields = failure.field() == null
                ? Map.of() : Map.of(failure.field(), List.of(failure.getMessage()));

        return ProblemResponse.of(failure.code(), failure.getMessage(), fields, request);
    }

    @ExceptionHandler(NotificationScheduleException.class)
    ProblemDetail invalidSchedule(HttpServletRequest request) {
        String detail = "예약 시각이 허용 범위를 벗어났습니다.";
        return ProblemResponse.of(ErrorCode.VALIDATION_FAILED, detail, Map.of("scheduledAt", List.of(detail)), request);
    }

    @Override
    protected ResponseEntity<Object> handleMethodArgumentNotValid(
            MethodArgumentNotValidException ex, HttpHeaders headers, HttpStatusCode status, WebRequest request) {
        Map<String, List<String>> fieldErrors = new LinkedHashMap<>();

        for (FieldError error : ex.getBindingResult().getFieldErrors()) {
            String message = Objects.requireNonNullElse(error.getDefaultMessage(), "입력값이 올바르지 않습니다.");
            fieldErrors.computeIfAbsent(error.getField(), key -> new ArrayList<>()).add(message);
        }

        var body = ProblemResponse.of(ErrorCode.VALIDATION_FAILED, "필드, 예약 범위 또는 기간 조건을 만족하지 않는다.",
                fieldErrors, servletRequest(request));

        return handleExceptionInternal(ex, body, headers, HttpStatus.UNPROCESSABLE_CONTENT, request);
    }

    @Override
    protected ResponseEntity<Object> handleHttpMessageNotReadable(
            HttpMessageNotReadableException ex, HttpHeaders headers, HttpStatusCode status, WebRequest request) {
        var body = ProblemResponse.of(ErrorCode.INVALID_REQUEST, "JSON 형식, query 또는 cursor 형식이 올바르지 않다.",
                servletRequest(request));

        return handleExceptionInternal(ex, body, headers, status, request);
    }

    @Override
    protected ResponseEntity<Object> handleHttpMediaTypeNotSupported(
            HttpMediaTypeNotSupportedException ex, HttpHeaders headers, HttpStatusCode status, WebRequest request) {
        var body = ProblemResponse.of(ErrorCode.UNSUPPORTED_MEDIA_TYPE, "application/json 요청이 필요하다.",
                servletRequest(request));

        return handleExceptionInternal(ex, body, headers, status, request);
    }

    private static HttpServletRequest servletRequest(WebRequest request) {
        return ((ServletWebRequest) request).getRequest();
    }
}
