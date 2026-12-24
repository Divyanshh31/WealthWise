package in.wealthwise.documents;
import in.wealthwise.common.ScopeAccess;
import in.wealthwise.planning.Models;
import java.util.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class RetrievalService {
    final DocumentRepository repo;final ScopeAccess scope;final OllamaClient ollama;
    public RetrievalService(DocumentRepository repo,ScopeAccess scope,OllamaClient ollama){this.repo=repo;this.scope=scope;this.ollama=ollama;}
    static Set<String> terms(String q){
        var words=new LinkedHashSet<>(Models.words(q));
        words.removeAll(List.of("what","when","how","the","my","is","on","a","and","of","in","i","do","to","for","this","are","does","can","an","it","please","tell","me","क्या","कितना","कितनी","है","के","का","की"));
        return new LinkedHashSet<>(words.stream().limit(25).toList());
    }
    public record Retrieval(List<DocumentRepository.Chunk> chunks,String mode,boolean vectorRequested,boolean vectorUsed){}
    @Transactional(readOnly=true)
    public Retrieval retrieve(UUID user,boolean shared,String question){
        var s=scope.scope(user,shared,false);var text=repo.ranked(s,terms(question),6);
        if(!ollama.vectorEnabled)return new Retrieval(text.stream().limit(4).toList(),repo.postgres()?"postgres-fts":"h2-token",false,false);
        if(!repo.vectorAvailable())return new Retrieval(text.stream().limit(4).toList(),repo.postgres()?"postgres-fts (vector unavailable)":"h2-token",true,false);
        try{
            var embedding=ollama.embed(List.of(question)).getFirst();var vectors=repo.vectors(s,embedding.model(),embedding.vector(),embedding.dimensions(),6);
            return new Retrieval(fuse(text,vectors),"reciprocal-rank-fusion",true,!vectors.isEmpty());
        }catch(Exception e){return new Retrieval(text.stream().limit(4).toList(),"postgres-fts (embedding unavailable)",true,false);}
    }
    private static List<DocumentRepository.Chunk> fuse(List<DocumentRepository.Chunk> text,List<DocumentRepository.Chunk> vector){
        Map<UUID,DocumentRepository.Chunk> chunks=new HashMap<>();Map<UUID,Double> scores=new HashMap<>();
        for(var rows:List.of(text,vector))for(int i=0;i<rows.size();i++){var r=rows.get(i);chunks.put(r.id(),r);scores.merge(r.id(),1.0/(60+i+1),Double::sum);}
        return scores.keySet().stream().sorted(Comparator.<UUID>comparingDouble(scores::get).reversed().thenComparing(Comparator.naturalOrder())).limit(4).map(id->{var r=chunks.get(id);return new DocumentRepository.Chunk(r.id(),r.documentId(),r.name(),r.page(),r.charStart(),r.charEnd(),r.text(),scores.get(id));}).toList();
    }
}

