package in.wealthwise.reports;

import in.wealthwise.auth.AccountRepository;
import in.wealthwise.finance.*;
import in.wealthwise.finance.FinanceTypes.*;
import in.wealthwise.finance.CurrencyService.Money;
import in.wealthwise.planning.ScenarioService;
import in.wealthwise.common.Workspace;
import java.util.*;
import java.io.*;
import java.time.*;
import java.math.BigDecimal;
import java.awt.Color;
import org.apache.pdfbox.pdmodel.*;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import org.apache.pdfbox.pdmodel.font.PDType0Font;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.security.oauth2.jwt.Jwt;

@Service
public class Reports {
    final CalculationsService calculations;final FinanceService finance;final AccountRepository accounts;final ScenarioService scenarios;
    public Reports(CalculationsService calculations,FinanceService finance,AccountRepository accounts,ScenarioService scenarios){this.calculations=calculations;this.finance=finance;this.accounts=accounts;this.scenarios=scenarios;}
    private static final String[] KEYS={"Monthly report","Scope","Personal","Family","Income","Expenses","Balance","Net cash flow","Net worth","Category","Amount","Transactions","Date","Description","Original","Converted","Goals","Remaining","Debts","Next due","Monthly payment","Saved scenarios","Rate source","Rate date","Unavailable","Original currency totals"};
    private static final Map<String,String[]> TEXT=Map.of(
        "hi-IN",new String[]{"मासिक रिपोर्ट","क्षेत्र","व्यक्तिगत","परिवार","आय","खर्च","शेष","शुद्ध नकदी प्रवाह","कुल संपत्ति","श्रेणी","राशि","लेन-देन","तारीख","विवरण","मूल राशि","परिवर्तित राशि","लक्ष्य","बाकी राशि","ऋण","अगली देय तारीख","मासिक भुगतान","सहेजी गई योजनाएँ","दर का स्रोत","दर की तारीख","उपलब्ध नहीं","मूल मुद्रा की राशि"},
        "mr-IN",new String[]{"मासिक अहवाल","व्याप्ती","वैयक्तिक","कुटुंब","उत्पन्न","खर्च","शिल्लक","निव्वळ रोख प्रवाह","निव्वळ संपत्ती","श्रेणी","रक्कम","व्यवहार","तारीख","वर्णन","मूळ रक्कम","रूपांतरित रक्कम","उद्दिष्टे","शिल्लक रक्कम","कर्ज","पुढील देय तारीख","मासिक भरणा","जतन केलेल्या योजना","दर स्रोत","दर तारीख","उपलब्ध नाही","मूळ चलन एकूण"},
        "bn-IN",new String[]{"মাসিক প্রতিবেদন","পরিসর","ব্যক্তিগত","পরিবার","আয়","ব্যয়","ব্যালেন্স","নিট নগদ প্রবাহ","নিট সম্পদ","বিভাগ","পরিমাণ","লেনদেন","তারিখ","বিবরণ","মূল পরিমাণ","রূপান্তরিত পরিমাণ","লক্ষ্য","অবশিষ্ট","ঋণ","পরবর্তী তারিখ","মাসিক পেমেন্ট","সংরক্ষিত পরিকল্পনা","হার উৎস","হার তারিখ","অনুপলব্ধ","মূল মুদ্রার মোট"},
        "ta-IN",new String[]{"மாத அறிக்கை","பகுதி","தனிப்பட்ட","குடும்பம்","வருமானம்","செலவு","இருப்பு","நிகரப் பணப்புழக்கம்","நிகர மதிப்பு","வகை","தொகை","பரிவர்த்தனைகள்","தேதி","விளக்கம்","அசல் தொகை","மாற்றிய தொகை","இலக்குகள்","மீதம்","கடன்கள்","அடுத்த தவணை","மாத தவணை","சேமித்த திட்டங்கள்","விகித மூலம்","விகித தேதி","கிடைக்கவில்லை","அசல் நாணய மொத்தம்"},
        "te-IN",new String[]{"నెలవారీ నివేదిక","పరిధి","వ్యక్తిగత","కుటుంబం","ఆదాయం","ఖర్చు","నిల్వ","నికర నగదు ప్రవాహం","నికర ఆస్తి","వర్గం","మొత్తం","లావాదేవీలు","తేదీ","వివరణ","అసలు మొత్తం","మార్చిన మొత్తం","లక్ష్యాలు","మిగిలినది","రుణాలు","తదుపరి గడువు","నెలవారీ చెల్లింపు","సేవ్ చేసిన ప్రణాళికలు","రేటు మూలం","రేటు తేదీ","అందుబాటులో లేదు","అసలు కరెన్సీ మొత్తం"});
    static String tr(String lang,String key){int i=Arrays.asList(KEYS).indexOf(key);return i<0?key:TEXT.getOrDefault(lang,KEYS)[i];}
    static String category(String lang,String key){
        int i=List.of("Housing","Food","Shopping","Transport","Bills","Other").indexOf(key);if(i<0)return key;
        String[] categories=switch(lang){
            case "hi-IN"->new String[]{"आवास","भोजन","खरीदारी","परिवहन","बिल","अन्य"};
            case "mr-IN"->new String[]{"घर","अन्न","खरेदी","वाहतूक","बिले","इतर"};
            case "bn-IN"->new String[]{"বাসস্থান","খাবার","কেনাকাটা","পরিবহন","বিল","অন্যান্য"};
            case "ta-IN"->new String[]{"வீடு","உணவு","வாங்குதல்","போக்குவரத்து","கட்டணங்கள்","மற்றவை"};
            case "te-IN"->new String[]{"గృహం","ఆహారం","షాపింగ్","రవాణా","బిల్లులు","ఇతర"};
            default->new String[]{"Housing","Food","Shopping","Transport","Bills","Other"};
        };return categories[i];
    }
    private String money(Money m,String lang){if(m==null||m.amount()==null)return tr(lang,"Unavailable");
        return format(m.amount(),m.displayCurrency().name());}
    static String format(BigDecimal amount,String code){return (code.equals("INR")?"₹":code+" ")+amount.toPlainString();}
    private String rates(Money m,String lang){if(m==null)return "";return tr(lang,"Rate source")+": "+m.rateSource()+" · "+tr(lang,"Rate date")+": "+Objects.toString(m.rateDate(),"-");}
    private String subtotals(Money m,String lang){return m==null||m.combinedAvailable()?"":tr(lang,"Original currency totals")+": "+String.join(", ",m.subtotals().entrySet().stream().map(e->format(e.getValue(),e.getKey().name())).toList());}
    @Transactional(readOnly=true) public byte[] download(Jwt auth,boolean shared,YearMonth month)throws IOException{
        UUID me=Workspace.user(auth);String lang=accounts.me(me).get("language").toString();
        var d=calculations.dashboard(me,shared,month,3,null);var selected=d.selected();
        try(var doc=new PDDocument();var buffer=new ByteArrayOutputStream()){
            try(var r=new Renderer(doc,"WealthWise AI · "+tr(lang,"Monthly report"))){
                r.line(tr(lang,"Scope")+": "+tr(lang,shared?"Family":"Personal")+" · "+month+" · "+d.displayCurrency().name(),10,Renderer.MUTED);
                r.line("Synthetic demonstration · "+LocalDate.now(ZoneId.of("Asia/Kolkata")),9,Renderer.MUTED);
                for(var entry:List.of(Map.entry("Income",selected.income()),Map.entry("Expenses",selected.expenses()),Map.entry("Balance",selected.balance()),Map.entry("Net cash flow",selected.net()),Map.entry("Net worth",d.netWorth()))){
                    r.line(tr(lang,entry.getKey())+"    "+money(entry.getValue(),lang),13,Renderer.INK);
                    r.line(rates(entry.getValue(),lang),8,Renderer.MUTED);String s=subtotals(entry.getValue(),lang);if(!s.isBlank())r.line(s,9,Renderer.MUTED);
                }
                r.heading(tr(lang,"Category"));
                for(var e:selected.categories().entrySet()){
                    var ratio=selected.categoryShares().get(e.getKey());r.bar(category(lang,e.getKey()),money(e.getValue(),lang),ratio==null?0:ratio.doubleValue());
                }
                r.heading(tr(lang,"Goals"));
                for(var g:d.goals())r.line(g.name()+"    "+money(g.saved(),lang)+" / "+money(g.amount(),lang)+" · "+tr(lang,"Remaining")+": "+money(g.remaining(),lang),10,Renderer.INK);
                r.heading(tr(lang,"Debts"));
                for(var debt:d.debts())r.line(debt.name()+"    "+money(debt.amount(),lang)+" · "+tr(lang,"Monthly payment")+": "+money(debt.payment(),lang)+" · "+tr(lang,"Next due")+": "+debt.date(),10,Renderer.INK);
                r.heading(tr(lang,"Saved scenarios"));
                for(var item:scenarios.list(me,shared)){
                    var result=(com.fasterxml.jackson.databind.JsonNode)item.get("result");
                    r.line(item.get("name")+" · "+tr(lang,"Monthly payment")+": "+format(result.path("emi").decimalValue(),"INR"),10,Renderer.INK);
                }
                r.heading(tr(lang,"Transactions"));
                float[] widths={80,175,110,110};
                r.tableRow(widths,List.of(tr(lang,"Date"),tr(lang,"Description"),tr(lang,"Original"),tr(lang,"Converted")),true);
                for(var row:finance.list(Entity.TRANSACTIONS,me,shared)){
                    Transaction t=(Transaction)row.data();if(!YearMonth.from(t.date()).equals(month))continue;
                    String sign=t.kind()==TransactionKind.EXPENSE?"−":"+";
                    r.tableRow(widths,List.of(t.date().toString(),t.description(),sign+format(t.amount(),t.currency().name()),sign+money(d.transactionAmounts().get(row.id().toString()),lang)),false);
                }
            }
            doc.save(buffer);return buffer.toByteArray();
        }
    }
    static final class Renderer implements AutoCloseable {
        static final Color INK=new Color(20,30,55),MUTED=new Color(90,104,125),BLUE=new Color(49,79,219),PALE=new Color(230,237,249);
        final PDDocument doc;final String title;final List<PDType0Font> fonts=new ArrayList<>();PDPageContentStream out;float y;int page;
        record Run(PDType0Font font,String text){}
        Renderer(PDDocument doc,String title)throws IOException{this.doc=doc;this.title=title;for(String n:List.of("NotoSans","NotoSansDevanagari","NotoSansBengali","NotoSansTamil","NotoSansTelugu"))try(var in=Reports.class.getResourceAsStream("/fonts/"+n+"-Regular.ttf")){if(in==null)throw new IOException("Missing font "+n);fonts.add(PDType0Font.load(doc,in,true));}page();}
        boolean supports(PDType0Font font,String c){try{font.getStringWidth(c);return true;}catch(IOException|IllegalArgumentException e){return false;}}
        List<Run> runs(String text)throws IOException{
            var result=new ArrayList<Run>();PDType0Font current=null;StringBuilder buf=new StringBuilder();
            for(int cp:text.codePoints().toArray()){
                String c=new String(Character.toChars(cp));PDType0Font preferred=switch(Character.UnicodeScript.of(cp)){case DEVANAGARI->fonts.get(1);case BENGALI->fonts.get(2);case TAMIL->fonts.get(3);case TELUGU->fonts.get(4);case INHERITED->current==null?fonts.getFirst():current;default->fonts.getFirst();};
                if(!supports(preferred,c)){PDType0Font alternative=null;for(var font:fonts)if(supports(font,c)){alternative=font;break;}if(alternative==null){preferred=fonts.getFirst();c="[U+"+Integer.toHexString(cp).toUpperCase(Locale.ROOT)+"]";}else preferred=alternative;}
                if(preferred!=current&&buf.length()>0){result.add(new Run(current,buf.toString()));buf.setLength(0);}current=preferred;buf.append(c);
            }
            if(buf.length()>0)result.add(new Run(current,buf.toString()));return result;
        }
        float width(String text,float size)throws IOException{float w=0;for(var r:runs(text))w+=r.font().getStringWidth(r.text())*size/1000;return w;}
        void write(float x,float top,String text,float size,Color color)throws IOException{
            out.beginText();out.setNonStrokingColor(color);out.newLineAtOffset(x,top);for(var r:runs(text)){out.setFont(r.font(),size);out.showText(r.text());}out.endText();
        }
        List<String> wrap(String text,float width,float size)throws IOException{
            List<String> lines=new ArrayList<>();String cur="";
            for(String word:text.replaceAll("\\s+"," ").strip().split(" ")){
                if(word.isEmpty())continue;String next=cur.isEmpty()?word:cur+" "+word;
                if(width(next,size)<=width){cur=next;continue;}
                if(!cur.isEmpty()){lines.add(cur);cur="";}
                while(width(word,size)>width&&word.length()>1){int end=word.offsetByCodePoints(0,1);while(end<word.length()){int n=word.offsetByCodePoints(end,1);if(width(word.substring(0,n),size)>width)break;end=n;}lines.add(word.substring(0,end));word=word.substring(end);}
                cur=word;
            }
            if(!cur.isEmpty()||lines.isEmpty())lines.add(cur);return lines;
        }
        void page()throws IOException{
            if(out!=null){write(42,28,"WealthWise AI · "+page,8,MUTED);out.close();}
            page++;var p=new PDPage(PDRectangle.A4);doc.addPage(p);out=new PDPageContentStream(doc,p);y=790;write(42,y,title,18,BLUE);y-=32;
        }
        void ensure(float h)throws IOException{if(y-h<52)page();}
        void line(String text,float size,Color c)throws IOException{for(String ln:wrap(text,500,size)){ensure(size+7);write(42,y,ln,size,c);y-=size+6;}}
        void heading(String text)throws IOException{ensure(30);y-=8;line(text,13,BLUE);}
        void bar(String name,String value,double ratio)throws IOException{ensure(26);write(42,y,name,10,INK);write(190,y,value,10,INK);out.setNonStrokingColor(PALE);out.addRect(380,y-3,130,7);out.fill();out.setNonStrokingColor(BLUE);out.addRect(380,y-3,(float)(130*Math.max(0,Math.min(1,ratio))),7);out.fill();y-=22;}
        void tableRow(float[] widths,List<String> cells,boolean header)throws IOException{
            List<List<String>> lines=new ArrayList<>();int count=1;for(int i=0;i<cells.size();i++){var w=wrap(cells.get(i),widths[i]-8,9);lines.add(w);count=Math.max(count,w.size());}
            float h=count*13+8;ensure(h);float x=42;
            if(header){out.setNonStrokingColor(PALE);out.addRect(40,y-h+8,505,h);out.fill();}
            for(int i=0;i<cells.size();i++){float yy=y;for(String ln:lines.get(i)){write(x,yy,ln,9,header?BLUE:INK);yy-=13;}x+=widths[i];}
            y-=h;out.setStrokingColor(PALE);out.moveTo(42,y+6);out.lineTo(540,y+6);out.stroke();
        }
        @Override public void close()throws IOException{if(out!=null){write(42,28,"WealthWise AI · "+page,8,MUTED);out.close();}}
    }
}

