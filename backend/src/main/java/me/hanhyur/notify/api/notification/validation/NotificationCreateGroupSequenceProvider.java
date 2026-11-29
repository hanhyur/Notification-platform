package me.hanhyur.notify.api.notification.validation;

import me.hanhyur.notify.api.notification.dto.NotificationCreateRequest;
import org.hibernate.validator.spi.group.DefaultGroupSequenceProvider;

import java.util.ArrayList;
import java.util.List;

public class NotificationCreateGroupSequenceProvider
        implements DefaultGroupSequenceProvider<NotificationCreateRequest> {

    @Override
    public List<Class<?>> getValidationGroups(
            Class<?> beanType,
            NotificationCreateRequest request
    ) {
        List<Class<?>> groups = new ArrayList<>();
        groups.add(NotificationCreateRequest.class);

        if (request == null || request.channel() == null) {
            return groups;
        }

        groups.add(switch (request.channel()) {
            case EMAIL -> NotificationCreateRequest.EmailChecks.class;
            case SMS -> NotificationCreateRequest.SmsChecks.class;
            case KAKAOTALK -> NotificationCreateRequest.KakaoChecks.class;
        });

        return groups;
    }
}
