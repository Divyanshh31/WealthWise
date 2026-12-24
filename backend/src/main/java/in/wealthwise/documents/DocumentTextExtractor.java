package in.wealthwise.documents;
import java.util.*;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.text.PDFTextStripper;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import in.wealthwise.common.Problems;

@Service
public class DocumentTextExtractor {
    /** Hook for a future offline OCR adapter. Disabled and no provider installed by default. */
    public interface OcrHook { List<String> extract(MultipartFile file)throws IOException; }
    private final ObjectProvider<OcrHook> ocr;private final boolean enabled;
    public DocumentTextExtractor(ObjectProvider<OcrHook> ocr,@Value("${ww.ocr.enabled:false}") boolean enabled){this.ocr=ocr;this.enabled=enabled;}
    public List<String> pages(MultipartFile file){
        try{
            if(!Objects.toString(file.getOriginalFilename(),"").toLowerCase(Locale.ROOT).endsWith(".pdf"))
                return List.of(new String(file.getBytes(),StandardCharsets.UTF_8).replace("\uFEFF",""));
            try(var pdf=Loader.loadPDF(file.getBytes())){
                if(pdf.getNumberOfPages()>60)throw new Problems.Failure(400,"TOO_MANY_PAGES");
                var result=new ArrayList<String>();var reader=new PDFTextStripper();
                for(int i=1;i<=pdf.getNumberOfPages();i++){reader.setStartPage(i);reader.setEndPage(i);result.add(reader.getText(pdf));}
                if(result.stream().allMatch(String::isBlank)&&enabled&&ocr.getIfAvailable()!=null)return ocr.getIfAvailable().extract(file);
                return result;
            }
        }catch(IOException e){throw new Problems.Failure(400,"INVALID_DOCUMENT");}
    }
}

