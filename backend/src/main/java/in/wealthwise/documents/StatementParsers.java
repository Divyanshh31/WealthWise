package in.wealthwise.documents;
import java.util.*;
import java.math.*;
import java.time.*;
import java.time.format.*;
import java.util.regex.*;
import org.apache.commons.csv.*;
import in.wealthwise.ledger.Ledger;

final class StatementParsers {
    static String[] csv(String line)throws Exception{try(var p=CSVParser.parse(line,CSVFormat.DEFAULT)){return p.iterator().next().values();}}
    static String header(List<String> lines){return lines.stream().filter(s->!s.isBlank()).findFirst().orElse("").toLowerCase(Locale.ROOT).replace(" ","");}
    static LocalDate date(String value){
        String s=value.strip();try{return LocalDate.parse(s);}catch(DateTimeParseException e){return LocalDate.parse(s,DateTimeFormatter.ofPattern("dd/MM/uuuu").withResolverStyle(ResolverStyle.STRICT));}
    }
    static BigDecimal number(String value){String s=value.strip().replace(",","");return s.isBlank()?BigDecimal.ZERO:new BigDecimal(s);}
    static Ledger.Entry entry(String date,String label,BigDecimal value,String currency){
        if(label.strip().isBlank()||label.strip().length()>120||value.signum()==0||value.scale()>2||value.scale()<0||value.precision()-value.scale()>16)throw new IllegalArgumentException("Invalid amount or description");
        var unit=Ledger.Unit.valueOf(currency.strip().toUpperCase(Locale.ROOT));
        if(unit==Ledger.Unit.JPY&&value.stripTrailingZeros().scale()>0)throw new IllegalArgumentException("JPY precision");
        return new Ledger.Entry(label.strip(),value.abs(),unit,value.signum()>0?Ledger.Kind.INCOME:Ledger.Kind.EXPENSE,date(date));
    }
    static BigDecimal debitCredit(BigDecimal debit,BigDecimal credit){if(debit.signum()<0||credit.signum()<0||debit.signum()==credit.signum())throw new IllegalArgumentException("Exactly one positive debit or credit required");return credit.subtract(debit);}
    static final class Generic implements StatementParser {
        public boolean supports(List<String> lines){return true;}
        public ParsedStatement parse(List<String> lines){
            var rows=new ArrayList<Parsed>();
            for(int i=0;i<lines.size();i++){String line=lines.get(i).strip();if(line.isBlank()||line.toLowerCase(Locale.ROOT).startsWith("date,"))continue;try{
                String[] cells;
                if(line.matches("^\\d{4}-\\d\\d-\\d\\d\\s.*")){
                    var m=Pattern.compile("^(\\S+)\\s+(.+?)\\s+([-+\\d.,]+)(?:\\s+([A-Z]{3}))?$").matcher(line);if(!m.matches())throw new IllegalArgumentException();
                    cells=new String[]{m.group(1),m.group(2),m.group(3),Objects.toString(m.group(4),"INR")};
                }else cells=csv(line);
                if(cells.length!=3&&cells.length!=4)throw new IllegalArgumentException();
                rows.add(new Parsed(i+1,entry(cells[0],cells[1],number(cells[2]),cells.length==4?cells[3]:"INR"),null));
            }catch(Exception e){rows.add(new Parsed(i+1,null,"INVALID_ROW"));}}
            return new ParsedStatement(rows,null,null);
        }
    }
    // Fictional layout A: no real bank branding.
    static final class SyntheticA implements StatementParser {
        public boolean supports(List<String> lines){return header(lines).equals("transactiondate,description,debit,credit,currency");}
        public ParsedStatement parse(List<String> lines){
            var rows=new ArrayList<Parsed>();boolean header=false;
            for(int i=0;i<lines.size();i++){String line=lines.get(i).strip();if(line.isBlank())continue;if(!header){header=true;continue;}
                try{String[] c=csv(line);if(c.length!=5)throw new IllegalArgumentException();rows.add(new Parsed(i+1,entry(c[0],c[1],debitCredit(number(c[2]),number(c[3])),c[4]),null));}
                catch(Exception e){rows.add(new Parsed(i+1,null,"INVALID_ROW"));}
            }return new ParsedStatement(rows,null,null);
        }
    }
    // Fictional layout B with optional opening and closing INR balances.
    static final class SyntheticB implements StatementParser {
        public boolean supports(List<String> lines){return lines.stream().map(s->s.toLowerCase(Locale.ROOT).replace(" ","")).anyMatch(s->s.equals("valuedate,narration,withdrawal,deposit,balance"));}
        public ParsedStatement parse(List<String> lines){
            var rows=new ArrayList<Parsed>();BigDecimal opening=null,closing=null;
            for(int i=0;i<lines.size();i++){String line=lines.get(i).strip();if(line.isBlank()||line.toLowerCase(Locale.ROOT).replace(" ","").equals("valuedate,narration,withdrawal,deposit,balance"))continue;
                try{String[] c=csv(line);
                    if(c[0].strip().equalsIgnoreCase("opening balance")){opening=number(c[1]);continue;}
                    if(c[0].strip().equalsIgnoreCase("closing balance")){closing=number(c[1]);continue;}
                    if(c.length!=5)throw new IllegalArgumentException();rows.add(new Parsed(i+1,entry(c[0],c[1],debitCredit(number(c[2]),number(c[3])),"INR"),null));
                    if(!c[4].isBlank())closing=number(c[4]);
                }catch(Exception e){rows.add(new Parsed(i+1,null,"INVALID_ROW"));}
            }return new ParsedStatement(rows,opening,closing);
        }
    }
}

