package me.hanhyur.notify.api.notification.infrastructure.persistence;

import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

interface OutboxEventQueries extends Repository<NotificationOutboxJpaEntity, UUID> {

    @Query("select event.availableAt from NotificationOutboxJpaEntity event where event.dispatchId = :dispatchId")
    Optional<Instant> findAvailableAt(@Param("dispatchId") UUID dispatchId);

    @Query("""
            select event from NotificationOutboxJpaEntity event
            where event.publishedAt is null and event.availableAt <= :now
            order by event.availableAt, event.eventId
            """)
    List<NotificationOutboxJpaEntity> findPending(@Param("now") Instant now, Limit limit);
}
