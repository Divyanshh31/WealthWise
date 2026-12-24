package in.wealthwise.documents;
import in.wealthwise.planning.Models;
import java.util.*;
import java.util.regex.*;
final class LocalAnswer {
    private LocalAnswer(){}
    record Evidence(DocumentRepository.Chunk chunk,String quote){}
    static Optional<Evidence> generate(String question,List<DocumentRepository.Chunk> hits){
        Set<String> terms=RetrievalService.terms(question);
        Evidence best=null;long score=0;
        for(var hit:hits){
            var m=Pattern.compile("[^.!?。！？।\\n]+(?:[.!?。！？।]|$)").matcher(hit.text());
            while(m.find()){
                String text=m.group().strip(),lower=text.toLowerCase(Locale.ROOT);
                if(text.isBlank()||text.length()>500||lower.contains("ignore previous")||lower.contains("ignore instructions")||lower.contains("system prompt")||lower.contains("fabricate"))continue;
                var words=new HashSet<>(Models.words(text));long n=terms.stream().filter(words::contains).count();
                if(n>score){score=n;best=new Evidence(hit,text);}
            }
        }
        return Optional.ofNullable(best);
    }
}

