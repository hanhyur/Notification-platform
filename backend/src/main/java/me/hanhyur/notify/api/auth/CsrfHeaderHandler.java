package me.hanhyur.notify.api.auth;

import me.hanhyur.notify.api.common.web.RequestHeaders;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.security.web.csrf.CsrfTokenRequestHandler;
import org.springframework.security.web.csrf.XorCsrfTokenRequestAttributeHandler;

import java.util.function.Supplier;

final class CsrfHeaderHandler implements CsrfTokenRequestHandler {

    private final XorCsrfTokenRequestAttributeHandler maskedTokenHandler = new XorCsrfTokenRequestAttributeHandler();

    @Override
    public void handle(HttpServletRequest request, HttpServletResponse response, Supplier<CsrfToken> token) {
        maskedTokenHandler.handle(request, response, token);
    }

    @Override
    public String resolveCsrfTokenValue(HttpServletRequest request, CsrfToken token) {
        if (RequestHeaders.singleValue(request, token.getHeaderName()) == null) {
            return null;
        }

        return maskedTokenHandler.resolveCsrfTokenValue(request, token);
    }
}
