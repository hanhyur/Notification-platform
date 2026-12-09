package me.hanhyur.notify.api.notification.infrastructure.config;

import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;

import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;

final class GracefulShutdownTaskExecutor extends ThreadPoolTaskExecutor {

    @Override
    public void destroy() {
        super.destroy();

        ThreadPoolExecutor threadPool = getThreadPoolExecutor();
        boolean interrupted = false;
        while (!threadPool.isTerminated()) {
            try {
                threadPool.awaitTermination(Long.MAX_VALUE, TimeUnit.NANOSECONDS);
            } catch (InterruptedException exception) {
                interrupted = true;
            }
        }

        if (interrupted) {
            Thread.currentThread().interrupt();
        }
    }
}
