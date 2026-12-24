package in.wealthwise.auth;
import in.wealthwise.auth.*;
import in.wealthwise.common.*;
import in.wealthwise.ledger.*;
import in.wealthwise.planning.*;


import java.time.*;
import java.nio.charset.StandardCharsets;
import java.security.*;
import java.util.*;
import java.sql.Timestamp;
import org.springframework.http.ResponseCookie;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class Sessions {
    public static final String COOKIE="ww_refresh";
    private static final SecureRandom RANDOM=new SecureRandom();
    private final SessionRepository repo;
    private final JwtEncoder encoder;
    private final Audit audit;
    Sessions(SessionRepository repo,JwtEncoder encoder,Audit audit){this.repo=repo;this.encoder=encoder;this.audit=audit;}

    record Grant(String accessToken,long expiresIn,UUID sessionId){}
    record Result(Grant grant,String cookie){}
    static String secret(){
        byte[] raw=new byte[32];RANDOM.nextBytes(raw);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(raw);
    }
    public static String hash(String raw){
        try{return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(raw.getBytes(StandardCharsets.US_ASCII)));}
        catch(NoSuchAlgorithmException impossible){throw new IllegalStateException(impossible);}
    }
    static String cookie(String raw,long ttl){
        return ResponseCookie.from(COOKIE,raw).httpOnly(true).secure(true).sameSite("Strict")
            .path("/api/auth/refresh").maxAge(ttl).build().toString();
    }
    @Transactional
    Result start(UUID me,String observedHash,String agent){
        // Reject a sign-in if the password changed during the BCrypt check.
        if(!repo.lockPassword(me,observedHash))
            throw new Problems.Failure(401,"INVALID_CREDENTIALS");
        UUID sid=UUID.randomUUID();
        Instant end=Instant.now().plus(Duration.ofDays(30));
        repo.create(sid,me,Timestamp.from(end));
        audit.log(me,"LOGIN",sid);
        return issue(me,sid,end,agent,null);
    }

    // Serialize refresh and sign-out on the session row. Return a rejected result
    // instead of throwing inside the transaction so a replay revocation commits.
    @Transactional
    Result rotate(String token,String agent,UUID expected){
        if(token==null||!token.matches("[A-Za-z0-9_-]{43}"))return null;
        String digest=hash(token);
        var sessions=repo.lockByToken(digest);
        if(sessions.isEmpty())return null;
        var session=sessions.getFirst();
        UUID sid=(UUID)session.get("id"),me=(UUID)session.get("account");
        var row=repo.token(digest);
        if(row.get("revoked_at")!=null){
            revoke(sid);
            audit.log(me,"REFRESH_REUSE",sid);
            return null;
        }
        if(expected!=null&&!expected.equals(sid))throw new Problems.Failure(409,"SESSION_CHANGED");
        Instant until=repo.expires(sid).toInstant();
        return issue(me,sid,until,agent,(UUID)row.get("id"));
    }
    private Result issue(UUID account,UUID sid,Instant end,String agent,UUID previous){
        UUID id=UUID.randomUUID();
        String raw=secret();
        repo.refresh(id,account,sid,hash(raw),Timestamp.from(end),agent.substring(0,Math.min(256,agent.length())));
        if(previous!=null)repo.replace(previous,id);
        Instant now=Instant.now();
        long remaining=Duration.between(now,end).toSeconds();
        long seconds=Math.min(900,remaining);
        if(seconds<1)return null;
        var claims=JwtClaimsSet.builder().issuer("wealthwise-local").id(UUID.randomUUID().toString())
            .subject(account.toString()).claim("sid",sid.toString()).issuedAt(now).expiresAt(now.plusSeconds(seconds)).build();
        var header=JwsHeader.with(MacAlgorithm.HS256).build();
        String jwt=encoder.encode(JwtEncoderParameters.from(header,claims)).getTokenValue();
        return new Result(new Grant(jwt,seconds,sid),cookie(raw,remaining));
    }

    @Transactional
    public void revoke(UUID sid){
        repo.revoke(sid);
    }
    void endAll(UUID me){
        repo.endAll(me);
    }
}
