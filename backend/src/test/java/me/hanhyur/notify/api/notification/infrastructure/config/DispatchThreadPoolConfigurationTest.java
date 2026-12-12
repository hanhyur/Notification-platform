package me.hanhyur.notify.api.notification.infrastructure.config;

import me.hanhyur.notify.api.notification.application.delivery.NotificationDeliveryService;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.boot.test.util.TestPropertyValues;
import org.springframework.context.annotation.AnnotationConfigApplicationContext;

import java.time.Duration;
import java.util.List;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.RejectedExecutionException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class DispatchThreadPoolConfigurationTest {

    private static final int TIMEOUT_SECONDS = 5;

    @Test
    void twoWorkersRunAndThreeAdditionalTasksWaitUntilTheyAreAvailable() throws Exception {
        CountDownLatch working = new CountDownLatch(2);
        CountDownLatch release = new CountDownLatch(1);
        try (var context = poolContext()) {
            ExecutorService pool = context.getBean("dispatchThreadPool", ExecutorService.class);
            Runnable holdWorker = () -> {
                working.countDown();
                awaitLatch(release);
            };
            try {
                pool.execute(holdWorker);
                pool.execute(holdWorker);
                awaitLatch(working);

                var first = pool.submit(() -> 1);
                var second = pool.submit(() -> 2);
                var third = pool.submit(() -> 3);
                assertFalse(first.isDone());
                assertFalse(second.isDone());
                assertFalse(third.isDone());

                release.countDown();
                assertEquals(1, first.get(TIMEOUT_SECONDS, TimeUnit.SECONDS));
                assertEquals(2, second.get(TIMEOUT_SECONDS, TimeUnit.SECONDS));
                assertEquals(3, third.get(TIMEOUT_SECONDS, TimeUnit.SECONDS));
            } finally {
                release.countDown();
            }
        }
    }

    @ParameterizedTest
    @ValueSource(booleans = {false, true})
    void shutdownDrainsRunningAndQueuedTasksAndRestoresInterruptStatus(boolean interrupt) throws Exception {
        var working = new CountDownLatch(2);
        var release = new CountDownLatch(1);
        var closingThread = new CompletableFuture<Thread>();
        List<String> completed = new CopyOnWriteArrayList<>();

        try (var context = poolContext(); var caller = Executors.newVirtualThreadPerTaskExecutor()) {
            var pool = context.getBean("dispatchThreadPool", ExecutorService.class);
            try {
                Runnable holdWorker = () -> {
                    working.countDown();

                    awaitLatch(release);

                    completed.add("running");
                };
                pool.execute(holdWorker);
                pool.execute(holdWorker);
                awaitLatch(working);

                pool.execute(() -> completed.add("queued"));

                var closed = caller.submit(() -> {
                    closingThread.complete(Thread.currentThread());

                    context.close();

                    return Thread.currentThread().isInterrupted();
                });

                await().atMost(Duration.ofSeconds(TIMEOUT_SECONDS)).until(pool::isShutdown);

                assertThrows(RejectedExecutionException.class, () -> pool.execute(() -> completed.add("late")));

                if (interrupt) {
                    closingThread.get(TIMEOUT_SECONDS, TimeUnit.SECONDS).interrupt();
                }

                assertThrows(TimeoutException.class, () -> closed.get(100, TimeUnit.MILLISECONDS));

                release.countDown();

                assertEquals(interrupt, closed.get(TIMEOUT_SECONDS, TimeUnit.SECONDS));
                assertThat(completed).containsExactlyInAnyOrder("running", "running", "queued");
            } finally {
                release.countDown();
            }
        }
    }

    private static AnnotationConfigApplicationContext poolContext() {
        var context = new AnnotationConfigApplicationContext();
        TestPropertyValues.of("notification.dispatch.consumer.enabled=true").applyTo(context);
        context.registerBean("notificationDeliveryService", NotificationDeliveryService.class, () -> mock(NotificationDeliveryService.class));
        context.register(DispatchThreadPoolConfiguration.class);
        context.refresh();

        return context;
    }

    private static void awaitLatch(CountDownLatch latch) {
        try {
            assertTrue(latch.await(TIMEOUT_SECONDS, TimeUnit.SECONDS), "발송 작업의 다음 단계에 도달해야 합니다.");
        } catch (InterruptedException interrupted) {
            Thread.currentThread().interrupt();

            throw new AssertionError(interrupted);
        }
    }
}
