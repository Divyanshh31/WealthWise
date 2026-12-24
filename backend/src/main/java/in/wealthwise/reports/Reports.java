package in.wealthwise.reports;
import in.wealthwise.auth.*;
import in.wealthwise.common.*;
import in.wealthwise.ledger.*;
import in.wealthwise.planning.*;


import java.io.*;
import java.util.*;
import java.time.*;
import java.math.BigDecimal;
import com.fasterxml.jackson.databind.JsonNode;
import org.apache.pdfbox.pdmodel.*;
import org.apache.pdfbox.pdmodel.font.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;

@org.springframework.stereotype.Service
class Reports {
    final Workspace ws;
    Reports(Workspace ws){this.ws=ws;}

    @Transactional

    byte[] download(Jwt auth,boolean shared,YearMonth month) throws IOException{
        UUID me=Workspace.user(auth);
        var ledger=ws.ledger(me,shared).stream().filter(r->r.get("booked_on").toString().startsWith(month.toString())).toList();
        var items=ws.items(me,shared);
        var lines=new ArrayList<String>();
        lines.add((shared?"Household":"Personal")+"   /   "+month+"   /   Generated "+LocalDate.now(ZoneId.of("Asia/Kolkata")));
        lines.add("Amounts are recorded in original currencies. No conversion applied.");
        Map<String,BigDecimal[]> totals=new TreeMap<>();
        for(var r:ledger){
            var pair=totals.computeIfAbsent(r.get("currency").toString(),k->new BigDecimal[]{BigDecimal.ZERO,BigDecimal.ZERO});
            int i="INCOME".equals(r.get("kind"))?0:1;
            pair[i]=pair[i].add(new BigDecimal(r.get("amount").toString()));
        }
        lines.add(" ");
        lines.add("MONTHLY TOTALS");
        totals.forEach((c,v)->lines.add(c+"   Income "+v[0]+"   Expenses "+v[1]+"   Net "+v[0].subtract(v[1])));
        if(ledger.isEmpty())lines.add("No transactions this month.");
        lines.add(" ");
        lines.add("CURRENT GOALS AND LIABILITIES (INR)");
        for(var item:items){
            JsonNode d=(JsonNode)item.get("data");
            String name=d.path("name").asText();
            if("goal".equals(item.get("kind"))){
                var saved=d.path("saved").decimalValue();
                for(var entry:items)if("payment".equals(entry.get("kind"))){
                    JsonNode payment=(JsonNode)entry.get("data");
                    if(payment.path("name").asText().equals(item.get("id").toString()))saved=saved.add(payment.path("amount").decimalValue());
                }
                lines.add("Goal    "+name+"    "+saved+" / "+d.get("amount"));
            }
            if(Set.of("loan","card").contains(item.get("kind")))
                lines.add("Debt    "+name+"    "+d.get("amount")+"    Next due "+d.path("date").asText());
        }
        lines.add(" ");
        lines.add("TRANSACTIONS");
        for(var r:ledger)lines.add(r.get("booked_on")+"    "+r.get("currency")+" "+r.get("amount")+"    "+r.get("kind")+"    "+r.get("description"));
        try(var doc=new PDDocument();var buffer=new ByteArrayOutputStream()){
            var bold=new PDType1Font(Standard14Fonts.FontName.HELVETICA_BOLD);
            var normal=new PDType1Font(Standard14Fonts.FontName.HELVETICA);
            for(int offset=0;offset<lines.size();offset+=33){
                var page=new PDPage();doc.addPage(page);
                try(var out=new PDPageContentStream(doc,page)){
                    out.beginText();out.setFont(bold,19);out.newLineAtOffset(42,740);
                    out.setNonStrokingColor(new java.awt.Color(49,79,219));
                    out.showText("WealthWise AI   /   Monthly report");
                    out.setFont(normal,10);out.setNonStrokingColor(new java.awt.Color(20,30,55));
                    for(var line:lines.subList(offset,Math.min(offset+33,lines.size()))){
                        out.newLineAtOffset(0,-19);
                        String safe=line.replaceAll("[^ -~]","?");
                        out.showText(safe.substring(0,Math.min(87,safe.length())));
                    }
                    out.setFont(normal,9);out.newLineAtOffset(0,-32);
                    out.showText("Page "+doc.getNumberOfPages()+"    /    For local testing. Use browser print for regional scripts and scenarios.");
                    out.endText();
                }
            }
            doc.save(buffer);return buffer.toByteArray();
        }
    }
}
