package in.wealthwise.common;
import in.wealthwise.finance.FinanceTypes.Entity;
import io.swagger.v3.core.converter.ModelConverters;
import io.swagger.v3.core.util.Json;
import io.swagger.v3.oas.models.*;
import io.swagger.v3.oas.models.media.*;
import io.swagger.v3.oas.models.parameters.*;
import io.swagger.v3.oas.models.responses.*;
import io.swagger.v3.oas.models.security.*;
import java.util.*;
import org.springdoc.core.customizers.OpenApiCustomizer;
import org.springframework.context.annotation.*;

@Configuration @Profile("dev & !prod")
public class OpenApiConfig {
    private static Schema<?> ref(String name){return new Schema<>().$ref("#/components/schemas/"+name);}
    private static Schema<?> array(Schema<?> element){return new ArraySchema().items(element);}
    private static Schema<?> row(String payload){
        var r=new ObjectSchema();
        r.addProperty("id",new UUIDSchema());r.addProperty("ownerId",new UUIDSchema());r.addProperty("family",new UUIDSchema().nullable(true));
        r.addProperty("createdAt",new DateTimeSchema());r.addProperty("updatedAt",new DateTimeSchema());r.addProperty("version",new IntegerSchema().format("int64"));r.addProperty("data",ref(payload));
        return r;
    }
    private static void response(Operation op,String code,Schema<?> schema){
        if(op==null)return;if(op.getResponses()==null)op.setResponses(new ApiResponses());
        op.getResponses().addApiResponse(code,new ApiResponse().description(code.equals("201")?"Created":"Success").content(new Content().addMediaType("application/json",new MediaType().schema(schema))));
        if(code.equals("201"))op.getResponses().remove("200");
    }
    private static void request(Operation op,Schema<?> schema){if(op!=null)op.setRequestBody(new RequestBody().required(true).content(new Content().addMediaType("application/json",new MediaType().schema(schema))));}
    @Bean OpenApiCustomizer wealthWiseContracts(){
        return api->{
            if(api.getComponents()==null)api.setComponents(new Components());
            api.getComponents().addSecuritySchemes("bearerAuth",new SecurityScheme().type(SecurityScheme.Type.HTTP).scheme("bearer").bearerFormat("JWT"));
            api.addSecurityItem(new SecurityRequirement().addList("bearerAuth"));
            if(api.getPaths()==null)return;
            var generic=api.getPaths().entrySet().stream().filter(e->e.getKey().contains("{resource")).toList();
            for(Entity entity:Entity.values()){
                String payload=entity.type.getSimpleName();ModelConverters.getInstance().readAll(entity.type).forEach(api.getComponents()::addSchemas);
                String rowName=payload+"Row";api.getComponents().addSchemas(rowName,row(payload));
                for(var source:generic){
                    String path=source.getKey();int start=path.indexOf("{resource"),end=path.indexOf('}',start);
                    if(end<0)continue;String concrete=path.substring(0,start)+entity.path+path.substring(end+1);
                    PathItem item=Json.mapper().convertValue(source.getValue(),PathItem.class);
                    if(item.getParameters()!=null)item.getParameters().removeIf(p->"resource".equals(p.getName()));
                    for(Operation op:item.readOperations()){
                        if(op.getParameters()!=null)op.getParameters().removeIf(p->"resource".equals(p.getName())||entity!=Entity.TRANSACTIONS&&Set.of("from","to","category","kind","currency","q","sort","cursor","size").contains(p.getName()));
                        if(op.getOperationId()!=null)op.setOperationId(op.getOperationId()+"_"+entity.path.replace('-','_'));
                    }
                    if(!path.contains("/{id}")){
                        Schema<?> list=entity==Entity.TRANSACTIONS?new ObjectSchema().addProperty("items",array(ref(rowName))).addProperty("nextCursor",new StringSchema().nullable(true)):array(ref(rowName));
                        response(item.getGet(),"200",list);request(item.getPost(),ref(payload));response(item.getPost(),"201",ref(rowName));
                    }else if(!path.endsWith("/scope")){
                        response(item.getGet(),"200",ref(rowName));request(item.getPut(),new ComposedSchema().addAllOfItem(ref(payload)).addAllOfItem(new ObjectSchema().addProperty("version",new IntegerSchema().format("int64"))));response(item.getPut(),"200",ref(rowName));
                    }else response(item.getPatch(),"200",ref(rowName));
                    if(!api.getPaths().containsKey(concrete))api.getPaths().addPathItem(concrete,item);
                }
            }
            generic.forEach(g->api.getPaths().remove(g.getKey()));
            for(String path:List.of("/api/auth/login","/api/auth/register","/api/auth/refresh","/api/auth/forgot-password","/api/auth/reset-password")){
                PathItem item=api.getPaths().get(path);if(item!=null)item.readOperations().forEach(op->op.setSecurity(List.of()));
            }
        };
    }
}

