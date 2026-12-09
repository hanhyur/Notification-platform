package me.hanhyur.notify.api.notification.domain;

import org.junit.jupiter.api.Test;

import static me.hanhyur.notify.api.notification.domain.ProviderResult.Outcome.ACCEPTED;
import static me.hanhyur.notify.api.notification.domain.ProviderResult.Outcome.UNKNOWN;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;

class ProviderResultTest {

    @Test
    void acceptsOpaqueProviderReferencesWithoutExposingThemInLogs() {
        var result = new ProviderResult(ACCEPTED, "발송/2026/42");
        assertEquals("발송/2026/42", result.reference());

        assertFalse(result.toString().contains(result.reference()));
    }

    @Test
    void onlyAcceptedResultsCanCarryAStorableReference() {
        assertThrows(IllegalArgumentException.class, () -> new ProviderResult(UNKNOWN, "ref"));
        assertThrows(IllegalArgumentException.class, () -> new ProviderResult(ACCEPTED, null));
        assertThrows(IllegalArgumentException.class, () -> new ProviderResult(ACCEPTED, " "));
        assertThrows(IllegalArgumentException.class, () -> new ProviderResult(ACCEPTED, "a\nb"));
        assertThrows(IllegalArgumentException.class, () -> new ProviderResult(ACCEPTED, "x".repeat(201)));
    }
}
