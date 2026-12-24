package in.wealthwise.auth;
import in.wealthwise.common.*;
import in.wealthwise.ledger.Ledger;
import jakarta.servlet.http.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import org.springframework.http.*;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController
public class Accounts {
    private final AccountService service;
    public Accounts(AccountService service){this.service=service;}
    static boolean fits(String text){return text!=null&&text.getBytes(StandardCharsets.UTF_8).length<=72;}
    record Credentials(@Email @NotBlank @Size(max=254) String email,@NotBlank @Size(min=12,max=72) String password,boolean demo){
        @AssertTrue(message="Use at most 72 UTF-8 bytes") public boolean isWithinByteLimit(){return fits(password);}
        String normalized(){return email.toLowerCase(Locale.ROOT);}
    }
    record Preferences(@NotNull @Pattern(regexp="en-IN|hi-IN|ta-IN|te-IN|bn-IN|mr-IN") String language,@NotNull Ledger.Unit currency){}
    record Address(@NotBlank @Size(max=254) @Email String email){}
    record Code(@NotBlank @Pattern(regexp="[A-Za-z0-9_-]{43}") String code){}
    record Reset(@NotBlank @Pattern(regexp="[A-Za-z0-9_-]{43}") String code,@NotBlank @Size(min=12,max=72) String password){
        @AssertTrue public boolean isWithinByteLimit(){return fits(password);}
    }
    record Change(@NotBlank @Size(max=72) String currentPassword,@NotBlank @Size(min=12,max=72) String password){
        @AssertTrue public boolean isWithinByteLimit(){return fits(password)&&fits(currentPassword);}
    }
    record Delete(@NotBlank @Size(max=72) String currentPassword,@NotBlank @Pattern(regexp="DELETE") String confirmation){
        @AssertTrue public boolean isWithinByteLimit(){return fits(currentPassword);}
    }
    @GetMapping("/health") Map<String,String> health(){return service.health();}
    @PostMapping("/api/auth/register") @ResponseStatus(HttpStatus.CREATED)
    void register(@Valid @RequestBody Credentials body,HttpServletRequest req){service.register(body,req.getRemoteAddr());}
    private ResponseEntity<Sessions.Grant> reply(Sessions.Result result){return ResponseEntity.ok().header(HttpHeaders.SET_COOKIE,result.cookie()).body(result.grant());}
    @PostMapping("/api/auth/login")
    ResponseEntity<Sessions.Grant> login(@Valid @RequestBody Credentials body,HttpServletRequest req){return reply(service.login(body,req.getRemoteAddr(),Objects.toString(req.getHeader("User-Agent"),"")));}
    @PostMapping("/api/auth/refresh")
    ResponseEntity<Sessions.Grant> refresh(@CookieValue(name=Sessions.COOKIE,required=false) String token,
        @RequestHeader(name="X-WW-Refresh",required=false) String marker,@RequestHeader(name="X-WW-Session",required=false) UUID expected,HttpServletRequest req,HttpServletResponse res){
        if(!"1".equals(marker)||!"same-origin".equals(Objects.toString(req.getHeader("Sec-Fetch-Site"),"same-origin")))throw new Problems.Failure(403,"REFRESH_ORIGIN");
        var result=service.refresh(token,Objects.toString(req.getHeader("User-Agent"),""),expected);
        if(result==null){clear(res);throw new Problems.Failure(401,"REFRESH_INVALID");}
        return reply(result);
    }
    private void clear(HttpServletResponse res){res.addHeader(HttpHeaders.SET_COOKIE,Sessions.cookie("",0));}
    @PostMapping("/api/logout") void revoke(@AuthenticationPrincipal Jwt jwt,HttpServletResponse res){service.revoke(UUID.fromString(jwt.getClaimAsString("sid")));clear(res);}
    @GetMapping("/api/me") Map<String,Object> me(@AuthenticationPrincipal Jwt jwt){return service.me(Workspace.user(jwt));}
    @PutMapping("/api/me/preferences") void update(@AuthenticationPrincipal Jwt jwt,@Valid @RequestBody Preferences body){service.preferences(Workspace.user(jwt),body);}
    @PostMapping("/api/me/verification") @ResponseStatus(HttpStatus.ACCEPTED) void resend(@AuthenticationPrincipal Jwt jwt,HttpServletRequest req){service.resend(Workspace.user(jwt),req.getRemoteAddr());}
    @PostMapping("/api/me/verify") void verify(@AuthenticationPrincipal Jwt jwt,@Valid @RequestBody Code body){service.verify(Workspace.user(jwt),body.code());}
    @PostMapping("/api/auth/forgot-password") @ResponseStatus(HttpStatus.ACCEPTED) void forgot(@Valid @RequestBody Address address,HttpServletRequest req){service.forgot(address.email(),req.getRemoteAddr());}
    @PostMapping("/api/auth/reset-password") void reset(@Valid @RequestBody Reset body,HttpServletRequest req){service.reset(body,req.getRemoteAddr());}
    @PostMapping("/api/me/password") void change(@AuthenticationPrincipal Jwt jwt,@Valid @RequestBody Change body,HttpServletRequest req,HttpServletResponse res){service.change(Workspace.user(jwt),body,req.getRemoteAddr());clear(res);}
    @DeleteMapping("/api/me") void delete(@AuthenticationPrincipal Jwt jwt,@Valid @RequestBody Delete body,HttpServletRequest req,HttpServletResponse res){service.delete(Workspace.user(jwt),body,req.getRemoteAddr());clear(res);}
}

