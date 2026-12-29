---
title: "Spring AI 101: Building a RAG Pipeline — The QuestionAnswerAdvisor"
description: "Use Spring AI’s QuestionAnswerAdvisor to retrieve context and answer questions from documents."
pubDate: "2026-01-23"
mediumUrl: "https://medium.com/@mohankumarsagadevan/spring-ai-101-building-a-rag-pipeline-the-questionansweradvisor-6950abe32f05"
tags: ["Java","RAG"]
series: "spring-ai-101"
seriesOrder: 8
---

In our previous posts, we built an **ETL pipeline** to ingest documents and mastered the **Vector Search API** to retrieve relevant data chunks. We have the “Memory” (Vector Store) and the “Brain” (Chat Model), but they are currently disconnected.

To build a “Chat with Your Data” application, we need to bridge this gap. We need a pipeline that takes a user’s question, retrieves relevant documents, “stuffs” them into a prompt, and sends everything to the LLM.

In this post, we will explore two ways to build this pipeline: the manual approach (to understand the mechanics) and the **Spring AI Advisor** approach (the production-ready way).

## The Logic: Retrieve, Augment, Generate

Before writing code, let’s define the RAG workflow pattern clearly:

1.  **Retrieve:** The user asks a question. The system searches the Vector Store for documents similar to that question.
2.  **Augment:** The system concatenates the retrieved document text into a “Context” string and injects it into a System Prompt (e.g., “Answer the question using only the following context…”).
3.  **Generate:** The augmented prompt is sent to the LLM to generate the final answer.

## Approach 1: The Manual Implementation

It is helpful to see the “hard way” first to appreciate what Spring AI automates. Here is how you would manually orchestrate a RAG flow using the components we discussed in previous posts.

```java
@Service
public class ManualRagService {
    private final ChatClient chatClient;
    private final VectorStore vectorStore;
    // We define a template that expects 'context' and 'question'
    @Value("classpath:/prompts/rag-prompt.st")
    private Resource ragPromptTemplate;
    public ManualRagService(ChatClient.Builder builder, VectorStore vectorStore) {
        this.chatClient = builder.build();
        this.vectorStore = vectorStore;
    }
    public String chat(String question) {
        // 1. Retrieve: Find similar documents
        SearchRequest request = SearchRequest.builder()
                .query(question)
                .topK(2)
                .build();
        List<Document> similarDocuments = vectorStore.similaritySearch(request);
        // 2. Augment: Convert documents to a single string
        String context = similarDocuments.stream()
                .map(Document::getText)
                .collect(Collectors.joining("\n"));
        // 3. Generate: Create prompt and call LLM
        PromptTemplate template = new PromptTemplate(ragPromptTemplate);
        Prompt prompt = template.create(Map.of(
            "context", context,
            "question", question
        ));
        return chatClient.prompt(prompt).call().content();
    }
}
```

This works, but it is verbose. You have to manually handle the search request, the stream processing, and the prompt template injection every time you want to add RAG to an endpoint.

## Approach 2: The `QuestionAnswerAdvisor`

Spring AI simplifies this entire process into a single component: the `QuestionAnswerAdvisor`.

Advisors in Spring AI are interceptors that sit between your code and the AI model. The `QuestionAnswerAdvisor` automatically intercepts your prompt, runs the vector search, and appends the retrieved documents to your prompt context before the LLM ever sees it.

> Note: include `org.springframework.ai:spring-ai-advisors-vector-store`library for `QuestionAnswerAdvisor`

## Configuration using the Builder Pattern

As of recent Spring AI releases, the preferred way to instantiate this advisor is via the **Builder pattern**.

```java
@RestController
public class RagController {
    private final ChatClient chatClient;
    public RagController(ChatClient.Builder builder, VectorStore vectorStore) {
        // We configure the advisor at build time
        this.chatClient = builder
                .defaultAdvisors(
                    QuestionAnswerAdvisor.builder(vectorStore)
                        .build()
                )
                .build();
    }
    @GetMapping("/rag/chat")
    public String chat(@RequestParam String question) {
        // The advisor handles the retrieval logic transparently
        return chatClient.prompt()
                .user(question)
                .call()
                .content();
    }
}
```

With this configuration, every call made by this specific `chatClient` will automatically perform a vector search based on the user text and augment the prompt.

## Customizing the Retrieval

The default settings might not fit every use case. You might want to retrieve more documents, set a similarity threshold to filter out irrelevant data, or use metadata filters (e.g., only search documents owned by a specific user).

You can configure the `SearchRequest` directly within the advisor builder:

```java
QuestionAnswerAdvisor.builder(vectorStore)
    .searchRequest(SearchRequest.builder()
                    .topK(5) // Retrieve top 5 documents
                    .similarityThreshold(0.3) // Only matches with >70% similarity
                    .filterExpression("year == '2025'") // Metadata filtering
                    .build())
```

## Combining RAG with Chat Memory

One of the most powerful features of the Advisors API is that you can chain them. A common requirement is to have RAG (to access knowledge) *and* Chat Memory (to remember the conversation history).

You simply add both advisors to the chain. Order matters: typically, you want memory to provide conversational context, and RAG to provide factual data.

```java
ChatMemory chatMemory = MessageWindowChatMemory.builder()
                .chatMemoryRepository(new InMemoryChatMemoryRepository())
                .build();
var chatClient = chatClientBuilder
    .defaultAdvisors(
        // 1. Add Conversation History
        MessageChatMemoryAdvisor.builder(chatMemory
        ).build(),
        // 2. Add RAG Capabilities
        QuestionAnswerAdvisor.builder(vectorStore).build()
    )
    .build();
```

## Customizing the Prompt Template

The `QuestionAnswerAdvisor` uses a default prompt template to instruct the AI. If you need to change the tone or instructions, you can provide your own string template.

**Important:** When providing a custom template, you must include specific placeholders that the advisor expects to fill:

-   `{question_answer_context}`: Where the retrieved documents will be inserted.
-   `{query}`: Where the user's question will be inserted.

```java
String customTemplate = """
    You are a helpful assistant. Use the following context to answer the question.
    If the answer is not in the context, say "I do not know".
    CONTEXT:
    {question_answer_context}
    QUESTION:
    {query}
    """;
var ragAdvisor = QuestionAnswerAdvisor.builder(vectorStore)
    .promptTemplate(PromptTemplate.builder().template(customTemplate).build()) // Custom prompt
    .build();
```

## Conclusion

We have successfully built a RAG pipeline. By using the `QuestionAnswerAdvisor`, we transformed a complex manual process involving vector searches and string manipulation into a declarative configuration.

We have moved from:

1.  **ChatClient:** Talking to an LLM.
2.  **Tools:** Letting the LLM take action.
3.  **Vector Store:** Creating memory.
4.  **Advisors:** Connecting memory to the LLM.

In the next post, **“**[**Evaluating AI Responses**](../spring-ai-evaluating-responses/)**,”** we will tackle a critical question: *How do we know if our RAG pipeline is actually working?* We will explore Spring AI Evaluators to test our application for accuracy and relevance.
