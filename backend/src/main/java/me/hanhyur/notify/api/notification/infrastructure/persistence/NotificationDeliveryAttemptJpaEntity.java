package me.hanhyur.notify.api.notification.infrastructure.persistence;

import me.hanhyur.notify.api.notification.application.query.OperatorNotificationHistory;
import me.hanhyur.notify.api.notification.domain.AttemptStatus;
import me.hanhyur.notify.api.notification.domain.DeliveryDecision;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "notification_delivery_attempts")
public class NotificationDeliveryAttemptJpaEntity {

    @Id
    @Column(name = "attempt_id", nullable = false)
    private UUID attemptId;

    @Column(name = "notification_id", nullable = false)
    private UUID notificationId;

    @Column(name = "dispatch_id", nullable = false)
    private UUID dispatchId;

    @Column(name = "attempt_no", nullable = false)
    private int attemptNo;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, columnDefinition = "text")
    private AttemptStatus status;

    @Column(name = "started_at", nullable = false)
    private Instant startedAt;

    @Column(name = "finished_at")
    private Instant finishedAt;

    @Column(name = "failure_category", length = 100)
    private String failureCategory;

    @Column(name = "provider_reference", length = 200)
    private String providerReference;

    @Column(name = "error_code", length = 100)
    private String errorCode;

    @Column(name = "error_summary", length = 500)
    private String errorSummary;

    protected NotificationDeliveryAttemptJpaEntity() {
    }

    OperatorNotificationHistory.Attempt toAttempt() {
        return new OperatorNotificationHistory.Attempt(attemptId, notificationId, dispatchId, attemptNo, status.name(),
                failureCategory, startedAt, finishedAt, providerReference, errorCode, errorSummary);
    }

    Instant startedAt() {
        return startedAt;
    }

    void finish(DeliveryDecision decision, String reference, Instant finishedAt) {
        this.finishedAt = finishedAt;

        status = decision.attemptStatus();
        failureCategory = decision.errorCode();
        providerReference = reference;

        errorCode = decision.errorCode();
        errorSummary = decision.errorSummary();
    }

    NotificationDeliveryAttemptJpaEntity(UUID notificationId, UUID dispatchId, int attemptNo, Instant startedAt) {
        this.attemptId = UUID.randomUUID();
        this.notificationId = notificationId;
        this.dispatchId = dispatchId;
        this.attemptNo = attemptNo;
        this.status = AttemptStatus.STARTED;
        this.startedAt = startedAt;
    }
}
