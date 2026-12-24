package in.wealthwise.documents;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.*;
import org.springframework.stereotype.Component;
@Component
public class ExtractiveClient implements LlmClient {
    private final ObjectMapper json;
    public ExtractiveClient(ObjectMapper json){this.json=json;}
    public Reply answer(String prompt,String question,String language,List<DocumentRepository.Chunk> excerpts)throws Exception{
        var evidence=LocalAnswer.generate(question,excerpts);
        if(evidence.isEmpty())return new Reply("extractive",json.writeValueAsString(Map.of("answer","Insufficient evidence in the retrieved excerpts.","citations",List.of(),"insufficientEvidence",true)));
        var e=evidence.get();var c=e.chunk();
        return new Reply("extractive",json.writeValueAsString(Map.of("answer",e.quote(),"citations",List.of(Map.of("document",c.name(),"page",c.page(),"quote",e.quote())),"insufficientEvidence",false)));
    }
}

