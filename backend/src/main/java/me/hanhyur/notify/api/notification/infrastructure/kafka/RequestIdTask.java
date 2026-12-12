package me.hanhyur.notify.api.notification.infrastructure.kafka;

import org.slf4j.MDC;

final class RequestIdTask implements Runnable {

    private final Runnable task;
    private final String requestId;

    RequestIdTask(Runnable task) {
        this.task = task;
        this.requestId = MDC.get("requestId");
    }

    @Override
    public void run() {
        try {
            if (requestId != null) {
                MDC.put("requestId", requestId);
            }

            task.run();
        } finally {
            MDC.clear();
        }
    }
}
