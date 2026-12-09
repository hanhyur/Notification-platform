package me.hanhyur.notify.api.notification.infrastructure.persistence;

import me.hanhyur.notify.api.notification.application.operation.OperatorActionRecord;
import me.hanhyur.notify.api.notification.application.query.OperatorNotificationHistory;
import me.hanhyur.notify.api.notification.domain.NotificationStatus;
import me.hanhyur.notify.api.notification.domain.OperatorActionKind;
import me.hanhyur.notify.api.notification.domain.OperatorResolution;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import org.hibernate.annotations.Immutable;

import java.time.Instant;
import java.util.UUID;

@Entity
@Immutable
@Table(name = "notification_operator_actions")
class NotificationOperatorActionJpaEntity {

    @Id
    private UUID id;

    @Column(name = "notification_id", nullable = false)
    private UUID notificationId;

    @Column(name = "operator_id", nullable = false)
    private UUID operatorId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, columnDefinition = "text")
    private OperatorActionKind action;

    @Column(length = 500)
    private String reason;

    @Column(length = 1000)
    private String evidence;

    @Enumerated(EnumType.STRING)
    @Column(columnDefinition = "text")
    private OperatorResolution resolution;

    @Enumerated(EnumType.STRING)
    @Column(name = "previous_status", nullable = false, columnDefinition = "text")
    private NotificationStatus previousStatus;

    @Enumerated(EnumType.STRING)
    @Column(name = "resulting_status", nullable = false, columnDefinition = "text")
    private NotificationStatus resultingStatus;

    @Column(nullable = false)
    private int generation;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected NotificationOperatorActionJpaEntity() {
    }

    NotificationOperatorActionJpaEntity(UUID notificationId, OperatorActionRecord entry) {
        this.id = entry.id();
        this.notificationId = notificationId;

        this.operatorId = entry.operatorId();
        this.action = entry.kind();
        this.reason = entry.reason();
        this.evidence = entry.evidence();
        this.resolution = entry.resolution();
        this.previousStatus = entry.previousStatus();
        this.resultingStatus = entry.resultingStatus();
        this.generation = entry.generation();
        this.createdAt = entry.createdAt();
    }

    OperatorNotificationHistory.Action toAction() {
        return new OperatorNotificationHistory.Action(id, operatorId, action.name(), reason, evidence,
                resolution == null ? null : resolution.name(),
                previousStatus, resultingStatus, generation, createdAt);
    }
}
