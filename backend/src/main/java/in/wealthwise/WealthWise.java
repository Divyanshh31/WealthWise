package in.wealthwise;
import in.wealthwise.common.Problems;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.nimbusds.jose.jwk.source.ImmutableSecret;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;
import java.util.*;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;
import org.springframework.core.env.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.oauth2.core.*;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.header.writers.StaticHeadersWriter;

@SpringBootApplication
@org.springframework.scheduling.annotation.EnableScheduling
public class WealthWise {
    public static void main(String[] args){SpringApplication.run(WealthWise.class,args);}

    @Bean SecretKey signingKey(Environment env) throws Exception {
        String raw=env.getProperty("WW_JWT_SECRET","");
        if(raw.isBlank()&&env.matchesProfiles("dev & !prod")){
            var gen=KeyGenerator.getInstance("HmacSHA256");
            gen.init(256);
            return gen.generateKey();
        }
        byte[] key;
        try{key=Base64.getDecoder().decode(raw.strip());}
        catch(IllegalArgumentException bad){throw new IllegalStateException("WW_JWT_SECRET must be valid Base64");}
        if(key.length<32)throw new IllegalStateException("Set WW_JWT_SECRET to at least 32 Base64-encoded random bytes");
        return new SecretKeySpec(key,"HmacSHA256");
    }
    @Bean JwtEncoder encoder(SecretKey key){return new NimbusJwtEncoder(new ImmutableSecret<>(key));}

    @Bean JwtDecoder decoder(SecretKey key,JdbcTemplate db){
        var decoder=NimbusJwtDecoder.withSecretKey(key).build();
        var standard=JwtValidators.createDefaultWithIssuer("wealthwise-local");
        decoder.setJwtValidator(jwt->{
            var checked=standard.validate(jwt);
            if(checked.hasErrors())return checked;
            if(jwt.getId()!=null && jwt.getExpiresAt()!=null && jwt.getExpiresAt().isAfter(java.time.Instant.now())
                && jwt.hasClaim("sid") && db.queryForObject("""
                select count(*) from auth_sessions where id=? and account=?
                and revoked_at is null and expires_at>current_timestamp
                """,Integer.class,UUID.fromString(jwt.getClaimAsString("sid")),UUID.fromString(jwt.getSubject()))==1)
                return checked;
            return OAuth2TokenValidatorResult.failure(new OAuth2Error("invalid_token"));
        });
        return decoder;
    }

    @Bean BCryptPasswordEncoder passwords(){return new BCryptPasswordEncoder(12);}

    @Bean SecurityFilterChain security(HttpSecurity http,ObjectMapper json,Environment env) throws Exception {
        var unauthenticated=(org.springframework.security.web.AuthenticationEntryPoint)
            (req,res,ex)->Problems.security(json,req,res,401);
        var forbidden=(org.springframework.security.web.access.AccessDeniedHandler)
            (req,res,ex)->Problems.security(json,req,res,403);
        // Refresh is the only cookie-authenticated route. It requires a same-origin custom header.
        return http.csrf(c->c.disable())
            .headers(h->{
                h.contentSecurityPolicy(c->c.policyDirectives("default-src 'self'; script-src 'self'; "
                    +"script-src-attr 'none'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; "
                    +"connect-src 'self'; font-src 'self'; worker-src 'self'; object-src 'none'; "
                    +"base-uri 'none'; frame-ancestors 'none'; form-action 'self'"));
                h.addHeaderWriter(new StaticHeadersWriter("Referrer-Policy","no-referrer"));
                h.addHeaderWriter(new StaticHeadersWriter("Permissions-Policy","microphone=(self), camera=(), geolocation=()"));
                if(env.matchesProfiles("prod"))h.httpStrictTransportSecurity(s->s.maxAgeInSeconds(31536000).includeSubDomains(true));
                else h.httpStrictTransportSecurity(s->s.disable());
            })
            .sessionManagement(s->s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .authorizeHttpRequests(a->{ if(env.matchesProfiles("dev & !prod"))a.requestMatchers("/swagger-ui/**","/swagger-ui.html","/v3/api-docs/**","/v3/api-docs").permitAll(); else a.requestMatchers("/swagger-ui/**","/swagger-ui.html","/v3/api-docs/**","/v3/api-docs").denyAll(); a
                .requestMatchers("/assets/**","/workbox-*.js","/overview","/transactions","/budgets","/loans","/goals","/investments","/simulator","/assistant","/insights","/family","/reports","/settings","/visual/**","/app.js","/app.css","/lang.js","/manifest.webmanifest","/sw.js","/icon*.png","/icon.svg").permitAll()
                .requestMatchers("/","/index.html","/health","/actuator/health","/error","/api/auth/register","/api/auth/login",
                    "/api/v1/notifications/unsubscribe","/api/auth/refresh","/api/auth/forgot-password","/api/auth/reset-password").permitAll()
                .anyRequest().authenticated();})
            .exceptionHandling(e->e.authenticationEntryPoint(unauthenticated).accessDeniedHandler(forbidden))
            .oauth2ResourceServer(s->s.jwt(j->{}).authenticationEntryPoint(unauthenticated).accessDeniedHandler(forbidden))
            .build();
    }
}

