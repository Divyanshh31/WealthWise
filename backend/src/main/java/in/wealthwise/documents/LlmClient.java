package in.wealthwise.documents;
import java.util.List;
public interface LlmClient {
    record Reply(String provider,String output){}
    Reply answer(String prompt,String question,String language,List<DocumentRepository.Chunk> excerpts) throws Exception;
}

