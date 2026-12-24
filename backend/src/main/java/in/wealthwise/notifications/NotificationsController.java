package in.wealthwise.notifications;
import in.wealthwise.common.Workspace;
import java.util.*;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
@RestController
public class NotificationsController {
    final Reminders reminders;final TestFeed feed;
    public NotificationsController(Reminders reminders,TestFeed feed){this.reminders=reminders;this.feed=feed;}
    @GetMapping("/api/reminders") public Map<String,Object> reminders(@AuthenticationPrincipal Jwt jwt){return reminders.status(Workspace.user(jwt));}
    @PutMapping("/api/reminders") public void enable(@AuthenticationPrincipal Jwt jwt,@RequestParam boolean enabled){reminders.enable(Workspace.user(jwt),enabled);}
    @PutMapping("/api/test-feed") public void consent(@AuthenticationPrincipal Jwt jwt,@RequestParam boolean enabled){feed.consent(Workspace.user(jwt),enabled);}
    @GetMapping("/api/test-feed") public List<Map<String,Object>> status(@AuthenticationPrincipal Jwt jwt){return feed.status(Workspace.user(jwt));}
    @PostMapping("/api/test-feed") public int sync(@AuthenticationPrincipal Jwt jwt){return feed.sync(Workspace.user(jwt));}
}

