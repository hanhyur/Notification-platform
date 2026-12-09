package me.hanhyur.notify.api.common.web;

import jakarta.servlet.http.HttpServletRequest;

public final class RequestHeaders {

    private RequestHeaders() {}

    public static String singleValue(HttpServletRequest request, String name) {
        var values = request.getHeaders(name);

        if (!values.hasMoreElements()) {
            return null;
        }

        String value = values.nextElement();

        if (values.hasMoreElements() || value.isBlank() || value.contains(",")) {
            return null;
        }

        return value;
    }
}
