package in.wealthwise.reports;
import java.io.IOException;
import java.time.YearMonth;
import org.springframework.web.bind.annotation.*;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
@RestController
public class ReportsController {
    private final Reports service;
    public ReportsController(Reports service){this.service=service;}
    @GetMapping(value="/api/report.pdf",produces="application/pdf") public byte[] download(@AuthenticationPrincipal Jwt auth,@RequestParam boolean shared,@RequestParam YearMonth month)throws IOException{return service.download(auth,shared,month);}
}

