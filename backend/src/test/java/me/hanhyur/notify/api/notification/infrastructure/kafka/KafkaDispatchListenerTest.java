package me.hanhyur.notify.api.notification.infrastructure.kafka;

import me.hanhyur.notify.api.notification.application.delivery.NotificationDeliveryService;
import me.hanhyur.notify.api.notification.domain.NotificationOutboxEvent;
import me.hanhyur.notify.api.notification.infrastructure.worker.DispatchWorkerPool;

import org.apache.kafka.clients.consumer.ConsumerRecord;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.NullSource;
import org.junit.jupiter.params.provider.ValueSource;
import tools.jackson.databind.json.JsonMapper;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class KafkaDispatchListenerTest {

    private static final Instant NOW = Instant.parse("2026-11-19T09:30:00Z");
    private final NotificationDeliveryService delivery = mock();
    private final JsonMapper json = JsonMapper.builder().build();
    private final Clock clock = Clock.fixed(NOW, ZoneOffset.UTC);
    private final KafkaDispatchListener listener = new KafkaDispatchListener(json, delivery, clock, Runnable::run);

    @Test
    void readsThePersistedV1JsonContract() {
        String payload = """
                {"eventId":"00000000-0000-0000-0000-000000000001",
                 "notificationId":"00000000-0000-0000-0000-000000000002",
                 "dispatchId":"00000000-0000-0000-0000-000000000003",
                 "generation":2,"occurredAt":"2026-11-19T09:30:00Z","availableAt":"2026-11-19T09:30:00Z"}
                """;

        var event = new NotificationOutboxEvent(new UUID(0, 1), new UUID(0, 2), new UUID(0, 3), 2, NOW, NOW);
        listener.receive(record(event.notificationId().toString(), payload));

        verify(delivery).deliver(event, NOW);
    }

    @Test
    void dispatchesAnEventDueNow() {
        NotificationOutboxEvent event = eventDueAt(NOW);

        listener.receive(record(event.notificationId().toString(), json.writeValueAsString(event)));

        verify(delivery).deliver(event, NOW);

        verifyNoMoreInteractions(delivery);
    }

    @Test
    void returnsToTheContainerOnlyAfterTheSubmittedDeliveryFinishes() throws Exception {
        var submitted = new CompletableFuture<Runnable>();
        var controlled = new KafkaDispatchListener(json, delivery, clock, submitted::complete);

        var event = eventDueAt(NOW);
        var message = record(event.notificationId().toString(), json.writeValueAsString(event));

        try (var consumer = Executors.newVirtualThreadPerTaskExecutor()) {
            var returned = CompletableFuture.runAsync(() -> controlled.receive(message), consumer);
            try {
                CompletableFuture.anyOf(submitted, returned).get(5, TimeUnit.SECONDS);

                assertTrue(submitted.isDone(), "리스너가 발송 작업을 지정한 실행기에 넘겨야 합니다.");

                verifyNoInteractions(delivery);

                assertThrows(TimeoutException.class, () -> returned.get(100, TimeUnit.MILLISECONDS));
            } finally {
                if (submitted.isDone()) {
                    submitted.join().run();
                }
            }

            returned.get(5, TimeUnit.SECONDS);

            verify(delivery).deliver(event, NOW);
        }
    }

    @ParameterizedTest
    @NullSource
    @ValueSource(strings = {"another-key"})
    void rejectsAnEventWithTheWrongKey(String key) {
        assertThrows(IllegalArgumentException.class,
                () -> listener.receive(record(key, json.writeValueAsString(eventDueAt(NOW)))));

        verifyNoInteractions(delivery);
    }

    @ParameterizedTest
    @NullSource
    @ValueSource(strings = {"null", "{}", "private-payload-marker"})
    void rejectsUnreadableEventsWithoutExposingThePayload(String value) {
        IllegalArgumentException failure = assertThrows(IllegalArgumentException.class,
                () -> listener.receive(record(UUID.randomUUID().toString(), value)));
        assertFalse(failure.getMessage().contains("private-payload-marker"));

        assertNull(failure.getCause());

        verifyNoInteractions(delivery);
    }

    @Test
    void preservesTheRecordForRedeliveryWhenTheWorkerClockIsEarly() {
        NotificationOutboxEvent event = eventDueAt(NOW.plusSeconds(1));
        var record = record(event.notificationId().toString(), json.writeValueAsString(event));

        assertThrows(IllegalStateException.class, () -> listener.receive(record));

        verifyNoInteractions(delivery);
    }

    @Test
    void propagatesAPersistenceFailureToTheKafkaContainer() {
        NotificationOutboxEvent event = eventDueAt(NOW.minusSeconds(1));
        var record = record(event.notificationId().toString(), json.writeValueAsString(event));

        var failure = new IllegalStateException("선점 저장 실패");
        doThrow(failure).when(delivery).deliver(event, NOW);

        try (var workers = new DispatchWorkerPool(1, 0)) {
            var asynchronousListener = new KafkaDispatchListener(json, delivery, clock, workers::execute);

            assertSame(failure, assertThrows(IllegalStateException.class, () -> asynchronousListener.receive(record)));
        }

        verify(delivery).deliver(event, NOW);

        verifyNoMoreInteractions(delivery);
    }

    private NotificationOutboxEvent eventDueAt(Instant availableAt) {
        return new NotificationOutboxEvent(UUID.randomUUID(), UUID.randomUUID(), UUID.randomUUID(),
                1, NOW.minusSeconds(60), availableAt);
    }

    private ConsumerRecord<String, String> record(String key, String value) {
        return new ConsumerRecord<>("notification.dispatch.v1", 0, 17L, key, value);
    }
}
