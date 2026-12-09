package me.hanhyur.notify.api.notification.infrastructure.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.DependsOn;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;

@Configuration(proxyBeanMethods = false)
@ConditionalOnProperty(prefix = "notification.dispatch.consumer", name = "enabled", havingValue = "true")
public class DispatchThreadPoolConfiguration {

    @Bean(defaultCandidate = false)
    @DependsOn("notificationDeliveryService")
    ThreadPoolTaskExecutor dispatchThreadPool(@Value("${notification.dispatch.pool.workers:2}") int workers,
            @Value("${notification.dispatch.pool.queue-capacity:2}") int queueCapacity) {
        if (workers < 1 || queueCapacity < 0) {
            throw new IllegalArgumentException("발송 작업자 수는 양수이고 대기열 크기는 0 이상이어야 합니다.");
        }

        ThreadPoolTaskExecutor threadPool = new GracefulShutdownTaskExecutor();
        threadPool.setCorePoolSize(workers);
        threadPool.setMaxPoolSize(workers);
        threadPool.setQueueCapacity(queueCapacity);
        threadPool.setThreadFactory(Thread.ofPlatform()
                .name("notification-dispatch-", 1)
                .inheritInheritableThreadLocals(false)
                .factory());
        threadPool.setTaskDecorator(new RequestIdTaskDecorator());
        threadPool.setWaitForTasksToCompleteOnShutdown(true);

        return threadPool;
    }
}
