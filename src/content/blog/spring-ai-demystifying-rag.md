---
title: "Spring AI 101: Demystifying RAG — Embeddings, Vector Databases, and the ETL Pipeline"
description: "Follow the path from source documents through embeddings and vector storage."
pubDate: "2026-01-21"
mediumUrl: "https://medium.com/@mohankumarsagadevan/spring-ai-101-demystifying-rag-embeddings-vector-databases-and-the-etl-pipeline-8f27ff0f88af"
tags: ["Java","RAG"]
series: "spring-ai-101"
seriesOrder: 7
---

In our previous posts, we turned our application into an agent using Tools and managed conversational state with Advisors. However, no matter how “smart” the model is, it suffers from two major limitations: it is frozen in time (knowledge cutoff), and it has no knowledge of your private enterprise data.

To solve this, we use **Retrieval Augmented Generation (RAG)**. RAG is a technique where we retrieve relevant data from our own database and “augment” the prompt with that data before sending it to the AI.

In this post, we will build the foundation of RAG: the **ETL (Extract, Transform, Load) Pipeline**. We will learn how to turn human text into machine-understandable vectors and store them in a Vector Database.

We will also learn how obtain results from Vector Database via ‘*similarity search*’, tune search results with thresholds and, crucially, how to use Spring AI’s portable **Metadata Filter API** to combine the best of semantic search with traditional SQL-like filtering.

## The Core Concept: Embeddings

Before writing code, we must understand the “magic” behind RAG: **Embeddings**.

Computers don’t understand text; they understand numbers. An **Embedding Model** takes a piece of text (like “Spring Boot is great”) and converts it into a list of floating-point numbers called a **Vector**.

Example conceptual vector:

```text
[0.12, -0.98, 0.45, ... 1536 dimensions ...]
```

The magic lies in **Semantic Similarity**. If two pieces of text represent similar concepts (e.g., “The cat sat on the mat” and “The feline rested on the rug”), their numerical vectors will be mathematically close to each other. This allows us to search our database for *meaning*, not just keywords.

## The Architecture: The ETL Pipeline

To make your documents searchable by AI, we must pass them through an ETL pipeline. Spring AI provides a rich API for each step of this process:

1.  **Extract (Reader):** Load data from PDFs, JSON, Text, or Web pages into the `Document` class.
2.  **Transform (Splitter):** Break large documents into smaller chunks to fit into the AI’s context window.
3.  **Load (Writer):** Generate embeddings and store them in a `VectorStore`.

## Step 1: Configuring the Vector Store

Spring AI supports many vector databases like **PGvector**, **Redis**, **Neo4j**, and **Milvus**. For this tutorial, we will use `SimpleVectorStore`, an in-memory implementation perfect for development and testing.

First, add the OpenAI starter (which includes the Embedding Model) and the Simple Vector Store dependency:

**Maven (**`pom.xml`**):**

```xml
<dependency>
    <groupId>org.springframework.ai</groupId>
    <artifactId>spring-ai-openai-spring-boot-starter</artifactId>
</dependency>
<!-- For production, swap this with PGVector or Redis -->
<dependency>
    <groupId>org.springframework.ai</groupId>
    <artifactId>spring-ai-spring-boot-starter-vector-store-simple</artifactId>
</dependency>
```

**Gradle** (`build.gralde`)

```groovy
implementation("org.springframework.ai:spring-ai-vector-store")
```

Configure the bean in your application:

```java
@Configuration
public class VectorStoreConfig {
    @Bean
    public VectorStore vectorStore(EmbeddingModel embeddingModel) {
        // Spring AI automatically configures the OpenAI EmbeddingModel
        // We pass it to the store so it can calculate embeddings
        return SimpleVectorStore.builder(embeddingModel).build();
    }
}
```

*Note: In a production scenario using PGVector or Redis, Spring Boot auto-configuration often handles this bean creation for you based on* `*application.properties*`*.*

## Step 2: The Ingestion Service (ETL)

Now, let’s build a service to ingest a document (e.g., a company policy manual) into our store. We will use the `TokenTextSplitter` to ensure our chunks don't exceed the AI model's token limits.

```java
@Service
public class IngestionService {
private static final Logger log = LoggerFactory.getLogger(IngestionService.class);
    private final VectorStore vectorStore;
    // Use the Value annotation to inject a document from resources
    @Value("classpath:docs/company-policy.txt")
    private Resource policyDocument;
    public IngestionService(VectorStore vectorStore) {
        this.vectorStore = vectorStore;
    }
    public void ingest() {
        // 1. Extract
        TextReader reader = new TextReader(policyDocument);
        reader.getCustomMetadata().put("filename", "company-policy.txt");
        List<Document> rawDocuments = reader.get();
        log.info("Loaded {} document(s)", rawDocuments.size());
        // 2. Transform (Split)
        // Split text into chunks of roughly 800 tokens to fit in context windows
        TokenTextSplitter splitter = new TokenTextSplitter();
        List<Document> splitDocuments = splitter.apply(rawDocuments);
        log.info("Split into {} chunks", splitDocuments.size());
        // 3. Load (Write)
        // This line calls the EmbeddingModel to turn text into vectors
        // and stores them in the DB.
        vectorStore.add(splitDocuments);
        log.info("Ingestion complete!");
    }
}
```

*Note: You need an Open-API key setup in your application.properties to use the embedding model for ETL process.*

## What just happened?

1.  **Extract:** `TextReader` read the file into a Spring AI `Document` object. We attached metadata ("filename"), which allows us to filter results later (e.g., "search only within the policy document").
2.  **Transform:** `TokenTextSplitter` chopped the long document. This is crucial because if we send too much text to the LLM, we will hit token limits or degrade performance.
3.  **Load:** `vectorStore.add()` is the heavy lifter. It called OpenAI's embedding API for every chunk, received the float arrays (vectors), and stored them.

## Step 3: Verifying with a Similarity Search

Before we even hook this up to a Chat Client, we can verify the data is searchable. The `VectorStore` interface provides a `similaritySearch` method.

```java
@RestController
public class SearchController {
private final VectorStore vectorStore;
    public SearchController(VectorStore vectorStore) {
        this.vectorStore = vectorStore;
    }
    @GetMapping("/search")
    public List<String> search(@RequestParam String query) {
        // Retrieve the top 3 most similar document chunks
        List<Document> results = vectorStore.similaritySearch(
                SearchRequest.builder()
                        .query(query)
                        .build()
        );
        return results.stream()
                .map(Document::getText)
                .toList();
    }
}
```

If you hit this endpoint with `?query=remote work policy`, the system won't look for the exact keywords. It will convert your query into a vector and mathematically find the paragraphs in your document that are semantically closest to the concept of "remote work."

### Advanced Querying: `SearchRequest`

In a production RAG application, a simple string search is rarely enough. You need control over how many results are returned (`topK`) and how relevant they must be (`similarityThreshold`).

Spring AI provides the `SearchRequest` builder for this purpose.

```java
@GetMapping("/advanced")
public List<Document> advancedSearch(@RequestParam String query) {
    
    // Build a precise search request
    SearchRequest request = SearchRequest.builder()
            .query(query)
            .topK(3)                 // Return the top 3results
            .similarityThreshold(0.7) // Only return results with >70% match
            .build();
    return vectorStore.similaritySearch(request);
}
```

-   **topK**: Controls the context window size. Too few documents, and the LLM lacks info; too many, and you distract the model (and pay more for tokens).
-   **similarityThreshold**: Acts as a noise filter. If the user asks a question unrelated to your documents, the similarity score will be low. Setting a threshold (e.g., 0.7) ensures you don’t feed irrelevant garbage to the LLM.

### The Power of Metadata Filters

Semantic search has a flaw: it ignores hard facts.

Imagine you have a document store containing employee handbooks for 2023, 2024, and 2025. If a user asks *“What is the vacation policy?”*, semantic search might return the 2023 policy because the language is “semantically” identical to the 2025 policy. You need to explicitly filter for `year == 2025`.

Spring AI solves this with a **Portable Filter Expression Language**. This allows you to write SQL-like filters that Spring AI translates into the native query language of your specific vector database (e.g., MongoDB JSON filters or Postgres `WHERE` clauses).

**String-Based Filter DSL**

You can pass filters as a string directly into the builder.

```java
SearchRequest request = SearchRequest.builder()
    .query("vacation policy")
    .filterExpression("year == 2025 && department == 'Engineering'")
    .build();
```

Supported operators include:

-   Comparison: `==`, `!=`, `>`, `>=`, `<`, `<=`
-   Logic: `AND`, `OR`, `NOT`
-   Sets: `IN`, `NIN` (not in)

**Programmatic** `FilterExpressionBuilder`

For type safety and dynamic query building, you can use the fluent API:

```java
import org.springframework.ai.vectorstore.filter.FilterExpressionBuilder;

@GetMapping("/filtered")
public List<Document> filteredSearch(@RequestParam String query, 
                                     @RequestParam int year, 
                                     @RequestParam String dept) {
    
    FilterExpressionBuilder b = new FilterExpressionBuilder();
    // specific to your metadata keys
    var expression = b.and(
            b.eq("year", year),
            b.eq("department", dept)
    ).build();
    SearchRequest request = SearchRequest.builder()
            .query(query)
            .filterExpression(expression)
            .build();
    return vectorStore.similaritySearch(request);
}
```

**Best Practice: Separation of Concerns**

In large applications, you might want to prevent services from accidentally writing to or deleting from the vector store if they only need to read. Spring AI provides the `VectorStoreRetriever` interface for this exact purpose.

```java
@RestController
public class SearchController {
private final VectorStoreRetriever retrieverStore;

    public SearchController(VectorStoreRetriever retrieverStore) {
        this.retrieverStore = retrieverStore;
    }
}
```

## Conclusion

We have successfully built the “Memory” of our AI application. We have a pipeline that reads documents, understands their semantic meaning via embeddings, and stores them for retrieval. We have also mastered the retrieval side of RAG. We can

-   Perform semantic searches using `VectorStore`.
-   Filter out noise using `similarityThreshold`.
-   Pinpoint specific data using **Metadata Filters**.

However, searching for documents isn’t the same as chatting with them. We still need to feed these retrieved documents into the LLM so it can answer questions.

In the next post, **“**[**Building a RAG Pipeline**](../spring-ai-question-answer-advisor/)**,”** we will connect this `VectorStore` to the `ChatClient` using the `QuestionAnswerAdvisor`, completing the RAG cycle to build a "Chat with your Data" application.
