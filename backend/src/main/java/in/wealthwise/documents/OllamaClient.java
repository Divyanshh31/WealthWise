package in.wealthwise.documents;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.JsonNode;
import java.net.URI;
import java.net.http.*;
import java.time.Duration;
import java.util.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

@Component
public class OllamaClient implements LlmClient {
    final HttpClient http;final ObjectMapper json;final URI base;final String model,embeddingModel;final Duration timeout;final boolean vectorEnabled;
    public OllamaClient(ObjectMapper json,@Value("${ww.ai.ollama-url:${WW_OLLAMA_URL:http://127.0.0.1:11434}}") String url,
        @Value("${ww.ai.model:${WW_MODEL:}}") String model,@Value("${ww.ai.timeout-seconds:55}") int timeout,
        @Value("${ww.ai.vector.enabled:false}") boolean vectorEnabled,@Value("${ww.ai.embedding-model:nomic-embed-text}") String embeddingModel){
        this.json=json;this.base=URI.create(url.endsWith("/")?url:url+"/");this.model=model;this.vectorEnabled=vectorEnabled;this.embeddingModel=embeddingModel;
        this.timeout=Duration.ofSeconds(Math.max(1,Math.min(120,timeout)));this.http=HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(4)).build();
    }
    public boolean available(){return model!=null&&!model.isBlank();}
    private JsonNode post(String endpoint,Object payload)throws Exception{
        var request=HttpRequest.newBuilder(base.resolve(endpoint)).timeout(timeout).header("Content-Type","application/json").POST(HttpRequest.BodyPublishers.ofString(json.writeValueAsString(payload))).build();
        var response=http.send(request,HttpResponse.BodyHandlers.ofString());
        if(response.statusCode()!=200)throw new IllegalStateException("Ollama request failed");
        return json.readTree(response.body());
    }
    @Override public Reply answer(String prompt,String question,String language,List<DocumentRepository.Chunk> excerpts)throws Exception{
        if(!available())throw new IllegalStateException("Ollama model not configured");
        var r=post("api/generate",Map.of("model",model,"prompt",prompt,"stream",false,"format","json","options",Map.of("temperature",0)));
        return new Reply("ollama",r.path("response").asText());
    }
    public record Embedding(String model,String vector,int dimensions){}
    public List<Embedding> embed(List<String> texts)throws Exception{
        if(!vectorEnabled||texts.isEmpty())return List.of();
        JsonNode array=post("api/embed",Map.of("model",embeddingModel,"input",texts)).path("embeddings");
        if(!array.isArray()||array.size()!=texts.size())throw new IllegalStateException("Invalid embedding response");
        var result=new ArrayList<Embedding>();
        for(JsonNode node:array){
            if(!node.isArray()||node.isEmpty()||node.size()>4096)throw new IllegalStateException("Invalid embedding size");
            var values=new ArrayList<String>();for(JsonNode v:node){if(!v.isNumber()||!Double.isFinite(v.doubleValue()))throw new IllegalStateException("Invalid embedding");values.add(v.asText());}
            result.add(new Embedding(embeddingModel,"["+String.join(",",values)+"]",values.size()));
        }
        return result;
    }
}

