package me.hanhyur.notify.api.notification.infrastructure.cursor;

import me.hanhyur.notify.api.notification.application.query.QueryCursors;

import org.junit.jupiter.api.Test;
import tools.jackson.databind.json.JsonMapper;

import java.time.Instant;
import java.util.Base64;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

class SignedQueryCursorsTest {

    @Test
    void readsAndWritesThePreviouslyIssuedActionCursorFormat() {
        String key = Base64.getEncoder().encodeToString(new byte[32]);
        var cursors = new SignedQueryCursors(JsonMapper.builder().build(), key);

        var scope = new QueryCursors.Scope("actions", new UUID(0, 1));

        var position = new QueryCursors.Position(Instant.parse("2026-06-01T00:00:00Z"), null, new UUID(0, 2), null);
        String previousToken = "eyJ0aW1lIjoiMjAyNi0wNi0wMVQwMDowMDowMFoiLCJhdHRlbXB0Tm8iOm51bGwsImlkIjoi"
                + "MDAwMDAwMDAtMDAwMC0wMDAwLTAwMDAtMDAwMDAwMDAwMDAyIiwicmVmZXJlbmNlIjpudWxsfQ."
                + "X3o1hWUjPeAolMlWxDxGweldRhEj_7rk0sldwgouSFQ";

        assertThat(cursors.decode(scope, previousToken)).isEqualTo(position);
        assertThat(cursors.encode(scope, position)).isEqualTo(previousToken);
    }
}
