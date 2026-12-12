package me.hanhyur.notify.api.notification.infrastructure.config;

import jakarta.annotation.PreDestroy;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.DependsOn;

import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

@Configuration(proxyBeanMethods = false)
@ConditionalOnProperty(prefix = "notification.dispatch.consumer", name = "enabled", havingValue = "true")
@DependsOn("notificationDeliveryService")
public class DispatchThreadPoolConfiguration {

    private final ExecutorService threadPool = Executors.newFixedThreadPool(2);

    @Bean(defaultCandidate = false, destroyMethod = "")
    ExecutorService dispatchThreadPool() {
        return threadPool;
    }

    @PreDestroy
    void shutdown() {
        threadPool.shutdown();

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
