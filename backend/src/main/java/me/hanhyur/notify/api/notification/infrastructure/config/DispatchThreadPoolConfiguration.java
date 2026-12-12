package me.hanhyur.notify.api.notification.infrastructure.config;

import jakarta.annotation.PreDestroy;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.DependsOn;

import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.BlockingQueue;
import java.util.concurrent.SynchronousQueue;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;

@Configuration(proxyBeanMethods = false)
@ConditionalOnProperty(prefix = "notification.dispatch.consumer", name = "enabled", havingValue = "true")
@DependsOn("notificationDeliveryService")
public class DispatchThreadPoolConfiguration {

    private final ThreadPoolExecutor threadPool;

    DispatchThreadPoolConfiguration(@Value("${notification.dispatch.pool.workers:2}") int workers,
            @Value("${notification.dispatch.pool.queue-capacity:2}") int queueCapacity) {
        if (workers < 1 || queueCapacity < 0) {
            throw new IllegalArgumentException("발송 작업자 수는 양수이고 대기열 크기는 0 이상이어야 합니다.");
        }

        BlockingQueue<Runnable> workQueue = queueCapacity == 0
                ? new SynchronousQueue<>()
                : new ArrayBlockingQueue<>(queueCapacity);

        var threadFactory = Thread.ofPlatform()
                .name("notification-dispatch-", 1)
                .inheritInheritableThreadLocals(false)
                .factory();

        threadPool = new ThreadPoolExecutor(
                workers, workers, 0L, TimeUnit.MILLISECONDS,
                workQueue, threadFactory, new ThreadPoolExecutor.AbortPolicy());
    }

    @Bean(defaultCandidate = false, destroyMethod = "")
    ThreadPoolExecutor dispatchThreadPool() {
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
