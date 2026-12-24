package in.wealthwise.documents;
import java.util.*;
import java.util.regex.*;
public final class DocumentChunker {
    private DocumentChunker(){}
    public record Slice(int page,int start,int end,String text){}
    /** Offsets refer to the exact extracted page text. Paragraph/sentence boundaries preferred. */
    public static List<Slice> split(String raw,int page){
        var out=new ArrayList<Slice>();int start=0,max=800,preferred=500;
        while(start<raw.length()){
            while(start<raw.length()&&Character.isWhitespace(raw.charAt(start)))start++;
            if(start>=raw.length())break;
            int limit=Math.min(raw.length(),start+max);
            if(limit<raw.length()&&Character.isHighSurrogate(raw.charAt(limit-1)))limit--;
            int end=limit;
            if(limit<raw.length()){
                int boundary=-1;
                for(int i=Math.min(limit,raw.length()-1);i>=start+preferred;i--){
                    char prev=raw.charAt(i-1);
                    if((prev=='\n'&&i<raw.length()&&raw.charAt(i)=='\n')||".!?।".indexOf(prev)>=0&&Character.isWhitespace(raw.charAt(i))){boundary=i;break;}
                }
                if(boundary<0)for(int i=limit-1;i>=start+preferred;i--)if(Character.isWhitespace(raw.charAt(i))){boundary=i;break;}
                if(boundary>start)end=boundary;
            }
            while(end>start&&Character.isWhitespace(raw.charAt(end-1)))end--;
            if(end>start)out.add(new Slice(page,start,end,raw.substring(start,end)));
            if(end<=start)break;start=end;
        }
        return out;
    }
}

