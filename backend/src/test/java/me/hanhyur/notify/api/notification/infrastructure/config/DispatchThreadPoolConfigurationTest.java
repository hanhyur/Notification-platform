package me.hanhyur.notify.api.notification.infrastructure.config;

import me.hanhyur.notify.api.notification.application.delivery.NotificationDeliveryService;
import me.hanhyur.notify.api.notification.domain.NotificationOutboxEvent;
import me.hanhyur.notify.api.notification.infrastructure.kafka.KafkaDispatchListener;

import org.apache.kafka.clients.consumer.ConsumerRecord;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.slf4j.MDC;
import org.springframework.boot.test.util.TestPropertyValues;
import org.springframework.context.annotation.AnnotationConfigApplicationContext;
import org.springframework.core.task.TaskRejectedException;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;
import tools.jackson.databind.json.JsonMapper;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class DispatchThreadPoolConfigurationTest {

    private static final Instant NOW = Instant.parse("2026-11-19T09:30:00Z");
    private static final int TIMEOUT_SECONDS = 5;

    @Test
    void fullPoolRejectsTheRecordBeforeClaimAndTheSameRecordCanReturnLater() throws Exception {
        var json = JsonMapper.builder().build();

        NotificationDeliveryService delivery = mock();

        var first = event();

        var second = event();

        var overflow = event();

        var working = new CountDownLatch(1);

        var release = new CountDownLatch(1);

        var accepted = new CountDownLatch(2);

        doAnswer(call -> {
            working.countDown();

            awaitLatch(release);

            return null;
        }).when(delivery).deliver(first, NOW);

        try (var context = poolContext(1); var callers = Executors.newVirtualThreadPerTaskExecutor()) {
            var pool = context.getBean("dispatchThreadPool", ThreadPoolTaskExecutor.class);
            var listener = new KafkaDispatchListener(json, delivery, Clock.fixed(NOW, ZoneOffset.UTC), task -> {
                pool.execute(task);

                accepted.countDown();
            });
            try {
                var running = callers.submit(() -> listener.receive(record(first, json)));

                awaitLatch(working);

                var queued = callers.submit(() -> listener.receive(record(second, json)));

                awaitLatch(accepted);

                var rejected = record(overflow, json);

                assertThrows(TaskRejectedException.class, () -> listener.receive(rejected));

                verify(delivery, never()).deliver(overflow, NOW);
                verify(delivery, never()).deliver(second, NOW);

                assertFalse(running.isDone());
                assertFalse(queued.isDone());

                release.countDown();

                running.get(TIMEOUT_SECONDS, TimeUnit.SECONDS);

                queued.get(TIMEOUT_SECONDS, TimeUnit.SECONDS);

                listener.receive(rejected);

                verify(delivery).deliver(first, NOW);
                verify(delivery).deliver(second, NOW);
                verify(delivery).deliver(overflow, NOW);

                verifyNoMoreInteractions(delivery);
            } finally {
                release.countDown();
            }
        }
    }

    @ParameterizedTest
    @ValueSource(booleans = {false, true})
    void shutdownDrainsRunningAndQueuedTasksAndRestoresInterruptStatus(boolean interrupt) throws Exception {
        var working = new CountDownLatch(1);
        var release = new CountDownLatch(1);
        var closingThread = new CompletableFuture<Thread>();
        List<String> completed = new CopyOnWriteArrayList<>();

        try (var context = poolContext(1); var caller = Executors.newVirtualThreadPerTaskExecutor()) {
            var pool = context.getBean("dispatchThreadPool", ThreadPoolTaskExecutor.class);
            try {
                pool.execute(() -> {
                    working.countDown();

                    awaitLatch(release);

                    completed.add("running");
                });

                awaitLatch(working);

                pool.execute(() -> completed.add("queued"));

                var closed = caller.submit(() -> {
                    closingThread.complete(Thread.currentThread());

                    context.close();

                    return Thread.currentThread().isInterrupted();
                });

                await().atMost(Duration.ofSeconds(TIMEOUT_SECONDS))
                        .until(pool.getThreadPoolExecutor()::isShutdown);

                assertThrows(TaskRejectedException.class, () -> pool.execute(() -> completed.add("late")));

                if (interrupt) {
                    closingThread.get(TIMEOUT_SECONDS, TimeUnit.SECONDS).interrupt();
                }

                assertThrows(TimeoutException.class, () -> closed.get(100, TimeUnit.MILLISECONDS));

                release.countDown();

                assertEquals(interrupt, closed.get(TIMEOUT_SECONDS, TimeUnit.SECONDS));
                assertThat(completed).containsExactly("running", "queued");
            } finally {
                release.countDown();
            }
        }
    }

    @Test
    void zeroQueueCapacityRejectsWorkWhileAllWorkersAreBusy() {
        var working = new CountDownLatch(1);

        var release = new CountDownLatch(1);

        try (var context = poolContext(0)) {
            var pool = context.getBean("dispatchThreadPool", ThreadPoolTaskExecutor.class);
            pool.execute(() -> {
                working.countDown();

                awaitLatch(release);
            });
            try {
                awaitLatch(working);

                assertThrows(TaskRejectedException.class, () -> pool.execute(() -> fail("대기열이 없습니다.")));
            } finally {
                release.countDown();
            }
        }
    }

    @Test
    void reusedWorkerOnlyReceivesTheCallingRequestIdAndDropsThePreviousContext() throws Exception {
        String requestId = UUID.randomUUID().toString();

        try (var context = poolContext(1)) {
            var pool = context.getBean("dispatchThreadPool", ThreadPoolTaskExecutor.class);
            try (var request = MDC.putCloseable("requestId", requestId);
                 var privateContext = MDC.putCloseable("privateField", "local")) {
                var first = CompletableFuture.supplyAsync(() -> {
                    Map<String, String> captured = MDC.getCopyOfContextMap();

                    MDC.put("workerField", "previous");

                    return captured;
                }, pool);
                assertThat(first.get(TIMEOUT_SECONDS, TimeUnit.SECONDS)).containsExactlyEntriesOf(Map.of("requestId", requestId));

                assertEquals("local", MDC.get("privateField"));
                assertEquals(requestId, MDC.get("requestId"));
            }

            var second = CompletableFuture.supplyAsync(MDC::getCopyOfContextMap, pool);
            assertThat(second.get(TIMEOUT_SECONDS, TimeUnit.SECONDS)).isNullOrEmpty();
        }
    }

    @ParameterizedTest
    @CsvSource({"0, 1", "-1, 0", "1, -1"})
    void rejectsInvalidPoolSettings(int workers, int queueCapacity) {
        var configuration = new DispatchThreadPoolConfiguration();

        assertThrows(IllegalArgumentException.class, () -> configuration.dispatchThreadPool(workers, queueCapacity));
    }

    private static AnnotationConfigApplicationContext poolContext(int queueCapacity) {
        var context = new AnnotationConfigApplicationContext();

        TestPropertyValues.of("notification.dispatch.consumer.enabled=true", "notification.dispatch.pool.workers=1",
                "notification.dispatch.pool.queue-capacity=" + queueCapacity).applyTo(context);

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

    private static NotificationOutboxEvent event() {
        return new NotificationOutboxEvent(UUID.randomUUID(), UUID.randomUUID(), UUID.randomUUID(), 1, NOW, NOW);
    }

    private static ConsumerRecord<String, String> record(NotificationOutboxEvent event, JsonMapper json) {
        return new ConsumerRecord<>("notification.dispatch.v1", 0, 0L, event.notificationId().toString(), json.writeValueAsString(event));
    }
}
