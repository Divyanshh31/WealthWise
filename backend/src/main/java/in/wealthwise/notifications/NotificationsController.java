package in.wealthwise.notifications;
import in.wealthwise.common.Workspace;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.time.LocalTime;
import java.util.*;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
@RestController
public class NotificationsController {
 final NotificationService notifications;final TestFeed feed;
 public NotificationsController(NotificationService notifications,TestFeed feed){this.notifications=notifications;this.feed=feed;}
 public record Pref(boolean due,boolean budget,boolean goal,@NotNull LocalTime sendTime,@NotBlank @Size(max=64) String timezone){}
 @GetMapping("/api/reminders") public Map<String,Object> reminders(@AuthenticationPrincipal Jwt jwt){return notifications.legacyStatus(Workspace.user(jwt));}
 @PutMapping("/api/reminders") public void enable(@AuthenticationPrincipal Jwt jwt,@RequestParam boolean enabled){notifications.legacyEnable(Workspace.user(jwt),enabled);}
 @GetMapping("/api/v1/notifications") public List<Map<String,Object>> inbox(@AuthenticationPrincipal Jwt jwt){return notifications.inbox(Workspace.user(jwt));}
 @PatchMapping("/api/v1/notifications/{id}/read") public void markRead(@AuthenticationPrincipal Jwt jwt,@PathVariable UUID id){notifications.markRead(Workspace.user(jwt),id);}
 @GetMapping("/api/v1/notifications/preferences") public NotificationRepository.Preferences prefs(@AuthenticationPrincipal Jwt jwt){return notifications.preferences(Workspace.user(jwt));}
 @PutMapping("/api/v1/notifications/preferences") public void prefs(@AuthenticationPrincipal Jwt jwt,@Valid @RequestBody Pref body){notifications.preferences(Workspace.user(jwt),new NotificationRepository.Preferences(body.due(),body.budget(),body.goal(),body.sendTime(),body.timezone()));}
 @GetMapping(value="/api/v1/notifications/unsubscribe",produces="text/html") public String confirm(@RequestParam String token){
  if(!token.matches("[A-Za-z0-9_-]{43}"))throw new in.wealthwise.common.Problems.Failure(400,"INVALID_UNSUBSCRIBE_TOKEN");
  return "<!doctype html><html><body><h1>WealthWise notifications</h1><p>Confirm to unsubscribe from this notification type.</p><form method='post' action='/api/v1/notifications/unsubscribe'><input type='hidden' name='token' value='"+token+"'><button>Unsubscribe</button></form></body></html>";
 }
 @PostMapping(value="/api/v1/notifications/unsubscribe",produces="text/html") public String unsubscribe(@RequestParam String token){notifications.unsubscribe(token);return "<!doctype html><html><body><h1>Unsubscribed</h1><p>Your notification preference has been updated.</p></body></html>";}
 @PutMapping("/api/test-feed") public void consent(@AuthenticationPrincipal Jwt jwt,@RequestParam boolean enabled){feed.consent(Workspace.user(jwt),enabled);}
 @GetMapping("/api/test-feed") public List<Map<String,Object>> status(@AuthenticationPrincipal Jwt jwt){return feed.status(Workspace.user(jwt));}
 @PostMapping("/api/test-feed") public int sync(@AuthenticationPrincipal Jwt jwt){return feed.sync(Workspace.user(jwt));}
}

