---
title: "LangChain4j 101: Chat with Your Data: Building a Basic RAG Pipeline"
description: "Connect a Java chatbot to documents with retrieval-augmented generation."
pubDate: "2026-01-27"
mediumUrl: "https://medium.com/@mohankumarsagadevan/langchain4j-101-chat-with-your-data-building-a-basic-rag-pipeline-fcd23f37cb95"
tags: ["Java","RAG"]
series: "langchain4j-101"
seriesOrder: 6
---

In our [previous](../langchain4j-model-context-protocol/) posts, we built a chatbot that can connect to external tools via MCP. However, if you ask it about your company’s internal vacation policy or the specifics of a private legal contract, it will hallucinate or simply say, “I don’t know.”

This is because LLMs are frozen in time and trained on public data. They don’t know *your* data.

To fix this, we use **Retrieval-Augmented Generation (RAG)**. RAG is the process of retrieving relevant information from your own data sources and feeding it to the LLM along with the user’s query,.

In this post, we will build a complete RAG pipeline using LangChain4j, covering:

1.  **Ingestion (ETL):** Loading, splitting, and embedding documents.
2.  **Retrieval:** Finding the right data using vector similarity.
3.  **Generation:** Seamlessly injecting that data into the `@AiService`.

## Part 1: The Ingestion Pipeline (ETL)

Before we can search our documents, we must prepare them. LLMs cannot read a 500-page PDF in one go due to context window limits. We need to break the document down into smaller, searchable pieces called **Embeddings**.

An **Embedding** is a list of numbers (a vector) that represents the *meaning* of a piece of text. If two pieces of text have similar meanings, their vectors will be close together mathematically,.

Here is how we build the ingestion pipeline in LangChain4j:

`RagConfig.java`

```java
@Configuration
public class RagConfig {

    @Bean
    public EmbeddingModel embeddingModel(){
        // Create the Embedding Model
        // This model converts text into vectors.
        // You can use OpenAI, VertexAI, or a local in-process model (like all-minilm).
        // We use a local, free model to turn text into numbers (embeddings).
        return new AllMiniLmL6V2EmbeddingModel();
    }

    @Bean
    public EmbeddingStore<TextSegment> embeddingStore(){
        // Create the Embedding Store (Vector Database)
        // For this tutorial, we use an in-memory store.
        // In production, you would use MongoDB Atlas, Pinecone, or PgVector [6].
        return new InMemoryEmbeddingStore<>();
    }

    @Bean
    public EmbeddingStoreIngestor ingestor(EmbeddingModel embeddingModel, EmbeddingStore<TextSegment> embeddingStore) {
        // 1. Split into Chunks
        // We use a Recursive splitter to try and keep paragraphs together [5].
        // 300 tokens per chunk, with an overlap of 20 tokens to preserve context at the edges.
        DocumentSplitter splitter = DocumentSplitters.recursive(100, 10);

        // 2. Configure the Ingestor
        // LangChain4j provides a utility to wire this all together.
        return EmbeddingStoreIngestor.builder()
                .documentSplitter(splitter)
                .embeddingModel(embeddingModel)
                .embeddingStore(embeddingStore)
                .build();
    }
}
```

**Note:** * add ‘dev.langchain4j:langchain4j-embeddings-all-minilm-l6-v2’ package to include ‘AllMiniLmL6V2EmbeddingModel’ model*

`RagDataLoader.java`

```java
@Component
public class RagDataLoader implements ApplicationRunner {

    @Value("classpath:docs/company-policy.txt")
    private Resource policyResource;

    private final EmbeddingStoreIngestor ingestor;

    // Spring injects the Ingestor (which you configured in your Config class)
    public RagDataLoader(EmbeddingStoreIngestor ingestor) {
        this.ingestor = ingestor;
    }

    @Override
    public void run(ApplicationArguments args) throws IOException {
        System.out.println("🚀 Loading RAG documents...");

        // 1. Load the Document
        // LangChain4j has loaders for File, URL, S3, etc.
        Document document = FileSystemDocumentLoader.loadDocument(policyResource.getFile().getPath());
        // set Metadata
        document.metadata().putAll(Map.of("year", "2025", "department", "HR"));

        // 2. Ingest (Split -> Embed -> Store)
        ingestor.ingest(document);

        System.out.println("✅ RAG Ingestion Complete!");
    }
}
```

**What just happened?** The `EmbeddingStoreIngestor` bean created in config class took your text file, sliced it into small segments, calculated the vector for each segment, and stored both the text and the vector in the `EmbeddingStore`.

## Part 2: Retrieving Relevant Data

Now that our data is indexed, we need a way to search it. In LangChain4j, this is handled by the `ContentRetriever`.

The retriever is responsible for taking a user’s query (e.g., “How many sick days do I get?”), converting it into a vector, and finding the most similar segments in our store,.

```java
ContentRetriever contentRetriever = EmbeddingStoreContentRetriever.builder()
    .embeddingStore(embeddingStore) // The store we populated above
    .embeddingModel(embeddingModel) // The same model used for ingestion
    .maxResults(2)                  // Only bring back the top 2 matches
    .minScore(0.7)                  // Ignore irrelevant results (score 0.0 to 1.0)
    .build();
```

### Advanced: Metadata Filtering

Sometimes semantic similarity isn’t enough. You might want to search for “contracts” but *only* for a specific user or year. LangChain4j supports **Metadata Filtering** during retrieval,.

```java
// Example: Only search documents where "author" is "Alice" or "Bob"

// Define a filter: Department must be HR AND year must be 2023
Filter metadataFilter = metadataKey("author").isIn("Alice", "Bob");

ContentRetriever filteredRetriever = EmbeddingStoreContentRetriever.builder()
    .embeddingStore(embeddingStore)
    .embeddingModel(embeddingModel)
    .filter(metadataFilter)
    .build();
```

## Part 3: connecting to `@AiService`

This is where LangChain4j shines. We don’t need to manually paste the retrieved text into a prompt string. We simply attach the `ContentRetriever` to our declarative AI Service,.

**1\. The Interface**

```java
@AiService
public interface EmployeeAssistant {
    @SystemMessage("You are a helpful HR assistant. Answer using the provided context.")
    String chat(String userMessage);
}
```

**2\. The Wiring**

```java
@RestController
@RequestMapping("/rag")
public class RagController {
    private final EmployeeAssistant assistant;

    public RagController(ChatModel chatModel, EmbeddingModel embeddingModel,
                         EmbeddingStore<TextSegment> embeddingStore) {
        ContentRetriever contentRetriever = EmbeddingStoreContentRetriever.builder()
                .embeddingStore(embeddingStore) // The store we populated above
                .embeddingModel(embeddingModel) // The same model used for ingestion
                .maxResults(2)                  // Only bring back the top 2 matches
                .minScore(0.7)                  // Ignore irrelevant results (score 0.0 to 1.0)
                .build();

        // Build the AI Service
        // AiServices magically glues the ChatModel and the Retriever together.
        this.assistant = AiServices.builder(EmployeeAssistant.class)
                .chatModel(chatModel)
                .contentRetriever(contentRetriever)
                .build();
    }

    // Gets relevant document chunks based on matching search query, passes as context to LLM and gets the result
    @GetMapping("/chat")
    public String chat(@RequestParam String query) {
        return assistant.chat(query);
    }
}
```

**3\. The Execution** When you call `assistant.chat("Can I carry over my vacation days?")`, LangChain4j performs the following dance automatically:

1.  **Embeds** your question.
2.  **Searches** the `EmbeddingStore` for relevant policy chunks.
3.  **Injects** those chunks into the prompt as “Context.”
4.  **Sends** the augmented prompt to the LLM.
5.  **Returns** the answer grounded in your data.

## Production Tip: Vector Stores

While `InMemoryEmbeddingStore` is great for tutorials, your data will vanish when the app restarts. For production, you need a persistent Vector Database.

LangChain4j supports over 15 stores, including **MongoDB Atlas**, **PostgreSQL (pgvector)**, and **Redis**. Switching is as easy as changing one line of code:

```java
// Switch from InMemory to MongoDB
EmbeddingStore<TextSegment> store = MongoDbEmbeddingStore.builder()
    .fromClient(mongoClient)
    .databaseName("my_db")
    .collectionName("vectors")
    .indexName("vector_index")
    .build();
```

## Summary

We have successfully grounded our AI in reality.

-   **ETL Pipeline:** We parsed and embedded documents into a store.
-   **ContentRetriever:** We configured semantic search with sensitivity thresholds.
-   **Augmentation:** We used `@AiService` to automatically inject retrieved data into the chat context.

**Next Up:** We have built powerful agents, but how do we keep them safe? In the next post, **“**[**Trust but Verify: Implementing Guardrails**](../langchain4j-guardrails/)**,”** we will learn how to prevent our agents from saying — or doing — things they shouldn’t.
