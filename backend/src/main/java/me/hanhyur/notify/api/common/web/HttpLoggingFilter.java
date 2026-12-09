package me.hanhyur.notify.api.common.web;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;
import org.springframework.web.method.HandlerMethod;
import org.springframework.web.servlet.HandlerMapping;

import java.io.IOException;
import java.util.concurrent.TimeUnit;

@Component
@Order(Ordered.HIGHEST_PRECEDENCE + 1)
public final class HttpLoggingFilter extends OncePerRequestFilter {

    private static final Logger log = LoggerFactory.getLogger(HttpLoggingFilter.class);

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        String method = normalizeMethod(request.getMethod());

        long startedAt = System.nanoTime();

        logRequest(method, request.getContentLengthLong());

        boolean chainCompleted = false;

        try {
            chain.doFilter(request, response);
            chainCompleted = true;
        } finally {
            int status = chainCompleted || response.isCommitted()
                    ? response.getStatus() : HttpServletResponse.SC_INTERNAL_SERVER_ERROR;

            String route = routePattern(request);

            long durationMs = TimeUnit.NANOSECONDS.toMillis(System.nanoTime() - startedAt);

            logResponse(method, route, status, durationMs);
        }
    }

    private static void logRequest(String method, long contentLength) {
        log.atInfo()
                .addKeyValue("method", method)
                .addKeyValue("contentLength", contentLength)
                .log("HTTP request");
    }

    private static void logResponse(String method, String route, int status, long durationMs) {
        log.atInfo()
                .addKeyValue("method", method)
                .addKeyValue("route", route)
                .addKeyValue("status", status)
                .addKeyValue("durationMs", durationMs)
                .log("HTTP response");
    }

    private static String normalizeMethod(String method) {
        return switch (method) {
            case "GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS", "TRACE", "CONNECT" -> method;
            case null, default -> "OTHER";
        };
    }

    private static String routePattern(HttpServletRequest request) {
        if (request.getAttribute(HandlerMapping.BEST_MATCHING_HANDLER_ATTRIBUTE) instanceof HandlerMethod
                && request.getAttribute(HandlerMapping.BEST_MATCHING_PATTERN_ATTRIBUTE) instanceof String pattern) {
            return pattern;
        }

        return "UNMATCHED";
    }
}
