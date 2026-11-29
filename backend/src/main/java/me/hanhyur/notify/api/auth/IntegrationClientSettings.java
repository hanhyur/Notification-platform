package me.hanhyur.notify.api.auth;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.util.Map;

@ConfigurationProperties("notification.integration")
public record IntegrationClientSettings(Map<String, String> clients, Integer requestsPerMinute) {
    @Override
    public String toString() {
        return "IntegrationClientSettings";
    }
}
