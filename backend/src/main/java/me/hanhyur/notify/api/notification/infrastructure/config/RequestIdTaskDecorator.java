package me.hanhyur.notify.api.notification.infrastructure.config;

import org.slf4j.MDC;
import org.springframework.core.task.TaskDecorator;

final class RequestIdTaskDecorator implements TaskDecorator {

    @Override
    public Runnable decorate(Runnable task) {
        String requestId = MDC.get("requestId");

        return () -> {
            try {
                if (requestId != null) {
                    MDC.put("requestId", requestId);
                }

                task.run();
            } finally {
                MDC.clear();
            }
        };
    }
}
