package me.hanhyur.notify.api.common.exception.web;

import jakarta.servlet.http.HttpServletRequest;
import me.hanhyur.notify.api.common.exception.ErrorCode;
import org.springframework.dao.DataAccessException;
import org.springframework.http.ProblemDetail;
import org.springframework.transaction.TransactionException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.HandlerMethod;

@RestControllerAdvice(annotations = PersistenceFailureDetail.class)
class PersistenceExceptionHandler {

    @ExceptionHandler({DataAccessException.class, TransactionException.class})
    ProblemDetail unavailable(HandlerMethod handler, HttpServletRequest request) {
        String detail = handler.getBeanType().getAnnotation(PersistenceFailureDetail.class).value();

        return ProblemResponse.of(ErrorCode.PERSISTENCE_UNAVAILABLE, detail, request);
    }
}
