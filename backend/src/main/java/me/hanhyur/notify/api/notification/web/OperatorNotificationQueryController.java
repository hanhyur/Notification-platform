package me.hanhyur.notify.api.notification.web;

import me.hanhyur.notify.api.auth.OperatorSession;
import me.hanhyur.notify.api.common.exception.web.PersistenceFailureDetail;
import me.hanhyur.notify.api.notification.application.query.NotificationDetail;
import me.hanhyur.notify.api.notification.application.query.OperatorNotificationHistory;
import me.hanhyur.notify.api.notification.application.query.OperatorNotificationQueryService;
import me.hanhyur.notify.api.notification.application.query.OperatorOverviewQueries;
import me.hanhyur.notify.api.notification.application.query.QueryPage;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.util.MultiValueMap;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@PersistenceFailureDetail("알림 정보를 조회할 수 없습니다.")
@RequestMapping("/api/v1")
class OperatorNotificationQueryController {

    private final OperatorNotificationQueryService queries;

    OperatorNotificationQueryController(OperatorNotificationQueryService queries) {
        this.queries = queries;
    }

    @GetMapping("/dashboard")
    OperatorOverviewQueries.Dashboard dashboard(@RequestParam MultiValueMap<String, String> parameters) {
        var query = new OperatorQueryParameters(parameters);

        return queries.dashboard(query.instant("from"), query.instant("to"));
    }

    @GetMapping("/notifications")
    QueryPage<OperatorOverviewQueries.NotificationSummary> notifications(@RequestParam MultiValueMap<String, String> parameters) {
        var query = new OperatorQueryParameters(parameters);

        return queries.notifications(query.search(), query.size(), query.value("cursor"));
    }

    @GetMapping("/notifications/{notificationId}")
    NotificationDetail detail(@PathVariable String notificationId, @AuthenticationPrincipal OperatorSession operator) {
        return queries.detail(OperatorQueryParameters.notificationId(notificationId), operator.operatorId());
    }

    @GetMapping("/notifications/{notificationId}/attempts")
    QueryPage<OperatorNotificationHistory.Attempt> attempts(@PathVariable String notificationId,
                                                           @RequestParam MultiValueMap<String, String> parameters) {
        var query = new OperatorQueryParameters(parameters);

        return queries.attempts(OperatorQueryParameters.notificationId(notificationId), query.size(), query.value("cursor"));
    }

    @GetMapping("/notifications/{notificationId}/actions")
    QueryPage<OperatorNotificationHistory.Action> actions(@PathVariable String notificationId,
                                                         @RequestParam MultiValueMap<String, String> parameters) {
        var query = new OperatorQueryParameters(parameters);

        return queries.actions(OperatorQueryParameters.notificationId(notificationId), query.size(), query.value("cursor"));
    }
}
