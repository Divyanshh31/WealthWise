package in.wealthwise.notifications;
import java.util.*;
import org.thymeleaf.TemplateEngine;
import org.thymeleaf.context.Context;
import org.thymeleaf.templateresolver.ClassLoaderTemplateResolver;
import org.thymeleaf.templatemode.TemplateMode;
import org.springframework.stereotype.Component;
@Component
public class NotificationTemplates {
 final TemplateEngine html=engine(TemplateMode.HTML),text=engine(TemplateMode.TEXT);
 private static TemplateEngine engine(TemplateMode mode){var r=new ClassLoaderTemplateResolver();r.setPrefix("notification-templates/");r.setSuffix(mode==TemplateMode.HTML?".html":".txt");r.setTemplateMode(mode);r.setCharacterEncoding("UTF-8");var e=new org.thymeleaf.spring6.SpringTemplateEngine();e.setTemplateResolver(r);return e;}
 public record Message(String subject,String text,String html){}
 public Message render(String lang,String type,List<String> details,String link){
  var labels=switch(lang){
   case "hi-IN"->new String[]{"आगामी भुगतान","बजट चेतावनी","बचत लक्ष्य","दैनिक समीक्षा","सदस्यता समाप्त करें"};
   case "mr-IN"->new String[]{"आगामी देयके","बजेट सूचना","बचत उद्दिष्टे","दैनिक आढावा","सदस्यता रद्द करा"};
   case "bn-IN"->new String[]{"আসন্ন পেমেন্ট","বাজেট সতর্কতা","সঞ্চয়ের লক্ষ্য","দৈনিক পর্যালোচনা","সাবস্ক্রিপশন বাতিল"};
   case "ta-IN"->new String[]{"வரவிருக்கும் தவணைகள்","பட்ஜெட் எச்சரிக்கை","சேமிப்பு இலக்குகள்","தினசரி மதிப்பாய்வு","குழுவிலகு"};
   case "te-IN"->new String[]{"రాబోయే చెల్లింపులు","బడ్జెట్ హెచ్చరిక","పొదుపు లక్ష్యాలు","రోజువారీ సమీక్ష","చందాను రద్దు చేయండి"};
   default->new String[]{"Upcoming payments","Budget alert","Savings goals","Daily review","Unsubscribe"};};
  int slot=switch(type){case "DUE"->0;case "BUDGET"->1;case "GOAL"->2;default->3;};String subject="WealthWise · "+labels[slot];
  Context c=new Context(Locale.forLanguageTag(lang));c.setVariable("subject",subject);c.setVariable("details",details);c.setVariable("unsubscribe",labels[4]);c.setVariable("link",link);
  return new Message(subject,text.process("notice",c),html.process("notice",c));
 }
}
