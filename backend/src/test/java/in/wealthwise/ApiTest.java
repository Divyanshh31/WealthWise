package in.wealthwise;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.web.servlet.MockMvc;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties={
    "spring.datasource.url=jdbc:h2:mem:ww;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1",
    "spring.datasource.password=test"
})
@AutoConfigureMockMvc
class ApiTest {
    @Autowired MockMvc api;
    @Autowired ObjectMapper json;

    String account(String name) throws Exception {
        String body = """
            {"email":"%s@example.test","password":"demo-password-123"}
            """.formatted(name);
        api.perform(post("/api/auth/register").contentType("application/json").content(body))
            .andExpect(status().isCreated());
        var result = api.perform(post("/api/auth/login").contentType("application/json").content(body))
            .andExpect(status().isOk()).andReturn().getResponse();
        return "Bearer " + json.readTree(result.getContentAsString()).get("accessToken").asText();
    }

    @Test void anonymousAccess() throws Exception {
        api.perform(get("/health")).andExpect(status().isOk());
        api.perform(get("/api/me")).andExpect(status().isUnauthorized());
    }

    @Test void preferences() throws Exception {
        var user = account("pref");
        api.perform(get("/api/me").header("Authorization",user)).andExpect(jsonPath("$.currency").value("INR"));
        api.perform(put("/api/me/preferences").header("Authorization",user).contentType("application/json")
            .content("""
                {"language":"hi-IN","currency":"USD"}
                """)).andExpect(status().isOk());
        api.perform(get("/api/me").header("Authorization",user))
            .andExpect(jsonPath("$.currency").value("USD")).andExpect(jsonPath("$.language").value("hi-IN"));
    }

    @Test void separateAccountsAndCurrencies() throws Exception {
        var user = account("one");
        var other = account("two");
        var entry = """
            {"description":"Groceries","amount":300.75,"currency":"INR","kind":"EXPENSE","date":"2026-12-24"}
            """;
        for (var currency : new String[]{"INR","USD"})
            api.perform(post("/api/transactions").header("Authorization",user).contentType("application/json")
                .content(entry.replace("INR",currency))).andExpect(status().isCreated());
        api.perform(post("/api/transactions").header("Authorization",user).contentType("application/json")
            .content(entry.replace("300.75","-1"))).andExpect(status().isBadRequest());
        api.perform(get("/api/summary?month=2026-12").header("Authorization",user))
            .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(2))
            .andExpect(jsonPath("$[0].net").value(-300.75));
        api.perform(get("/api/transactions").header("Authorization",other))
            .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(0));
        api.perform(get("/api/summary?month=2026-11").header("Authorization",user))
            .andExpect(jsonPath("$.length()").value(0));
    }
}
