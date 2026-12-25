package in.wealthwise;
import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;
@Controller
class FrontendRoutes {
 @GetMapping({"/overview","/transactions","/budgets","/loans","/goals","/investments","/simulator","/assistant","/insights","/family","/reports","/settings"})
 String route(){return "forward:/index.html";}
}
