package in.wealthwise.common;
import jakarta.servlet.*;
import jakarta.servlet.http.*;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;
import java.io.IOException;
import java.util.Set;
@Component
public class LegacyDeprecationFilter extends OncePerRequestFilter {
    @Override protected void doFilterInternal(HttpServletRequest req,HttpServletResponse res,FilterChain chain)throws ServletException,IOException{
        String path=req.getRequestURI();
        if(Set.of("/api/transactions","/api/ledger","/api/items","/api/workspace").contains(path)||path.startsWith("/api/records/"))
            res.setHeader("Deprecation","@1798070400");
        chain.doFilter(req,res);
    }
}

