package in.wealthwise.documents;
import in.wealthwise.common.*;
import java.util.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

@Service
public class Documents {
    final DocumentRepository repo;final ScopeAccess scope;final DocumentTextExtractor extractor;final Audit audit;final OllamaClient ollama;final long cap;
    public Documents(DocumentRepository repo,ScopeAccess scope,DocumentTextExtractor extractor,Audit audit,OllamaClient ollama,@Value("${ww.ai.storage-cap-chars:2000000}") long cap){
        this.repo=repo;this.scope=scope;this.extractor=extractor;this.audit=audit;this.ollama=ollama;this.cap=cap;
    }
    public List<String> pages(MultipartFile file){return extractor.pages(file);}
    @Transactional public void index(UUID user,MultipartFile file,boolean shared){
        var s=scope.scope(user,shared,true);var text=pages(file);
        if(text.stream().mapToLong(String::length).sum()>300000||text.stream().noneMatch(x->!x.isBlank()))throw new Problems.Failure(400,"INVALID_DOCUMENT");
        String name=Objects.toString(file.getOriginalFilename(),"").strip();
        if(name.length()>200||name.isBlank())throw new Problems.Failure(400,"INVALID_DOCUMENT");
        List<DocumentChunker.Slice> chunks=new ArrayList<>();
        for(int i=0;i<text.size();i++)chunks.addAll(DocumentChunker.split(text.get(i),i+1));
        repo.lockOwner(user);if(repo.storedChars(user)+chunks.stream().mapToLong(c->c.text().length()).sum()>cap)throw new Problems.Failure(413,"DOCUMENT_STORAGE_LIMIT");
        UUID doc=repo.create(s,name);List<UUID> ids=new ArrayList<>();
        for(var c:chunks)ids.add(repo.insertChunk(s,doc,c.page(),c.text(),c.start(),c.end()));
        if(ollama.vectorEnabled&&repo.vectorAvailable()){
            // Vector embeddings are optional, generated only by the configured local model.
            for(int offset=0;offset<chunks.size();offset+=16){
                int end=Math.min(chunks.size(),offset+16);List<OllamaClient.Embedding> embeds;
                try{embeds=ollama.embed(chunks.subList(offset,end).stream().map(DocumentChunker.Slice::text).toList());}
                catch(Exception unavailable){break;}
                for(int k=0;k<embeds.size();k++){var e=embeds.get(k);repo.embedding(s,ids.get(offset+k),e.model(),e.vector());}
            }
        }
        audit.log(user,"DOCUMENT_UPLOADED",doc);
    }
    public DocumentRepository.Excerpt excerpt(UUID user,boolean shared,UUID id){
        return repo.excerpt(scope.scope(user,shared,false),id).orElseThrow(()->new Problems.Failure(404,"DOCUMENT_NOT_FOUND"));
    }

    @Transactional public void forget(UUID user,boolean shared,String name){
        var s=scope.scope(user,shared,true);
        for(var row:repo.pages(s))if(row.get("owner_id").equals(user)&&((com.fasterxml.jackson.databind.JsonNode)row.get("data")).path("name").asText().equals(name)){
            UUID id=(UUID)row.get("id");if(repo.deleteOwned(user,id))audit.log(user,"DOCUMENT_DELETED",id);
        }
    }
}

